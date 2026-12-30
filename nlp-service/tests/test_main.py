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

    def test_does_not_match_auditor_name_inside_hyphenated_name(self):
        result = extract_assignment(
            AssignmentRequest(
                text="Imran-Ali goes to giga mal at 9:30 on 31/12/2026.",
                auditors=[Person(id="auditor-1", name="Ali")],
            )
        )

        self.assertIsNone(result["auditor"])

    def test_matches_full_name_with_hyphenated_separator(self):
        result = extract_assignment(
            AssignmentRequest(
                text="Imran-Ali goes to giga mal at 9:30 on 31/12/2026.",
                auditors=[Person(id="auditor-1", name="Imran Ali")],
            )
        )

        self.assertEqual(result["auditor"], {"id": "auditor-1", "name": "Imran Ali"})


if __name__ == "__main__":
    unittest.main()
