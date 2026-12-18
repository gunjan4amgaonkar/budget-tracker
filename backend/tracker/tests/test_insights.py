"""Tests for recurring-bill detection, alerts and goal maths. No database needed.

Run:  python manage.py test tracker      (or)      python -m unittest discover -s tracker/tests -t .
"""
import unittest
from datetime import date

from tracker.insights import (
    add_months, budget_alerts, build_alerts, detect_recurring, goal_progress, inr,
)

TODAY = date(2026, 12, 18)


def tx(day, amount, description, category=None, account="HDFC"):
    return {"date": day, "amount": float(amount), "description": description, "category": category, "account": account}


class RecurringTests(unittest.TestCase):
    def test_monthly_subscription_is_found(self):
        rows = [tx(date(2026, m, 9), 199, f"NETFLIX.COM-{m}", "Entertainment") for m in (10, 11, 12)]
        found = detect_recurring(rows, TODAY)
        self.assertEqual(len(found), 1)
        f = found[0]
        self.assertEqual(f["name"], "Netflix")
        self.assertEqual(f["amount"], 199)
        self.assertEqual(f["count"], 3)
        self.assertEqual(f["confidence"], "confirmed")
        self.assertEqual(f["next_due"], "2027-01-09")
        self.assertEqual(f["status"], "upcoming")
        self.assertEqual(f["category"], "Entertainment")

    def test_two_payments_are_only_likely(self):
        rows = [tx(date(2026, 11, 5), 6500, "UPI-HOSTEL RENT-landlord@sbi-1"), tx(date(2026, 12, 5), 6500, "UPI-HOSTEL RENT-landlord@sbi-2")]
        found = detect_recurring(rows, TODAY)
        self.assertEqual([f["confidence"] for f in found], ["likely"])
        self.assertEqual(found[0]["name"], "Hostel Rent")

    def test_two_payments_with_different_amounts_are_not_guessed(self):
        rows = [tx(date(2026, 11, 5), 1000, "UPI-AMAZON PAY-1"), tx(date(2026, 12, 5), 1120, "UPI-AMAZON PAY-2")]
        self.assertEqual(detect_recurring(rows, TODAY), [])

    def test_merchant_paid_several_times_a_month_is_a_habit(self):
        rows = []
        for m in (10, 11, 12):
            rows += [tx(date(2026, m, 4), 233, f"UPI-ZOMATO-a{m}"), tx(date(2026, m, 15), 460, f"UPI-ZOMATO-b{m}"), tx(date(2026, m, 24), 120, f"UPI-ZOMATO-c{m}")]
        self.assertEqual(detect_recurring(rows, TODAY), [])

    def test_frequent_shopping_is_not_a_bill(self):
        rows = [tx(date(2026, 12, d), 250, f"UPI-SWIGGY-swiggy@icici-{d}") for d in (2, 6, 9, 13)]
        rows += [tx(date(2026, 11, d), 250, f"UPI-SWIGGY-swiggy@icici-{d}") for d in (3, 8, 15)]
        self.assertEqual(detect_recurring(rows, TODAY), [])

    def test_varying_amounts_are_not_one_bill(self):
        rows = [tx(date(2026, 10, 7), 120, "UPI-UBER INDIA-1"), tx(date(2026, 11, 7), 900, "UPI-UBER INDIA-2"), tx(date(2026, 12, 7), 40, "UPI-UBER INDIA-3")]
        self.assertEqual(detect_recurring(rows, TODAY), [])

    def test_two_plans_of_one_merchant_stay_separate(self):
        rows = [tx(date(2026, m, 9), 199, f"NETFLIX.COM-{m}") for m in (10, 11, 12)]
        rows += [tx(date(2026, m, 20), 649, f"NETFLIX.COM-X{m}") for m in (9, 10, 11)]
        amounts = sorted(f["amount"] for f in detect_recurring(rows, TODAY))
        self.assertEqual(amounts, [199, 649])

    def test_day_of_month_must_be_steady(self):
        rows = [tx(date(2026, 10, 2), 500, "UPI-GYM FEES-1"), tx(date(2026, 11, 28), 500, "UPI-GYM FEES-2"), tx(date(2026, 12, 25), 500, "UPI-GYM FEES-3")]
        # gaps are 57 and 27 days: not monthly
        self.assertEqual(detect_recurring(rows, TODAY), [])

    def test_cancelled_bill_is_dropped(self):
        rows = [tx(date(2026, m, 9), 199, f"NETFLIX.COM-{m}") for m in (3, 4, 5)]
        self.assertEqual(detect_recurring(rows, TODAY), [])

    def test_due_soon_and_overdue(self):
        soon = [tx(date(2026, 11, 20), 299, "UPI-JIO PREPAID-1"), tx(date(2026, 10, 20), 299, "UPI-JIO PREPAID-0")]
        missed = [tx(date(2026, 10, 5), 1000, "UPI-GROWW SIP-1"), tx(date(2026, 11, 5), 1000, "UPI-GROWW SIP-2")]
        by_name = {f["name"]: f for f in detect_recurring(soon + missed, TODAY)}
        self.assertEqual(by_name["Jio Prepaid"]["status"], "due_soon")   # due Dec 20
        self.assertEqual(by_name["Jio Prepaid"]["days_until"], 2)
        self.assertEqual(by_name["Groww Sip"]["status"], "overdue")  # was due Dec 5

    def test_month_end_dates_roll_over_safely(self):
        self.assertEqual(add_months(date(2026, 1, 31), 1), date(2026, 2, 28))
        self.assertEqual(add_months(date(2026, 12, 15), 1), date(2027, 1, 15))
        self.assertEqual(add_months(date(2026, 3, 31), -1), date(2026, 2, 28))

    def test_sorted_soonest_first(self):
        rows = [tx(date(2026, m, 25), 100, f"UPI-GAS CYLINDER-{m}") for m in (10, 11)]
        rows += [tx(date(2026, m, 19), 300, f"UPI-WIFI BROADBAND-{m}") for m in (10, 11)]
        names = [f["name"] for f in detect_recurring(rows, TODAY)]
        self.assertEqual(names, ["Wifi Broadband", "Gas"])


