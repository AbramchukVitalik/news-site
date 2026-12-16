import nodemailer from 'nodemailer';

function getTransport() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const from = process.env.MAIL_FROM || process.env.SMTP_USER;

  if (!host || !from) {
    throw new Error('SMTP_HOST and MAIL_FROM (or SMTP_USER) must be configured');
  }

  const options = {
    host,
    port,
    secure: process.env.SMTP_SECURE === 'true' || port === 465,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000
  };

  if (process.env.SMTP_USER) {
    options.auth = {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS || ''
    };
  }

  return {
    transporter: nodemailer.createTransport(options),
    from
  };
}

export async function sendPasswordResetEmail({ to, resetUrl, expiresInMinutes = 60 }) {
  const { transporter, from } = getTransport();

  try {
    await transporter.sendMail({
      from,
      to,
      subject: 'Восстановление пароля — Пульс',
      text: [
        'Здравствуйте!',
        '',
        'Чтобы задать новый пароль для аккаунта Пульс, перейдите по ссылке:',
        resetUrl,
        '',
        `Ссылка действительна ${expiresInMinutes} минут.`,
        'Если вы не запрашивали восстановление пароля, просто проигнорируйте это письмо.'
      ].join('\n'),
      html: `
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#172033;line-height:1.6">
          <h1 style="font-size:24px">Восстановление пароля</h1>
          <p>Вы запросили смену пароля для аккаунта на портале «Пульс».</p>
          <p><a href="${resetUrl}" style="display:inline-block;padding:12px 18px;background:#e74f35;color:#fff;text-decoration:none;border-radius:6px">Задать новый пароль</a></p>
          <p>Ссылка действительна ${expiresInMinutes} минут.</p>
          <p>Если вы не запрашивали восстановление, проигнорируйте это письмо.</p>
        </div>
      `
    });
  } finally {
    transporter.close();
  }
}
