import unittest

from tracker.recovery import make_code, matches, normalize

KEY = "unit-test-secret-key-with-some-length-0123456789"


class RecoveryCodeTests(unittest.TestCase):
    def test_shape_and_stability(self):
        code = make_code(KEY, 7, "pbkdf2$hash-a")
        self.assertRegex(code, r"^[A-Z2-7]{4}(-[A-Z2-7]{4}){3}$")
        self.assertEqual(code, make_code(KEY, 7, "pbkdf2$hash-a"))

    def test_changes_with_user_key_and_password_hash(self):
        base = make_code(KEY, 7, "pbkdf2$hash-a")
        self.assertNotEqual(base, make_code(KEY, 8, "pbkdf2$hash-a"))
        self.assertNotEqual(base, make_code(KEY + "x", 7, "pbkdf2$hash-a"))
        self.assertNotEqual(base, make_code(KEY, 7, "pbkdf2$hash-b"))

    def test_typing_is_forgiving(self):
        code = make_code(KEY, 7, "h")
        self.assertTrue(matches(KEY, 7, "h", code.lower()))
        self.assertTrue(matches(KEY, 7, "h", code.replace("-", " ")))
        self.assertTrue(matches(KEY, 7, "h", "  " + code + "\n"))
        self.assertFalse(matches(KEY, 7, "h", code[:-1] + ("A" if code[-1] != "A" else "B")))
        self.assertFalse(matches(KEY, 7, "h", ""))

    def test_normalize_reads_zero_and_one_as_letters(self):
        self.assertEqual(normalize("ab-0 1"), "ABOI")


if __name__ == "__main__":
    unittest.main()
