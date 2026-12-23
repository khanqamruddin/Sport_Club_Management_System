from rest_framework import permissions

from .models import Member


def get_user_member_id(user) -> int | None:
    if not user or not user.is_authenticated:
        return None
    google_acct = getattr(user, "google_account", None)
    if google_acct and google_acct.member_id:
        return google_acct.member_id
    if getattr(user, "email", None):
        member = Member.objects.filter(email__iexact=user.email).only("member_id").first()
        if member:
            return member.member_id
    return None


class IsAdminOrOwnerMember(permissions.BasePermission):
    """
    Admins (`is_staff`) have full CRUD access.
    Non-admin authenticated members can read (and update their own profile details)
    only for objects belonging to their own `member_id`.
    """

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated)

    def has_object_permission(self, request, view, obj):
        if request.user.is_staff:
            return True
        user_member_id = get_user_member_id(request.user)
        if not user_member_id:
            return False
        return getattr(obj, "member_id", None) == user_member_id


class IsAdminOrReadOnlyOwnMember(permissions.BasePermission):
    """
    Read-only access scoped to authenticated user's own `member_id` for financial/attendance records;
    write operations (POST/PUT/PATCH/DELETE) restricted strictly to Administration (`is_staff`).
    Prevents members from forging Paid receipts or attendance records.
    """

    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        if request.method in permissions.SAFE_METHODS:
            return True
        return bool(request.user.is_staff)

    def has_object_permission(self, request, view, obj):
        if request.user.is_staff:
            return True
        if request.method not in permissions.SAFE_METHODS:
            return False
        user_member_id = get_user_member_id(request.user)
        return bool(user_member_id and getattr(obj, "member_id", None) == user_member_id)
