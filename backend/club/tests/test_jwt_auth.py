from datetime import timedelta
import time
from unittest.mock import patch

from django.core.cache import cache
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import AccessToken

from .test_google_auth import TEST_CLIENT_ID, make_payload


@override_settings(GOOGLE_CLIENT_ID=TEST_CLIENT_ID, ADMIN_EMAIL="admin@sportclub.com")
class JwtLifecycleTests(APITestCase):
    def setUp(self):
        cache.clear()

    def _login_google(self, **overrides):
        payload = make_payload(**overrides)
        with patch("club.services.google_id_token.verify_oauth2_token", return_value=payload):
            return self.client.post("/api/auth/google/", {"id_token": "ok"}, format="json")

    def test_unauthenticated_me_fails(self):
        res = self.client.get("/api/auth/me/")
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_access_token_grants_me_and_verifies(self):
        login_res = self._login_google()
        access = login_res.data["access"]

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        me_res = self.client.get("/api/auth/me/")
        self.assertEqual(me_res.status_code, status.HTTP_200_OK)
        self.assertEqual(me_res.data["user"]["email"], "athlete@example.com")

        verify_res = self.client.post("/api/auth/token/verify/", {"token": access}, format="json")
        self.assertEqual(verify_res.status_code, status.HTTP_200_OK)
        self.assertTrue(verify_res.data["valid"])

    def test_refresh_token_rotation_and_logout_blacklisting(self):
        login_res = self._login_google()
        old_refresh = login_res.cookies["scms_refresh_token"].value

        # Refresh rotates token and issues new access token
        refresh_res = self.client.post("/api/auth/token/refresh/", {}, format="json")
        self.assertEqual(refresh_res.status_code, status.HTTP_200_OK)
        new_access = refresh_res.data["access"]
        new_refresh = refresh_res.cookies["scms_refresh_token"].value
        self.assertNotEqual(old_refresh, new_refresh)

        # Old blacklisted refresh token is rejected
        self.client.cookies.clear()
        reuse_res = self.client.post("/api/auth/token/refresh/", {"refresh": old_refresh}, format="json")
        self.assertEqual(reuse_res.status_code, status.HTTP_401_UNAUTHORIZED)

        # Logout invalidates active refresh token
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {new_access}")
        logout_res = self.client.post("/api/auth/logout/", {"refresh": new_refresh}, format="json")
        self.assertEqual(logout_res.status_code, status.HTTP_200_OK)

        after_logout = self.client.post("/api/auth/token/refresh/", {"refresh": new_refresh}, format="json")
        self.assertEqual(after_logout.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_expired_access_token_is_rejected(self):
        login_res = self._login_google()
        token = AccessToken(login_res.data["access"])
        token.set_exp(from_time=token.current_time - timedelta(days=1), lifetime=timedelta(minutes=1))

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {str(token)}")
        res = self.client.get("/api/auth/me/")
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_invalid_refresh_token_returns_401(self):
        res = self.client.post("/api/auth/token/refresh/", {"refresh": "not-a-valid-jwt"}, format="json")
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_logout_blacklists_and_clears_cookie_even_without_valid_access_token(self):
        login_res = self._login_google()
        refresh_cookie = login_res.cookies["scms_refresh_token"].value

        # Simulate expired or missing access token when logging out
        self.client.credentials(HTTP_AUTHORIZATION="Bearer invalid-or-expired-token")
        logout_res = self.client.post("/api/auth/logout/", {}, format="json")
        self.assertEqual(logout_res.status_code, status.HTTP_200_OK)
        self.assertEqual(logout_res.cookies["scms_refresh_token"].value, "")

        # Refresh token from cookie must now be blacklisted
        self.client.credentials()
        reuse_res = self.client.post("/api/auth/token/refresh/", {"refresh": refresh_cookie}, format="json")
        self.assertEqual(reuse_res.status_code, status.HTTP_401_UNAUTHORIZED)
