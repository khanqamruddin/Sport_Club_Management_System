from django.conf import settings
from django.db import OperationalError, connection, transaction
from django.db.models import ProtectedError, Sum
from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer, TokenVerifySerializer
from rest_framework_simplejwt.tokens import RefreshToken

from .models import (
    Attendance,
    Coach,
    Equipment,
    Facility,
    GoogleSocialAccount,
    Member,
    MemberMembership,
    Membership,
    Payment,
    SessionEnrollment,
    Sport,
    Staff,
    Tournament,
    TournamentRegistration,
    TrainingSession,
)
from .permissions import IsAdminOrOwnerMember, IsAdminOrReadOnlyOwnMember, get_user_member_id
from .serializers import (
    AttendanceSerializer,
    CoachSerializer,
    EquipmentSerializer,
    FacilitySerializer,
    GoogleAuthSerializer,
    MemberLoginSerializer,
    MemberMembershipSerializer,
    MemberSerializer,
    MemberSignupSerializer,
    MembershipSerializer,
    PasswordLoginSerializer,
    PaymentSerializer,
    RollCallSerializer,
    SessionEnrollmentSerializer,
    SportSerializer,
    StaffSerializer,
    TournamentRegistrationSerializer,
    TournamentSerializer,
    TrainingSessionSerializer,
)
from .services import (
    build_user_profile_payload,
    clear_refresh_cookie,
    get_or_create_google_user,
    issue_jwt_pair,
    set_refresh_cookie,
    verify_google_id_token,
)

CLUB_PROFILE = {
    "name": "Khan Athletic & Sports Club",
    "brandName": "Apex Athletics",
    "systemTitle": "Sport_Club_Management_System",
    "address": "Plot 42, Sports Complex Avenue, Sector 18, New Delhi",
    "hours": "Daily 05:30 AM – 10:00 PM",
    "phone": "+91 98110 01100",
    "email": "frontdesk@sportclub.com",
}

