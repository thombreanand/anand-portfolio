import logging
import os
import smtplib
from email.message import EmailMessage

import httpx

logger = logging.getLogger(__name__)
RESEND_API_URL = "https://api.resend.com/emails"


class EmailDeliveryError(Exception):
    pass


def is_configured() -> bool:
    if not os.getenv("CONTACT_EMAIL_TO", "").strip():
        return False
    if os.getenv("RESEND_API_KEY", "").strip():
        return True
    return bool(
        os.getenv("SMTP_USERNAME", "").strip()
        and os.getenv("SMTP_PASSWORD", "").strip()
    )


def send_contact_email(name: str, email: str, message: str) -> None:
    recipient = os.getenv("CONTACT_EMAIL_TO", "").strip()
    if not recipient:
        raise EmailDeliveryError(
            "Email is not configured. Set CONTACT_EMAIL_TO in the backend environment."
        )

    resend_api_key = os.getenv("RESEND_API_KEY", "").strip()
    if resend_api_key:
        _send_with_resend(resend_api_key, recipient, name, email, message)
        return

    _send_with_smtp(recipient, name, email, message)


def _send_with_resend(
    api_key: str,
    recipient: str,
    name: str,
    email: str,
    message: str,
) -> None:
    sender = os.getenv("RESEND_FROM_EMAIL", "onboarding@resend.dev").strip()
    if not sender:
        raise EmailDeliveryError(
            "RESEND_FROM_EMAIL must be set to a valid sender address."
        )

    try:
        response = httpx.post(
            RESEND_API_URL,
            headers={"Authorization": f"Bearer {api_key}"},
            json={
                "from": sender,
                "to": [recipient],
                "reply_to": email,
                "subject": f"New portfolio contact from {name}",
                "text": (
                    f"Name: {name}\n"
                    f"Email: {email}\n\n"
                    f"Message:\n{message}\n"
                ),
            },
            timeout=15,
        )
        response.raise_for_status()
    except httpx.HTTPStatusError as error:
        logger.warning(
            "Resend rejected the contact email with HTTP %s",
            error.response.status_code,
        )
        raise EmailDeliveryError(
            "Resend rejected the email. Check RESEND_API_KEY and "
            "RESEND_FROM_EMAIL in the backend environment."
        ) from error
    except httpx.RequestError as error:
        logger.exception("Could not connect to the Resend API")
        raise EmailDeliveryError(
            "Could not connect to the email provider API."
        ) from error


def _send_with_smtp(
    recipient: str,
    name: str,
    email: str,
    message: str,
) -> None:
    smtp_host = os.getenv("SMTP_HOST", "smtp.gmail.com").strip()
    try:
        smtp_port = int(os.getenv("SMTP_PORT", "587").strip())
    except ValueError as error:
        raise EmailDeliveryError("SMTP_PORT must be a valid port number.") from error
    smtp_username = os.getenv("SMTP_USERNAME", "").strip()
    smtp_password = os.getenv("SMTP_PASSWORD", "").strip()

    if not smtp_username or not smtp_password:
        raise EmailDeliveryError(
            "Email is not configured. Set RESEND_API_KEY, or set SMTP_USERNAME "
            "and SMTP_PASSWORD in the backend environment."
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
