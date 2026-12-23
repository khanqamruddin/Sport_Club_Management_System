from datetime import date, time
from decimal import Decimal
from unittest.mock import patch

from django.core.cache import cache
from django.db import OperationalError
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from club.models import (
    Attendance,
    Coach,
    Facility,
    Member,
    MemberMembership,
    Membership,
    Payment,
    SessionEnrollment,
    Sport,
    TrainingSession,
)
from .test_google_auth import TEST_CLIENT_ID, make_payload


@override_settings(GOOGLE_CLIENT_ID=TEST_CLIENT_ID, ADMIN_EMAIL="admin@sportclub.com")
class DatabaseAndAuthorizationTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.sport = Sport.objects.create(
            sport_name="Tennis",
            sport_type="Racket",
            fees=Decimal("2500.00"),
            duration=60,
            category="Outdoor",
        )
        self.coach = Coach.objects.create(
            name="Kabir Mehta",
            age=36,
            gender="Male",
            phone="9822001101",
            sport=self.sport,
            experience=11,
        )
        self.facility = Facility.objects.create(
            facility_name="Center Tennis Court A",
            location="East Wing",
            capacity=4,
            sport=self.sport,
            opening_time=time(6, 0),
            closing_time=time(22, 0),
        )
        self.plan = Membership.objects.create(plan_name="Monthly Starter", duration=30, fees=Decimal("2000.00"))

        self.member_a = Member.objects.create(
            name="Member Alpha",
            age=24,
            gender="Male",
            phone="9876543210",
            email="alpha@example.com",
            address="Address A",
        )
        self.member_b = Member.objects.create(
            name="Member Beta",
            age=22,
            gender="Female",
            phone="9876543211",
            email="beta@example.com",
            address="Address B",
        )
        self.payment_b = Payment.objects.create(
            member=self.member_b,
            amount=Decimal("2000.00"),
            payment_date=date(2026, 12, 1),
            payment_mode="UPI",
            payment_status="Paid",
            receipt_no="REC-BETA-001",
        )

    def _auth_as(self, email: str, sub: str):
        payload = make_payload(email=email, sub=sub)
        with patch("club.services.google_id_token.verify_oauth2_token", return_value=payload):
            res = self.client.post("/api/auth/google/", {"id_token": "tok"}, format="json")
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
        return res.data["access"]

    def test_health_and_database_health_security(self):
        health = self.client.get("/api/health/")
        self.assertEqual(health.status_code, status.HTTP_200_OK)

        anon_db = self.client.get("/api/health/database/")
        self.assertEqual(anon_db.status_code, status.HTTP_401_UNAUTHORIZED)

        self._auth_as("alpha@example.com", "sub-alpha")
        non_admin_db = self.client.get("/api/health/database/")
        self.assertEqual(non_admin_db.status_code, status.HTTP_403_FORBIDDEN)

        self._auth_as("admin@sportclub.com", "sub-admin")
        admin_db = self.client.get("/api/health/database/")
        self.assertEqual(admin_db.status_code, status.HTTP_200_OK)
        self.assertTrue(admin_db.data["connected"])

        with patch("club.views.connection.cursor", side_effect=OperationalError("DB down")):
            down_db = self.client.get("/api/health/database/")
        self.assertEqual(down_db.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
        self.assertFalse(down_db.data["connected"])

    def test_idor_protection_prevents_member_accessing_another_members_records(self):
        self._auth_as("alpha@example.com", "sub-alpha")

        # Member A cannot access admin dashboard or admin tables
        self.assertEqual(self.client.get("/api/dashboard/").status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get("/api/tables/Member/").status_code, status.HTTP_403_FORBIDDEN)

        # Member A sees only own Member record in /api/v1/members/
        list_res = self.client.get("/api/v1/members/")
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(list_res.data["results"]), 1)
        self.assertEqual(list_res.data["results"][0]["member_id"], self.member_a.member_id)

        # IDOR attempts on Member B and Payment B are blocked (404 from scoped queryset)
        self.assertEqual(
            self.client.get(f"/api/v1/members/{self.member_b.member_id}/").status_code,
            status.HTTP_404_NOT_FOUND,
        )
        self.assertEqual(
            self.client.get(f"/api/v1/members/{self.member_b.member_id}/profile/").status_code,
            status.HTTP_404_NOT_FOUND,
        )
        self.assertEqual(
            self.client.get(f"/api/v1/payments/{self.payment_b.payment_id}/receipt/").status_code,
            status.HTTP_404_NOT_FOUND,
        )

        # Member cannot forge a Paid payment
        forge_res = self.client.post(
            "/api/v1/payments/",
            {
                "member_id": self.member_a.member_id,
                "amount": "2000.00",
                "payment_date": "2026-12-10",
                "payment_mode": "UPI",
                "payment_status": "Paid",
                "receipt_no": "FAKE-001",
            },
            format="json",
        )
        self.assertEqual(forge_res.status_code, status.HTTP_403_FORBIDDEN)

    def test_new_google_user_can_create_own_member_profile_once(self):
        self._auth_as("newcomer@example.com", "sub-newcomer")
        create_res = self.client.post(
            "/api/auth/me/profile/",
            {
                "name": "New Athlete",
                "age": 20,
                "gender": "Female",
                "phone": "9988776655",
                "address": "Sector 18, New Delhi",
            },
            format="json",
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        self.assertTrue(create_res.data["user"]["profile_complete"])

        dup_res = self.client.post(
            "/api/auth/me/profile/",
            {"name": "Dup", "age": 20, "gender": "Female", "phone": "9988776659", "address": "X"},
            format="json",
        )
        self.assertEqual(dup_res.status_code, status.HTTP_409_CONFLICT)

    def test_admin_crud_fk_protect_business_rules_and_roll_call(self):
        self._auth_as("admin@sportclub.com", "sub-admin")

        # Foreign-key PROTECT returns 409 Conflict
        del_sport = self.client.delete(f"/api/tables/Sport/{self.sport.sport_id}/")
        self.assertEqual(del_sport.status_code, status.HTTP_409_CONFLICT)

        # Training session creation & schedule conflict check
        s_res = self.client.post(
            "/api/tables/Training_Session/",
            {
                "sport_id": self.sport.sport_id,
                "coach_id": self.coach.coach_id,
                "facility_id": self.facility.facility_id,
                "session_date": "2026-12-20",
                "session_time": "17:00:00",
                "duration": 60,
            },
            format="json",
        )
        self.assertEqual(s_res.status_code, status.HTTP_201_CREATED)
        session_id = s_res.data["record"]["session_id"]

        overlap_res = self.client.post(
            "/api/tables/Training_Session/",
            {
                "sport_id": self.sport.sport_id,
                "coach_id": self.coach.coach_id,
                "facility_id": self.facility.facility_id,
                "session_date": "2026-12-20",
                "session_time": "17:30:00",
                "duration": 60,
            },
            format="json",
        )
        self.assertEqual(overlap_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Dashboard schema includes complete field definitions for every table
        dash_res = self.client.get("/api/dashboard/")
        self.assertEqual(dash_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(dash_res.data["schema"]), 14)
        for table_name, table_def in dash_res.data["schema"].items():
            self.assertIn("fields", table_def, f"Missing fields in schema for {table_name}")
            self.assertGreater(len(table_def["fields"]), 0, f"Empty fields in schema for {table_name}")

        # Payment Paid syncs pending MemberMembership
        sub = MemberMembership.objects.create(
            member=self.member_a,
            membership=self.plan,
            joining_date=date(2026, 12, 1),
            expiry_date=date(2026, 12, 31),
            amount=Decimal("2000.00"),
            status="Pending",
        )
        pay_res = self.client.post(
            "/api/tables/Payment/",
            {
                "member_id": self.member_a.member_id,
                "amount": "2000.00",
                "payment_date": "2026-12-01",
                "payment_mode": "Card",
                "payment_status": "Paid",
                "receipt_no": "REC-ALPHA-001",
            },
            format="json",
        )
        self.assertEqual(pay_res.status_code, status.HTTP_201_CREATED)
        sub.refresh_from_db()
        self.assertEqual(sub.status, "Active")

        # Bulk Roll Call upsert
        SessionEnrollment.objects.create(
            member=self.member_a,
            session_id=session_id,
            enrollment_date=date(2026, 12, 1),
            status="Enrolled",
            fee=Decimal("500.00"),
            payment_status="Paid",
        )
        rc_res = self.client.post(
            "/api/attendance/roll-call/",
            {
                "session_id": session_id,
                "attendance_date": "2026-12-20",
                "entries": [
                    {"member_id": self.member_a.member_id, "status": "Present", "check_in_time": "17:02:00"},
                ],
            },
            format="json",
        )
        self.assertEqual(rc_res.status_code, status.HTTP_200_OK)
        self.assertEqual(Attendance.objects.filter(session_id=session_id, member=self.member_a).count(), 1)

    def test_member_signup_login_and_isolated_personal_dashboard(self):
        # 0. Reject signup if entered email does NOT already exist in Member table
        unregistered_res = self.client.post(
            "/api/auth/member/signup/",
            {
                "email": "stranger.notmember@example.com",
                "password": "StrongMemberPass99!",
            },
            format="json",
        )
        self.assertEqual(unregistered_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(Member.objects.filter(email__iexact="stranger.notmember@example.com").exists())

        # 1. Admin creates Zoya in Member table first, then she activates via signup
        zoya_member = Member.objects.create(
            name="Zoya Siddiqui",
            age=23,
            gender="Female",
            phone="9988112233",
            email="zoya.member@example.com",
            address="24 Connaught Place, New Delhi",
        )
        signup_res = self.client.post(
            "/api/auth/member/signup/",
            {
                "email": "zoya.member@example.com",
                "password": "StrongMemberPass99!",
            },
            format="json",
        )
        self.assertEqual(signup_res.status_code, status.HTTP_201_CREATED)
        self.assertFalse(signup_res.data["user"]["is_admin"])
        self.assertEqual(signup_res.data["user"]["role"], "Member")
        zoya_id = signup_res.data["user"]["member_id"]
        self.assertEqual(zoya_id, zoya_member.member_id)

        # Duplicate activation for the same email is blocked cleanly
        dup_signup = self.client.post(
            "/api/auth/member/signup/",
            {
                "email": "zoya.member@example.com",
                "password": "StrongMemberPass99!",
            },
            format="json",
        )
        self.assertEqual(dup_signup.status_code, status.HTTP_409_CONFLICT)

        # Create a payment specifically for Zoya so we verify strict isolation from Member Beta's payment
        Payment.objects.create(
            member_id=zoya_id,
            amount=Decimal("2500.00"),
            payment_date=date(2026, 12, 12),
            payment_mode="UPI",
            payment_status="Paid",
            receipt_no="REC-ZOYA-001",
        )

        # 2. Member login via unified /api/login/ works and isolates member role
        self.client.credentials()
        login_res = self.client.post(
            "/api/login/",
            {"email": "zoya.member@example.com", "password": "StrongMemberPass99!"},
            format="json",
        )
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)
        self.assertFalse(login_res.data["user"]["is_admin"])
        self.assertEqual(login_res.data["user"]["member_id"], zoya_id)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login_res.data['access']}")

        # 3. Personal dashboard returns ONLY Zoya's records (never Member A/B)
        my_dash = self.client.get("/api/v1/my/dashboard/")
        self.assertEqual(my_dash.status_code, status.HTTP_200_OK)
        self.assertEqual(my_dash.data["member"]["member_id"], zoya_id)
        self.assertEqual(my_dash.data["member"]["email"], "zoya.member@example.com")
        self.assertEqual(len(my_dash.data["payments"]), 1)
        self.assertEqual(my_dash.data["payments"][0]["receipt_no"], "REC-ZOYA-001")
        self.assertEqual(my_dash.data["summary"]["totalPaid"], 2500.0)

        # Cannot access Admin dashboard or other members' records
        self.assertEqual(self.client.get("/api/dashboard/").status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get(f"/api/v1/members/{self.member_b.member_id}/").status_code, status.HTTP_404_NOT_FOUND)

        # 4. Self-update profile works on own record only and preserves email
        patch_res = self.client.patch(
            "/api/auth/me/profile/",
            {"address": "99 Club Road, New Delhi", "email": "hacked@example.com"},
            format="json",
        )
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_res.data["member"]["address"], "99 Club Road, New Delhi")
        self.assertEqual(patch_res.data["member"]["email"], "zoya.member@example.com")
