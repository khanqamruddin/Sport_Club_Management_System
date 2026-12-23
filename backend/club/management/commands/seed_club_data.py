from datetime import date, time
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction

from club.models import (
    Attendance,
    Coach,
    Equipment,
    Facility,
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


class Command(BaseCommand):
    help = "Idempotently seed initial Apex Athletics club records into all 14 MySQL tables."

    @transaction.atomic
    def handle(self, *args, **options):
        # 1. Sports
        sports_spec = [
            ("Tennis", "Racket", Decimal("2500.00"), 60, "Singles and doubles hard-court coaching", "Outdoor"),
            ("Swimming", "Aquatics", Decimal("2200.00"), 45, "Freestyle, butterfly, and endurance lap training", "Indoor"),
            ("Basketball", "Team", Decimal("1800.00"), 90, "Full-court drills, shooting, and tactical play", "Indoor"),
            ("Football", "Team", Decimal("2000.00"), 90, "5v5 and 11v11 turf conditioning and match play", "Outdoor"),
            ("Badminton", "Racket", Decimal("1900.00"), 60, "Footwork, smash mechanics, and match practice", "Indoor"),
        ]
        sports = {}
        for name, stype, fees, duration, desc, cat in sports_spec:
            sp, _ = Sport.objects.get_or_create(
                sport_name=name,
                defaults={
                    "sport_type": stype,
                    "fees": fees,
                    "duration": duration,
                    "description": desc,
                    "category": cat,
                },
            )
            sports[name] = sp

        # 2. Staff
        staff_spec = [
            ("Qamruddin Khan", "Male", "9811001100", "admin@sportclub.com", "Administration", Decimal("65000.00")),
            ("Neha Kulkarni", "Female", "9811001102", "neha.k@sportclub.com", "Front Desk Manager", Decimal("32000.00")),
            ("Imran Sheikh", "Male", "9811001103", "imran.s@sportclub.com", "Facility Supervisor", Decimal("28000.00")),
        ]
        for name, gender, phone, email, role, salary in staff_spec:
            if not Staff.objects.filter(phone=phone).exists() and not Staff.objects.filter(email=email).exists():
                Staff.objects.create(name=name, gender=gender, phone=phone, email=email, role=role, salary=salary)

        # 3. Coaches
        coaches_spec = [
            ("Kabir Mehta", 36, "Male", "9822001101", "Tennis", 11),
            ("Ananya Iyer", 31, "Female", "9822001102", "Swimming", 8),
            ("Marcus D'Souza", 39, "Male", "9822001103", "Basketball", 14),
            ("Farhan Ali", 34, "Male", "9822001104", "Football", 9),
        ]
        coaches = {}
        for name, age, gender, phone, sport_name, exp in coaches_spec:
            c, _ = Coach.objects.get_or_create(
                phone=phone,
                defaults={
                    "name": name,
                    "age": age,
                    "gender": gender,
                    "sport": sports[sport_name],
                    "experience": exp,
                },
            )
            coaches[name] = c

        # 4. Members (preserve any existing member rows safely)
        members_spec = [
            ("Aarav Sharma", 24, "Male", "9876543215", "aarav.sharma@example.com", "14 Green Park, New Delhi"),
            ("Priya Nair", 21, "Female", "9876543211", "priya.nair@example.com", "22 Marine Drive, Kochi"),
            ("Rohan Verma", 27, "Male", "9876543212", "rohan.verma@example.com", "88 Civil Lines, Jaipur"),
            ("Sara Khan", 19, "Female", "9876543213", "sara.khan@example.com", "7 Bandra West, Mumbai"),
            ("Vikram Patel", 29, "Male", "9876543214", "vikram.patel@example.com", "45 Navrangpura, Ahmedabad"),
        ]
        members = {}
        for name, age, gender, phone, email, address in members_spec:
            existing = Member.objects.filter(email=email).first() or Member.objects.filter(phone=phone).first()
            if not existing:
                existing = Member.objects.create(
                    name=name, age=age, gender=gender, phone=phone, email=email, address=address
                )
            members[email] = existing

        # 5. Membership Plans
        plans_spec = [
            ("Monthly Starter", 30, Decimal("2000.00"), date(2026, 1, 1), date(2026, 12, 31), "Active"),
            ("Quarterly Athlete", 90, Decimal("5400.00"), date(2026, 1, 1), date(2026, 12, 31), "Active"),
            ("Annual Pro", 365, Decimal("18000.00"), date(2026, 1, 1), date(2027, 12, 31), "Active"),
        ]
        plans = {}
        for pname, dur, fees, sdate, edate, st in plans_spec:
            p, _ = Membership.objects.get_or_create(
                plan_name=pname,
                defaults={"duration": dur, "fees": fees, "start_date": sdate, "end_date": edate, "status": st},
            )
            plans[pname] = p

        # 6. Member Memberships
        mm_spec = [
            ("aarav.sharma@example.com", "Annual Pro", date(2026, 2, 1), date(2027, 2, 1), Decimal("18000.00"), "Active"),
            ("priya.nair@example.com", "Quarterly Athlete", date(2026, 10, 15), date(2027, 1, 13), Decimal("5400.00"), "Active"),
            ("rohan.verma@example.com", "Annual Pro", date(2026, 3, 10), date(2027, 3, 10), Decimal("18000.00"), "Active"),
            ("sara.khan@example.com", "Monthly Starter", date(2026, 11, 15), date(2026, 12, 15), Decimal("2000.00"), "Pending"),
        ]
        for memail, pname, jdate, edate, amt, st in mm_spec:
            MemberMembership.objects.get_or_create(
                member=members[memail],
                membership=plans[pname],
                joining_date=jdate,
                defaults={"expiry_date": edate, "amount": amt, "status": st},
            )

        # 7. Payments
        pay_spec = [
            ("aarav.sharma@example.com", Decimal("18000.00"), date(2026, 2, 1), "UPI", "Paid", "RCPT-2026-001"),
            ("priya.nair@example.com", Decimal("5400.00"), date(2026, 10, 15), "Card", "Paid", "RCPT-2026-002"),
            ("rohan.verma@example.com", Decimal("18000.00"), date(2026, 3, 10), "NetBanking", "Paid", "RCPT-2026-003"),
            ("sara.khan@example.com", Decimal("2000.00"), date(2026, 12, 8), "Cash", "Pending", "RCPT-2026-004"),
        ]
        for memail, amt, pdate, mode, pst, rno in pay_spec:
            Payment.objects.get_or_create(
                receipt_no=rno,
                defaults={
                    "member": members[memail],
                    "amount": amt,
                    "payment_date": pdate,
                    "payment_mode": mode,
                    "payment_status": pst,
                },
            )

        # 8. Facilities
        fac_spec = [
            ("Center Tennis Court A", "East Wing Complex", 4, "Tennis", time(6, 0), time(22, 0)),
            ("Olympic Aquatic Pool", "Aquatics Block", 24, "Swimming", time(5, 30), time(21, 0)),
            ("Indoor Basketball Arena", "Main Pavilion", 30, "Basketball", time(7, 0), time(22, 0)),
            ("North Turf Ground", "North Field", 44, "Football", time(6, 0), time(21, 30)),
        ]
        facilities = {}
        for fname, loc, cap, sname, ot, ct in fac_spec:
            f, _ = Facility.objects.get_or_create(
                facility_name=fname,
                defaults={"location": loc, "capacity": cap, "sport": sports[sname], "opening_time": ot, "closing_time": ct},
            )
            facilities[fname] = f

        # 9. Equipment
        eq_spec = [
            ("Pro Carbon Tennis Rackets", "Tennis", 24, Decimal("6500.00"), "Good", date(2026, 1, 20)),
            ("Kickboards & Pull Buoys", "Swimming", 40, Decimal("950.00"), "Excellent", date(2026, 3, 5)),
            ("Match Basketballs (Size 7)", "Basketball", 30, Decimal("2200.00"), "Good", date(2026, 4, 12)),
            ("FIFA Match Footballs & Cones", "Football", 28, Decimal("1800.00"), "Good", date(2026, 5, 18)),
        ]
        for ename, sname, qty, price, cond, pdate in eq_spec:
            Equipment.objects.get_or_create(
                equipment_name=ename,
                sport=sports[sname],
                defaults={"quantity": qty, "price": price, "equipment_condition": cond, "purchase_date": pdate},
            )

        # 10. Training Sessions
        ts_spec = [
            ("Tennis", "Kabir Mehta", "Center Tennis Court A", date(2026, 12, 11), time(17, 0), 60),
            ("Swimming", "Ananya Iyer", "Olympic Aquatic Pool", date(2026, 12, 11), time(18, 30), 45),
            ("Basketball", "Marcus D'Souza", "Indoor Basketball Arena", date(2026, 12, 12), time(19, 0), 90),
            ("Football", "Farhan Ali", "North Turf Ground", date(2026, 12, 13), time(7, 0), 90),
        ]
        sessions = {}
        for sname, cname, fname, sdate, stime, dur in ts_spec:
            ts, _ = TrainingSession.objects.get_or_create(
                sport=sports[sname],
                coach=coaches[cname],
                facility=facilities[fname],
                session_date=sdate,
                session_time=stime,
                defaults={"duration": dur},
            )
            sessions[sname] = ts

        # 11. Session Enrollments
        se_spec = [
            ("aarav.sharma@example.com", "Tennis", date(2026, 12, 1), "Enrolled", Decimal("2500.00"), "Paid"),
            ("priya.nair@example.com", "Swimming", date(2026, 12, 2), "Enrolled", Decimal("2200.00"), "Paid"),
            ("rohan.verma@example.com", "Basketball", date(2026, 12, 4), "Enrolled", Decimal("1800.00"), "Pending"),
            ("vikram.patel@example.com", "Football", date(2026, 12, 5), "Enrolled", Decimal("2000.00"), "Paid"),
        ]
        for memail, sname, edate, st, fee, pst in se_spec:
            SessionEnrollment.objects.get_or_create(
                member=members[memail],
                session=sessions[sname],
                defaults={"enrollment_date": edate, "status": st, "fee": fee, "payment_status": pst},
            )

        # 12. Attendance
        att_spec = [
            ("aarav.sharma@example.com", "Tennis", date(2026, 12, 10), "Present", time(16, 54), "Completed serve & volley drills"),
            ("priya.nair@example.com", "Swimming", date(2026, 12, 10), "Present", time(18, 22), "200m freestyle pace target met"),
            ("rohan.verma@example.com", "Basketball", date(2026, 12, 9), "Late", time(19, 15), "Arrived 15 mins after warm-up"),
        ]
        for memail, sname, adate, st, ctime, remarks in att_spec:
            Attendance.objects.get_or_create(
                member=members[memail],
                session=sessions[sname],
                attendance_date=adate,
                defaults={"status": st, "check_in_time": ctime, "remarks": remarks},
            )

        # 13. Tournaments
        tourn_spec = [
            ("Winter Open Tennis Championship", "Tennis", "Center Tennis Court A", date(2026, 12, 18), date(2026, 12, 20), Decimal("1200.00")),
            ("Inter-Club 5v5 Futsal Cup", "Football", "North Turf Ground", date(2026, 12, 22), date(2026, 12, 23), Decimal("3500.00")),
            ("Junior Aquatic Time Trials", "Swimming", "Olympic Aquatic Pool", date(2026, 12, 28), date(2026, 12, 28), Decimal("800.00")),
        ]
        tourneys = {}
        for tname, sname, venue, sdate, edate, fee in tourn_spec:
            tr, _ = Tournament.objects.get_or_create(
                tournament_name=tname,
                defaults={"sport": sports[sname], "venue": venue, "start_date": sdate, "end_date": edate, "entry_fee": fee},
            )
            tourneys[tname] = tr

        # 14. Tournament Registrations
        tr_spec = [
            ("aarav.sharma@example.com", "Winter Open Tennis Championship", date(2026, 12, 6), "Ace Strikers", "Paid", "Qualified"),
            ("vikram.patel@example.com", "Inter-Club 5v5 Futsal Cup", date(2026, 12, 7), "North Turf XI", "Paid", "Pending"),
            ("priya.nair@example.com", "Junior Aquatic Time Trials", date(2026, 12, 8), "Aqua Sharks", "Pending", "Scheduled"),
        ]
        for memail, tname, rdate, team, pst, res in tr_spec:
            TournamentRegistration.objects.get_or_create(
                member=members[memail],
                tournament=tourneys[tname],
                defaults={"registration_date": rdate, "team_name": team, "payment_status": pst, "result": res},
            )

        self.stdout.write(
            self.style.SUCCESS(
                f"Seeded apex_athletics_db cleanly: "
                f"{Member.objects.count()} Members, {Staff.objects.count()} Staff, "
                f"{Sport.objects.count()} Sports, {Coach.objects.count()} Coaches, "
                f"{Membership.objects.count()} Plans, {Facility.objects.count()} Facilities, "
                f"{Equipment.objects.count()} Equipment, {TrainingSession.objects.count()} Sessions, "
                f"{Payment.objects.count()} Payments, {Tournament.objects.count()} Tournaments."
            )
        )
