import unittest
from datetime import date

from tracker import ai, assistant_core as core

TODAY = date(2026, 12, 20)


class CoreTests(unittest.TestCase):
    def test_month_changes(self):
        r = core.month_changes({"Food": 3000, "Shopping": 500, "Rent": 6500}, {"Food": 2000, "Shopping": 900, "Rent": 6500, "Travel": 400})
        self.assertEqual(r["up"], [("Food", 1000.0)])
        self.assertEqual({n for n, _ in r["down"]}, {"Travel", "Shopping"})

    def test_days_left_counts_today(self):
        self.assertEqual(core.days_left_in_month(date(2026, 12, 20)), 12)
        self.assertEqual(core.days_left_in_month(date(2026, 12, 31)), 1)

    def test_afford_verdicts(self):
        base = dict(income_expected=22500, spent_so_far=10000, bills_still_due=1275, today=TODAY)
        comfortable = core.afford(2000, **base)
        self.assertEqual(comfortable["verdict"], "comfortable")
        self.assertEqual(comfortable["money_left_before"], 11225.0)
        self.assertEqual(comfortable["money_left_after"], 9225.0)
        tight = core.afford(9000, **base)
        self.assertEqual(tight["verdict"], "tight")
        no = core.afford(15000, **base)
        self.assertEqual((no["verdict"], no["shortfall"]), ("not_affordable", 3775.0))
        self.assertEqual(core.afford(100, 0, 0, 0, TODAY)["verdict"], "unknown")

    def test_goal_eta(self):
        r = core.goal_eta(60000, 18500, 3000, TODAY)
        self.assertEqual((r["remaining"], r["months"], r["finish_month"]), (41500.0, 14, "February 2028"))
        self.assertTrue(core.goal_eta(100, 100, 50, TODAY)["done"])
        self.assertIsNone(core.goal_eta(100, 0, 0, TODAY)["months"])

    def test_bills(self):
        bills = [
            {"name": "A", "amount": 1275.0, "status": "due_soon", "days_until": 3, "next_due": "2026-12-23"},
            {"name": "B", "amount": 6500.0, "status": "upcoming", "days_until": 16, "next_due": "2027-01-05"},
            {"name": "C", "amount": 1499.0, "status": "overdue", "days_until": -36, "next_due": "2026-11-14"},
        ]
        soon, overdue = core.bills_due_within(bills, TODAY, 7)
        self.assertEqual([b["name"] for b in soon], ["A"])
        self.assertEqual([b["name"] for b in overdue], ["C"])
        self.assertEqual(core.bills_left_this_month(bills, TODAY), 1275.0)

    def test_pick_goal(self):
        goals = [{"name": "New laptop"}, {"name": "Goa trip"}]
        self.assertEqual(core.pick_goal(goals, "laptop")["name"], "New laptop")
        self.assertIsNone(core.pick_goal(goals, ""))
        self.assertEqual(core.pick_goal([{"name": "Only"}], "")["name"], "Only")
        self.assertIsNone(core.pick_goal(goals, "car"))


class FakeTransport:
    def __init__(self, replies):
        self.replies, self.bodies = list(replies), []

    def __call__(self, url, headers, body):
        self.bodies.append(body)
        return self.replies.pop(0)


def text_reply(text):
    return {"candidates": [{"content": {"parts": [{"text": text}]}}]}


def call_reply(name, args):
    return {"candidates": [{"content": {"parts": [{"functionCall": {"name": name, "args": args}}]}}]}


class AiLoopTests(unittest.TestCase):
    def run_ask(self, replies, impls=None, history=None):
        t = FakeTransport(replies)
        out = ai.ask("key", "model-x", "SYSTEM", history or [], "hello", [{"name": "can_afford"}], impls or {}, transport=t)
        return out, t

    def test_plain_answer(self):
        out, t = self.run_ask([text_reply("Hi there")])
        self.assertEqual(out, "Hi there")
        self.assertEqual(t.bodies[0]["systemInstruction"]["parts"][0]["text"], "SYSTEM")
        self.assertEqual(t.bodies[0]["contents"][-1], {"role": "user", "parts": [{"text": "hello"}]})

    def test_history_roles_are_mapped(self):
        _, t = self.run_ask([text_reply("ok")], history=[{"role": "user", "text": "a"}, {"role": "assistant", "text": "b"}])
        self.assertEqual([c["role"] for c in t.bodies[0]["contents"]], ["user", "model", "user"])

    def test_tool_call_then_answer(self):
        seen = []
        impls = {"can_afford": lambda amount: seen.append(amount) or {"verdict": "tight"}}
        out, t = self.run_ask([call_reply("can_afford", {"amount": 5000}), text_reply("It is tight.")], impls)
        self.assertEqual((out, seen), ("It is tight.", [5000]))
        second = t.bodies[1]["contents"]
        self.assertEqual(second[-1]["parts"][0]["functionResponse"]["response"]["result"], {"verdict": "tight"})
        self.assertIn("functionCall", second[-2]["parts"][0])

    def test_bad_tool_arguments_do_not_crash(self):
        impls = {"can_afford": lambda amount: {}}
        out, t = self.run_ask([call_reply("can_afford", {"wrong": 1}), text_reply("Sorry")], impls)
        self.assertEqual(out, "Sorry")
        self.assertEqual(t.bodies[1]["contents"][-1]["parts"][0]["functionResponse"]["response"]["result"], {"error": "bad arguments"})

    def test_unknown_tool_and_endless_loop(self):
        with self.assertRaises(ai.AssistantError):
            self.run_ask([call_reply("nope", {})] * 5)

    def test_empty_answers_raise(self):
        with self.assertRaises(ai.AssistantError):
            self.run_ask([{"candidates": []}])
        with self.assertRaises(ai.AssistantError):
            self.run_ask([text_reply("   ")])

    def test_thought_parts_are_not_shown(self):
        reply = {"candidates": [{"content": {"parts": [{"text": "secret thinking", "thought": True}, {"text": "Answer"}]}}]}
        self.assertEqual(self.run_ask([reply])[0], "Answer")


if __name__ == "__main__":
    unittest.main()
