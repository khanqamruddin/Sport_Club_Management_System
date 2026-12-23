from django.conf import settings
from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from rest_framework import serializers
from rest_framework.exceptions import APIException, AuthenticationFailed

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
from .validators import (
    sync_linked_payment,
    validate_facility_hours,
    validate_membership_dates,
    validate_session_enrollment_rules,
    validate_tournament_dates,
    validate_training_session_rules,
)


class GoogleAuthSerializer(serializers.Serializer):
    id_token = serializers.CharField(required=True, allow_blank=False, trim_whitespace=True)


class PasswordLoginSerializer(serializers.Serializer):
    email = serializers.EmailField(required=True)
    password = serializers.CharField(required=True, allow_blank=False, write_only=True)

    def validate(self, attrs):
        email = attrs["email"].strip().lower()
        password = attrs["password"]
        User = get_user_model()
        user_obj = User.objects.filter(email__iexact=email).first()
        if not user_obj:
            raise AuthenticationFailed("Invalid credentials. Please check your email and password.")
        user = authenticate(username=user_obj.username, password=password)
        if not user or not user.is_active:
            raise AuthenticationFailed("Invalid credentials. Please check your email and password.")
        if not user.is_staff:
            member = Member.objects.filter(email__iexact=email).first()
            if not member:
                raise AuthenticationFailed("No Member or Administration profile is linked to this account.")
        attrs["user"] = user
        return attrs


class MemberConflictError(APIException):
    status_code = 409
    default_detail = "An account with this email or phone number already exists."
    default_code = "member_conflict"


class MemberSignupSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=50, required=True)
    password = serializers.CharField(min_length=6, write_only=True, required=True)
    name = serializers.CharField(max_length=50, required=False, allow_blank=True)
    age = serializers.IntegerField(min_value=1, required=False)
    gender = serializers.ChoiceField(choices=["Male", "Female", "Other"], required=False)
    phone = serializers.CharField(max_length=15, required=False, allow_blank=True)
    address = serializers.CharField(max_length=100, required=False, allow_blank=True)

    def validate_email(self, value):
        clean_email = value.strip().lower()
        User = get_user_model()
        if clean_email == settings.ADMIN_EMAIL.lower() or Staff.objects.filter(email__iexact=clean_email).exists():
            raise serializers.ValidationError("Staff/Admin emails cannot register via member sign up.")

        member = Member.objects.filter(email__iexact=clean_email).first()
        if not member:
            raise serializers.ValidationError(
                "Entered email does not exist in the club Member directory. Please ask Administration to add you first."
            )

        if User.objects.filter(email__iexact=clean_email).exists() or GoogleSocialAccount.objects.filter(member=member).exists():
            raise MemberConflictError("An account with this email is already activated. Please log in instead.")

        self._target_member = member
        return clean_email

    def validate_password(self, value):
        validate_password(value)
        return value

    @transaction.atomic
    def create(self, validated_data):
        User = get_user_model()
        email = validated_data["email"]
        member = getattr(self, "_target_member", None) or Member.objects.filter(email__iexact=email).first()
        if not member:
            raise serializers.ValidationError(
                {"email": "Entered email does not exist in the club Member directory."}
            )

        parts = member.name.strip().split()
        first_name = (parts[0] if parts else "")[:30]
        last_name = (" ".join(parts[1:]) if len(parts) > 1 else "")[:150]

        user = User.objects.create_user(
            username=email,
            email=email,
            password=validated_data["password"],
            first_name=first_name,
            last_name=last_name,
            is_staff=False,
        )
        return user, member


class MemberLoginSerializer(serializers.Serializer):
    email = serializers.EmailField(required=True)
    password = serializers.CharField(required=True, allow_blank=False, write_only=True)

    def validate(self, attrs):
        email = attrs["email"].strip().lower()
        password = attrs["password"]
        User = get_user_model()
        user_obj = User.objects.filter(email__iexact=email).first()
        if not user_obj:
            raise AuthenticationFailed("Invalid member email or password.")
        user = authenticate(username=user_obj.username, password=password)
        if not user or not user.is_active:
            raise AuthenticationFailed("Invalid member email or password.")
        if user.is_staff:
            raise AuthenticationFailed("Please use Admin Login for staff/administration accounts.")
        member = Member.objects.filter(email__iexact=email).first()
        if not member:
            raise AuthenticationFailed("No Member profile is linked to this account.")
        attrs["user"] = user
        attrs["member"] = member
        return attrs


class RollCallEntrySerializer(serializers.Serializer):
    member_id = serializers.IntegerField(min_value=1)
    status = serializers.ChoiceField(choices=["Present", "Absent", "Late"])
    check_in_time = serializers.TimeField(required=False, allow_null=True)
    remarks = serializers.CharField(max_length=100, required=False, allow_null=True, allow_blank=True)