TABLE_SCHEMA_META = {
    "Member": {
        "pk": "member_id",
        "label": "Members",
        "group": "People",
        "displayField": "name",
        "fields": [
            {"name": "name", "type": "text", "required": True, "max": 50},
            {"name": "age", "type": "int", "required": True, "min": 1},
            {"name": "gender", "type": "select", "required": True, "options": ["Male", "Female", "Other"]},
            {"name": "phone", "type": "text", "required": True, "unique": True, "max": 15},
            {"name": "email", "type": "email", "required": False, "unique": True, "max": 50},
            {"name": "address", "type": "text", "required": True, "max": 100},
        ],
    },
    "Staff": {
        "pk": "staff_id",
        "label": "Staff",
        "group": "People",
        "displayField": "name",
        "fields": [
            {"name": "name", "type": "text", "required": True, "max": 50},
            {"name": "gender", "type": "select", "required": True, "options": ["Male", "Female", "Other"]},
            {"name": "phone", "type": "text", "required": True, "unique": True, "max": 15},
            {"name": "email", "type": "email", "required": False, "unique": True, "max": 50},
            {"name": "role", "type": "text", "required": True, "max": 30},
            {"name": "salary", "type": "decimal", "required": True, "min": 0},
        ],
    },
    "Sport": {
        "pk": "sport_id",
        "label": "Sports",
        "group": "Programs & Plans",
        "displayField": "sport_name",
        "fields": [
            {"name": "sport_name", "type": "text", "required": True, "unique": True, "max": 50},
            {"name": "sport_type", "type": "text", "required": True, "max": 30},
            {"name": "fees", "type": "decimal", "required": True, "min": 0},
            {"name": "duration", "type": "int", "required": True, "min": 1},
            {"name": "description", "type": "text", "required": False, "max": 100},
            {"name": "category", "type": "select", "required": True, "options": ["Indoor", "Outdoor", "Hybrid"]},
        ],
    },
    "Coach": {
        "pk": "coach_id",
        "label": "Coaches",
        "group": "People",
        "displayField": "name",
        "fields": [
            {"name": "name", "type": "text", "required": True, "max": 50},
            {"name": "age", "type": "int", "required": True, "min": 18},
            {"name": "gender", "type": "select", "required": True, "options": ["Male", "Female", "Other"]},
            {"name": "phone", "type": "text", "required": True, "unique": True, "max": 15},
            {"name": "sport_id", "type": "fk", "refTable": "Sport", "required": True},
            {"name": "experience", "type": "int", "required": True, "min": 0},
        ],
    },
    "Membership": {
        "pk": "membership_id",
        "label": "Membership Plans",
        "group": "Programs & Plans",
        "displayField": "plan_name",
        "fields": [
            {"name": "plan_name", "type": "text", "required": True, "unique": True, "max": 30},
            {"name": "duration", "type": "int", "required": True, "min": 1},
            {"name": "fees", "type": "decimal", "required": True, "min": 0},
            {"name": "start_date", "type": "date", "required": False},
            {"name": "end_date", "type": "date", "required": False},
            {"name": "status", "type": "select", "required": True, "default": "Active", "options": ["Active", "Inactive"]},
        ],
    },
    "Member_Membership": {
        "pk": "record_id",
        "label": "Member Subscriptions",
        "group": "Programs & Plans",
        "displayField": "record_id",
        "fields": [
            {"name": "member_id", "type": "fk", "refTable": "Member", "required": True},
            {"name": "membership_id", "type": "fk", "refTable": "Membership", "required": True},
            {"name": "joining_date", "type": "date", "required": True},
            {"name": "expiry_date", "type": "date", "required": True},
            {"name": "amount", "type": "decimal", "required": True, "min": 0},
            {"name": "status", "type": "select", "required": True, "default": "Active", "options": ["Active", "Pending", "Expired"]},
        ],
    },
    "Payment": {
        "pk": "payment_id",
        "label": "Payments",
        "group": "Finance & Competitions",
        "displayField": "receipt_no",
        "fields": [
            {"name": "member_id", "type": "fk", "refTable": "Member", "required": True},
            {"name": "amount", "type": "decimal", "required": True, "min": 0},
            {"name": "payment_date", "type": "date", "required": True},
            {"name": "payment_mode", "type": "select", "required": True, "options": ["UPI", "Card", "NetBanking", "Cash"]},
            {"name": "payment_status", "type": "select", "required": True, "default": "Pending", "options": ["Pending", "Paid", "Failed"]},
            {"name": "receipt_no", "type": "text", "required": True, "unique": True, "max": 30},
        ],
    },
    "Facility": {
        "pk": "facility_id",
        "label": "Facilities",
        "group": "Operations & Training",
        "displayField": "facility_name",
        "fields": [
            {"name": "facility_name", "type": "text", "required": True, "max": 50},
            {"name": "location", "type": "text", "required": True, "max": 50},
            {"name": "capacity", "type": "int", "required": True, "min": 1},
            {"name": "sport_id", "type": "fk", "refTable": "Sport", "required": True},
            {"name": "opening_time", "type": "time", "required": True},
            {"name": "closing_time", "type": "time", "required": True},
        ],
    },
    "Equipment": {
        "pk": "equipment_id",
        "label": "Equipment",
        "group": "Operations & Training",
        "displayField": "equipment_name",
        "fields": [
            {"name": "equipment_name", "type": "text", "required": True, "max": 50},
            {"name": "sport_id", "type": "fk", "refTable": "Sport", "required": True},
            {"name": "quantity", "type": "int", "required": True, "min": 0},
            {"name": "price", "type": "decimal", "required": True, "min": 0},
            {"name": "equipment_condition", "type": "select", "required": True, "default": "Good", "options": ["Excellent", "Good", "Fair", "Maintenance"]},
            {"name": "purchase_date", "type": "date", "required": False},
        ],
    },
    "Training_Session": {
        "pk": "session_id",
        "label": "Training Sessions",
        "group": "Operations & Training",
        "displayField": "session_date",
        "fields": [
            {"name": "sport_id", "type": "fk", "refTable": "Sport", "required": True},
            {"name": "coach_id", "type": "fk", "refTable": "Coach", "required": True},
            {"name": "facility_id", "type": "fk", "refTable": "Facility", "required": True},
            {"name": "session_date", "type": "date", "required": True},
            {"name": "session_time", "type": "time", "required": True},
            {"name": "duration", "type": "int", "required": True, "min": 15},
        ],
    },
    "Session_Enrollment": {
        "pk": "enrollment_id",
        "label": "Session Enrollments",
        "group": "Operations & Training",
        "displayField": "enrollment_id",
        "fields": [
            {"name": "member_id", "type": "fk", "refTable": "Member", "required": True},
            {"name": "session_id", "type": "fk", "refTable": "Training_Session", "required": True},
            {"name": "enrollment_date", "type": "date", "required": True},
            {"name": "status", "type": "select", "required": True, "default": "Enrolled", "options": ["Enrolled", "Completed", "Cancelled"]},
            {"name": "fee", "type": "decimal", "required": True, "min": 0},
            {"name": "payment_status", "type": "select", "required": True, "default": "Pending", "options": ["Pending", "Paid"]},
        ],
    },
    "Attendance": {
        "pk": "attendance_id",
        "label": "Attendance",
        "group": "Operations & Training",
        "displayField": "attendance_date",
        "fields": [
            {"name": "member_id", "type": "fk", "refTable": "Member", "required": True},
            {"name": "session_id", "type": "fk", "refTable": "Training_Session", "required": True},
            {"name": "attendance_date", "type": "date", "required": True},
            {"name": "status", "type": "select", "required": True, "options": ["Present", "Absent", "Late"]},
            {"name": "check_in_time", "type": "time", "required": False},
            {"name": "remarks", "type": "text", "required": False, "max": 100},
        ],
    },
    "Tournament": {
        "pk": "tournament_id",
        "label": "Tournaments",
        "group": "Finance & Competitions",
        "displayField": "tournament_name",
        "fields": [
            {"name": "tournament_name", "type": "text", "required": True, "max": 50},
            {"name": "sport_id", "type": "fk", "refTable": "Sport", "required": True},
            {"name": "venue", "type": "text", "required": True, "max": 50},
            {"name": "start_date", "type": "date", "required": True},
            {"name": "end_date", "type": "date", "required": True},
            {"name": "entry_fee", "type": "decimal", "required": True, "min": 0},
        ],
    },
    "Tournament_Registration": {
        "pk": "registration_id",
        "label": "Tournament Registrations",
        "group": "Finance & Competitions",
        "displayField": "team_name",
        "fields": [
            {"name": "member_id", "type": "fk", "refTable": "Member", "required": True},
            {"name": "tournament_id", "type": "fk", "refTable": "Tournament", "required": True},
            {"name": "registration_date", "type": "date", "required": True},
            {"name": "team_name", "type": "text", "required": False, "max": 50},
            {"name": "payment_status", "type": "select", "required": True, "default": "Pending", "options": ["Pending", "Paid"]},
            {"name": "result", "type": "text", "required": False, "max": 30},
        ],
    },
}

