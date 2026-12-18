import html
import logging
import sys
import threading
from django.conf import settings
from django.core.mail import EmailMultiAlternatives, get_connection

logger = logging.getLogger(__name__)


def _is_test_run() -> bool:
    return 'test' in sys.argv or 'pytest' in sys.argv


def _build_email_html(title: str, message: str, recipient_name: str, report_url: str | None, badge_label: str) -> str:
    safe_title = html.escape(title or 'Fix9ja Civic Notification')
    safe_msg = html.escape(message or '')
    safe_name = html.escape(recipient_name or 'Resident')
    safe_badge = html.escape(badge_label or 'CIVIC ALERT')
    cta_block = ''
    if report_url:
        safe_url = html.escape(report_url, quote=True)
        cta_block = (
            f'<div style="margin-top:24px;">'
            f'<a href="{safe_url}" style="display:inline-block;background:#008751;color:#ffffff;'
            f'text-decoration:none;font-weight:700;font-size:14px;padding:12px 22px;border-radius:10px;">'
            f'View Update on Fix9ja &rarr;</a></div>'
        )

    return f"""<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#f4f7f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr>
            <td style="background:linear-gradient(135deg,#020F0A,#006B3F);padding:20px 24px;">
              <div style="color:#34D399;font-size:11px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;">{safe_badge}</div>
              <div style="color:#ffffff;font-size:20px;font-weight:800;margin-top:4px;">Fix9ja Civic Network</div>
            </td>
          </tr>
          <tr>
            <td style="padding:24px;">
              <p style="margin:0 0 10px 0;font-size:14px;color:#475569;">Hello {safe_name},</p>
              <h2 style="margin:0 0 12px 0;font-size:18px;line-height:1.35;color:#0f172a;">{safe_title}</h2>
              <p style="margin:0;font-size:14px;line-height:1.6;color:#334155;">{safe_msg}</p>
              {cta_block}
            </td>
          </tr>
          <tr>
            <td style="background:#f8fafc;padding:14px 24px;border-top:1px solid #e2e8f0;font-size:11.5px;color:#64748b;">
              Sent by Fix9ja • Nigeria Civic Infrastructure &amp; Public Works Platform
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""


def _badge_for_type(notification_type: str, title: str) -> str:
    upper = (title or '').upper()
    if 'LIVE' in upper and 'ENDED' not in upper:
        return 'LIVE BROADCAST ALERT'
    if 'LIVE ENDED' in upper or 'REPLAY' in upper:
        return 'SAVED LIVE REPLAY'
    mapping = {
        'PUBLIC_RESPONSE': 'OFFICIAL AGENCY RESPONSE',
        'STATUS_UPDATE': 'TICKET STATUS UPDATE',
        'ASSIGNED': 'STAFF TICKET ASSIGNMENT',
        'COMMENT': 'NEW COMMUNITY COMMENT',
        'REACTION': 'COMMUNITY ENDORSEMENT',
        'REPORT_REOPENED': 'REPORT REOPENED',
        'NEW_REPORT': 'NEW CIVIC REPORT',
        'MODERATION_WARNING': 'OFFICIAL ADMIN WARNING & CAUTION',
        'MODERATION_FLAG': 'ADMIN MODERATION ALERT',
    }
    return mapping.get(notification_type, 'FIX9JA CIVIC ALERT')


def _deliver_batch(email_items: list[dict]) -> None:
    if not email_items:
        return
    if not getattr(settings, 'EMAIL_HOST_USER', '') or not getattr(settings, 'EMAIL_HOST_PASSWORD', ''):
        # SMTP credentials not configured yet — skip network call cleanly without failing requests
        logger.debug("Fix9ja SMTP credentials not configured; skipped %d email(s).", len(email_items))
        return

    try:
        connection = get_connection(fail_silently=True)
        connection.open()
        messages = []
        from_email = getattr(settings, 'DEFAULT_FROM_EMAIL', settings.EMAIL_HOST_USER)
        for item in email_items:
            to_addr = (item.get('email') or '').strip()
            if not to_addr or '@' not in to_addr or to_addr.endswith('.test') or to_addr.endswith('.invalid'):
                continue
            subject = f"[Fix9ja] {item['title'][:120]}"
            text_body = (
                f"Hello {item.get('name') or 'Resident'},\n\n"
                f"{item['title']}\n\n"
                f"{item['message']}\n"
                + (f"\nView on Fix9ja: {item['report_url']}\n" if item.get('report_url') else '')
                + "\n— Fix9ja Civic Network"
            )
            html_body = _build_email_html(
                title=item['title'],
                message=item['message'],
                recipient_name=item.get('name') or 'Resident',
                report_url=item.get('report_url'),
                badge_label=item.get('badge') or 'FIX9JA CIVIC ALERT',
            )
            msg = EmailMultiAlternatives(
                subject=subject,
                body=text_body,
                from_email=from_email,
                to=[to_addr],
                connection=connection,
            )
            msg.attach_alternative(html_body, 'text/html')
            messages.append(msg)

        if messages:
            connection.send_messages(messages)
        connection.close()
    except Exception as exc:
        logger.warning("Fix9ja email notification delivery error: %s", exc)


def send_notification_emails_async(notifications: list) -> None:
    """
    Dispatches Gmail/SMTP notification emails asynchronously so API latency
    stays fast and never blocks report/comment/live operations.
    """
    if not notifications or _is_test_run():
        return
    if not getattr(settings, 'EMAIL_HOST_USER', '') or not getattr(settings, 'EMAIL_HOST_PASSWORD', ''):
        return

    web_base = getattr(settings, 'FRONTEND_WEB_URL', 'https://fix9ja-web.onrender.com').rstrip('/')
    items = []
    for n in notifications:
        recipient = getattr(n, 'recipient', None)
        email = getattr(recipient, 'email', None) if recipient else None
        if not email or '@' not in email:
            continue
        report_id = getattr(n, 'report_id', None)
        items.append({
            'email': email,
            'name': getattr(recipient, 'name', None) or email.split('@')[0],
            'title': getattr(n, 'title', '') or 'Fix9ja Notification',
            'message': getattr(n, 'message', '') or '',
            'badge': _badge_for_type(getattr(n, 'type', ''), getattr(n, 'title', '')),
            'report_url': f"{web_base}/report/{report_id}" if report_id else f"{web_base}/notifications",
        })

    if not items:
        return

    thread = threading.Thread(target=_deliver_batch, args=(items,), daemon=True)
    thread.start()


def is_smtp_configured() -> bool:
    """Returns True when SMTP sender credentials are configured."""
    return bool(
        (getattr(settings, 'EMAIL_HOST_USER', '') or '').strip()
        and (getattr(settings, 'EMAIL_HOST_PASSWORD', '') or '').strip()
    )


def is_password_reset_email_ready() -> bool:
    """
    Fail-closed readiness check for verified password-reset email delivery.
    In production, real SMTP credentials MUST be configured and console/dummy
    email backends are strictly disallowed so reset codes can never leak to logs.
    """
    backend_path = str(getattr(settings, 'EMAIL_BACKEND', '') or '').strip().lower()
    is_prod = bool(getattr(settings, 'IS_PRODUCTION', False))

    if is_prod:
        if not is_smtp_configured():
            return False
        if 'console' in backend_path or 'dummy' in backend_path or 'filebased' in backend_path:
            return False
        return True

    # Non-production (local dev / Django tests): allow locmem test backend or configured SMTP.
    if 'locmem' in backend_path:
        return True
    if 'console' in backend_path or 'dummy' in backend_path:
        return False
    return is_smtp_configured()


def _build_password_reset_html(recipient_name: str, code: str, expires_minutes: int, reset_url: str) -> str:
    safe_name = html.escape(recipient_name or 'Resident')
    safe_code = html.escape(code)
    safe_url = html.escape(reset_url, quote=True)
    return f"""<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#f4f7f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr>
            <td style="background:linear-gradient(135deg,#020F0A,#006B3F);padding:20px 24px;">
              <div style="color:#34D399;font-size:11px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;">ACCOUNT SECURITY</div>
              <div style="color:#ffffff;font-size:20px;font-weight:800;margin-top:4px;">Fix9ja Password Recovery</div>
            </td>
          </tr>
          <tr>
            <td style="padding:24px;">
              <p style="margin:0 0 12px 0;font-size:14px;color:#475569;">Hello {safe_name},</p>
              <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#334155;">
                Use the single-use verification code below to reset your Fix9ja account password. This code expires in <strong>{expires_minutes} minutes</strong>.
              </p>
              <div style="margin:20px 0;padding:18px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;text-align:center;">
                <div style="font-size:32px;font-weight:800;letter-spacing:8px;color:#065f46;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;">{safe_code}</div>
              </div>
              <p style="margin:0 0 16px 0;font-size:13px;line-height:1.6;color:#475569;">
                Enter this code in the Fix9ja app or on the web reset page:
                <a href="{safe_url}" style="color:#008751;font-weight:700;text-decoration:underline;">Reset Password</a>
              </p>
              <p style="margin:0;font-size:12.5px;line-height:1.5;color:#64748b;">
                If you did not request a password reset, you can safely ignore this email. Never share this code with anyone.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background:#f8fafc;padding:14px 24px;border-top:1px solid #e2e8f0;font-size:11.5px;color:#64748b;">
              Sent by Fix9ja • Nigeria Civic Infrastructure &amp; Public Works Platform
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""


