from django.contrib import admin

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

for model_cls in [
    Member,
    Staff,
    Sport,
    Coach,
    Membership,
    MemberMembership,
    Payment,
    Facility,
    Equipment,
    TrainingSession,
    SessionEnrollment,
    Attendance,
    Tournament,
    TournamentRegistration,
    GoogleSocialAccount,
]:
    admin.site.register(model_cls)
