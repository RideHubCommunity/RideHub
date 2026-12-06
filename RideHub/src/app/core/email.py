"""Sending email over SMTP.

Emails are sent after the response has gone out (FastAPI background tasks),
so a slow or broken mail server never slows down or fails a booking. Failures
are logged, never raised.
"""

import logging
import smtplib
import ssl
from dataclasses import dataclass
from email.message import EmailMessage
from email.utils import formatdate, make_msgid

from app.core.settings import settings


logger = logging.getLogger("uvicorn.error")


@dataclass(frozen=True)
class Email:
    to: str
    subject: str
    body: str
    reply_to: str | None = None


def build_message(email: Email) -> EmailMessage:
    message = EmailMessage()
    message["From"] = settings.email_from
    message["To"] = email.to
    message["Subject"] = email.subject
    message["Date"] = formatdate(localtime=True)
    message["Message-ID"] = make_msgid(domain="ridehub")
    if email.reply_to:
        message["Reply-To"] = email.reply_to
    message.set_content(email.body)
    return message


def _connect() -> smtplib.SMTP:
    timeout = settings.smtp_timeout_seconds
    if settings.smtp_security == "ssl":
        return smtplib.SMTP_SSL(
            settings.smtp_host, settings.smtp_port, timeout=timeout,
            context=ssl.create_default_context(),
        )
    server = smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=timeout)
    if settings.smtp_security == "starttls":
        server.starttls(context=ssl.create_default_context())
    return server


def send_email(email: Email) -> bool:
    """Send one email. Returns True if the mail server accepted it."""
    if not settings.email_enabled:
        logger.info(
            "Email not sent (EMAIL_ENABLED is off) to %s: %s\n%s",
            email.to, email.subject, email.body,
        )
        return False

    try:
        with _connect() as server:
            if settings.smtp_username:
                server.login(settings.smtp_username, settings.smtp_password.get_secret_value())
            server.send_message(build_message(email))
    except (OSError, smtplib.SMTPException) as exc:
        logger.error("Could not send email to %s (%s): %s", email.to, email.subject, exc)
        return False

    logger.info("Email sent to %s: %s", email.to, email.subject)
    return True