def send_password_reset_code_email(
    to_email: str,
    recipient_name: str,
    code: str,
    expires_minutes: int = 15,
) -> bool:
    """
    Delivers a 6-digit password recovery code via configured Django email backend.
    NEVER logs the verification code, reset hash, or password.
    Returns True on delivery success, False on failure.
    """
    if not is_password_reset_email_ready():
        return False

    clean_email = (to_email or '').strip()
    if not clean_email or '@' not in clean_email:
        return False

    web_base = getattr(settings, 'FRONTEND_WEB_URL', 'https://fix9ja-web.onrender.com').rstrip('/')
    reset_url = f'{web_base}/auth/reset'
    from_email = getattr(settings, 'DEFAULT_FROM_EMAIL', '') or getattr(settings, 'EMAIL_HOST_USER', '')

    subject = '[Fix9ja] Your Password Reset Verification Code'
    text_body = (
        f"Hello {recipient_name or 'Resident'},\n\n"
        f"Your Fix9ja password reset verification code is: {code}\n\n"
        f"This code expires in {expires_minutes} minutes and can only be used once.\n"
        f"Enter it in the Fix9ja app or at: {reset_url}\n\n"
        "If you did not request a password reset, you can safely ignore this email.\n"
        "— Fix9ja Civic Network"
    )
    html_body = _build_password_reset_html(
        recipient_name=recipient_name or 'Resident',
        code=code,
        expires_minutes=expires_minutes,
        reset_url=reset_url,
    )

    try:
        connection = get_connection(fail_silently=False)
        msg = EmailMultiAlternatives(
            subject=subject,
            body=text_body,
            from_email=from_email,
            to=[clean_email],
            connection=connection,
        )
        msg.attach_alternative(html_body, 'text/html')
        sent_count = msg.send(fail_silently=False)
        return bool(sent_count and sent_count > 0)
    except Exception as exc:
        # Log only the exception type so SMTP/email payloads or codes can never appear in logs
        logger.warning("Fix9ja password reset email delivery failed (%s).", exc.__class__.__name__)
        return False


