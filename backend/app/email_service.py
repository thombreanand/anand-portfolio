import logging
import os
import smtplib
from email.message import EmailMessage

logger = logging.getLogger(__name__)


class EmailDeliveryError(Exception):
    pass


def is_configured() -> bool:
    return bool(
        os.getenv("SMTP_USERNAME", "").strip()
        and os.getenv("SMTP_PASSWORD", "").strip()
        and os.getenv("CONTACT_EMAIL_TO", "").strip()
    )


def send_contact_email(name: str, email: str, message: str) -> None:
    smtp_host = os.getenv("SMTP_HOST", "smtp.gmail.com").strip()
    try:
        smtp_port = int(os.getenv("SMTP_PORT", "587").strip())
    except ValueError as error:
        raise EmailDeliveryError("SMTP_PORT must be a valid port number.") from error
    smtp_username = os.getenv("SMTP_USERNAME", "").strip()
    smtp_password = os.getenv("SMTP_PASSWORD", "").strip()
    recipient = os.getenv("CONTACT_EMAIL_TO", "").strip()

    if not smtp_username or not smtp_password or not recipient:
        raise EmailDeliveryError(
            "Email is not configured. Set SMTP_USERNAME, SMTP_PASSWORD, "
            "and CONTACT_EMAIL_TO in backend/.env."
        )

    email_message = EmailMessage()
    email_message["Subject"] = f"New portfolio contact from {name}"
    email_message["From"] = smtp_username
    email_message["To"] = recipient
    email_message["Reply-To"] = email
    email_message.set_content(
        f"Name: {name}\n"
        f"Email: {email}\n\n"
        f"Message:\n{message}\n"
    )

    try:
        with smtplib.SMTP(smtp_host, smtp_port, timeout=15) as server:
            server.starttls()
            server.login(smtp_username, smtp_password)
            server.send_message(email_message)
    except smtplib.SMTPAuthenticationError as error:
        raise EmailDeliveryError(
            "Gmail rejected the SMTP login. Enable 2-Step Verification and use "
            "a 16-character Gmail App Password in SMTP_PASSWORD."
        ) from error
    except smtplib.SMTPRecipientsRefused:
        raise EmailDeliveryError(
            "Gmail refused the recipient address configured in CONTACT_EMAIL_TO."
        ) from error
    except smtplib.SMTPException as error:
        raise EmailDeliveryError(
            f"Gmail SMTP failed: {error.smtp_error.decode(errors='replace') if isinstance(getattr(error, 'smtp_error', None), bytes) else str(error)}"
        ) from error
    except OSError as error:
        logger.exception(
            "Could not connect to SMTP server %s:%s",
            smtp_host,
            smtp_port,
        )
        raise EmailDeliveryError(
            "Could not connect to the SMTP server."
        ) from error
