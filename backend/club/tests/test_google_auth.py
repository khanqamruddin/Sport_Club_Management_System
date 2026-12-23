import time
from unittest.mock import patch

from django.core.cache import cache
from django.contrib.auth import get_user_model
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from club.models import GoogleSocialAccount, Member

User = get_user_model()
TEST_CLIENT_ID = "test-google-client-id.apps.googleusercontent.com"


def make_payload(**overrides):
    now = int(time.time())
    base = {
        "iss": "https://accounts.google.com",
        "aud": TEST_CLIENT_ID,
        "sub": "google-sub-1234567890",
        "email": "athlete@example.com",
        "email_verified": True,
        "name": "Aarav Sharma",
        "given_name": "Aarav",
        "family_name": "Sharma",
        "picture": "https://lh3.googleusercontent.com/a/example",
        "locale": "en",
        "iat": now - 10,
        "exp": now + 3600,
    }
    base.update(overrides)
    return base


@override_settings(GOOGLE_CLIENT_ID=TEST_CLIENT_ID, ADMIN_EMAIL="admin@sportclub.com")
class GoogleOAuthTests(APITestCase):
    URL = "/api/auth/google/"

    def setUp(self):
        cache.clear()

    def test_valid_google_token_creates_new_user_and_sets_httponly_cookie(self):
        with patch("club.services.google_id_token.verify_oauth2_token", return_value=make_payload()):
            res = self.client.post(self.URL, {"id_token": "valid-token"}, format="json")

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn("access", res.data)
        self.assertTrue(res.data["is_new_user"])
        self.assertEqual(res.data["user"]["email"], "athlete@example.com")
        self.assertEqual(res.data["user"]["is_admin"], False)
        self.assertIn("scms_refresh_token", res.cookies)
        self.assertTrue(res.cookies["scms_refresh_token"]["httponly"])

        acct = GoogleSocialAccount.objects.get(google_sub="google-sub-1234567890")
        self.assertEqual(acct.email, "athlete@example.com")
        self.assertTrue(acct.email_verified)
        self.assertFalse(acct.user.has_usable_password())

    def test_valid_admin_email_grants_admin_role(self):
        payload = make_payload(sub="google-sub-admin", email="admin@sportclub.com", name="Qamruddin Khan")
        with patch("club.services.google_id_token.verify_oauth2_token", return_value=payload):
            res = self.client.post(self.URL, {"id_token": "admin-token"}, format="json")

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertTrue(res.data["user"]["is_admin"])
        self.assertEqual(res.data["user"]["role"], "Administration")

    def test_existing_google_account_reauthenticates_without_duplicate(self):
        payload = make_payload()
        with patch("club.services.google_id_token.verify_oauth2_token", return_value=payload):
            first = self.client.post(self.URL, {"id_token": "tok-1"}, format="json")
            updated_payload = make_payload(name="Aarav K. Sharma")
        with patch("club.services.google_id_token.verify_oauth2_token", return_value=updated_payload):
            second = self.client.post(self.URL, {"id_token": "tok-2"}, format="json")

        self.assertEqual(first.status_code, status.HTTP_200_OK)
        self.assertEqual(second.status_code, status.HTTP_200_OK)
        self.assertFalse(second.data["is_new_user"])
        self.assertEqual(GoogleSocialAccount.objects.count(), 1)
        self.assertEqual(GoogleSocialAccount.objects.first().full_name, "Aarav K. Sharma")

    def test_invalid_google_token_is_rejected(self):
        with patch("club.services.google_id_token.verify_oauth2_token", side_effect=ValueError("Bad sig")):
            res = self.client.post(self.URL, {"id_token": "tampered"}, format="json")
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_expired_google_token_is_rejected(self):
        expired = make_payload(exp=int(time.time()) - 60)
        with patch("club.services.google_id_token.verify_oauth2_token", return_value=expired):
            res = self.client.post(self.URL, {"id_token": "expired-token"}, format="json")
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_wrong_audience_is_rejected(self):
        wrong_aud = make_payload(aud="other-app.apps.googleusercontent.com")
        with patch("club.services.google_id_token.verify_oauth2_token", return_value=wrong_aud):
            res = self.client.post(self.URL, {"id_token": "wrong-aud"}, format="json")
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_wrong_issuer_is_rejected(self):
        wrong_iss = make_payload(iss="https://evil.example.com")
        with patch("club.services.google_id_token.verify_oauth2_token", return_value=wrong_iss):
            res = self.client.post(self.URL, {"id_token": "wrong-iss"}, format="json")
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_unverified_email_is_rejected(self):
        unverified = make_payload(email_verified=False)
        with patch("club.services.google_id_token.verify_oauth2_token", return_value=unverified):
            res = self.client.post(self.URL, {"id_token": "unverified"}, format="json")
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_prevents_auto_linking_existing_unproven_local_email_account(self):
        User.objects.create_user(username="localuser", email="athlete@example.com", password="SecretPassword123!")
        with patch("club.services.google_id_token.verify_oauth2_token", return_value=make_payload()):
            res = self.client.post(self.URL, {"id_token": "conflict-token"}, format="json")
        self.assertEqual(res.status_code, status.HTTP_409_CONFLICT)
        self.assertEqual(GoogleSocialAccount.objects.count(), 0)

    def test_prevents_duplicate_google_sub_on_same_email(self):
        with patch("club.services.google_id_token.verify_oauth2_token", return_value=make_payload(sub="sub-A")):
            first = self.client.post(self.URL, {"id_token": "t1"}, format="json")
        self.assertEqual(first.status_code, status.HTTP_200_OK)

        with patch("club.services.google_id_token.verify_oauth2_token", return_value=make_payload(sub="sub-B")):
            dup = self.client.post(self.URL, {"id_token": "t2"}, format="json")
        self.assertEqual(dup.status_code, status.HTTP_409_CONFLICT)

    def test_links_matching_existing_member_profile_without_creating_duplicate(self):
        m = Member.objects.create(
            name="Existing Athlete",
            age=24,
            gender="Male",
            phone="9876543210",
            email="athlete@example.com",
            address="New Delhi",
        )
        with patch("club.services.google_id_token.verify_oauth2_token", return_value=make_payload()):
            res = self.client.post(self.URL, {"id_token": "t-member"}, format="json")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["user"]["member_id"], m.member_id)
        self.assertTrue(res.data["user"]["profile_complete"])

    def test_google_auth_endpoint_enforces_rate_limit(self):
        with patch("club.services.google_id_token.verify_oauth2_token", side_effect=ValueError("bad")):
            for _ in range(10):
                self.client.post(self.URL, {"id_token": "bad"}, format="json")
            throttled = self.client.post(self.URL, {"id_token": "bad"}, format="json")
        self.assertEqual(throttled.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

    def test_google_auth_handles_clock_skew_leeway_and_transport_error(self):
        from google.auth.exceptions import TransportError
        from jwt.exceptions import ImmatureSignatureError

        skewed_payload = make_payload(iat=int(time.time()) + 5)
        with (
            patch("club.services.google_id_token.verify_oauth2_token", side_effect=ImmatureSignatureError("iat")),
            patch("club.services._verify_google_token_with_leeway", return_value=skewed_payload),
        ):
            res = self.client.post(self.URL, {"id_token": "skewed-valid"}, format="json")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["user"]["email"], "athlete@example.com")

        with patch("club.services.google_id_token.verify_oauth2_token", side_effect=TransportError("offline")):
            net_res = self.client.post(self.URL, {"id_token": "any"}, format="json")
        self.assertEqual(net_res.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
