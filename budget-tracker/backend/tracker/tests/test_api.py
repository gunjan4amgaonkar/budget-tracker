"""End-to-end API tests. Run with:  python manage.py test tracker"""
import unittest
from pathlib import Path

try:
    import rest_framework  # noqa: F401
except ImportError:  # lets `unittest discover` skip this file when Django isn't installed
    raise unittest.SkipTest("Django REST framework is not installed")

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from rest_framework.test import APIClient

SAMPLES = Path(__file__).resolve().parents[3] / "samples"


class ApiFlowTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        r = self.client.post("/api/auth/register/", {"username": "tester", "password": "Str0ng-pass-123"}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + r.data["access"])
        self.sbi = self.client.post("/api/accounts/", {"name": "SBI", "kind": "bank"}, format="json").json()["id"]
        self.hdfc = self.client.post("/api/accounts/", {"name": "HDFC", "kind": "bank"}, format="json").json()["id"]

    def upload(self, filename, account, password=None):
        payload = {"file": SimpleUploadedFile(filename, (SAMPLES / filename).read_bytes()), "account": account}
        if password:
            payload["password"] = password
        return self.client.post("/api/import/", payload, format="multipart")

    def test_requires_login(self):
        self.assertEqual(APIClient().get("/api/transactions/").status_code, 401)

    def test_new_user_gets_default_categories_and_cash_account(self):
        names = {c["name"] for c in self.client.get("/api/categories/").json()}
        self.assertIn("Food & Dining", names)
        self.assertIn("Cash", {a["name"] for a in self.client.get("/api/accounts/").json()})

    def test_import_and_reimport_skips_duplicates(self):
        first = self.upload("sbi_style.csv", self.sbi)
        self.assertEqual(first.status_code, 201, first.content)
        self.assertEqual(first.data["imported"], 32)
        again = self.upload("sbi_style.csv", self.sbi)
        self.assertEqual(again.data["imported"], 0)
        self.assertEqual(again.data["duplicates"], 32)

    def test_same_statement_in_table_pdf_matches_csv_rows(self):
        self.assertEqual(self.upload("bank_statement_table.pdf", self.sbi).data["imported"], 32)

    def test_wrong_pdf_password_is_reported(self):
        r = self.upload("bank_statement_protected.pdf", self.sbi)
        self.assertEqual(r.status_code, 400)
        self.assertEqual(r.data["code"], "password")
        self.assertEqual(self.upload("bank_statement_protected.pdf", self.sbi, "test1234").status_code, 201)

    def test_transfer_between_own_accounts_is_not_spending(self):
        self.upload("sbi_style.csv", self.sbi)
        second = self.upload("hdfc_style.csv", self.hdfc)
        self.assertEqual(second.data["transfers_marked"], 1)
        s = self.client.get("/api/summary/", {"month": "2026-12"}).json()
        self.assertEqual(s["transfers_out"], 5000.0)
        self.assertEqual(s["transfers_in"], 5000.0)
        names = {a["name"]: a for a in s["by_account"]}
        self.assertGreater(names["SBI"]["spent"], 0)
        self.assertEqual(len(self.client.get("/api/transactions/", {"type": "transfer"}).json()["results"]), 2)

    def test_changing_category_teaches_similar_transactions(self):
        self.upload("sbi_style.csv", self.sbi)
        cats = {c["name"]: c["id"] for c in self.client.get("/api/categories/").json()}
        swiggy = self.client.get("/api/transactions/", {"search": "SWIGGY"}).json()["results"]
        if not swiggy:
            self.skipTest("no SWIGGY rows in this sample")
        r = self.client.patch(f"/api/transactions/{swiggy[0]['id']}/",
                              {"category": cats["Entertainment"], "apply_to_similar": True}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["applied_count"], len(swiggy) - 1)

    def test_manual_cash_expense_and_budget_status(self):
        cash = next(a["id"] for a in self.client.get("/api/accounts/").json() if a["name"] == "Cash")
        r = self.client.post("/api/transactions/", {"account": cash, "date": "2026-12-05", "description": "Swiggy lunch",
                                                    "amount": "250.00", "type": "expense"}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(r.data["category_name"], "Food & Dining")
        food = r.data["category"]
        self.client.post("/api/budgets/", {"category": food, "monthly_limit": "1000"}, format="json")
        status = self.client.get("/api/budgets/status/", {"month": "2026-12"}).json()["budgets"][0]
        self.assertEqual(status["spent"], 250.0)
        self.assertEqual(status["percent"], 25.0)

    def test_users_cannot_see_each_others_data(self):
        self.upload("sbi_style.csv", self.sbi)
        other = APIClient()
        r = other.post("/api/auth/register/", {"username": "other", "password": "An0ther-pass-456"}, format="json")
        other.credentials(HTTP_AUTHORIZATION="Bearer " + r.data["access"])
        self.assertEqual(other.get("/api/transactions/").json()["count"], 0)

    def test_bulk_endpoint_for_sms_client(self):
        cash = next(a["id"] for a in self.client.get("/api/accounts/").json() if a["name"] == "Cash")
        body = {"account": cash, "transactions": [
            {"date": "2026-12-01", "description": "UPI-ZOMATO", "amount": 349, "direction": "debit"}]}
        r = self.client.post("/api/transactions/bulk/", body, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(r.data["imported"], 1)
        self.assertEqual(self.client.post("/api/transactions/bulk/", body, format="json").data["imported"], 0)
