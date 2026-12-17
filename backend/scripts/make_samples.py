"""Generate fake bank statements in several layouts (for testing the parser).

Run from the backend folder:  python scripts/make_samples.py
Needs: reportlab, pikepdf (only for the PDF samples).  All data is made up.
"""
import csv
import json
import random
from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / "samples"
OUT.mkdir(exist_ok=True)
rng = random.Random(7)

SPEND = [  # merchant, min, max
    ("SWIGGY", 150, 450), ("ZOMATO", 120, 400), ("BLINKIT", 80, 600), ("DMART", 300, 1500),
    ("UBER", 60, 300), ("RAPIDO", 40, 150), ("AMAZON", 199, 2500), ("APOLLO PHARMACY", 90, 500),
    ("TEA POINT", 10, 60), ("CANTEEN", 30, 120), ("XEROX SHOP", 10, 80), ("MSRTC", 50, 250),
]
FRIENDS = ["RAHUL SHARMA", "PRIYA PATIL", "ANSH GAUTAM"]


def money(x):
    return Decimal(x).quantize(Decimal("0.01"))


def make_ledger(opening, n_expenses, days, extra=()):
    """Return list of dict(date, kind, who, amount, ref, balance) sorted by date."""
    items = list(extra)
    for _ in range(n_expenses):
        name, lo, hi = rng.choice(SPEND)
        items.append(dict(date=days[rng.randrange(len(days))], kind="exp", who=name,
                          amount=money(rng.randint(lo, hi))))
    items.sort(key=lambda r: r["date"])
    balance = money(opening)
    for i, it in enumerate(items):
        it["ref"] = str(rng.randint(100000, 999999))
        balance += it["amount"] if it["kind"] in ("inc", "tin") else -it["amount"]
        it["balance"] = balance
    return money(opening), items


def daterange(a, b):
    return [a + timedelta(days=i) for i in range((b - a).days + 1)]


DAYS = daterange(date(2026, 11, 1), date(2026, 12, 15))

# --- ledger 1: "SBI" savings account (used for 3 files: csv, pdf table, pdf text) ---
sbi_open, sbi = make_ledger(15000, 26, DAYS, extra=[
    dict(date=date(2026, 11, 1), kind="inc", who="SIPNA CLUB", amount=money(5000)),
    dict(date=date(2026, 12, 1), kind="inc", who="SIPNA CLUB", amount=money(5000)),
    dict(date=date(2026, 11, 19), kind="inc", who="RAHUL SHARMA", amount=money(1500)),
    dict(date=date(2026, 12, 3), kind="tout", who="OWN HDFC A/C", amount=money(5000)),
    dict(date=date(2026, 11, 8), kind="exp", who="ATM WDL AMRAVATI", amount=money(2000)),
    dict(date=date(2026, 12, 6), kind="exp", who="ATM WDL AMRAVATI", amount=money(1000)),
])
# --- ledger 2: "HDFC" account (CSV) – receives the transfer ---
hdfc_open, hdfc = make_ledger(3000, 14, DAYS, extra=[
    dict(date=date(2026, 12, 3), kind="tin", who="SBI OWN A/C", amount=money(5000)),
])
# --- ledger 3: a wallet / payments app (CSV with Amount + Dr/Cr) ---
wal_open, wal = make_ledger(2000, 10, DAYS, extra=[
    dict(date=date(2026, 11, 20), kind="inc", who="CASHBACK", amount=money(120)),
    dict(date=date(2026, 12, 2), kind="exp", who="NETFLIX", amount=money(199)),
    dict(date=date(2026, 12, 2), kind="exp", who="JIO RECHARGE", amount=money(299)),
])

OUTGOING = ("exp", "tout")


def is_debit(it):
    return it["kind"] in OUTGOING


def fmt_in(x):  # Indian digit grouping: 1,25,000.00
    s = f"{x:.2f}"
    whole, frac = s.split(".")
    if len(whole) > 3:
        head, tail = whole[:-3], whole[-3:]
        parts = []
        while len(head) > 2:
            parts.insert(0, head[-2:])
            head = head[:-2]
        if head:
            parts.insert(0, head)
        whole = ",".join(parts + [tail])
    return f"{whole}.{frac}"


def sbi_desc(it):
    if it["kind"] == "tout":
        return "NEFT-TRF TO OWN A/C HDFC"
    if it["kind"] == "inc" and it["who"] == "SIPNA CLUB":
        return "NEFT-STIPEND-SIPNA CLUB"
    if it["who"].startswith("ATM"):
        return "ATM WDL-AMRAVATI NWD"
    d = "DR" if is_debit(it) else "CR"
    return f"UPI/{d}/{it['ref']}/{it['who']}/YESB"


def hdfc_desc(it):
    if it["kind"] == "tin":
        return "NEFT-FROM SBI-OWN A/C"
    handle = it["who"].lower().replace(" ", "")
    return f"UPI-{it['who']}-{handle}@okhdfcbank-{it['ref']}"


expected = {}


def record(name, items):
    expected[name] = dict(
        count=len(items),
        debit_total=str(sum((i["amount"] for i in items if is_debit(i)), Decimal("0"))),
        credit_total=str(sum((i["amount"] for i in items if not is_debit(i)), Decimal("0"))),
    )