TABLE_REGISTRY = {
    "Member": (Member, MemberSerializer, "member_id"),
    "Staff": (Staff, StaffSerializer, "staff_id"),
    "Sport": (Sport, SportSerializer, "sport_id"),
    "Coach": (Coach, CoachSerializer, "coach_id"),
    "Membership": (Membership, MembershipSerializer, "membership_id"),
    "Member_Membership": (MemberMembership, MemberMembershipSerializer, "record_id"),
    "Payment": (Payment, PaymentSerializer, "payment_id"),
    "Facility": (Facility, FacilitySerializer, "facility_id"),
    "Equipment": (Equipment, EquipmentSerializer, "equipment_id"),
    "Training_Session": (TrainingSession, TrainingSessionSerializer, "session_id"),
    "Session_Enrollment": (SessionEnrollment, SessionEnrollmentSerializer, "enrollment_id"),
    "Attendance": (Attendance, AttendanceSerializer, "attendance_id"),
    "Tournament": (Tournament, TournamentSerializer, "tournament_id"),
    "Tournament_Registration": (TournamentRegistration, TournamentRegistrationSerializer, "registration_id"),
}


def build_dashboard_payload() -> dict:
    paid_revenue = float(
        Payment.objects.filter(payment_status="Paid").aggregate(total=Sum("amount"))["total"] or 0
    )
    pending_payments = Payment.objects.filter(payment_status="Pending").count()
    active_subscriptions = MemberMembership.objects.filter(status="Active").count()
    total_equipment_units = int(Equipment.objects.aggregate(total=Sum("quantity"))["total"] or 0)
    present_attendance = Attendance.objects.filter(status="Present").count()

    tables = {}
    for table_name, (model_cls, serializer_cls, _pk) in TABLE_REGISTRY.items():
        qs = model_cls.objects.all()
        tables[table_name] = serializer_cls(qs, many=True).data

    sport_breakdown = [
        {
            "sport_id": sp.sport_id,
            "sport_name": sp.sport_name,
            "coaches": Coach.objects.filter(sport_id=sp.sport_id).count(),
            "sessions": TrainingSession.objects.filter(sport_id=sp.sport_id).count(),
            "facilities": Facility.objects.filter(sport_id=sp.sport_id).count(),
        }
        for sp in Sport.objects.all()
    ]

    return {
        "schema": TABLE_SCHEMA_META,
        "tables": tables,
        "metrics": {
            "totalMembers": Member.objects.count(),
            "activeSubscriptions": active_subscriptions,
            "totalStaffAndCoaches": Staff.objects.count() + Coach.objects.count(),
            "totalCoaches": Coach.objects.count(),
            "totalFacilities": Facility.objects.count(),
            "totalSessions": TrainingSession.objects.count(),
            "totalTournaments": Tournament.objects.count(),
            "totalEquipmentUnits": total_equipment_units,
            "paidRevenue": paid_revenue,
            "pendingPayments": pending_payments,
            "presentAttendance": present_attendance,
            "totalAttendance": Attendance.objects.count(),
        },
        "sportBreakdown": sport_breakdown,
    }