class RollCallSerializer(serializers.Serializer):
    session_id = serializers.IntegerField(min_value=1)
    attendance_date = serializers.DateField()
    entries = RollCallEntrySerializer(many=True, allow_empty=False)


class MemberSerializer(serializers.ModelSerializer):
    class Meta:
        model = Member
        fields = ["member_id", "name", "age", "gender", "phone", "email", "address"]

    def validate_age(self, value):
        if value <= 0:
            raise serializers.ValidationError("age must be > 0 (CHECK constraint).")
        return value


class StaffSerializer(serializers.ModelSerializer):
    class Meta:
        model = Staff
        fields = ["staff_id", "name", "gender", "phone", "email", "role", "salary"]

    def validate_salary(self, value):
        if value < 0:
            raise serializers.ValidationError("salary must be >= 0 (CHECK constraint).")
        return value


class SportSerializer(serializers.ModelSerializer):
    class Meta:
        model = Sport
        fields = ["sport_id", "sport_name", "sport_type", "fees", "duration", "description", "category"]


class CoachSerializer(serializers.ModelSerializer):
    sport_id = serializers.PrimaryKeyRelatedField(queryset=Sport.objects.all(), source="sport")
    sport_name = serializers.CharField(source="sport.sport_name", read_only=True)

    class Meta:
        model = Coach
        fields = ["coach_id", "name", "age", "gender", "phone", "sport_id", "sport_name", "experience"]

    def validate_age(self, value):
        if value < 18:
            raise serializers.ValidationError("age must be at least 18.")
        return value

    def validate_experience(self, value):
        if value < 0:
            raise serializers.ValidationError("experience must be >= 0 (CHECK constraint).")
        return value


class MembershipSerializer(serializers.ModelSerializer):
    class Meta:
        model = Membership
        fields = ["membership_id", "plan_name", "duration", "fees", "start_date", "end_date", "status"]


class MemberMembershipSerializer(serializers.ModelSerializer):
    member_id = serializers.PrimaryKeyRelatedField(queryset=Member.objects.all(), source="member")
    membership_id = serializers.PrimaryKeyRelatedField(queryset=Membership.objects.all(), source="membership")
    member_name = serializers.CharField(source="member.name", read_only=True)
    plan_name = serializers.CharField(source="membership.plan_name", read_only=True)

    class Meta:
        model = MemberMembership
        fields = [
            "record_id",
            "member_id",
            "member_name",
            "membership_id",
            "plan_name",
            "joining_date",
            "expiry_date",
            "amount",
            "status",
        ]

    def validate(self, attrs):
        joining = attrs.get("joining_date", getattr(self.instance, "joining_date", None))
        expiry = attrs.get("expiry_date", getattr(self.instance, "expiry_date", None))
        if joining and expiry:
            validate_membership_dates(joining, expiry)
        return attrs


class PaymentSerializer(serializers.ModelSerializer):
    member_id = serializers.PrimaryKeyRelatedField(queryset=Member.objects.all(), source="member")
    member_name = serializers.CharField(source="member.name", read_only=True)

    class Meta:
        model = Payment
        fields = [
            "payment_id",
            "member_id",
            "member_name",
            "amount",
            "payment_date",
            "payment_mode",
            "payment_status",
            "receipt_no",
        ]

    def validate_amount(self, value):
        if value < 0:
            raise serializers.ValidationError("amount must be >= 0 (CHECK constraint).")
        return value

    def create(self, validated_data):
        instance = super().create(validated_data)
        self._last_synced_note = sync_linked_payment(instance)
        return instance

    def update(self, instance, validated_data):
        instance = super().update(instance, validated_data)
        self._last_synced_note = sync_linked_payment(instance)
        return instance


class FacilitySerializer(serializers.ModelSerializer):
    sport_id = serializers.PrimaryKeyRelatedField(queryset=Sport.objects.all(), source="sport")
    sport_name = serializers.CharField(source="sport.sport_name", read_only=True)

    class Meta:
        model = Facility
        fields = [
            "facility_id",
            "facility_name",
            "location",
            "capacity",
            "sport_id",
            "sport_name",
            "opening_time",
            "closing_time",
        ]

    def validate_capacity(self, value):
        if value <= 0:
            raise serializers.ValidationError("capacity must be > 0 (CHECK constraint).")
        return value

    def validate(self, attrs):
        opening = attrs.get("opening_time", getattr(self.instance, "opening_time", None))
        closing = attrs.get("closing_time", getattr(self.instance, "closing_time", None))
        if opening and closing:
            validate_facility_hours(opening, closing)
        return attrs


class EquipmentSerializer(serializers.ModelSerializer):
    sport_id = serializers.PrimaryKeyRelatedField(queryset=Sport.objects.all(), source="sport")
    sport_name = serializers.CharField(source="sport.sport_name", read_only=True)

    class Meta:
        model = Equipment
        fields = [
            "equipment_id",
            "equipment_name",
            "sport_id",
            "sport_name",
            "quantity",
            "price",
            "equipment_condition",
            "purchase_date",
        ]

    def validate_quantity(self, value):
        if value < 0:
            raise serializers.ValidationError("quantity must be >= 0 (CHECK constraint).")
        return value


