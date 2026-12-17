"""Keyword based categorization. No Django here, so it is easy to test and reuse (e.g. for SMS)."""
import re

# Order matters: the first category that matches wins.
CATEGORY_KEYWORDS = {
    "Groceries": ["BIGBASKET", "BLINKIT", "ZEPTO", "INSTAMART", "DMART", "JIOMART", "GROCERY", "GROCERIES",
                  "KIRANA", "SUPERMARKET", "RELIANCE FRESH", "MORE RETAIL", "VEGETABLE", "VEGETABLES"],
    "Food & Dining": ["SWIGGY", "ZOMATO", "DOMINOS", "DOMINO", "PIZZA", "MCDONALDS", "MCDONALD", "KFC", "BURGER",
                      "CAFE", "RESTAURANT", "HOTEL", "BAKERY", "CHAI", "TEA", "STARBUCKS", "FOOD", "DHABA",
                      "CANTEEN", "JUICE", "ICE CREAM", "SNACKS"],
    "Transport": ["UBER", "OLA", "RAPIDO", "IRCTC", "REDBUS", "METRO", "PETROL", "FUEL", "HPCL", "BPCL", "IOCL",
                  "INDIAN OIL", "FASTAG", "MSRTC", "PARKING", "AUTO", "CAB", "RAILWAY", "TOLL"],
    "Shopping": ["AMAZON", "FLIPKART", "MYNTRA", "AJIO", "MEESHO", "NYKAA", "DECATHLON", "LENSKART", "TRENDS",
                 "SHOPPING", "MALL", "STORE"],
    "Bills & Recharge": ["JIO", "AIRTEL", "VODAFONE", "BSNL", "RECHARGE", "ELECTRICITY", "MSEDCL", "BROADBAND",
                         "DTH", "TATA SKY", "BILLDESK", "BBPS", "INSURANCE", "LIC", "POSTPAID", "PREPAID", "WIFI"],
    "Entertainment": ["NETFLIX", "SPOTIFY", "HOTSTAR", "PRIME VIDEO", "YOUTUBE", "BOOKMYSHOW", "PVR", "INOX",
                      "GOOGLE PLAY", "STEAM", "SONYLIV", "ZEE5", "MOVIE", "GAMING"],
    "Health": ["PHARMA", "PHARMACY", "MEDICAL", "APOLLO", "HOSPITAL", "CLINIC", "1MG", "PHARMEASY", "NETMEDS",
               "DIAGNOSTIC", "MEDPLUS", "DOCTOR", "DENTAL", "OPTICAL"],
    "Education": ["UDEMY", "COURSERA", "UNACADEMY", "BYJU", "COLLEGE", "SCHOOL", "TUITION", "EXAM FEE", "FEES",
                  "UNSTOP", "NPTEL", "BOOKS", "STATIONERY", "XEROX", "PRINTOUT", "LIBRARY"],
    "Rent & Housing": ["RENT", "HOSTEL", "MAINTENANCE", "SOCIETY", "LANDLORD"],
    "Cash Withdrawal": ["ATM", "CASH WDL", "CASH WITHDRAWAL", "NWD", "EAW"],
    "Investments": ["ZERODHA", "GROWW", "UPSTOX", "MUTUAL FUND", "SIP", "NSE", "BSE", "PPF", "KUVERA", "COIN", "NPS"],
}
INCOME_WORDS = ["SALARY", "STIPEND", "INTEREST", "DIVIDEND", "REFUND", "CASHBACK", "REVERSAL", "SCHOLARSHIP",
                "PAYROLL", "BONUS", "PRIZE"]

# Words that never identify a merchant (used to pull a merchant name out of a UPI narration).
_NOISE = {
    "UPI", "DR", "CR", "NEFT", "IMPS", "RTGS", "POS", "ATM", "ACH", "NACH", "BIL", "BILL", "PAYMENT", "PAY",
    "TO", "FROM", "BY", "TRANSFER", "TRF", "PAYTM", "PHONEPE", "GPAY", "GOOGLE", "OKSBI", "OKHDFCBANK", "OKICICI",
    "OKAXIS", "YBL", "IBL", "AXL", "SBIN", "HDFC", "ICIC", "YESB", "UTIB", "PUNB", "BARB", "CNRB", "KKBK", "UBIN",
    "PTYBL", "PTSBI", "PTAXIS", "APL", "FBL", "AIRP", "DEBIT", "CREDIT", "REF", "NO", "TXN", "MOBILE", "BANKING",
    "INB", "MB", "SELF", "OWN", "ACCOUNT", "ACC", "AC",
}


def _compile(words):
    ordered = sorted(words, key=len, reverse=True)
    return re.compile(r"(?<![A-Z0-9])(?:" + "|".join(re.escape(w) for w in ordered) + r")(?![A-Z0-9])")


_PATTERNS = [(name, _compile(words)) for name, words in CATEGORY_KEYWORDS.items()]
_INCOME = _compile(INCOME_WORDS)


def _has_word(keyword, text):
    return re.search(r"(?<![A-Z0-9])" + re.escape(keyword) + r"(?![A-Z0-9])", text) is not None


def merchant_key(description):
    """Best guess at the merchant / person in a narration. 'UPI-SWIGGY-swiggy@icici-4821' -> 'SWIGGY'."""
    for token in re.split(r"[\s\-/@:_.,*()]+", description.upper()):
        if len(token) >= 3 and token.isalpha() and token not in _NOISE:
            return token
    return None


def categorize(description, direction, user_rules=()):
    """Return a category name. user_rules: iterable of (KEYWORD, category_name) the user taught the app."""
    text = description.upper()
    for keyword, category in user_rules:
        if _has_word(keyword, text):
            return category
    if direction == "credit":
        return "Salary & Income" if _INCOME.search(text) else "Other"
    for name, pattern in _PATTERNS:
        if pattern.search(text):
            return name
    return "Other"
