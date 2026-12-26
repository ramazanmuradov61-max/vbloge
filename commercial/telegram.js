// Preparation only. No transport, webhook, token or Telegram identity is enabled.
// Caller must resolve a verified, opted-in recipient in the background worker.
const messages = new Map([
  ['morning', 'Готова сводка на сегодня. Откройте рабочий день.'],
  ['booking.new', 'Новое размещение в календаре.'],
  ['booking.changed', 'Условия размещения изменились.'],
  ['booking.0', 'Проверьте публикацию. Время размещения наступило.'],
  ...[48, 24, 3, 1].map((h) => ['booking.' + h, 'До размещения осталось не более ' + h + ' ч.']),
  ['lead.new', 'Поступила заявка на сопровождение.'],
  ['offer.application', 'Новый отклик на кампанию.'],
  ['offer.invite', 'Новое предложение о размещении.'],
  ['offer.counter', 'Собеседник предложил изменить условия.'],
  ['message.sent', 'У вас новое сообщение.'],
  ['deal.created', 'Условия размещения приняты.'],
  ['deal.creative', 'Креатив готов к согласованию.'],
  ['deal.revision', 'Запрошены правки.'],
  ['deal.approved', 'Публикация согласована.'],
  ['deal.report', 'Отчёт готов к проверке.'],
  ['deal.accepted', 'Работа принята.'],
])
export function telegramNotice(alert, recipient) {
  const text = messages.get(alert.event.replace(/^deadline\./, 'booking.'))
  if (!text || !recipient || alert.user_id !== recipient || alert.read_at || !Number.isSafeInteger(alert.id))
    return null
  return { key: 'alert:' + alert.id, text: 'vbloge · ' + text, route: '#notifications' }
}
export function deadlineNotice(deal, recipient, now) {
  if (
    !recipient ||
    ![deal.buyer_id, deal.author_id].includes(recipient) ||
    !['preparing', 'creative', 'revision', 'approved'].includes(deal.state)
  )
    return null
  const ms = Date.parse(deal.due + 'T23:59:59+03:00') - now
  if (!(ms > 0 && ms <= 48 * 3600000)) return null
  const hours = ms <= 12 * 3600000 ? 12 : ms <= 24 * 3600000 ? 24 : 48
  return {
    key: ['due', deal.id, deal.due, recipient, hours].join(':'),
    text: 'vbloge · До срока размещения осталось не более ' + hours + ' ч.',
    route: '#notifications',
  }
}
