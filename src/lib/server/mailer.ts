import nodemailer from "nodemailer";

export interface OtpMailResult {
  deliveredViaSmtp: boolean;
  devOtp?: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildOtpHtmlEmail(params: {
  email: string;
  otp: string;
  purpose: "login" | "signup" | "google_link";
  expiryMinutes: number;
}): string {
  const safeEmail = escapeHtml(params.email);
  const digits = params.otp.split("");
  const actionLabel =
    params.purpose === "signup"
      ? "ACCOUNT REGISTRATION"
      : params.purpose === "google_link"
        ? "GOOGLE SIGN-IN LINKING"
        : "COMMAND CENTER SIGN-IN";
  const headline =
    params.purpose === "signup"
      ? "Verify your NLAMS official account"
      : "Authenticate your NLAMS session";
  const subtitle =
    params.purpose === "signup"
      ? "Enter the 6-digit security code below to activate your NLAMS workspace access."
      : "Enter the 6-digit security code below to sign in to the National Land Acquisition Management System.";

  const digitCells = digits
    .map(
      (d) =>
        `<td align="center" valign="middle" width="44" height="54" bgcolor="#031515" style="background-color:#031515;border:1px solid #264848;border-radius:10px;font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:26px;font-weight:700;color:#ABFF02;line-height:54px;">${escapeHtml(d)}</td>`
    )
    .join('<td width="8" style="font-size:0;line-height:0;">&nbsp;</td>');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>NLAMS Verification Code</title>
</head>
<body style="margin:0;padding:0;background-color:#021010;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#021010" style="background-color:#021010;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:540px;background-color:#052424;border:1px solid #163C3C;border-radius:18px;overflow:hidden;">
          <!-- Top Accent Bar -->
          <tr>
            <td height="4" bgcolor="#ABFF02" style="background:linear-gradient(90deg,#ABFF02 0%,#5DFBC1 50%,#FB6B3C 100%);font-size:0;line-height:0;">&nbsp;</td>
          </tr>

          <!-- Header Brand -->
          <tr>
            <td style="padding:28px 32px 20px 32px;border-bottom:1px solid #123535;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td align="left" valign="middle">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td width="32" height="32" align="center" valign="middle" bgcolor="#ABFF02" style="background-color:#ABFF02;border-radius:999px;font-size:12px;font-weight:800;color:#052424;letter-spacing:0.5px;">NL</td>
                        <td width="10">&nbsp;</td>
                        <td style="font-size:13px;font-weight:800;letter-spacing:2.2px;color:#FFFFFF;">
                          NLAMS <span style="color:#FB6B3C;">PORTAL</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display:inline-block;padding:5px 10px;border-radius:999px;background-color:#0B3131;border:1px solid #204C4C;font-family:'SFMono-Regular',Consolas,monospace;font-size:10px;font-weight:600;letter-spacing:1.2px;color:#5DFBC1;">
                      ${actionLabel}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td style="padding:30px 32px 24px 32px;">
              <h1 style="margin:0 0 10px 0;font-size:22px;font-weight:700;line-height:1.3;color:#FFFFFF;">
                ${headline}
              </h1>
              <p style="margin:0 0 24px 0;font-size:14px;line-height:1.6;color:#B8CECE;">
                ${subtitle}
              </p>

              <!-- OTP Box -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#041B1B" style="background-color:#041B1B;border:1px solid #1E4747;border-radius:14px;">
                <tr>
                  <td align="center" style="padding:20px 16px 10px 16px;">
                    <span style="font-family:'SFMono-Regular',Consolas,monospace;font-size:10px;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:#82A5A5;">
                      ONE-TIME VERIFICATION CODE
                    </span>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding:8px 16px 20px 16px;">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        ${digitCells}
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding:0 16px 18px 16px;">
                    <span style="display:inline-block;padding:4px 12px;border-radius:999px;background-color:#1D2719;border:1px solid #3C591A;font-family:'SFMono-Regular',Consolas,monospace;font-size:11px;color:#ABFF02;">
                      Valid for ${params.expiryMinutes} minutes
                    </span>
                  </td>
                </tr>
              </table>

              <!-- Account Metadata -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:20px;background-color:#031818;border:1px solid #123333;border-radius:10px;">
                <tr>
                  <td style="padding:12px 16px;font-size:12px;line-height:1.5;color:#93B2B2;">
                    Requested for: <strong style="color:#FFFFFF;font-family:'SFMono-Regular',Consolas,monospace;">${safeEmail}</strong>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer Notice -->
          <tr>
            <td style="padding:18px 32px 26px 32px;background-color:#031717;border-top:1px solid #123535;">
              <p style="margin:0 0 8px 0;font-size:12px;line-height:1.55;color:#89A6A6;">
                For security, never share this code or forward this email. NLAMS personnel will never ask you for your OTP.
              </p>
              <p style="margin:0;font-family:'SFMono-Regular',Consolas,monospace;font-size:10px;letter-spacing:0.6px;color:#527373;">
                NATIONAL LAND ACQUISITION MANAGEMENT SYSTEM • AUTOMATED SECURITY DISPATCH
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendOtpEmail(params: {
  email: string;
  otp: string;
  purpose: "login" | "signup" | "google_link";
  expiryMinutes: number;
}): Promise<OtpMailResult> {
  const host = process.env.SMTP_HOST || "localhost";
  const port = Number(process.env.SMTP_PORT || 1025);
  const secure = process.env.SMTP_SECURE === "true" || port === 465;
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const from = process.env.SMTP_FROM || "noreply@nlams.gov.in";
  const isProd = process.env.NODE_ENV === "production";
  const devLogOtp = process.env.DEV_LOG_OTP === "true";

  const subject =
    params.purpose === "signup"
      ? `Verify your NLAMS account — OTP: ${params.otp}`
      : `Your NLAMS sign-in verification code: ${params.otp}`;

  let deliveredViaSmtp = false;

  try {
    const hasAuth = Boolean(user && pass);
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      ...(hasAuth ? { auth: { user, pass } } : {}),
      connectionTimeout: hasAuth ? 5000 : 1500,
      greetingTimeout: hasAuth ? 5000 : 1500,
      socketTimeout: hasAuth ? 10000 : 3000,
    });

    await transporter.sendMail({
      from,
      to: params.email,
      subject,
      text: `Your NLAMS 6-digit verification code is ${params.otp}. It expires in ${params.expiryMinutes} minutes.`,
      html: buildOtpHtmlEmail(params),
    });
    deliveredViaSmtp = true;
  } catch (err) {
    console.warn(
      "[NLAMS Mailer] SMTP delivery failed:",
      err instanceof Error ? err.message : err,
    );
    if (isProd) {
      throw new Error("Failed to deliver OTP email via SMTP.", { cause: err });
    }
  }

  if (!isProd && devLogOtp) {
    console.log(
      `\n[NLAMS DEV OTP] email=${params.email} purpose=${params.purpose} otp=${params.otp} smtp=${deliveredViaSmtp}\n`,
    );
  }

  return {
    deliveredViaSmtp,
    ...(!isProd && devLogOtp && !deliveredViaSmtp
      ? { devOtp: params.otp }
      : {}),
  };
}
