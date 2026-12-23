from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import Q

EXTERNAL_MANAGED = getattr(settings, "DB_MANAGED_TABLES", True)


class Member(models.Model):
    member_id = models.AutoField(primary_key=True)
    name = models.CharField(max_length=50)
    age = models.IntegerField(validators=[MinValueValidator(1)])
    gender = models.CharField(max_length=10)
    phone = models.CharField(max_length=15, unique=True)
    email = models.EmailField(max_length=50, unique=True, null=True, blank=True)
    address = models.CharField(max_length=100)

    class Meta:
        db_table = "Member"
        managed = EXTERNAL_MANAGED
        ordering = ["member_id"]
        constraints = [
            models.CheckConstraint(condition=Q(age__gt=0), name="chk_member_age_gt_0"),
        ]

    def __str__(self) -> str:
        return f"{self.name} (#{self.member_id})"


class Staff(models.Model):
    staff_id = models.AutoField(primary_key=True)
    name = models.CharField(max_length=50)
    gender = models.CharField(max_length=10)
    phone = models.CharField(max_length=15, unique=True)
    email = models.EmailField(max_length=50, unique=True, null=True, blank=True)
    role = models.CharField(max_length=30)
    salary = models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(0)])

    class Meta:
        db_table = "Staff"
        managed = EXTERNAL_MANAGED
        ordering = ["staff_id"]
        constraints = [
            models.CheckConstraint(condition=Q(salary__gte=0), name="chk_staff_salary_gte_0"),
        ]

    def __str__(self) -> str:
        return f"{self.name} ({self.role})"


class Sport(models.Model):
    sport_id = models.AutoField(primary_key=True)
    sport_name = models.CharField(max_length=50, unique=True)
    sport_type = models.CharField(max_length=30)
    fees = models.DecimalField(max_digits=10, decimal_places=2)
    duration = models.IntegerField()
    description = models.CharField(max_length=100, null=True, blank=True)
    category = models.CharField(max_length=30)

    class Meta:
        db_table = "Sport"
        managed = EXTERNAL_MANAGED
        ordering = ["sport_id"]

    def __str__(self) -> str:
        return self.sport_name


class Coach(models.Model):
    coach_id = models.AutoField(primary_key=True)
    name = models.CharField(max_length=50)
    age = models.IntegerField()
    gender = models.CharField(max_length=10)
    phone = models.CharField(max_length=15, unique=True)
    sport = models.ForeignKey(Sport, db_column="sport_id", on_delete=models.PROTECT, related_name="coaches")
    experience = models.IntegerField(validators=[MinValueValidator(0)])

    class Meta:
        db_table = "Coach"
        managed = EXTERNAL_MANAGED
        ordering = ["coach_id"]
        constraints = [
            models.CheckConstraint(condition=Q(experience__gte=0), name="chk_coach_experience_gte_0"),
        ]

    def __str__(self) -> str:
        return f"{self.name} (#{self.coach_id})"


class Membership(models.Model):
    membership_id = models.AutoField(primary_key=True)
    plan_name = models.CharField(max_length=30, unique=True)
    duration = models.IntegerField()
    fees = models.DecimalField(max_digits=10, decimal_places=2)
    start_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=20, default="Active")

    class Meta:
        db_table = "Membership"
        managed = EXTERNAL_MANAGED
        ordering = ["membership_id"]

    def __str__(self) -> str:
        return self.plan_name


class MemberMembership(models.Model):
    record_id = models.AutoField(primary_key=True)
    member = models.ForeignKey(Member, db_column="member_id", on_delete=models.PROTECT, related_name="subscriptions")
    membership = models.ForeignKey(
        Membership, db_column="membership_id", on_delete=models.PROTECT, related_name="member_subscriptions"
    )
    joining_date = models.DateField()
    expiry_date = models.DateField()
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    status = models.CharField(max_length=20, default="Active")

    class Meta:
        db_table = "Member_Membership"
        managed = EXTERNAL_MANAGED
        ordering = ["record_id"]


class Payment(models.Model):
    payment_id = models.AutoField(primary_key=True)
    member = models.ForeignKey(Member, db_column="member_id", on_delete=models.PROTECT, related_name="payments")
    amount = models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(0)])
    payment_date = models.DateField()
    payment_mode = models.CharField(max_length=20)
    payment_status = models.CharField(max_length=20, default="Pending")
    receipt_no = models.CharField(max_length=30, unique=True)

    class Meta:
        db_table = "Payment"
        managed = EXTERNAL_MANAGED
        ordering = ["payment_id"]
        constraints = [
            models.CheckConstraint(condition=Q(amount__gte=0), name="chk_payment_amount_gte_0"),
        ]


class Facility(models.Model):
    facility_id = models.AutoField(primary_key=True)
    facility_name = models.CharField(max_length=50)
    location = models.CharField(max_length=50)
    capacity = models.IntegerField(validators=[MinValueValidator(1)])
    sport = models.ForeignKey(Sport, db_column="sport_id", on_delete=models.PROTECT, related_name="facilities")
    opening_time = models.TimeField()
    closing_time = models.TimeField()

    class Meta:
        db_table = "Facility"
        managed = EXTERNAL_MANAGED
        ordering = ["facility_id"]
        constraints = [
            models.CheckConstraint(condition=Q(capacity__gt=0), name="chk_facility_capacity_gt_0"),
        ]

    def __str__(self) -> str:
        return self.facility_name


