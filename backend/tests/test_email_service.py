import os
import unittest
from unittest.mock import patch

import httpx

from app import email_service


class EmailServiceTests(unittest.TestCase):
    def test_resend_api_sends_contact_email_over_https(self):
        environment = {
            "RESEND_API_KEY": "test-resend-secret",
            "RESEND_FROM_EMAIL": "onboarding@resend.dev",
            "CONTACT_EMAIL_TO": "recipient@example.com",
        }
        with (
            patch.dict(os.environ, environment, clear=True),
            patch("app.email_service.httpx.post") as post,
        ):
            email_service.send_contact_email(
                "Test Sender",
                "visitor@example.com",
                "A test contact message.",
            )

        post.assert_called_once_with(
            "https://api.resend.com/emails",
            headers={"Authorization": "Bearer test-resend-secret"},
            json={
                "from": "onboarding@resend.dev",
                "to": ["recipient@example.com"],
                "reply_to": "visitor@example.com",
                "subject": "New portfolio contact from Test Sender",
                "text": (
                    "Name: Test Sender\n"
                    "Email: visitor@example.com\n\n"
                    "Message:\nA test contact message.\n"
                ),
            },
            timeout=15,
        )
        post.return_value.raise_for_status.assert_called_once_with()

    def test_resend_api_rejection_surfaces_configuration_guidance(self):
        environment = {
            "RESEND_API_KEY": "test-resend-secret",
            "CONTACT_EMAIL_TO": "recipient@example.com",
        }
        request = httpx.Request("POST", email_service.RESEND_API_URL)
        response = httpx.Response(403, request=request)
        with (
            patch.dict(os.environ, environment, clear=True),
            patch("app.email_service.httpx.post") as post,
        ):
            post.return_value.raise_for_status.side_effect = httpx.HTTPStatusError(
                "Forbidden",
                request=request,
                response=response,
            )
            with self.assertRaises(email_service.EmailDeliveryError) as raised:
                email_service.send_contact_email(
                    "Test Sender",
                    "visitor@example.com",
                    "A test contact message.",
                )

        self.assertIn("RESEND_FROM_EMAIL", str(raised.exception))
        self.assertNotIn("test-resend-secret", str(raised.exception))

    def test_smtp_connection_error_is_logged_without_exposing_credentials(self):
        environment = {
            "RESEND_API_KEY": "",
            "SMTP_HOST": "smtp.example.com",
            "SMTP_PORT": "587",
            "SMTP_USERNAME": "sender@example.com",
            "SMTP_PASSWORD": "test-secret",
            "CONTACT_EMAIL_TO": "recipient@example.com",
        }
        with (
            patch.dict(os.environ, environment),
            patch(
                "app.email_service.smtplib.SMTP",
                side_effect=OSError("Connection timed out"),
            ),
            patch("app.email_service.logger.exception") as log_exception,
        ):
            with self.assertRaises(email_service.EmailDeliveryError):
                email_service.send_contact_email(
                    "Test Sender",
                    "visitor@example.com",
                    "A test contact message.",
                )

        log_exception.assert_called_once_with(
            "Could not connect to SMTP server %s:%s",
            "smtp.example.com",
            587,
        )
