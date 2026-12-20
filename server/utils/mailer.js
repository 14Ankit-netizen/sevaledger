import nodemailer from "nodemailer";
import { config } from "../config.js";

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  if (!config.smtp.host) return null;
  transporter = nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.secure,
    auth: config.smtp.user
      ? { user: config.smtp.user, pass: config.smtp.pass }
      : undefined,
  });
  return transporter;
}

export async function sendEmail({ to, subject, text, html }) {
  const mailer = getTransporter();
  if (!mailer) {
    console.log(`\n[Email Preview - SMTP not configured]\nTo: ${to}\nSubject: ${subject}\n${text}\n`);
    return { delivered: false, preview: true };
  }
  await mailer.sendMail({
    from: config.smtp.from,
    to,
    subject,
    text,
    html,
  });
  return { delivered: true, preview: false };
}

/**
 * Sends a notification email only when SMTP is configured, skipping silently otherwise
 * and catching delivery errors so notification failures never abort primary mutations.
 */
export async function sendEmailIfConfigured({ to, subject, text, html }) {
  const mailer = getTransporter();
  if (!mailer) {
    return { delivered: false, skipped: true };
  }
  try {
    await mailer.sendMail({
      from: config.smtp.from,
      to,
      subject,
      text,
      html,
    });
    return { delivered: true, skipped: false };
  } catch (err) {
    console.error("[Email Notice] Failed to deliver notification email:", err.message);
    return { delivered: false, skipped: false };
  }
}