class Equipment(models.Model):
    equipment_id = models.AutoField(primary_key=True)
    equipment_name = models.CharField(max_length=50)
    sport = models.ForeignKey(Sport, db_column="sport_id", on_delete=models.PROTECT, related_name="equipment_items")
    quantity = models.IntegerField(validators=[MinValueValidator(0)])
    price = models.DecimalField(max_digits=10, decimal_places=2)
    equipment_condition = models.CharField(max_length=30, default="Good")
    purchase_date = models.DateField(null=True, blank=True)

    class Meta:
        db_table = "Equipment"
        managed = EXTERNAL_MANAGED
        ordering = ["equipment_id"]
        constraints = [
            models.CheckConstraint(condition=Q(quantity__gte=0), name="chk_equipment_quantity_gte_0"),
        ]


class TrainingSession(models.Model):
    session_id = models.AutoField(primary_key=True)
    sport = models.ForeignKey(Sport, db_column="sport_id", on_delete=models.PROTECT, related_name="training_sessions")
    coach = models.ForeignKey(Coach, db_column="coach_id", on_delete=models.PROTECT, related_name="training_sessions")
    facility = models.ForeignKey(
        Facility, db_column="facility_id", on_delete=models.PROTECT, related_name="training_sessions"
    )
    session_date = models.DateField()
    session_time = models.TimeField()
    duration = models.IntegerField()

    class Meta:
        db_table = "Training_Session"
        managed = EXTERNAL_MANAGED
        ordering = ["session_date", "session_time", "session_id"]


class SessionEnrollment(models.Model):
    enrollment_id = models.AutoField(primary_key=True)
    member = models.ForeignKey(
        Member, db_column="member_id", on_delete=models.PROTECT, related_name="session_enrollments"
    )
    session = models.ForeignKey(
        TrainingSession, db_column="session_id", on_delete=models.PROTECT, related_name="enrollments"
    )
    enrollment_date = models.DateField()
    status = models.CharField(max_length=20, default="Enrolled")
    fee = models.DecimalField(max_digits=10, decimal_places=2)
    payment_status = models.CharField(max_length=20, default="Pending")

    class Meta:
        db_table = "Session_Enrollment"
        managed = EXTERNAL_MANAGED
        ordering = ["enrollment_id"]


class Attendance(models.Model):
    attendance_id = models.AutoField(primary_key=True)
    member = models.ForeignKey(
        Member, db_column="member_id", on_delete=models.PROTECT, related_name="attendance_records"
    )
    session = models.ForeignKey(
        TrainingSession, db_column="session_id", on_delete=models.PROTECT, related_name="attendance_records"
    )
    attendance_date = models.DateField()
    status = models.CharField(max_length=20)
    check_in_time = models.TimeField(null=True, blank=True)
    remarks = models.CharField(max_length=100, null=True, blank=True)

    class Meta:
        db_table = "Attendance"
        managed = EXTERNAL_MANAGED
        ordering = ["attendance_id"]


class Tournament(models.Model):
    tournament_id = models.AutoField(primary_key=True)
    tournament_name = models.CharField(max_length=50)
    sport = models.ForeignKey(Sport, db_column="sport_id", on_delete=models.PROTECT, related_name="tournaments")
    venue = models.CharField(max_length=50)
    start_date = models.DateField()
    end_date = models.DateField()
    entry_fee = models.DecimalField(max_digits=10, decimal_places=2)

    class Meta:
        db_table = "Tournament"
        managed = EXTERNAL_MANAGED
        ordering = ["tournament_id"]

    def __str__(self) -> str:
        return self.tournament_name


class TournamentRegistration(models.Model):
    registration_id = models.AutoField(primary_key=True)
    member = models.ForeignKey(
        Member, db_column="member_id", on_delete=models.PROTECT, related_name="tournament_registrations"
    )
    tournament = models.ForeignKey(
        Tournament, db_column="tournament_id", on_delete=models.PROTECT, related_name="registrations"
    )
    registration_date = models.DateField()
    team_name = models.CharField(max_length=50, null=True, blank=True)
    payment_status = models.CharField(max_length=20, default="Pending")
    result = models.CharField(max_length=30, null=True, blank=True)

    class Meta:
        db_table = "Tournament_Registration"
        managed = EXTERNAL_MANAGED
        ordering = ["registration_id"]


class GoogleSocialAccount(models.Model):
    """Links Google Identity Services `sub` uniquely to a Django auth user and optional Staff/Member profile."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="google_account",
    )
    google_sub = models.CharField(max_length=255, unique=True)
    email = models.EmailField(max_length=254, db_index=True)
    email_verified = models.BooleanField(default=False)
    full_name = models.CharField(max_length=150, blank=True, default="")
    given_name = models.CharField(max_length=80, blank=True, default="")
    family_name = models.CharField(max_length=80, blank=True, default="")
    picture_url = models.URLField(max_length=500, blank=True, default="")
    locale = models.CharField(max_length=32, blank=True, default="")
    staff = models.OneToOneField(
        Staff,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="google_account",
    )
    member = models.OneToOneField(
        Member,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="google_account",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "club_google_account"
        ordering = ["id"]

    def __str__(self) -> str:
        return f"{self.email} (sub:{self.google_sub[:8]}...)"
