import json
import logging
import time
from typing import Any

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from google.auth.exceptions import TransportError
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
import jwt as pyjwt
from jwt.api_jwk import PyJWKSet
from jwt.exceptions import (
    ExpiredSignatureError,
    ImmatureSignatureError,
    InvalidAudienceError,
    PyJWTError,
)
from rest_framework import status
from rest_framework.exceptions import APIException, AuthenticationFailed
from rest_framework_simplejwt.tokens import RefreshToken

from .models import GoogleSocialAccount, Member, Staff

logger = logging.getLogger(__name__)
User = get_user_model()

VALID_GOOGLE_ISSUERS = {"accounts.google.com", "https://accounts.google.com"}


class ServiceUnavailableError(APIException):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = "Google OAuth client ID is not configured on the server."
    default_code = "google_oauth_unconfigured"


class EmailAccountConflictError(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = "An account with this email already exists with a different authentication method."
    default_code = "account_conflict"


GOOGLE_CERTS_URL = "https://www.googleapis.com/oauth2/v3/certs"


def _verify_google_token_with_leeway(raw_token: str, client_id: str, leeway: int = 300) -> dict[str, Any]:
    """
    Fallback verifier for Google JWK certs when google-auth delegates to PyJWT
    without forwarding `clock_skew_in_seconds`.
    """
    req = google_requests.Request()
    resp = req(GOOGLE_CERTS_URL, method="GET")
    if resp.status != 200:
        raise TransportError(f"Google certs endpoint returned HTTP {resp.status}")
    certs = json.loads(resp.data.decode("utf-8"))
    jwk_set = PyJWKSet.from_dict(certs)
    header = pyjwt.get_unverified_header(raw_token)
    kid = header.get("kid")
    signing_key = next(
        (key for key in jwk_set.keys if kid and key.key_id == kid and key.public_key_use in ("sig", None)),
        None,
    )
    if signing_key is None:
        raise AuthenticationFailed("Unable to match Google signing key (kid). Please retry Google Sign-In.")
    return pyjwt.decode(
        raw_token,
        signing_key.key,
        algorithms=[signing_key.algorithm_name],
        audience=client_id,
        leeway=leeway,
        options={"require": ["exp", "iat", "iss", "aud", "sub"]},
    )


def verify_google_id_token(raw_token: str) -> dict[str, Any]:
    """
    Verify Google ID token signature, issuer, audience, expiration, issued-at,
    and email verification strictly server-side using Google's official library.
    """
    client_id = getattr(settings, "GOOGLE_CLIENT_ID", "").strip()
    if not client_id or client_id == "CHANGE_ME":
        raise ServiceUnavailableError()

    if not raw_token or not isinstance(raw_token, str):
        raise AuthenticationFailed("A valid Google ID token is required.")

    try:
        payload = google_id_token.verify_oauth2_token(
            raw_token,
            google_requests.Request(),
            audience=client_id,
            clock_skew_in_seconds=300,
        )
    except ImmatureSignatureError as exc:
        logger.warning("Google token hit strict iat leeway (%s); retrying with 300s clock skew.", exc)
        try:
            payload = _verify_google_token_with_leeway(raw_token, client_id, leeway=300)
        except TransportError as net_exc:
            logger.warning("Google certs fetch failed during leeway retry: %s", net_exc)
            raise ServiceUnavailableError(
                "Unable to reach Google OAuth servers from backend to verify token."
            ) from net_exc
        except Exception as retry_exc:
            logger.warning("Google token verification failed after leeway retry (%s): %s", retry_exc.__class__.__name__, retry_exc)
            raise AuthenticationFailed(
                f"Invalid or expired Google ID token ({retry_exc.__class__.__name__})."
            ) from retry_exc
    except TransportError as exc:
        logger.warning("Google certs fetch failed (%s): %s", exc.__class__.__name__, exc)
        raise ServiceUnavailableError(
            "Unable to reach Google OAuth servers from backend to verify token."
        ) from exc
    except ExpiredSignatureError as exc:
        logger.warning("Google token expired (%s): %s", exc.__class__.__name__, exc)
        raise AuthenticationFailed(
            "Google ID token expired. Check system clock sync or click Continue with Google again."
        ) from exc
    except InvalidAudienceError as exc:
        logger.warning("Google token audience mismatch (%s): %s", exc.__class__.__name__, exc)
        raise AuthenticationFailed(
            "Google token audience mismatch (frontend Client ID differs from backend GOOGLE_CLIENT_ID)."
        ) from exc
    except (ValueError, PyJWTError, Exception) as exc:
        logger.warning("Google token verification failed (%s): %s", exc.__class__.__name__, exc)
        raise AuthenticationFailed(
            f"Invalid or expired Google ID token ({exc.__class__.__name__})."
        ) from exc

    if not isinstance(payload, dict):
        raise AuthenticationFailed("Invalid Google token payload.")

    if payload.get("iss") not in VALID_GOOGLE_ISSUERS:
        raise AuthenticationFailed("Invalid Google token issuer.")

    if payload.get("aud") != client_id:
        raise AuthenticationFailed("Google token audience mismatch.")

    now_ts = int(time.time())
    exp = payload.get("exp")
    if not isinstance(exp, (int, float)) or exp <= now_ts:
        raise AuthenticationFailed("Google token has expired.")

    iat = payload.get("iat")
    if isinstance(iat, (int, float)) and iat > now_ts + 300:
        raise AuthenticationFailed("Google token issued-at timestamp is invalid.")

    if not payload.get("sub"):
        raise AuthenticationFailed("Google token missing subject identifier (sub).")

    if not payload.get("email") or payload.get("email_verified") is not True:
        raise AuthenticationFailed("Google account email is not verified.")

    return payload


def _initials(name: str, fallback_email: str) -> str:
    parts = [p[0].upper() for p in (name or "").split() if p]
    if parts:
        return "".join(parts[:2])
    return (fallback_email[:2] or "AA").upper()


@transaction.atomic
def get_or_create_google_user(payload: dict[str, Any]):
    """
    Resolve or create user securely from verified Google payload using stable `sub`.
    Never automatically links an existing local/unlinked password user by email alone.
    """
    sub = str(payload["sub"]).strip()
    email = str(payload["email"]).strip().lower()
    email_verified = bool(payload.get("email_verified"))
    full_name = str(payload.get("name") or "").strip()[:150]
    given_name = str(payload.get("given_name") or "").strip()[:80]
    family_name = str(payload.get("family_name") or "").strip()[:80]
    picture_url = str(payload.get("picture") or "").strip()[:500]
    locale = str(payload.get("locale") or "").strip()[:32]

    existing_social = GoogleSocialAccount.objects.select_related("user", "staff", "member").filter(google_sub=sub).first()
    if existing_social:
        user = existing_social.user
        if not user.is_active:
            raise AuthenticationFailed("User account is disabled.")

        existing_social.email = email
        existing_social.email_verified = email_verified
        existing_social.full_name = full_name
        existing_social.given_name = given_name
        existing_social.family_name = family_name
        existing_social.picture_url = picture_url
        existing_social.locale = locale
        existing_social.save(
            update_fields=[
                "email",
                "email_verified",
                "full_name",
                "given_name",
                "family_name",
                "picture_url",
                "locale",
                "updated_at",
            ]
        )
        return user, existing_social, False

    # Check existing email collisions safely without blindly merging unproven local accounts.
    if GoogleSocialAccount.objects.filter(email__iexact=email).exists():
        raise EmailAccountConflictError("A different Google account is already linked to this email address.")

    if User.objects.filter(email__iexact=email).exists():
        raise EmailAccountConflictError(
            "An existing local account uses this email address. Sign in with password or contact Administration to link Google."
        )

    staff_match = Staff.objects.filter(email__iexact=email).first()
    member_match = Member.objects.filter(email__iexact=email).first()

    # Prevent multiple users claiming the same Staff or Member profile.
    if staff_match and GoogleSocialAccount.objects.filter(staff=staff_match).exists():
        staff_match = None
    if member_match and GoogleSocialAccount.objects.filter(member=member_match).exists():
        member_match = None

    is_admin_email = bool(settings.ADMIN_EMAIL and email == settings.ADMIN_EMAIL.lower())
    is_admin = is_admin_email or (staff_match is not None and staff_match.role.lower() == "administration")

    username_base = f"google_{sub}"[:150]
    try:
        user = User.objects.create_user(
            username=username_base,
            email=email,
            first_name=given_name[:30],
            last_name=family_name[:150],
            is_staff=is_admin,
        )
        user.set_unusable_password()
        user.save(update_fields=["password"])

        social = GoogleSocialAccount.objects.create(
            user=user,
            google_sub=sub,
            email=email,
            email_verified=email_verified,
            full_name=full_name,
            given_name=given_name,
            family_name=family_name,
            picture_url=picture_url,
            locale=locale,
            staff=staff_match,
            member=member_match,
        )
    except IntegrityError as exc:
        raise EmailAccountConflictError("Account conflict while creating Google user.") from exc

    return user, social, True


def issue_jwt_pair(user) -> dict[str, str]:
    refresh = RefreshToken.for_user(user)
    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
    }