class TrainingSessionSerializer(serializers.ModelSerializer):
    sport_id = serializers.PrimaryKeyRelatedField(queryset=Sport.objects.all(), source="sport")
    coach_id = serializers.PrimaryKeyRelatedField(queryset=Coach.objects.all(), source="coach")
    facility_id = serializers.PrimaryKeyRelatedField(queryset=Facility.objects.all(), source="facility")
    sport_name = serializers.CharField(source="sport.sport_name", read_only=True)
    coach_name = serializers.CharField(source="coach.name", read_only=True)
    facility_name = serializers.CharField(source="facility.facility_name", read_only=True)

    class Meta:
        model = TrainingSession
        fields = [
            "session_id",
            "sport_id",
            "sport_name",
            "coach_id",
            "coach_name",
            "facility_id",
            "facility_name",
            "session_date",
            "session_time",
            "duration",
        ]

    def validate(self, attrs):
        facility = attrs.get("facility", getattr(self.instance, "facility", None))
        coach = attrs.get("coach", getattr(self.instance, "coach", None))
        session_date = attrs.get("session_date", getattr(self.instance, "session_date", None))
        session_time = attrs.get("session_time", getattr(self.instance, "session_time", None))
        duration = attrs.get("duration", getattr(self.instance, "duration", None))
        if all([facility, coach, session_date, session_time, duration]):
            validate_training_session_rules(
                facility=facility,
                coach=coach,
                session_date=session_date,
                session_time=session_time,
                duration=duration,
                instance_id=self.instance.pk if self.instance else None,
            )
        return attrs


class SessionEnrollmentSerializer(serializers.ModelSerializer):
    member_id = serializers.PrimaryKeyRelatedField(queryset=Member.objects.all(), source="member")
    session_id = serializers.PrimaryKeyRelatedField(queryset=TrainingSession.objects.all(), source="session")
    member_name = serializers.CharField(source="member.name", read_only=True)

    class Meta:
        model = SessionEnrollment
        fields = [
            "enrollment_id",
            "member_id",
            "member_name",
            "session_id",
            "enrollment_date",
            "status",
            "fee",
            "payment_status",
        ]

    def validate(self, attrs):
        member = attrs.get("member", getattr(self.instance, "member", None))
        session = attrs.get("session", getattr(self.instance, "session", None))
        enrollment_status = attrs.get("status", getattr(self.instance, "status", "Enrolled"))
        if member and session:
            validate_session_enrollment_rules(
                member=member,
                session=session,
                status=enrollment_status,
                instance_id=self.instance.pk if self.instance else None,
            )
        return attrs


class AttendanceSerializer(serializers.ModelSerializer):
    member_id = serializers.PrimaryKeyRelatedField(queryset=Member.objects.all(), source="member")
    session_id = serializers.PrimaryKeyRelatedField(queryset=TrainingSession.objects.all(), source="session")
    member_name = serializers.CharField(source="member.name", read_only=True)

    class Meta:
        model = Attendance
        fields = [
            "attendance_id",
            "member_id",
            "member_name",
            "session_id",
            "attendance_date",
            "status",
            "check_in_time",
            "remarks",
        ]


class TournamentSerializer(serializers.ModelSerializer):
    sport_id = serializers.PrimaryKeyRelatedField(queryset=Sport.objects.all(), source="sport")
    sport_name = serializers.CharField(source="sport.sport_name", read_only=True)

    class Meta:
        model = Tournament
        fields = [
            "tournament_id",
            "tournament_name",
            "sport_id",
            "sport_name",
            "venue",
            "start_date",
            "end_date",
            "entry_fee",
        ]

    def validate(self, attrs):
        start_date = attrs.get("start_date", getattr(self.instance, "start_date", None))
        end_date = attrs.get("end_date", getattr(self.instance, "end_date", None))
        if start_date and end_date:
            validate_tournament_dates(start_date, end_date)
        return attrs


class TournamentRegistrationSerializer(serializers.ModelSerializer):
    member_id = serializers.PrimaryKeyRelatedField(queryset=Member.objects.all(), source="member")
    tournament_id = serializers.PrimaryKeyRelatedField(queryset=Tournament.objects.all(), source="tournament")
    member_name = serializers.CharField(source="member.name", read_only=True)
    tournament_name = serializers.CharField(source="tournament.tournament_name", read_only=True)

    class Meta:
        model = TournamentRegistration
        fields = [
            "registration_id",
            "member_id",
            "member_name",
            "tournament_id",
            "tournament_name",
            "registration_date",
            "team_name",
            "payment_status",
            "result",
        ]
