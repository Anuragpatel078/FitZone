class EmailService {
  checkConfiguration() {
    return !!(
      process.env.SMTP_HOST &&
      process.env.SMTP_PORT &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS &&
      process.env.EMAIL_FROM
    );
  }

  get isConfigured() {
    return this.checkConfiguration();
  }

  async sendEmail({ to, subject, html, text }) {
    if (!this.checkConfiguration()) {
      // Never log email bodies, reset URLs, or reset tokens
      console.warn(
        `Email service not configured (SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS/EMAIL_FROM). Skipped email "${subject}".`
      );
      return {
        success: false,
        configured: false,
        message: 'Email service not configured',
      };
    }

    try {
      const nodemailer = require('nodemailer');

      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT, 10) || 587,
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });

      await transporter.sendMail({
        from: process.env.EMAIL_FROM,
        to,
        subject,
        html,
        text,
      });

      return { success: true, configured: true, message: 'Email sent successfully' };
    } catch (error) {
      console.error('Email sending failed:', error.message);
      return { success: false, configured: true, message: 'Failed to send email' };
    }
  }

  async sendPasswordResetEmail(email, resetToken, userName) {
    const resetUrl = `${process.env.CLIENT_URL || 'http://localhost:5173'}/reset-password/${resetToken}`;

    const subject = 'FITZONE - Password Reset Request';
    const text = [
      `Hello ${userName || 'User'},`,
      '',
      'You requested a password reset for your FITZONE account.',
      '',
      'Please open the link below to reset your password:',
      resetUrl,
      '',
      'This link will expire in 10 minutes.',
      "If you didn't request this, please ignore this email.",
    ].join('\n');

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #D0F529; color: #0B0B0D; padding: 20px; text-align: center; }
          .content { padding: 30px 20px; background: #f9f9f9; }
          .button { display: inline-block; background: #D0F529; color: #0B0B0D; padding: 12px 24px; text-decoration: none; border-radius: 4px; font-weight: bold; }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>FITZONE</h1>
          </div>
          <div class="content">
            <p>Hello ${userName || 'User'},</p>
            <p>You requested a password reset for your FITZONE account.</p>
            <p style="text-align: center; margin: 30px 0;">
              <a href="${resetUrl}" class="button">Reset Your Password</a>
            </p>
            <p>This link will expire in <strong>10 minutes</strong>.</p>
            <p>If you didn't request this, please ignore this email.</p>
          </div>
          <div class="footer">
            <p>Best regards,<br>The FITZONE Team</p>
          </div>
        </div>
      </body>
      </html>
    `;

    return this.sendEmail({ to: email, subject, html, text });
  }

  async sendWelcomeEmail(email, userName) {
    const subject = 'Welcome to FITZONE!';
    const text = [
      `Hello ${userName || 'User'},`,
      '',
      'Welcome to FITZONE! Your account has been created successfully.',
      'You can now explore our facilities, trainers, and membership plans.',
    ].join('\n');

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #D0F529; color: #0B0B0D; padding: 20px; text-align: center; }
          .content { padding: 30px 20px; background: #f9f9f9; }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Welcome to FITZONE!</h1>
          </div>
          <div class="content">
            <p>Hello ${userName || 'User'},</p>
            <p>Your account has been created successfully.</p>
            <p>You can now explore our facilities, trainers, and membership plans.</p>
          </div>
          <div class="footer">
            <p>Best regards,<br>The FITZONE Team</p>
          </div>
        </div>
      </body>
      </html>
    `;

    return this.sendEmail({ to: email, subject, html, text });
  }
}

module.exports = new EmailService();
