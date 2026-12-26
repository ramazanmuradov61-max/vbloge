// Explicit operator command. Never run as part of startup or tests.
const { ORIGIN, BOT_SECRET, BOT_TOKEN, TELEGRAM_ENABLED } = process.env
if (
  TELEGRAM_ENABLED !== '1' ||
  !BOT_TOKEN ||
  !/^[\w-]{32,256}$/.test(BOT_SECRET || '') ||
  !ORIGIN?.startsWith('https://') ||
  new URL(ORIGIN).origin !== ORIGIN
)
  throw Error('Configure Telegram and HTTPS first')
try {
  const response = await fetch('https://api.telegram.org/bot' + BOT_TOKEN + '/setWebhook', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      url: ORIGIN + '/telegram/webhook',
      secret_token: BOT_SECRET,
      allowed_updates: ['message'],
    }),
    signal: AbortSignal.timeout(10000),
  })
  if (!response.ok || !(await response.json()).ok) throw Error()
  console.log('Webhook configured')
} catch {
  console.error('Webhook setup failed')
  process.exitCode = 1
}
