import { readFile } from 'node:fs/promises'
import { z } from 'zod'

const credentials = z.object({
  client_id: z.string().min(1),
  client_secret: z.string().min(1),
  refresh_token: z.string().min(1),
})

export async function sendInvitationEmail(recipient: string, path: string, expiresAt: Date) {
  const file = process.env.NHIH_INVITATION_GMAIL_TOKEN_FILE || '/var/lib/nhih-monitor/oauth/token.json'
  const token = credentials.parse(JSON.parse(await readFile(file, 'utf8')))
  const origin = new URL(process.env.NHIH_INVITATION_ORIGIN || 'https://nhih-ops.tailecbac3.ts.net')
  if (origin.protocol !== 'https:') throw new Error('Invitation origin requires HTTPS')
  const link = new URL(path, origin)
  const expiry = new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Freetown',
  }).format(expiresAt)
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({ ...token, grant_type: 'refresh_token' }),
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw new Error('Invitation email authorization failed')
  const access = z.object({ access_token: z.string().min(1) }).parse(await response.json())
  const body = [
    'You have been invited to join NHIH Connect, the National Health Information Hub staff workspace.',
    '', 'Activate your account using this private link:', link.href,
    '', 'This link expires on ' + expiry + ' (Freetown time).',
    '', 'National Health Information Hub',
  ].join('\r\n')
  const message = [
    'From: National Health Information Hub <nationalhealthinformationhub@gmail.com>',
    'To: ' + recipient,
    'Subject: Activate your NHIH Connect account',
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    (Buffer.from(body).toString('base64').match(/.{1,76}/g) || []).join('\r\n'),
  ].join('\r\n')
  const sent = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + access.access_token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw: Buffer.from(message).toString('base64url') }),
    signal: AbortSignal.timeout(8000),
  })
  return sent.ok
}
