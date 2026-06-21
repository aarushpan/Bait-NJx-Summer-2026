const express = require('express');
const bodyParser = require('body-parser');
const nodemailer = require('nodemailer');
const app = express();
const port = process.env.PORT || 3000;

app.use(bodyParser.json());

app.post('/api/alert', async (req, res) => {
  const {
    protectedName,
    guardianEmail,
    url,
    reasons,
    fieldsFilled,
    fakeIdentity,
  } = req.body || {};

  if (!guardianEmail || !url || !reasons || !fakeIdentity) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  try {
    let transporter;
    const smtpHost = process.env.SMTP_HOST;
    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASS;
    const smtpPort = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 587;
    let previewUrl = null;

    if (smtpHost && smtpUser && smtpPass) {
      transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });
    } else {
      const testAccount = await nodemailer.createTestAccount();
      transporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        },
      });
    }

    const info = await transporter.sendMail({
      from: `BAIT Alert <${process.env.EMAIL_FROM || 'bait@example.com'}>`,
      to: guardianEmail,
      subject: `BAIT phishing alert for ${protectedName || 'your protected user'}`,
      text: `BAIT detected a phishing page at ${url}.

Reasons: ${Array.isArray(reasons) ? reasons.join(', ') : reasons}
Fields filled: ${fieldsFilled}
Fake identity:
  Name: ${fakeIdentity.name}
  Email: ${fakeIdentity.email}
  Phone: ${fakeIdentity.phone}
  Card: ${fakeIdentity.cardNumber}
`,
    });

    if (!smtpHost || !smtpUser || !smtpPass) {
      previewUrl = nodemailer.getTestMessageUrl(info);
    }

    console.log('Alert email sent:', info.messageId, previewUrl ? `preview: ${previewUrl}` : '');
    return res.json({ success: true, messageId: info.messageId, previewUrl });
  } catch (error) {
    console.error('Failed to send alert email', error);
    return res.status(500).json({ error: 'Failed to send email' });
  }
});

app.get('/', (req, res) => {
  res.send('BAIT alert backend is running. POST to /api/alert');
});

app.listen(port, () => {
  console.log(`BAIT backend listening on http://localhost:${port}`);
});
