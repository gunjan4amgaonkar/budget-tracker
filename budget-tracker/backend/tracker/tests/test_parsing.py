"""Tests for the statement parser, categorizer and transfer matching. None of these need a database.

Run:  python manage.py test tracker      (or)      python -m unittest discover -s tracker/tests -t .
"""
import json
import unittest
from datetime import date
from decimal import Decimal
from pathlib import Path

from tracker.categorizer import categorize, merchant_key
from tracker.parsing import StatementError, parse_amount, parse_date, parse_statement
from tracker.transfers import match_transfers

SAMPLES = Path(__file__).resolve().parents[3] / "samples"
EXPECTED = json.loads((SAMPLES / "expected.json").read_text())


def totals(rows):
    debit = sum((r.amount for r in rows if r.direction == "debit"), Decimal("0"))
    credit = sum((r.amount for r in rows if r.direction == "credit"), Decimal("0"))
    return debit, credit


class SampleStatementTests(unittest.TestCase):
    def check(self, name, password=None):
        data = (SAMPLES / name).read_bytes()
        result = parse_statement(data, name, password)
        exp = EXPECTED[name]
        debit, credit = totals(result.rows)
        self.assertEqual(len(result.rows), exp["count"], f"{name}: row count")
        self.assertEqual(debit, Decimal(exp["debit_total"]), f"{name}: total money out")
        self.assertEqual(credit, Decimal(exp["credit_total"]), f"{name}: total money in")
        return result

    def test_hdfc_style_csv(self):
        self.check("hdfc_style.csv")

    def test_sbi_style_csv(self):
        self.check("sbi_style.csv")

    def test_amount_plus_drcr_csv(self):
        self.check("drcr_style.csv")

    def test_pdf_with_table_lines(self):
        result = self.check("bank_statement_table.pdf")
        self.assertEqual(result.warnings, [])
        amazon = [r for r in result.rows if "ELECTRONICS" in r.description]
        for r in amazon:  # wrapped narration is joined back into one line
            self.assertIn("ORDER PAYMENT FOR ELECTRONICS ACCESSORIES", r.description)

    def test_pdf_without_table_lines_uses_balance_to_find_direction(self):
        result = self.check("bank_statement_text.pdf")
        self.assertTrue(result.warnings)

    def test_password_protected_pdf(self):
        data = (SAMPLES / "bank_statement_protected.pdf").read_bytes()
        with self.assertRaises(StatementError) as ctx:
            parse_statement(data, "x.pdf")
        self.assertEqual(ctx.exception.code, "password")
        with self.assertRaises(StatementError) as ctx:
            parse_statement(data, "x.pdf", "wrong")
        self.assertEqual(ctx.exception.code, "password")
        self.check("bank_statement_protected.pdf", password="test1234")

    def test_bad_files_give_friendly_errors(self):
        with self.assertRaises(StatementError):
            parse_statement(b"hello,world\n1,2\n", "notes.csv")
        with self.assertRaises(StatementError):
            parse_statement(b"x", "photo.png")


class NormalizeTests(unittest.TestCase):
    def test_dates(self):
        self.assertEqual(parse_date("01/12/26"), date(2026, 12, 1))
        self.assertEqual(parse_date("01 Dec 2026"), date(2026, 12, 1))
        self.assertEqual(parse_date("2026-12-01"), date(2026, 12, 1))
        self.assertEqual(parse_date("01-12-2026 14:30:22"), date(2026, 12, 1))
        self.assertEqual(parse_date("Dec 01, 2026"), date(2026, 12, 1))
        self.assertIsNone(parse_date("349.00"))
        self.assertIsNone(parse_date("UPI-SWIGGY"))

    def test_amounts(self):
        self.assertEqual(parse_amount("1,25,000.00"), (Decimal("125000.00"), None))
        self.assertEqual(parse_amount("Rs. 349.50 Dr"), (Decimal("349.50"), "dr"))
        self.assertEqual(parse_amount("2,000.00Cr"), (Decimal("2000.00"), "cr"))
        self.assertEqual(parse_amount("-349"), (Decimal("349"), "neg"))
        self.assertEqual(parse_amount("(80.00)"), (Decimal("80.00"), "neg"))
        self.assertEqual(parse_amount(""), (None, None))
        self.assertEqual(parse_amount(float("nan")), (None, None))


class CategorizerTests(unittest.TestCase):
    def test_keywords(self):
        self.assertEqual(categorize("UPI-SWIGGY-swiggy@icici-4821", "debit"), "Food & Dining")
        self.assertEqual(categorize("UPI/DR/6120/BLINKIT/YESB", "debit"), "Groceries")
        self.assertEqual(categorize("ATM WDL-AMRAVATI NWD", "debit"), "Cash Withdrawal")
        self.assertEqual(categorize("UPI-NETFLIX-netflix@ybl-1", "debit"), "Entertainment")
        self.assertEqual(categorize("NEFT-STIPEND-SIPNA CLUB", "credit"), "Salary & Income")
        self.assertEqual(categorize("UPI/CR/778/RAHUL SHARMA/SBIN", "credit"), "Other")
        self.assertEqual(categorize("UPI-RANDOM SHOP-x@y-1", "debit"), "Other")

    def test_whole_words_only(self):
        self.assertEqual(categorize("UPI-VIOLA SALON-v@y-1", "debit"), "Other")  # 'OLA' inside VIOLA is not Ola cabs
        self.assertEqual(categorize("UPI-OLA-ola@ybl-1", "debit"), "Transport")

    def test_user_rules_win(self):
        rules = [("RAHUL", "Rent & Housing")]
        self.assertEqual(categorize("UPI-RAHUL SHARMA-r@oksbi-1", "debit", rules), "Rent & Housing")

    def test_merchant_key(self):
        self.assertEqual(merchant_key("UPI-SWIGGY-swiggy@icici-4821"), "SWIGGY")
        self.assertEqual(merchant_key("UPI/DR/6120/ZOMATO/YESB"), "ZOMATO")
        self.assertEqual(merchant_key("UPI-RAHUL SHARMA-rahul@oksbi-9912"), "RAHUL")
        self.assertIsNone(merchant_key("UPI/DR/6120"))


class TransferTests(unittest.TestCase):
    def test_pairs_same_amount_across_accounts(self):
        items = [
            dict(id=1, account_id=1, date=date(2026, 12, 3), amount=Decimal("5000"), type="expense"),
            dict(id=2, account_id=2, date=date(2026, 12, 3), amount=Decimal("5000"), type="income"),
            dict(id=3, account_id=1, date=date(2026, 12, 4), amount=Decimal("200"), type="expense"),
            dict(id=4, account_id=1, date=date(2026, 12, 4), amount=Decimal("200"), type="income"),  # same account
            dict(id=5, account_id=2, date=date(2026, 12, 20), amount=Decimal("200"), type="income"),  # too far
        ]
        self.assertEqual(match_transfers(items), [(1, 2)])

    def test_each_transaction_used_once(self):
        items = [
            dict(id=1, account_id=1, date=date(2026, 12, 3), amount=Decimal("100"), type="expense"),
            dict(id=2, account_id=1, date=date(2026, 12, 3), amount=Decimal("100"), type="expense"),
            dict(id=3, account_id=2, date=date(2026, 12, 3), amount=Decimal("100"), type="income"),
        ]
        self.assertEqual(len(match_transfers(items)), 1)


if __name__ == "__main__":
    unittest.main()
