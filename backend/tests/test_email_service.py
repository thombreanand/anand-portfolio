import os
import unittest
from unittest.mock import patch

from app import email_service


class EmailServiceTests(unittest.TestCase):
    def test_smtp_connection_error_is_logged_without_exposing_credentials(self):
        environment = {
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
