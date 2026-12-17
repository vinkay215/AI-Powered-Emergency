"""Responsive, email-client-safe account emails following the supplied style."""

from html import escape

from app.core.config import settings


class EmailBody(str):
    """Plain-text content with an HTML alternative for the existing mailer."""

    def __new__(cls, text: str, html: str):
        value = super().__new__(cls, text)
        value.html = html
        return value


def _app_url(path: str) -> str:
    origin = settings.cors_origins.split(",", maxsplit=1)[0].strip().rstrip("/")
    return escape(f"{origin}{path}", quote=True)


def _button(url: str, label: str) -> str:
    return f"""<table border="0" cellpadding="0" cellspacing="0" role="presentation" style="border-collapse:separate;">
      <tr><td align="center" bgcolor="#0a0a0a" style="border-radius:6px;">
        <a href="{url}" target="_blank" style="display:inline-block;background:#0a0a0a;color:#ffffff;font-size:14px;font-weight:600;line-height:120%;text-decoration:none;padding:13px 28px;border-radius:6px;">{escape(label)}</a>
      </td></tr>
    </table>"""


def _layout(title: str, preheader: str, content: str) -> str:
    return f"""<!doctype html>
<html lang="vi" dir="ltr" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <title>{escape(title)}</title>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <style type="text/css">
    body {{ margin:0; padding:0; -webkit-text-size-adjust:100%; background-color:#ffffff; }}
    table, td {{ border-collapse:collapse; mso-table-lspace:0pt; mso-table-rspace:0pt; }}
    a {{ color:#0a0a0a; text-decoration:underline; }}
    @media only screen and (max-width:480px) {{ .email-pad {{ padding-left:22px !important; padding-right:22px !important; }} }}
  </style>
  <!--[if !mso]><!-->
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&amp;display=swap" rel="stylesheet" type="text/css">
  <!--<![endif]-->
</head>
<body style="margin:0;padding:0;background-color:#ffffff;font-family:Inter,Arial,Helvetica,sans-serif;">
  <div style="display:none;font-size:1px;color:#ffffff;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">{escape(preheader)}</div>
  <div style="margin:0 auto;max-width:600px;">
    <table align="center" border="0" cellpadding="0" cellspacing="0" role="presentation" style="width:100%;">
      <tbody>
        <tr><td class="email-pad" style="padding:40px 40px 20px;text-align:left;">
          <span style="font-size:16px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:#0a0a0a;">TriageFlow</span>
          <span style="padding-left:8px;color:#a3a3a3;font-size:11px;letter-spacing:.08em;text-transform:uppercase;">Khoa Cấp cứu</span>
        </td></tr>
        <tr><td class="email-pad" style="padding:24px 40px 0;text-align:left;">
          <h1 style="margin:0 0 16px;font-size:26px;font-weight:700;letter-spacing:-.02em;line-height:1.2;color:#0a0a0a;">{escape(title)}</h1>
          {content}
        </td></tr>
        <tr><td class="email-pad" style="padding:40px;text-align:left;font-size:12px;line-height:1.7;color:#a3a3a3;">
          TriageFlow · Hệ thống hỗ trợ tiếp nhận, phân loại và điều phối bệnh nhân tại Khoa Cấp cứu.<br>
          Email tự động liên quan đến bảo mật tài khoản. Vui lòng không chuyển tiếp thư này.
        </td></tr>
      </tbody>
    </table>
  </div>
</body></html>"""


def password_reset_email(otp: str) -> EmailBody:
    safe_otp = escape(otp)
    page_url = _app_url("/quen-mat-khau")
    content = f"""<p style="margin:0;font-size:15px;line-height:1.65;color:#404040;">Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản TriageFlow của bạn. Nhập mã xác thực sau để tiếp tục:</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:24px;border-collapse:collapse;background:#f5f5f5;border:1px solid #e5e5e5;">
        <tr><td align="center" style="padding:14px 18px 4px;color:#737373;font-size:10px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;">Mã xác thực · Có hiệu lực 5 phút</td></tr>
        <tr><td align="center" style="padding:5px 18px 17px;font-family:Consolas,'Courier New',monospace;font-size:30px;font-weight:700;letter-spacing:.22em;color:#0a0a0a;">{safe_otp}</td></tr>
      </table>
      <div style="padding-top:24px;">{_button(page_url, "Nhập mã đặt lại mật khẩu")}</div>
      <p style="margin:14px 0 0;font-size:13px;line-height:1.65;color:#737373;">Mã chỉ dùng được một lần. Nếu hết hạn, hãy gửi yêu cầu mới tại <a href="{page_url}">trang quên mật khẩu</a>.</p>
      <div style="margin-top:24px;border-top:1px solid #f0f0f0;padding-top:22px;">
        <p style="margin:0 0 7px;font-size:14px;font-weight:600;color:#0a0a0a;">Bạn không yêu cầu mã này?</p>
        <p style="margin:0;font-size:14px;line-height:1.65;color:#525252;">Bỏ qua email này. Mật khẩu hiện tại sẽ không thay đổi. Không chia sẻ mã với bất kỳ ai.</p>
      </div>"""
    plain = f"Mã xác thực đặt lại mật khẩu TriageFlow: {otp}\nMã có hiệu lực 5 phút và chỉ sử dụng được một lần."
    return EmailBody(
        plain, _layout("Đặt lại mật khẩu", "Mã xác thực đặt lại mật khẩu có hiệu lực trong 5 phút.", content)
    )