def send_admin_warning_email(
    *,
    to_email: str,
    recipient_name: str,
    title: str,
    message: str,
    category: str = 'OTHER',
    report_url: str | None = None,
) -> bool:
    """
    Sends an official Administrator warning/caution directly to the user's
    registered email address (in addition to in-app/mobile push notifications).
    """
    if not is_password_reset_email_ready():
        return False

    clean_email = (to_email or '').strip()
    if not clean_email or '@' not in clean_email:
        return False

    web_base = getattr(settings, 'FRONTEND_WEB_URL', 'https://fix9ja-web.onrender.com').rstrip('/')
    target_url = report_url or f'{web_base}/notifications'
    from_email = getattr(settings, 'DEFAULT_FROM_EMAIL', '') or getattr(settings, 'EMAIL_HOST_USER', '')

    subject = f'[Fix9ja Official Caution] {title[:120]}'
    text_body = (
        f"Hello {recipient_name or 'Resident'},\n\n"
        f"{title}\n"
        f"Category: {category.replace('_', ' ').title()}\n\n"
        f"{message}\n\n"
        f"View details in Fix9ja: {target_url}\n\n"
        "— Fix9ja Administration"
    )
    html_body = _build_email_html(
        title=title,
        message=message,
        recipient_name=recipient_name or 'Resident',
        report_url=target_url,
        badge_label='OFFICIAL ADMIN WARNING & CAUTION',
    )

    try:
        connection = get_connection(fail_silently=False)
        msg = EmailMultiAlternatives(
            subject=subject,
            body=text_body,
            from_email=from_email,
            to=[clean_email],
            connection=connection,
        )
        msg.attach_alternative(html_body, 'text/html')
        sent_count = msg.send(fail_silently=False)
        return bool(sent_count and sent_count > 0)
    except Exception as exc:
        logger.warning("Fix9ja admin warning email delivery failed (%s).", exc.__class__.__name__)
        return False