# ==================== AUTHENTICATION VIEWS ====================


class GoogleAuthView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = "google_auth"

    def post(self, request):
        serializer = GoogleAuthSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        payload = verify_google_id_token(serializer.validated_data["id_token"])
        user, _social, created = get_or_create_google_user(payload)
        tokens = issue_jwt_pair(user)
        profile = build_user_profile_payload(user)

        get_token(request)  # Ensure CSRF cookie is issued for subsequent cookie-backed refresh/logout.
        resp = Response(
            {
                "access": tokens["access"],
                "token": tokens["access"],
                "user": profile,
                "is_new_user": created,
            },
            status=status.HTTP_200_OK,
        )
        set_refresh_cookie(resp, tokens["refresh"])
        return resp


class PasswordLoginView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = "auth_login"

    def post(self, request):
        serializer = PasswordLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        tokens = issue_jwt_pair(user)
        profile = build_user_profile_payload(user)

        get_token(request)
        resp = Response(
            {
                "access": tokens["access"],
                "token": tokens["access"],
                "user": profile,
            },
            status=status.HTTP_200_OK,
        )
        set_refresh_cookie(resp, tokens["refresh"])
        return resp


class MemberSignupView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = "auth_login"

    def post(self, request):
        serializer = MemberSignupSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user, _member = serializer.save()
        tokens = issue_jwt_pair(user)
        profile = build_user_profile_payload(user)

        get_token(request)
        resp = Response(
            {
                "access": tokens["access"],
                "token": tokens["access"],
                "user": profile,
            },
            status=status.HTTP_201_CREATED,
        )
        set_refresh_cookie(resp, tokens["refresh"])
        return resp


class MemberLoginView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = "auth_login"

    def post(self, request):
        serializer = MemberLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        tokens = issue_jwt_pair(user)
        profile = build_user_profile_payload(user)

        get_token(request)
        resp = Response(
            {
                "access": tokens["access"],
                "token": tokens["access"],
                "user": profile,
            },
            status=status.HTTP_200_OK,
        )
        set_refresh_cookie(resp, tokens["refresh"])
        return resp


@method_decorator(csrf_protect, name="post")
class CookieTokenRefreshView(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]
    throttle_scope = "token_refresh"

    def post(self, request):
        refresh_token = request.COOKIES.get(settings.JWT_REFRESH_COOKIE_NAME) or request.data.get("refresh")
        if not refresh_token:
            return Response({"detail": "Refresh token not provided."}, status=status.HTTP_401_UNAUTHORIZED)

        serializer = TokenRefreshSerializer(data={"refresh": refresh_token})
        try:
            serializer.is_valid(raise_exception=True)
        except TokenError:
            resp = Response({"detail": "Refresh token is invalid or expired."}, status=status.HTTP_401_UNAUTHORIZED)
            clear_refresh_cookie(resp)
            return resp

        data = serializer.validated_data
        resp = Response({"access": data["access"], "token": data["access"]}, status=status.HTTP_200_OK)
        if "refresh" in data:
            set_refresh_cookie(resp, data["refresh"])
        return resp


