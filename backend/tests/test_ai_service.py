import json
import unittest
from unittest.mock import AsyncMock, patch

from app import ai_service


class AIServiceTests(unittest.IsolatedAsyncioTestCase):
    async def test_portfolio_assistant_answers_general_questions_and_knows_certificates(self):
        generate_content = AsyncMock(return_value="The current time depends on your location.")
        with patch.object(ai_service, "_generate_content", new=generate_content):
            answer = await ai_service.answer_portfolio_question("What time is it?")

        self.assertIn("depends on your location", answer)
        system_instruction = generate_content.call_args.args[1]
        self.assertIn("general-knowledge questions on any topic", system_instruction)
        self.assertIn("Do not redirect general questions back to the portfolio", system_instruction)
        self.assertIn("Google Cybersecurity (Coursera)", system_instruction)

    async def test_speaking_analysis_calculates_metrics_and_fills_scores(self):
        response = {
            "transcript": "Um, I learned Python and used it.",
            "feedback": {
                "overall_feedback": "A clear example.",
                "scores": {"clarity": 8},
                "strengths": ["You gave a practical example."],
                "improvements": ["Add more detail."],
                "corrections": [],
                "suggested_exercises": ["Practice a concise summary."],
                "next_practice": "Describe another project.",
            },
        }
        with patch.object(
            ai_service,
            "_generate_content",
            new=AsyncMock(return_value=json.dumps(response)),
        ):
            result = await ai_service.analyze_speaking(
                b"audio",
                "audio/webm",
                30,
                "general",
            )

        self.assertEqual(result["word_count"], 7)
        self.assertEqual(result["words_per_minute"], 14)
        self.assertEqual(result["filler_word_count"], 1)
        self.assertEqual(result["feedback"]["scores"]["clarity"], 8)
        self.assertIsNone(result["feedback"]["scores"]["pronunciation"])


if __name__ == "__main__":
    unittest.main()
