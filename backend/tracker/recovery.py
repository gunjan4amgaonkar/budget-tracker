"""Recovery codes for "forgot password". No Django here, so the rules are easy to test.

The code is not stored anywhere. It is worked out from the server's secret key, the user's id and the user's
current password hash. That has three nice effects:
  * nothing extra to keep in the database (no migration);
  * after the password changes, the old code stops working, so every code is single-use in practice;
  * a leaked database alone does not reveal anyone's code (the secret key is not in it).
"""
import base64
import hashlib
import hmac

GROUP = 4
GROUPS = 4  # 16 characters from a 32-letter alphabet = 80 bits


def make_code(secret_key, user_id, password_hash):
    message = f"recovery:{user_id}:{password_hash}".encode("utf-8")
    digest = hmac.new(secret_key.encode("utf-8"), message, hashlib.sha256).digest()
    raw = base64.b32encode(digest[:10]).decode("ascii")  # 10 bytes -> exactly 16 letters/digits, no padding
    return "-".join(raw[i:i + GROUP] for i in range(0, GROUP * GROUPS, GROUP))


def normalize(text):
    """'abcd efgh-0123' -> 'ABCDEFGHO123': ignore case, spaces and dashes, and read 0 as O and 1 as I."""
    cleaned = "".join(ch for ch in (text or "").upper() if ch.isalnum())
    return cleaned.replace("0", "O").replace("1", "I")


def matches(secret_key, user_id, password_hash, typed):
    expected = normalize(make_code(secret_key, user_id, password_hash))
    return hmac.compare_digest(expected.encode("utf-8"), normalize(typed).encode("utf-8"))
