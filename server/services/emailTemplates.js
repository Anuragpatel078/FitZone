const escapeHtml = (value) => String(value).replace(
  /[&<>"']/g,
  (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]
);

const buildActionEmail = ({
  title,
  heading,
  message,
  actionLabel,
  actionUrl,
  expiry,
  ignoreMessage,
}) => {
  const safeTitle = escapeHtml(title);
  const safeHeading = escapeHtml(heading);
  const safeMessage = escapeHtml(message);
  const safeActionLabel = escapeHtml(actionLabel);
  const safeActionUrl = escapeHtml(actionUrl);
  const safeExpiry = escapeHtml(expiry);
  const safeIgnoreMessage = escapeHtml(ignoreMessage);

  return {
    subject: title,
    text: [
      heading,
      "",
      message,
      "",
      `${actionLabel}: ${actionUrl}`,
      "",
      `This link expires in ${expiry}.`,
      ignoreMessage,
      "",
      "FITZONE",
    ].join("\n"),
    html: `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light">
    <title>${safeTitle}</title>
    <style>
      @media only screen and (max-width: 600px) {
        .email-card { padding: 28px 20px !important; }
        .email-heading { font-size: 24px !important; }
        .email-action { display: block !important; text-align: center !important; }
      }
    </style>
  </head>
  <body style="margin:0;background:#f3f4f1;font-family:Arial,Helvetica,sans-serif;color:#171914;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f4f1;padding:32px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;">
            <tr>
              <td style="padding:0 0 16px;font-size:20px;font-weight:800;letter-spacing:2px;color:#171914;">FITZONE</td>
            </tr>
            <tr>
              <td class="email-card" style="padding:40px;background:#ffffff;border:1px solid #e1e3dc;border-radius:12px;">
                <h1 class="email-heading" style="margin:0 0 16px;font-size:28px;line-height:1.25;color:#171914;">${safeHeading}</h1>
                <p style="margin:0 0 24px;font-size:16px;line-height:1.6;color:#4c5048;">${safeMessage}</p>
                <p style="margin:0 0 24px;">
                  <a class="email-action" href="${safeActionUrl}" style="display:inline-block;padding:14px 22px;border-radius:6px;background:#c8f31d;color:#171914;font-size:15px;font-weight:700;text-decoration:none;">${safeActionLabel}</a>
                </p>
                <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#65695f;">This link expires in ${safeExpiry}.</p>
                <p style="margin:0;font-size:14px;line-height:1.6;color:#65695f;">${safeIgnoreMessage}</p>
              </td>
            </tr>
            <tr>
              <td style="padding:18px 4px;font-size:12px;line-height:1.5;color:#65695f;">This is an automated security email from FITZONE. Please do not reply.</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`,
  };
};

export const createVerificationEmail = ({ verificationUrl }) =>
  buildActionEmail({
    title: "Verify your FITZONE email address",
    heading: "Verify your email address",
    message:
      "Confirm this email address to finish setting up your FITZONE account.",
    actionLabel: "Verify email",
    actionUrl: verificationUrl,
    expiry: "24 hours",
    ignoreMessage:
      "If you did not create a FITZONE account, you can safely ignore this email.",
  });

export const createVerificationResendEmail = ({ verificationUrl }) =>
  buildActionEmail({
    title: "Your FITZONE verification link",
    heading: "Finish verifying your email",
    message:
      "As requested, here is a fresh link to verify your FITZONE email address.",
    actionLabel: "Verify email",
    actionUrl: verificationUrl,
    expiry: "24 hours",
    ignoreMessage:
      "If you did not request this link, you can safely ignore this email.",
  });

export const createPasswordResetEmail = ({ resetUrl }) =>
  buildActionEmail({
    title: "Reset your FITZONE password",
    heading: "Password reset requested",
    message:
      "Use the secure link below to choose a new password for your FITZONE account.",
    actionLabel: "Reset password",
    actionUrl: resetUrl,
    expiry: "15 minutes",
    ignoreMessage:
      "If you did not request a password reset, you can safely ignore this email. Your password will not change.",
  });

export const createContactEmail = ({
  name,
  email,
  phone,
  subject,
  message,
}) => {
  const safeName = escapeHtml(name);
  const safeEmail = escapeHtml(email);
  const safePhone = escapeHtml(phone || "Not provided");
  const safeSubject = escapeHtml(subject);
  const safeMessage = escapeHtml(message).replace(/\r?\n/g, "<br>");

  return {
    subject: `[FITZONE Contact] ${subject}`,
    text: [
      "A new FITZONE contact form message was submitted.",
      "",
      `Name: ${name}`,
      `Email: ${email}`,
      `Phone: ${phone || "Not provided"}`,
      `Subject: ${subject}`,
      "",
      message,
    ].join("\n"),
    html: `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>FITZONE contact inquiry</title>
  </head>
  <body style="margin:0;background:#f3f4f1;font-family:Arial,Helvetica,sans-serif;color:#171914;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f4f1;padding:32px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border:1px solid #e1e3dc;border-radius:12px;padding:32px;">
            <tr><td><h1 style="margin:0 0 20px;font-size:24px;">New contact inquiry</h1></td></tr>
            <tr><td style="padding:6px 0;"><strong>Name:</strong> ${safeName}</td></tr>
            <tr><td style="padding:6px 0;"><strong>Email:</strong> ${safeEmail}</td></tr>
            <tr><td style="padding:6px 0;"><strong>Phone:</strong> ${safePhone}</td></tr>
            <tr><td style="padding:6px 0;"><strong>Subject:</strong> ${safeSubject}</td></tr>
            <tr><td style="padding:16px 0 0;border-top:1px solid #e1e3dc;line-height:1.6;">${safeMessage}</td></tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`,
  };
};