class AlertTests(unittest.TestCase):
    def test_levels(self):
        budgets = [
            {"category": "Food", "limit": 5000, "spent": 5750},
            {"category": "Shopping", "limit": 2000, "spent": 1700},
            {"category": "Transport", "limit": 1000, "spent": 100},
        ]
        alerts = budget_alerts(budgets, date(2026, 12, 18))
        self.assertEqual([(a["category"], a["level"]) for a in alerts], [("Food", "over"), ("Shopping", "warn")])
        self.assertIn("₹5,750", alerts[0]["detail"])

    def test_pace_alert_only_after_first_week(self):
        budgets = [{"category": "Food", "limit": 3000, "spent": 2000}]
        self.assertEqual(budget_alerts(budgets, date(2026, 12, 5)), [])
        late = budget_alerts(budgets, date(2026, 12, 14))
        self.assertEqual([a["level"] for a in late], ["pace"])

    def test_zero_limit_is_ignored(self):
        self.assertEqual(budget_alerts([{"category": "X", "limit": 0, "spent": 10}], TODAY), [])

    def test_combined_order_and_bills(self):
        recurring = [
            {"name": "Jio", "status": "due_soon", "days_until": 1, "amount": 299, "next_due": "2026-12-19", "last_date": "2026-11-19"},
            {"name": "Groww", "status": "overdue", "days_until": -13, "amount": 1000, "next_due": "2026-12-05", "last_date": "2026-11-05"},
            {"name": "Rent", "status": "due_soon", "days_until": 6, "amount": 6500, "next_due": "2026-12-24", "last_date": "2026-11-24"},
        ]
        budgets = [{"category": "Food", "limit": 1000, "spent": 1200}, {"category": "Shopping", "limit": 1000, "spent": 850}]
        levels = [a["level"] for a in build_alerts(budgets, recurring, TODAY)]
        self.assertEqual(levels, ["over", "overdue", "due", "warn"])  # rent is 6 days away: no alert yet


class MoneyAndGoalTests(unittest.TestCase):
    def test_indian_grouping(self):
        self.assertEqual(inr(0), "₹0")
        self.assertEqual(inr(999), "₹999")
        self.assertEqual(inr(1000), "₹1,000")
        self.assertEqual(inr(123456), "₹1,23,456")
        self.assertEqual(inr(12345678), "₹1,23,45,678")
        self.assertEqual(inr(-2500.4), "-₹2,500")

    def test_goal_with_deadline(self):
        g = goal_progress(60000, 18500, date(2027, 8, 18), TODAY)
        self.assertEqual(g["percent"], 31)
        self.assertEqual(g["remaining"], 41500)
        self.assertEqual(g["monthly_needed"], 41500 // 8 + 1)  # 8 months, rounded up
        self.assertFalse(g["done"])

    def test_goal_done_and_overdue(self):
        self.assertTrue(goal_progress(1000, 1500, None, TODAY)["done"])
        self.assertEqual(goal_progress(1000, 1500, None, TODAY)["percent"], 100)
        late = goal_progress(1000, 200, date(2026, 11, 1), TODAY)
        self.assertTrue(late["overdue"])
        self.assertIsNone(late["monthly_needed"])

    def test_goal_without_deadline(self):
        g = goal_progress(5000, 0, None, TODAY)
        self.assertIsNone(g["monthly_needed"])
        self.assertIsNone(g["days_left"])


if __name__ == "__main__":
    unittest.main()
