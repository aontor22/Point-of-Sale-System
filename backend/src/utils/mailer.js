const nodemailer = require("nodemailer");
const { getGmailConfig, sendGmail } = require("./gmailTransport");
const {
  clampInteger,
  getSettingsValues,
} = require("./settingsPolicy");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const getCompanyMailerConfig = async (companyId) => {
  const smtp = await getSettingsValues({
    companyId,
    section: "system",
    page: "email",
    defaults: {
      smtpHost: "",
      smtpPort: 587,
      smtpUsername: "",
      smtpPassword: "",
      smtpFromName: "Zensoft POS",
      smtpFromEmail: "",
    },
  });

  const host = String(smtp.smtpHost || "").trim();
  const port = clampInteger(smtp.smtpPort, 587, 1, 65535);
  const username = String(smtp.smtpUsername || "").trim();
  const password = String(smtp.smtpPassword || "");
  const fromEmail = String(smtp.smtpFromEmail || username).trim();

  if (!host) {
    const error = new Error("SMTP host is not configured");
    error.statusCode = 400;
    throw error;
  }
  if (!fromEmail || !EMAIL_PATTERN.test(fromEmail)) {
    const error = new Error("A valid SMTP from email is required");
    error.statusCode = 400;
    throw error;
  }

  return {
    host,
    port,
    secure: port === 465,
    auth: username ? { user: username, pass: password } : undefined,
    from: {
      name: String(smtp.smtpFromName || "Zensoft POS").trim() || "Zensoft POS",
      address: fromEmail,
    },
  };
};

const createCompanyTransporter = async (companyId) => {
  const config = await getCompanyMailerConfig(companyId);
  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: config.auth,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });

  return { transporter, config };
};

const sendCompanyEmail = async ({
  companyId,
  to,
  subject,
  text,
  html,
  verifyFirst = false,
}) => {
  const gmail = getGmailConfig(companyId, verifyFirst);
  if (gmail) return sendGmail({ config: gmail, to, subject, text, html, isTest: verifyFirst });

  const recipient = String(to || "").trim();
  if (!EMAIL_PATTERN.test(recipient)) {
    const error = new Error("A valid recipient email is required");
    error.statusCode = 400;
    throw error;
  }

  const { transporter, config } = await createCompanyTransporter(companyId);
  if (verifyFirst) await transporter.verify();

  const info = await transporter.sendMail({
    from: config.from,
    to: recipient,
    subject: String(subject || "Zensoft POS notification"),
    text: text || undefined,
    html: html || undefined,
  });

  return {
    sent: true,
    messageId: info.messageId || null,
    accepted: Array.isArray(info.accepted) ? info.accepted : [],
  };
};

module.exports = {
  EMAIL_PATTERN,
  createCompanyTransporter,
  getCompanyMailerConfig,
  sendCompanyEmail,
};
