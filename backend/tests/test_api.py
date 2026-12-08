import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch

import httpx

from app import database, main


class PortfolioApiTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.temporary_directory = tempfile.TemporaryDirectory()
        database.DATABASE_PATH = Path(self.temporary_directory.name) / "test.db"
        database.initialize_database()
        main.RATE_LIMITS.clear()
        self.client_context = httpx.AsyncClient(
            transport=httpx.ASGITransport(app=main.app),
            base_url="http://testserver",
        )
        self.client = await self.client_context.__aenter__()

    async def asyncTearDown(self):
        await self.client_context.__aexit__(None, None, None)
        self.temporary_directory.cleanup()

    async def test_reviews_are_moderated_and_forms_are_stored(self):
        review = await self.client.post(
            "/api/reviews",
            json={
                "name": "Test Visitor",
                "message": "A sufficiently detailed review.",
                "rating": 5,
            },
        )
        self.assertEqual(review.status_code, 201)
        public_reviews = await self.client.get("/api/reviews")
        self.assertEqual(public_reviews.json(), [])

        suggestion = await self.client.post(
            "/api/suggestions",
            json={"message": "A sufficiently detailed suggestion."},
        )
        with patch("app.main.email_service.send_contact_email") as send_email:
            contact = await self.client.post(
                "/api/contact",
                json={
                    "name": "Test Visitor",
                    "email": "visitor@example.com",
                    "message": "A sufficiently detailed contact message.",
                },
            )
        self.assertEqual(suggestion.status_code, 201)
        self.assertEqual(contact.status_code, 201)
        send_email.assert_called_once_with(
            "Test Visitor",
            "visitor@example.com",
            "A sufficiently detailed contact message.",
        )

        with database.connect() as connection:
            review_row = connection.execute(
                "SELECT approved FROM reviews"
            ).fetchone()
            suggestion_count = connection.execute(
                "SELECT COUNT(*) FROM suggestions"
            ).fetchone()[0]
            contact_count = connection.execute(
                "SELECT COUNT(*) FROM contact_messages"
            ).fetchone()[0]
        self.assertEqual(review_row["approved"], 0)
        self.assertEqual(suggestion_count, 1)
        self.assertEqual(contact_count, 1)

    async def test_assistant_chat_returns_the_provider_answer(self):
        with patch(
            "app.main.ai_service.answer_portfolio_question",
            new=AsyncMock(return_value="Java and Python are listed."),
        ):
            response = await self.client.post(
                "/api/assistant/chat",
                json={"question": "Which languages are listed?"},
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"answer": "Java and Python are listed."})

    async def test_assistant_reports_missing_gemini_key(self):
        with patch.dict(os.environ, {"GEMINI_API_KEY": ""}):
            response = await self.client.post(
                "/api/assistant/chat",
                json={"question": "Which languages are listed?"},
            )

        self.assertEqual(response.status_code, 503)
        self.assertIn("GEMINI_API_KEY", response.json()["detail"])

    async def test_coach_requires_explicit_audio_consent(self):
        response = await self.client.post(
            "/api/coach/analyze",
            content=b"sample audio",
            headers={
                "Content-Type": "audio/webm",
                "X-Audio-Duration": "10",
                "X-Practice-Mode": "general",
            },
        )

        self.assertEqual(response.status_code, 400)


if __name__ == "__main__":
    unittest.main()