class TokenVerifyView(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        token = request.data.get("token")
        if not token:
            auth_hdr = request.META.get("HTTP_AUTHORIZATION", "")
            if auth_hdr.startswith("Bearer "):
                token = auth_hdr[7:].strip()
        serializer = TokenVerifySerializer(data={"token": token})
        try:
            serializer.is_valid(raise_exception=True)
        except TokenError:
            return Response({"detail": "Token is invalid or expired."}, status=status.HTTP_401_UNAUTHORIZED)
        return Response({"valid": True}, status=status.HTTP_200_OK)


@method_decorator(csrf_protect, name="post")
class LogoutView(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        refresh_token = request.COOKIES.get(settings.JWT_REFRESH_COOKIE_NAME) or request.data.get("refresh")
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                token.blacklist()
            except TokenError:
                pass
        resp = Response({"ok": True, "detail": "Signed out successfully."}, status=status.HTTP_200_OK)
        clear_refresh_cookie(resp)
        return resp


class AuthMeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response({"user": build_user_profile_payload(request.user)}, status=status.HTTP_200_OK)


class MyMemberProfileView(APIView):
    """Allows an authenticated member to inspect, initialize (for Google newcomers), or update ONLY their own Member row."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        member_id = get_user_member_id(request.user)
        if not member_id:
            return Response({"member": None, "profile_complete": False}, status=status.HTTP_200_OK)
        member = Member.objects.get(pk=member_id)
        return Response({"member": MemberSerializer(member).data, "profile_complete": True}, status=status.HTTP_200_OK)

    @transaction.atomic
    def post(self, request):
        if get_user_member_id(request.user):
            return Response({"detail": "Member profile already linked to this account."}, status=status.HTTP_409_CONFLICT)

        payload = {**request.data, "email": request.user.email}
        serializer = MemberSerializer(data=payload)
        serializer.is_valid(raise_exception=True)
        member = serializer.save()

        social = getattr(request.user, "google_account", None)
        if social:
            social.member = member
            social.save(update_fields=["member"])

        return Response(
            {"member": MemberSerializer(member).data, "user": build_user_profile_payload(request.user)},
            status=status.HTTP_201_CREATED,
        )

    @transaction.atomic
    def patch(self, request):
        member_id = get_user_member_id(request.user)
        if not member_id:
            return Response({"detail": "No Member profile linked to this account."}, status=status.HTTP_404_NOT_FOUND)
        member = Member.objects.get(pk=member_id)
        payload = {k: v for k, v in request.data.items() if k != "email"}
        serializer = MemberSerializer(member, data=payload, partial=True)
        serializer.is_valid(raise_exception=True)
        updated = serializer.save(email=request.user.email)
        return Response(
            {"member": MemberSerializer(updated).data, "user": build_user_profile_payload(request.user)},
            status=status.HTTP_200_OK,
        )


class MyMemberDashboardView(APIView):
    """Returns data strictly for the currently authenticated Member (anti-IDOR: ignores any external member_id)."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        member_id = get_user_member_id(request.user)
        if not member_id:
            return Response(
                {
                    "profile_complete": False,
                    "member": None,
                    "summary": {
                        "activePlans": 0,
                        "totalPaid": 0,
                        "pendingPayments": 0,
                        "sessionsEnrolled": 0,
                        "attendancePresent": 0,
                        "attendanceTotal": 0,
                        "tournamentsJoined": 0,
                    },
                    "memberships": [],
                    "payments": [],
                    "enrollments": [],
                    "attendance": [],
                    "tournamentRegistrations": [],
                },
                status=status.HTTP_200_OK,
            )

        member = Member.objects.get(pk=member_id)
        subs = list(MemberMembership.objects.select_related("membership").filter(member_id=member_id))
        payments = list(Payment.objects.filter(member_id=member_id).order_by("-payment_date", "-payment_id"))
        enrollments = list(
            SessionEnrollment.objects.select_related("session__sport", "session__coach", "session__facility").filter(
                member_id=member_id
            )
        )
        attendance_rows = list(
            Attendance.objects.select_related("session__sport", "session__facility")
            .filter(member_id=member_id)
            .order_by("-attendance_date", "-attendance_id")
        )
        tourneys = list(
            TournamentRegistration.objects.select_related("tournament__sport").filter(member_id=member_id)
        )

        total_paid = float(sum(p.amount for p in payments if p.payment_status == "Paid"))
        pending_payments = sum(1 for p in payments if p.payment_status == "Pending")
        active_plans = sum(1 for s in subs if s.status == "Active")
        present_count = sum(1 for a in attendance_rows if a.status == "Present")

        return Response(
            {
                "profile_complete": True,
                "member": MemberSerializer(member).data,
                "summary": {
                    "activePlans": active_plans,
                    "totalPaid": total_paid,
                    "pendingPayments": pending_payments,
                    "sessionsEnrolled": len(enrollments),
                    "attendancePresent": present_count,
                    "attendanceTotal": len(attendance_rows),
                    "tournamentsJoined": len(tourneys),
                },
                "memberships": [
                    {
                        "record_id": s.record_id,
                        "membership_id": s.membership_id,
                        "plan_name": s.membership.plan_name,
                        "duration": s.membership.duration,
                        "joining_date": s.joining_date.isoformat(),
                        "expiry_date": s.expiry_date.isoformat(),
                        "amount": float(s.amount),
                        "status": s.status,
                    }
                    for s in subs
                ],
                "payments": PaymentSerializer(payments, many=True).data,
                "enrollments": [
                    {
                        "enrollment_id": e.enrollment_id,
                        "session_id": e.session_id,
                        "sport_name": e.session.sport.sport_name,
                        "coach_name": e.session.coach.name,
                        "facility_name": e.session.facility.facility_name,
                        "session_date": e.session.session_date.isoformat(),
                        "session_time": e.session.session_time.strftime("%H:%M:%S"),
                        "enrollment_date": e.enrollment_date.isoformat(),
                        "status": e.status,
                        "fee": float(e.fee),
                        "payment_status": e.payment_status,
                    }
                    for e in enrollments
                ],
                "attendance": [
                    {
                        "attendance_id": a.attendance_id,
                        "session_id": a.session_id,
                        "sport_name": a.session.sport.sport_name,
                        "facility_name": a.session.facility.facility_name,
                        "attendance_date": a.attendance_date.isoformat(),
                        "status": a.status,
                        "check_in_time": a.check_in_time.strftime("%H:%M:%S") if a.check_in_time else None,
                        "remarks": a.remarks,
                    }
                    for a in attendance_rows
                ],
                "tournamentRegistrations": [
                    {
                        "registration_id": r.registration_id,
                        "tournament_id": r.tournament_id,
                        "tournament_name": r.tournament.tournament_name,
                        "sport_name": r.tournament.sport.sport_name,
                        "venue": r.tournament.venue,
                        "start_date": r.tournament.start_date.isoformat(),
                        "end_date": r.tournament.end_date.isoformat(),
                        "registration_date": r.registration_date.isoformat(),
                        "team_name": r.team_name,
                        "payment_status": r.payment_status,
                        "result": r.result,
                    }
                    for r in tourneys
                ],
            },
            status=status.HTTP_200_OK,
        )


# ==================== HEALTH & PUBLIC VIEWS ====================


class HealthCheckView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response({"status": "ok", "app": "Apex Athletics"}, status=status.HTTP_200_OK)


class DatabaseHealthView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
                cursor.fetchone()
            return Response(
                {
                    "status": "ok",
                    "connected": True,
                    "backend": connection.vendor,
                },
                status=status.HTTP_200_OK,
            )
        except OperationalError:
            return Response(
                {
                    "status": "error",
                    "connected": False,
                    "detail": "Database connection unavailable.",
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )


class PublicOverviewView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        get_token(request)
        sports = Sport.objects.all()
        sport_map = {s.sport_id: s.sport_name for s in sports}
        coach_map = {c.coach_id: c.name for c in Coach.objects.all()}
        facility_map = {f.facility_id: f.facility_name for f in Facility.objects.all()}

        return Response(
            {
                "club": CLUB_PROFILE,
                "sports": SportSerializer(sports, many=True).data,
                "membershipPlans": MembershipSerializer(Membership.objects.filter(status="Active"), many=True).data,
                "coaches": [
                    {
                        "coach_id": c.coach_id,
                        "name": c.name,
                        "experience": c.experience,
                        "sport_name": sport_map.get(c.sport_id, "Athletics"),
                    }
                    for c in Coach.objects.all()
                ],
                "facilities": [
                    {
                        "facility_id": f.facility_id,
                        "facility_name": f.facility_name,
                        "location": f.location,
                        "capacity": f.capacity,
                        "opening_time": f.opening_time.strftime("%H:%M:%S"),
                        "closing_time": f.closing_time.strftime("%H:%M:%S"),
                        "sport_name": sport_map.get(f.sport_id, "Multi-Sport"),
                    }
                    for f in Facility.objects.all()
                ],
                "trainingSessions": [
                    {
                        "session_id": s.session_id,
                        "sport_name": sport_map.get(s.sport_id, "Athletics"),
                        "coach_name": coach_map.get(s.coach_id, "Club Coach"),
                        "facility_name": facility_map.get(s.facility_id, "Main Arena"),
                        "session_date": s.session_date.isoformat(),
                        "session_time": s.session_time.strftime("%H:%M:%S"),
                        "duration": s.duration,
                    }
                    for s in TrainingSession.objects.all()
                ],
                "tournaments": [
                    {
                        "tournament_id": t.tournament_id,
                        "tournament_name": t.tournament_name,
                        "sport_name": sport_map.get(t.sport_id, "Athletics"),
                        "venue": t.venue,
                        "start_date": t.start_date.isoformat(),
                        "end_date": t.end_date.isoformat(),
                        "entry_fee": float(t.entry_fee),
                    }
                    for t in Tournament.objects.all()
                ],
                "stats": {
                    "totalMembers": Member.objects.count(),
                    "totalSports": sports.count(),
                    "totalCoaches": Coach.objects.count(),
                    "totalSessions": TrainingSession.objects.count(),
                    "totalTournaments": Tournament.objects.count(),
                    "totalFacilities": Facility.objects.count(),
                },
            },
            status=status.HTTP_200_OK,
        )


# ==================== ADMIN DASHBOARD & ENTITY APIS ====================


class DashboardOverviewView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        return Response(build_dashboard_payload(), status=status.HTTP_200_OK)


class TableRecordsView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def get(self, request, table_name: str):
        entry = TABLE_REGISTRY.get(table_name)
        if not entry:
            return Response({"detail": f'Unknown table "{table_name}".'}, status=status.HTTP_404_NOT_FOUND)
        model_cls, serializer_cls, _pk = entry
        rows = serializer_cls(model_cls.objects.all(), many=True).data
        return Response({"records": rows}, status=status.HTTP_200_OK)

    @transaction.atomic
    def post(self, request, table_name: str):
        entry = TABLE_REGISTRY.get(table_name)
        if not entry:
            return Response({"detail": f'Unknown table "{table_name}".'}, status=status.HTTP_404_NOT_FOUND)
        _model_cls, serializer_cls, _pk = entry
        serializer = serializer_cls(data=request.data)
        serializer.is_valid(raise_exception=True)
        record = serializer.save()
        synced_note = getattr(serializer, "_last_synced_note", None)
        return Response(
            {
                "record": serializer_cls(record).data,
                "syncedNote": synced_note,
                "dashboard": build_dashboard_payload(),
            },
            status=status.HTTP_201_CREATED,
        )


class TableRecordDetailView(APIView):
    permission_classes = [permissions.IsAdminUser]

    def _get_object(self, table_name: str, row_id: int):
        entry = TABLE_REGISTRY.get(table_name)
        if not entry:
            return None, None, None
        model_cls, serializer_cls, _pk = entry
        obj = model_cls.objects.filter(pk=row_id).first()
        return entry, obj, serializer_cls

    def get(self, request, table_name: str, row_id: int):
        entry, obj, serializer_cls = self._get_object(table_name, row_id)
        if not entry:
            return Response({"detail": f'Unknown table "{table_name}".'}, status=status.HTTP_404_NOT_FOUND)
        if not obj:
            return Response({"detail": f"{table_name} #{row_id} not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response({"record": serializer_cls(obj).data}, status=status.HTTP_200_OK)

    @transaction.atomic
    def patch(self, request, table_name: str, row_id: int):
        entry, obj, serializer_cls = self._get_object(table_name, row_id)
        if not entry:
            return Response({"detail": f'Unknown table "{table_name}".'}, status=status.HTTP_404_NOT_FOUND)
        if not obj:
            return Response({"detail": f"{table_name} #{row_id} not found."}, status=status.HTTP_404_NOT_FOUND)
        serializer = serializer_cls(obj, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        record = serializer.save()
        synced_note = getattr(serializer, "_last_synced_note", None)
        return Response(
            {
                "record": serializer_cls(record).data,
                "syncedNote": synced_note,
                "dashboard": build_dashboard_payload(),
            },
            status=status.HTTP_200_OK,
        )

    @transaction.atomic
    def delete(self, request, table_name: str, row_id: int):
        entry, obj, _serializer_cls = self._get_object(table_name, row_id)
        if not entry:
            return Response({"detail": f'Unknown table "{table_name}".'}, status=status.HTTP_404_NOT_FOUND)
        if not obj:
            return Response({"detail": f"{table_name} #{row_id} not found."}, status=status.HTTP_404_NOT_FOUND)
        try:
            obj.delete()
        except ProtectedError as exc:
            first_ref = next(iter(exc.protected_objects), None)
            ref_name = first_ref._meta.db_table if first_ref is not None else "child table"
            return Response(
                {"detail": f"Cannot delete {table_name} #{row_id}: referenced by {ref_name}."},
                status=status.HTTP_409_CONFLICT,
            )
        return Response({"deletedId": row_id, "dashboard": build_dashboard_payload()}, status=status.HTTP_200_OK)


class AttendanceRollCallView(APIView):
    permission_classes = [permissions.IsAdminUser]

    @transaction.atomic
    def post(self, request):
        serializer = RollCallSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        session_id = serializer.validated_data["session_id"]
        att_date = serializer.validated_data["attendance_date"]
        entries = serializer.validated_data["entries"]

        session = TrainingSession.objects.filter(pk=session_id).first()
        if not session:
            return Response({"detail": f"Training_Session #{session_id} not found."}, status=status.HTTP_404_NOT_FOUND)

        saved_count = 0
        for item in entries:
            member = Member.objects.filter(pk=item["member_id"]).first()
            if not member:
                return Response({"detail": f"Invalid member_id {item['member_id']}."}, status=status.HTTP_400_BAD_REQUEST)

            remarks = (item.get("remarks") or "").strip() or None
            Attendance.objects.update_or_create(
                session=session,
                member=member,
                attendance_date=att_date,
                defaults={
                    "status": item["status"],
                    "check_in_time": item.get("check_in_time"),
                    "remarks": remarks,
                },
            )
            saved_count += 1

        return Response(
            {"savedCount": saved_count, "dashboard": build_dashboard_payload()},
            status=status.HTTP_200_OK,
        )


# ==================== USER-SCOPED / IDOR-PROTECTED DRF VIEWSETS ====================


class ProtectedDestroyMixin:
    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response(
                {"detail": "Cannot delete record because it is referenced by related records."},
                status=status.HTTP_409_CONFLICT,
            )


class MemberScopedViewSet(ProtectedDestroyMixin, viewsets.ModelViewSet):
    """Admins see all members; authenticated Member users can read/update only their own Member record."""

    serializer_class = MemberSerializer
    permission_classes = [IsAdminOrOwnerMember]

    def get_queryset(self):
        user = self.request.user
        if user.is_staff:
            return Member.objects.all()
        member_id = get_user_member_id(user)
        if not member_id:
            return Member.objects.none()
        return Member.objects.filter(pk=member_id)

    def create(self, request, *args, **kwargs):
        if not request.user.is_staff:
            raise PermissionDenied("Use /api/auth/me/profile/ to initialize your member profile.")
        return super().create(request, *args, **kwargs)

    def perform_update(self, serializer):
        if not self.request.user.is_staff:
            serializer.save(email=self.request.user.email)
            return
        serializer.save()

    def destroy(self, request, *args, **kwargs):
        if not request.user.is_staff:
            raise PermissionDenied("Only Administration can delete Member records.")
        return super().destroy(request, *args, **kwargs)

    @action(detail=True, methods=["get"])
    def profile(self, request, pk=None):
        member = self.get_object()
        return Response(
            {
                "member": MemberSerializer(member).data,
                "memberships": MemberMembershipSerializer(member.subscriptions.all(), many=True).data,
                "payments": PaymentSerializer(member.payments.all(), many=True).data,
                "enrollments": SessionEnrollmentSerializer(member.session_enrollments.all(), many=True).data,
                "attendance": AttendanceSerializer(member.attendance_records.all(), many=True).data,
                "tournament_registrations": TournamentRegistrationSerializer(
                    member.tournament_registrations.all(), many=True
                ).data,
            }
        )


class MemberOwnedViewSet(ProtectedDestroyMixin, viewsets.ModelViewSet):
    """Base ViewSet enforcing strict user-scoped querysets and anti-IDOR ownership checks."""

    permission_classes = [IsAdminOrReadOnlyOwnMember]

    def get_queryset(self):
        qs = super().get_queryset()
        user = self.request.user
        if user.is_staff:
            return qs
        member_id = get_user_member_id(user)
        if not member_id:
            return qs.none()
        return qs.filter(member_id=member_id)


class PaymentViewSet(MemberOwnedViewSet):
    queryset = Payment.objects.all()
    serializer_class = PaymentSerializer

    @action(detail=True, methods=["get"])
    def receipt(self, request, pk=None):
        payment = self.get_object()
        return Response(
            {
                "payment": PaymentSerializer(payment).data,
                "member": MemberSerializer(payment.member).data,
            }
        )


class MemberMembershipViewSet(MemberOwnedViewSet):
    queryset = MemberMembership.objects.all()
    serializer_class = MemberMembershipSerializer


class SessionEnrollmentViewSet(MemberOwnedViewSet):
    queryset = SessionEnrollment.objects.all()
    serializer_class = SessionEnrollmentSerializer


class AttendanceViewSet(MemberOwnedViewSet):
    queryset = Attendance.objects.all()
    serializer_class = AttendanceSerializer


class TournamentRegistrationViewSet(MemberOwnedViewSet):
    queryset = TournamentRegistration.objects.all()
    serializer_class = TournamentRegistrationSerializer