def account_credentials_email(email: str, password: str) -> EmailBody:
    safe_email, safe_password = escape(email), escape(password)
    login_url = _app_url("/dang-nhap")
    content = f"""<p style="margin:0;font-size:15px;line-height:1.65;color:#404040;">Chào mừng bạn đến với <strong style="color:#0a0a0a;">TriageFlow</strong>! Tài khoản của bạn đã được tạo. Dưới đây là thông tin truy cập:</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:24px;border-collapse:collapse;background:#fafafa;border:1px solid #e5e5e5;">
        <tr><td style="padding:15px 18px 5px;color:#737373;font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;">Trang đăng nhập</td></tr>
        <tr><td style="padding:0 18px 14px;font-size:14px;line-height:1.5;"><a href="{login_url}" style="color:#0a0a0a;word-break:break-all;">{login_url}</a></td></tr>
        <tr><td style="padding:12px 18px 5px;border-top:1px solid #eeeeee;color:#737373;font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;">Tên đăng nhập</td></tr>
        <tr><td style="padding:0 18px 14px;font-family:Consolas,'Courier New',monospace;font-size:14px;font-weight:600;color:#0a0a0a;word-break:break-word;">{safe_email}</td></tr>
        <tr><td style="padding:12px 18px 5px;border-top:1px solid #eeeeee;color:#737373;font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;">Mật khẩu tạm thời</td></tr>
        <tr><td style="padding:0 18px 16px;font-family:Consolas,'Courier New',monospace;font-size:17px;font-weight:700;color:#0a0a0a;word-break:break-all;">{safe_password}</td></tr>
      </table>
      <div style="padding-top:24px;">{_button(login_url, "Truy cập hệ thống")}</div>
      <div style="margin-top:24px;border-top:1px solid #f0f0f0;padding-top:22px;">
        <p style="margin:0 0 7px;font-size:14px;font-weight:600;color:#0a0a0a;">Bước tiếp theo</p>
        <p style="margin:0;font-size:14px;line-height:1.65;color:#525252;">Đăng nhập và đổi mật khẩu ngay trong lần truy cập đầu tiên. Vui lòng giữ kín thông tin đăng nhập.</p>
      </div>"""
    plain = f"Trang đăng nhập: {login_url}\nTên đăng nhập: {email}\nMật khẩu tạm thời: {password}\nHãy đổi mật khẩu ngay sau lần đăng nhập đầu tiên."
    preview = f"Tài khoản TriageFlow của {email} đã sẵn sàng. Hãy đổi mật khẩu sau khi đăng nhập."
    return EmailBody(plain, _layout("Thông tin đăng nhập tài khoản", preview, content))


def admin_password_reset_email(email: str, password: str) -> EmailBody:
    safe_email, safe_password = escape(email), escape(password)
    login_url = _app_url("/dang-nhap")
    content = f"""<p style="margin:0;font-size:15px;line-height:1.65;color:#404040;">Quản trị viên vừa cấp mật khẩu mới cho tài khoản <strong style="color:#0a0a0a;">{safe_email}</strong>. Dùng mật khẩu tạm bên dưới để đăng nhập:</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:24px;border-collapse:collapse;background:#f5f5f5;border:1px solid #e5e5e5;">
        <tr><td align="center" style="padding:11px 16px 4px;color:#737373;font-size:10px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;">Mật khẩu tạm thời mới</td></tr>
        <tr><td align="center" style="padding:4px 16px 16px;font-family:Consolas,'Courier New',monospace;font-size:19px;font-weight:700;letter-spacing:.06em;color:#0a0a0a;word-break:break-all;">{safe_password}</td></tr>
      </table>
      <div style="padding-top:24px;">{_button(login_url, "Đăng nhập ngay")}</div>
      <div style="margin-top:24px;border-top:1px solid #f0f0f0;padding-top:22px;">
        <p style="margin:0 0 7px;font-size:14px;font-weight:600;color:#0a0a0a;">Lưu ý bảo mật</p>
        <p style="margin:0;font-size:14px;line-height:1.65;color:#525252;">Hệ thống sẽ yêu cầu bạn đổi mật khẩu ngay trong lần đăng nhập tiếp theo. Không chia sẻ hoặc chuyển tiếp email này. Nếu bạn không yêu cầu cấp lại mật khẩu, hãy liên hệ quản trị viên.</p>
      </div>"""
    plain = f"Tài khoản: {email}\nMật khẩu tạm thời mới: {password}\nĐăng nhập tại: {login_url}\nHệ thống sẽ yêu cầu bạn đổi mật khẩu sau khi đăng nhập."
    preview = f"Mật khẩu mới đã được cấp cho tài khoản TriageFlow của {email}. Vui lòng đổi lại sau khi đăng nhập."
    return EmailBody(plain, _layout("Cấp mật khẩu mới", preview, content))
