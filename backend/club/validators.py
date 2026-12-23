from datetime import datetime, time, timedelta
from decimal import Decimal

from rest_framework.exceptions import ValidationError

from .models import (
    MemberMembership,
    SessionEnrollment,
    TournamentRegistration,
    TrainingSession,
)


def _time_to_minutes(t: time) -> int:
    return t.hour * 60 + t.minute


def validate_facility_hours(opening_time: time, closing_time: time) -> None:
    if closing_time <= opening_time:
        raise ValidationError({"closing_time": "Facility closing_time must be after opening_time."})


def validate_membership_dates(joining_date, expiry_date) -> None:
    if expiry_date < joining_date:
        raise ValidationError({"expiry_date": "Membership expiry_date cannot be earlier than joining_date."})


def validate_tournament_dates(start_date, end_date) -> None:
    if end_date < start_date:
        raise ValidationError({"end_date": "Tournament end_date cannot be earlier than start_date."})


def validate_training_session_rules(
    *,
    facility,
    coach,
    session_date,
    session_time: time,
    duration: int,
    instance_id: int | None = None,
) -> None:
    if duration < 15:
        raise ValidationError({"duration": "Training session duration must be at least 15 minutes."})

    start_min = _time_to_minutes(session_time)
    end_min = start_min + int(duration)
    open_min = _time_to_minutes(facility.opening_time)
    close_min = _time_to_minutes(facility.closing_time)
    if start_min < open_min or end_min > close_min:
        raise ValidationError(
            f"{facility.facility_name} is open {facility.opening_time.strftime('%H:%M')}–"
            f"{facility.closing_time.strftime('%H:%M')}. Session falls outside operating hours."
        )

    same_day = TrainingSession.objects.filter(session_date=session_date)
    if instance_id is not None:
        same_day = same_day.exclude(pk=instance_id)

    for s in same_day:
        s_start = _time_to_minutes(s.session_time)
        s_end = s_start + int(s.duration)
        if start_min < s_end and s_start < end_min:
            if s.facility_id == facility.facility_id:
                raise ValidationError(
                    f"Schedule conflict: facility is already booked on {s.session_date} at {s.session_time} (Session #{s.session_id})."
                )
            if s.coach_id == coach.coach_id:
                raise ValidationError(
                    f"Schedule conflict: coach is already booked on {s.session_date} at {s.session_time} (Session #{s.session_id})."
                )


def validate_session_enrollment_rules(
    *,
    member,
    session: TrainingSession,
    status: str,
    instance_id: int | None = None,
) -> None:
    if status != "Enrolled":
        return

    qs = SessionEnrollment.objects.filter(session=session, status="Enrolled")
    if instance_id is not None:
        qs = qs.exclude(pk=instance_id)

    if qs.filter(member=member).exists():
        raise ValidationError("This member is already enrolled in the selected Training_Session.")

    enrolled_count = qs.count()
    capacity = session.facility.capacity
    if enrolled_count >= capacity:
        raise ValidationError(
            f"Session #{session.session_id} is at full capacity ({enrolled_count}/{capacity} at {session.facility.facility_name})."
        )


def sync_linked_payment(payment) -> str | None:
    if payment.payment_status != "Paid":
        return None

    amount = Decimal(payment.amount)
    pending_sub = (
        MemberMembership.objects.filter(member_id=payment.member_id, status="Pending", amount=amount)
        .order_by("record_id")
        .first()
    )
    if pending_sub:
        pending_sub.status = "Active"
        pending_sub.save(update_fields=["status"])
        return f"Activated Member_Membership #{pending_sub.record_id}"

    pending_enroll = (
        SessionEnrollment.objects.filter(member_id=payment.member_id, payment_status="Pending", fee=amount)
        .order_by("enrollment_id")
        .first()
    )
    if pending_enroll:
        pending_enroll.payment_status = "Paid"
        pending_enroll.save(update_fields=["payment_status"])
        return f"Settled Session_Enrollment #{pending_enroll.enrollment_id}"

    pending_tourney = (
        TournamentRegistration.objects.select_related("tournament")
        .filter(member_id=payment.member_id, payment_status="Pending", tournament__entry_fee=amount)
        .order_by("registration_id")
        .first()
    )
    if pending_tourney:
        pending_tourney.payment_status = "Paid"
        pending_tourney.save(update_fields=["payment_status"])
        return f"Settled Tournament_Registration #{pending_tourney.registration_id}"

    return None
