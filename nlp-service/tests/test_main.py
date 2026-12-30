import unittest

from app.main import AssignmentRequest, Person, classify_question, extract_assignment


class NlpServiceTests(unittest.TestCase):
    def test_classifies_common_chat_questions(self):
        self.assertEqual(
            classify_question("How many auditors are assigned today?")["intent"],
            "today_auditors",
        )
        self.assertEqual(
            classify_question("Show all pending assignments")["intent"],
            "pending_assignments",
        )

    def test_extracts_assignment_fields_for_confirmation(self):
        result = extract_assignment(
            AssignmentRequest(
                text="Assign Irfan Ali to Outfitters Blue Area tomorrow at 10 AM.",
                auditors=[Person(id="auditor-1", name="Irfan Ali")],
            )
        )

        self.assertEqual(result["auditor"], {"id": "auditor-1", "name": "Irfan Ali"})
        self.assertEqual(result["location"], "Outfitters Blue Area")
        self.assertEqual(result["brand"], "Outfitters")
        self.assertEqual(result["time"], "10:00")
        self.assertIsNotNone(result["date"])


if __name__ == "__main__":
    unittest.main()