def build_user_profile_payload(user) -> dict[str, Any]:
    social = getattr(user, "google_account", None)
    staff = social.staff if social and social.staff_id else Staff.objects.filter(email__iexact=user.email).first()
    member = social.member if social and social.member_id else Member.objects.filter(email__iexact=user.email).first()

    display_name = (
        (social.full_name if social and social.full_name else "")
        or (staff.name if staff else "")
        or (member.name if member else "")
        or f"{user.first_name} {user.last_name}".strip()
        or user.email
    )
    role_label = "Administration" if user.is_staff else (staff.role if staff else "Member")
    return {
        "id": user.id,
        "email": user.email,
        "name": display_name,
        "role": role_label,
        "is_admin": bool(user.is_staff),
        "avatar": _initials(display_name, user.email),
        "picture_url": social.picture_url if social else "",
        "auth_provider": "google" if social else "password",
        "member_id": member.member_id if member else None,
        "staff_id": staff.staff_id if staff else None,
        "profile_complete": bool(user.is_staff or staff or member),
    }


def set_refresh_cookie(response, refresh_token: str) -> None:
    max_age = int(settings.JWT_REFRESH_DAYS) * 24 * 60 * 60
    response.set_cookie(
        key=settings.JWT_REFRESH_COOKIE_NAME,
        value=refresh_token,
        max_age=max_age,
        httponly=True,
        secure=bool(settings.JWT_COOKIE_SECURE),
        samesite=settings.JWT_COOKIE_SAMESITE,
        path="/api/auth/",
    )


def clear_refresh_cookie(response) -> None:
    response.delete_cookie(
        key=settings.JWT_REFRESH_COOKIE_NAME,
        path="/api/auth/",
        samesite=settings.JWT_COOKIE_SAMESITE,
    )
