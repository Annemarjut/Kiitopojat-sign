import nodemailer from 'nodemailer'

export const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST!,
  port: Number(process.env.SMTP_PORT || 587),
  secure: false,              // Office365 STARTTLS
  auth: { user: process.env.SMTP_USER!, pass: process.env.SMTP_PASS! },
  requireTLS: true,
  tls: { ciphers: 'TLSv1.2' }
})

export async function sendSignedMail({ to, cc, subject, text, attachment }: {
  to: string | string[]
  cc?: string | string[]
  subject: string
  text: string
  attachment: { filename: string; content: Buffer }
}) {
  const from = process.env.FROM_EMAIL!
  await transporter.sendMail({ from, to, cc, subject, text, attachments: [attachment] })
}