# ---------- CSV 1: HDFC style ----------
with open(OUT / "hdfc_style.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f)
    w.writerow(["HDFC BANK LTD."])
    w.writerow(["Account Branch : AMRAVATI"])
    w.writerow(["Customer Name : SAMPLE USER", "", "", "Account No : XXXXXXXX0000"])
    w.writerow(["Statement From : 01/11/2026 To : 15/12/2026"])
    w.writerow([])
    w.writerow(["Date", "Narration", "Chq./Ref.No.", "Value Dt", "Withdrawal Amt.", "Deposit Amt.", "Closing Balance"])
    for it in hdfc:
        ds = it["date"].strftime("%d/%m/%y")
        w.writerow([ds, hdfc_desc(it), it["ref"], ds,
                    fmt_in(it["amount"]) if is_debit(it) else "", "" if is_debit(it) else fmt_in(it["amount"]),
                    fmt_in(it["balance"])])
record("hdfc_style.csv", hdfc)

# ---------- CSV 2: SBI style ----------
with open(OUT / "sbi_style.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f)
    w.writerow(["Account Name : SAMPLE USER"])
    w.writerow(["Account Number : 00000000000"])
    w.writerow(["Branch : AMRAVATI"])
    w.writerow([])
    w.writerow(["Txn Date", "Value Date", "Description", "Ref No./Cheque No.", "Debit", "Credit", "Balance"])
    for it in sbi:
        ds = it["date"].strftime("%d %b %Y")
        w.writerow([ds, ds, sbi_desc(it), it["ref"],
                    fmt_in(it["amount"]) if is_debit(it) else "", "" if is_debit(it) else fmt_in(it["amount"]),
                    fmt_in(it["balance"])])
record("sbi_style.csv", sbi)

# ---------- CSV 3: single Amount column + Dr/Cr ----------
with open(OUT / "drcr_style.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f)
    w.writerow(["Date", "Description", "Amount", "Type", "Balance"])
    for it in wal:
        w.writerow([it["date"].isoformat(), f"{it['who']} payment" if is_debit(it) else f"{it['who']} credit",
                    f"{it['amount']}", "Dr" if is_debit(it) else "Cr", f"{it['balance']}"])
record("drcr_style.csv", wal)

# ---------- PDFs (SBI ledger) ----------
try:
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import getSampleStyleSheet
    from reportlab.pdfgen import canvas
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

    styles = getSampleStyleSheet()
    small = styles["BodyText"].clone("small", fontSize=7.5, leading=9)

    rows = [["Txn Date", "Description", "Ref No", "Debit", "Credit", "Balance"]]
    for it in sbi:
        desc = sbi_desc(it)
        if it["kind"] == "exp" and it["who"] == "AMAZON":
            desc += " ORDER PAYMENT FOR ELECTRONICS ACCESSORIES"  # forces a wrapped line
        rows.append([it["date"].strftime("%d %b %Y"), Paragraph(desc, small), it["ref"],
                     fmt_in(it["amount"]) if is_debit(it) else "", "" if is_debit(it) else fmt_in(it["amount"]),
                     fmt_in(it["balance"])])
    doc = SimpleDocTemplate(str(OUT / "bank_statement_table.pdf"), pagesize=A4)
    table = Table(rows, colWidths=[62, 190, 50, 60, 60, 66], repeatRows=1)
    table.setStyle(TableStyle([("GRID", (0, 0), (-1, -1), 0.4, colors.grey), ("FONTSIZE", (0, 0), (-1, -1), 7.5),
                               ("BACKGROUND", (0, 0), (-1, 0), colors.lightgrey), ("VALIGN", (0, 0), (-1, -1), "TOP")]))
    doc.build([Paragraph("SAMPLE BANK - Statement of Account", styles["Title"]),
               Paragraph("Account holder: SAMPLE USER &nbsp; Period: 01/11/2026 to 15/12/2026", styles["BodyText"]),
               Paragraph(f"Opening Balance: {fmt_in(sbi_open)}", styles["BodyText"]), Spacer(1, 10), table])
    record("bank_statement_table.pdf", sbi)

    # password protected copy
    import pikepdf

    with pikepdf.open(OUT / "bank_statement_table.pdf") as pdf:
        pdf.save(OUT / "bank_statement_protected.pdf",
                 encryption=pikepdf.Encryption(user="test1234", owner="owner-pass", R=4))
    record("bank_statement_protected.pdf", sbi)

    # plain text layout (no table lines)
    c = canvas.Canvas(str(OUT / "bank_statement_text.pdf"), pagesize=A4)
    width, height = A4
    y = height - 50
    c.setFont("Helvetica-Bold", 12)
    c.drawString(40, y, "SAMPLE BANK - Account Statement")
    y -= 18
    c.setFont("Helvetica", 8)
    c.drawString(40, y, f"Opening Balance: {fmt_in(sbi_open)}")
    y -= 18
    c.drawString(40, y, "Date          Narration                                              Amount        Balance")
    y -= 14
    for it in sbi:
        if y < 50:
            c.showPage()
            c.setFont("Helvetica", 8)
            y = height - 50
        c.drawString(40, y, it["date"].strftime("%d-%m-%Y"))
        c.drawString(110, y, sbi_desc(it))
        c.drawRightString(440, y, fmt_in(it["amount"]))
        c.drawRightString(520, y, fmt_in(it["balance"]))
        y -= 12
    c.save()
    record("bank_statement_text.pdf", sbi)
except ImportError as e:
    print("Skipping PDF samples:", e)

(OUT / "expected.json").write_text(json.dumps(expected, indent=2))
print("Wrote samples to", OUT)
for k, v in expected.items():
    print(f"  {k}: {v['count']} rows")
