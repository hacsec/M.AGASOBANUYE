import nodemailer from 'nodemailer'

function configurationError() {
  const error = new Error('Password reset email is not configured.')
  error.code = 'PASSWORD_RESET_EMAIL_NOT_CONFIGURED'
  error.status = 503
  return error
}

function getConfiguration() {
  const {
    SMTP_HOST,
    SMTP_PORT = '587',
    SMTP_USER,
    SMTP_PASSWORD,
    MAIL_FROM,
    CLIENT_ORIGIN,
  } = process.env
  const port = Number(SMTP_PORT)
  const frontendOrigin = CLIENT_ORIGIN?.split(',')[0].trim()

  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASSWORD || !MAIL_FROM
    || !Number.isInteger(port) || port < 1 || port > 65535
    || !frontendOrigin) {
    throw configurationError()
  }

  let origin
  try {
    const candidate = frontendOrigin.includes('://') ? frontendOrigin : `https://${frontendOrigin}`
    origin = new URL(candidate).origin
  } catch {
    throw configurationError()
  }
  if (process.env.NODE_ENV === 'production' && !origin.startsWith('https://')) {
    throw configurationError()
  }

  return {
    host: SMTP_HOST,
    port,
    secure: port === 465,
    user: SMTP_USER,
    password: SMTP_PASSWORD,
    from: MAIL_FROM,
    origin,
  }
}

export const passwordResetMailer = {
  getConfiguration,

  buildResetUrl(token, configuration = getConfiguration()) {
    const url = new URL('/', configuration.origin)
    url.searchParams.set('resetToken', token)
    return url.toString()
  },

  async send(to, resetUrl, configuration = getConfiguration()) {
    const transport = nodemailer.createTransport({
      host: configuration.host,
      port: configuration.port,
      secure: configuration.secure,
      requireTLS: !configuration.secure,
      auth: {
        user: configuration.user,
        pass: configuration.password,
      },
    })
    try {
      await transport.sendMail({
        from: configuration.from,
        to,
        subject: 'Reset your M.AGASOBANUYE password',
        text: `Use this link within 30 minutes to reset your password:\n\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
        html: `<p>Use this link within 30 minutes to reset your password:</p><p><a href="${resetUrl}">Reset password</a></p><p>If you did not request this, you can ignore this email.</p>`,
      })
    } finally {
      transport.close()
    }
  },
}
