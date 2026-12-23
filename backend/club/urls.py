from django.urls import include, path, re_path
from rest_framework.routers import DefaultRouter

from .views import (
    AttendanceRollCallView,
    AttendanceViewSet,
    AuthMeView,
    CookieTokenRefreshView,
    DashboardOverviewView,
    DatabaseHealthView,
    GoogleAuthView,
    HealthCheckView,
    LogoutView,
    MemberLoginView,
    MemberMembershipViewSet,
    MemberScopedViewSet,
    MemberSignupView,
    MyMemberDashboardView,
    MyMemberProfileView,
    PasswordLoginView,
    PaymentViewSet,
    PublicOverviewView,
    SessionEnrollmentViewSet,
    TableRecordDetailView,
    TableRecordsView,
    TokenVerifyView,
    TournamentRegistrationViewSet,
)

router = DefaultRouter()
router.register(r"v1/members", MemberScopedViewSet, basename="v1-members")
router.register(r"v1/member-memberships", MemberMembershipViewSet, basename="v1-member-memberships")
router.register(r"v1/payments", PaymentViewSet, basename="v1-payments")
router.register(r"v1/session-enrollments", SessionEnrollmentViewSet, basename="v1-session-enrollments")
router.register(r"v1/attendance", AttendanceViewSet, basename="v1-attendance")
router.register(r"v1/tournament-registrations", TournamentRegistrationViewSet, basename="v1-tournament-registrations")

urlpatterns = [
    # Required Authentication & JWT Endpoints
    path("auth/google/", GoogleAuthView.as_view(), name="auth-google"),
    path("auth/login/", PasswordLoginView.as_view(), name="auth-login"),
    path("auth/member/signup/", MemberSignupView.as_view(), name="auth-member-signup"),
    path("auth/member/login/", MemberLoginView.as_view(), name="auth-member-login"),
    path("auth/token/refresh/", CookieTokenRefreshView.as_view(), name="auth-token-refresh"),
    path("auth/token/verify/", TokenVerifyView.as_view(), name="auth-token-verify"),
    path("auth/logout/", LogoutView.as_view(), name="auth-logout"),
    path("auth/me/", AuthMeView.as_view(), name="auth-me"),
    path("auth/me/profile/", MyMemberProfileView.as_view(), name="auth-me-profile"),
    path("v1/my/dashboard/", MyMemberDashboardView.as_view(), name="my-member-dashboard"),

    # Health & Database Connectivity Endpoints
    path("health/", HealthCheckView.as_view(), name="health"),
    path("health/database/", DatabaseHealthView.as_view(), name="health-database"),

    # Frontend Compatibility Routes (matching existing src/config/api.js + CORS)
    re_path(r"^login/?$", PasswordLoginView.as_view(), name="legacy-login"),
    re_path(r"^logout/?$", LogoutView.as_view(), name="legacy-logout"),
    re_path(r"^public-overview/?$", PublicOverviewView.as_view(), name="public-overview"),
    re_path(r"^dashboard/?$", DashboardOverviewView.as_view(), name="dashboard"),
    re_path(r"^attendance/roll-call/?$", AttendanceRollCallView.as_view(), name="attendance-roll-call"),
    re_path(r"^tables/(?P<table_name>[A-Za-z_]+)/?$", TableRecordsView.as_view(), name="table-records"),
    re_path(
        r"^tables/(?P<table_name>[A-Za-z_]+)/(?P<row_id>\d+)/?$",
        TableRecordDetailView.as_view(),
        name="table-record-detail",
    ),

    # User-scoped IDOR-protected v1 endpoints
    path("", include(router.urls)),
]
