import { icon } from '/assets/js/components/icons.js'
import { steps, audience } from './domain.js'
const $ = (s) => document.querySelector(s)
const esc = (x) =>
  String(x ?? '').replace(
    /[<>"'&]/g,
    (k) => ({ '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '&': '&amp;' })[k],
  )
const money = (n) =>
  new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', minimumFractionDigits: 0 }).format(
    Number(n) / 100,
  )
const rub = (s) => {
  const raw = String(s).trim().replace(',', '.')
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(raw)) throw Error('Введите сумму с точностью до копейки')
  const [a, b = ''] = raw.split('.')
  return Number(a) * 100 + Number(b.padEnd(2, '0'))
}
const field = (key, label, value = '', type = 'text', required = true) =>
  type === 'file'
    ? `<label class="biz-upload">${esc(label)}<span>Выбрать фото</span><input type="file" name="${key}" accept="image/png,image/jpeg,image/webp" ${required ? 'required' : ''}></label>`
    : `<label>${esc(label)}${type === 'area' ? `<textarea name="${key}" ${required ? 'required' : ''}>${esc(value)}</textarea>` : `<input type="${type}" name="${key}" ${type === 'file' ? 'accept="image/png,image/jpeg,image/webp"' : `value="${esc(value)}"`} ${required ? 'required' : ''}>`}</label>`
const flag = (key, label, yes = false, required = false) =>
  `<label><input type="checkbox" name="${key}" ${yes ? 'checked' : ''} ${required ? 'required' : ''}>${esc(label)}</label>`
const select = (key, label, values, current) =>
  `<label>${esc(label)}<select name="${key}" required>${Object.entries(values)
    .map(([v, n]) => `<option value="${esc(v)}" ${v === current ? 'selected' : ''}>${esc(n)}</option>`)
    .join('')}</select></label>`
const link = (address, label, secondary = true) =>
  `<a class="btn ${secondary ? 'secondary' : ''}" href="#${esc(address)}">${esc(label)}</a>`
const button = (key, label) =>
  `<button class="btn secondary" type="button" data-do="${esc(key)}">${esc(label)}</button>`
const form = (key, body, label) =>
  `<form class="biz-flow" data-form="${key}">${body}<button class="btn" type="submit">${esc(label)}</button></form>`
const box = (title, body) => `<section class="biz-card"><h2>${esc(title)}</h2>${body}</section>`
const row = (url, title, sub, photo) =>
  `<a class="biz-row" href="#${esc(url)}">${photo ? `<img loading="lazy" alt="" src="/api/files/${esc(photo)}">` : ''}<span><strong>${esc(title)}</strong><small>${esc(sub)}</small></span>${icon('chevron')}</a>`
const metrics = (items) =>
  `<div class="biz-grid">${Object.entries(items)
    .map(([k, v]) => `<span><small>${esc(k)}</small><strong>${esc(v)}</strong></span>`)
    .join('')}</div>`
const feedback = (t) => {
  $('#notice').textContent = t
  $('#notice').hidden = !t
}
const sheet = (body) => {
  $('#pane').innerHTML = body
  if (!$('#sheet').open) $('#sheet').showModal()
}
let me = null,
  pageNo = 0,
  claim = '',
  tasks = {},
  submits = {},
  timer
let clean = () => {}
const route = () => location.hash.slice(1) || 'home'
const go = (target) => {
  if (route() === target) render()
  else location.hash = target
}
async function request(path, data, key) {
  const file = data instanceof File
  const headers = {}
  if (data !== undefined) headers['Content-Type'] = file ? data.type : 'application/json'
  if (data !== undefined) headers['Idempotency-Key'] = key || crypto.randomUUID()
  const response = await fetch('/api' + path, {
    method: data === undefined ? 'GET' : 'POST',
    headers,
    body: file ? await data.arrayBuffer() : JSON.stringify(data),
    cache: 'no-store',
  })
  if (!response.headers.get('content-type')?.includes('application/json'))
    throw Error('Сессия истекла. Обновите страницу для входа.')
  const out = await response.json()
  if (!response.ok) {
    if (response.status === 401 && me) {
      me = null
      go('home')
    }
    throw Error(out.error || 'Не удалось выполнить запрос')
  }
  return out
}
function action(key, fn) {
  tasks[key] = fn
}
function submit(key, fn) {
  submits[key] = fn
}
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-do]')
  if (!el || el.disabled) return
  el.disabled = true
  try {
    await tasks[el.dataset.do]()
  } catch (err) {
    feedback(err.message)
  } finally {
    el.disabled = false
  }
})
document.addEventListener('submit', async (e) => {
  const el = e.target
  if (!el.dataset.form) return
  e.preventDefault()
  if (el.dataset.busy) return
  el.dataset.busy = '1'
  const btn = e.submitter
  if (btn) btn.disabled = true
  try {
    el.dataset.key ||= crypto.randomUUID()
    await submits[el.dataset.form](Object.fromEntries(new FormData(el)), el.dataset.key, el)
  } catch (err) {
    feedback(err.message || 'Нет соединения. Повторите отправку')
  } finally {
    delete el.dataset.busy
    if (btn) btn.disabled = false
  }
})
document.addEventListener('change', (e) => {
  if (e.target.closest('.biz-upload'))
    e.target.previousElementSibling.textContent = e.target.files[0]?.name || 'Выбрать фото'
})
document.addEventListener('input', (e) => {
  if (e.target.form) delete e.target.form.dataset.key
})
const agreement = () => '<small>Тестовый контур. Используйте только вымышленные данные.</small>'
const independent = () => document.querySelector('meta[name=independent]')?.content === 'yes'
const accountLinks = () =>
  independent()
    ? '<a class="btn" href="/account?back=' + encodeURIComponent(route()) + '">Войти</a>'
    : '<a class="btn" target="_top" href="/signin-with-chatgpt">Войти через ChatGPT</a>'
const kinds = { self: 'Самостоятельная закупка', managed: 'Подбор с менеджером', open: 'Открытая кампания' }
function leadPage(blogger) {
  submit('lead', async (d, key) => {
    await request(
      '/leads',
      {
        ...d,
        company: blogger ? d.name : d.company,
        kind: blogger ? 'blogger' : d.kind,
        budget: rub(d.budget || 0),
        desired_date: d.desired_date || null,
        consent: true,
      },
      key,
    )
    $('#view').innerHTML = box(
      'Заявка принята',
      '<p>Заявка сохранена. Мы свяжемся с вами по указанному контакту.</p>' + link('home', 'На главную'),
    )
  })
  return form(
    'lead',
    '<h1>' +
      (blogger ? 'Стать блогером vbloge' : 'Подобрать блогеров') +
      '</h1>' +
      field('name', 'Имя') +
      field('contact', 'Телефон или почта') +
      (blogger
        ? ''
        : field('company', 'Как называется бизнес?') + select('kind', 'Формат работы', kinds, 'managed')) +
      field('product', blogger ? 'Канал и тематика' : 'Что рекламируем?') +
      field('city', 'Город') +
      (blogger
        ? ''
        : field('budget', 'Бюджет, ₽') + field('desired_date', 'Желаемая дата', '', 'date', false)) +
      field('wishes', 'Дополнительно', '', 'area', false) +
      '<input type="hidden" name="fax" value="">' +
      agreement(),
    'Отправить заявку',
  )
}
const stages = {
  new: 'Новый клиент',
  contact: 'Связались',
  discussion: 'Обсуждение',
  selection: 'Подбор блогеров',
  sent: 'Предложение отправлено',
  agreement: 'Согласование',
  payment: 'Ожидание оплаты',
  active: 'В работе',
  done: 'Завершено',
  repeat: 'Повторная продажа',
  lost: 'Отказ',
}
const states = {
  draft: 'Черновик',
  pending: 'Ожидает подтверждения',
  confirmed: 'Подтверждён',
  published: 'Опубликован',
  paused: 'Приостановлен',
  archived: 'Архив',
}
const can = (p) => me?.permissions.includes(p)
const clientDate = (value) => (value ? new Date(value).toLocaleString('ru-RU') : '')
async function oversight(key) {
  const data = await request('/admin')
  if (key) {
    const deal = data.deals.find((item) => item.id === key)
    return (
      link('calendar', 'К календарю') +
      (deal
        ? box(
            deal.title,
            metrics({
              Клиент: deal.buyer,
              Автор: deal.author,
              Сумма: money(deal.amount),
              Статус: status[deal.state],
              Срок: dayText(deal.due),
            }),
          )
        : box('Сделка недоступна', link('admin', 'Все сделки')))
    )
  }
  const users = data.users
    .map((m) => {
      const op = m.reason ? 'resume' : 'suspend'
      const name = op + m.id
      submit(name, async (d, k) => {
        await request('/admin/' + m.id + '/' + op, d, k)
        go('admin')
      })
      const roles = [
        m.buyer ? 'Рекламодатель' : '',
        m.blogger ? 'Блогер' : '',
        m.handle ? '@' + m.handle : '',
        m.reason ? 'Доступ приостановлен' : '',
      ]
        .filter(Boolean)
        .join(' · ')
      return (
        '<details><summary>' +
        esc(m.name) +
        ' · ' +
        esc(roles) +
        '</summary><p>' +
        esc(clientDate(m.created_at)) +
        '</p>' +
        (m.profile ? link('person/' + m.profile, 'Карточка автора') : '') +
        (m.id === me.id
          ? '<small>Ваш кабинет владельца</small>'
          : form(
              name,
              m.reason
                ? '<p>' +
                    esc(m.reason) +
                    '</p><small>Профиль и кампании останутся на паузе до повторной публикации.</small>'
                : '<p>Вход в кабинет будет закрыт. Профиль и наборы будут приостановлены. Активные сделки сохранятся.</p>' +
                    field('reason', 'Причина') +
                    flag('confirm', 'Подтверждаю приостановку', false, true),
              m.reason ? 'Восстановить доступ' : 'Приостановить доступ',
            )) +
        '</details>'
      )
    })
    .join('')
  const group = (title, rows, render) =>
    '<details><summary>' +
    title +
    ' · ' +
    rows.length +
    '</summary>' +
    (rows.map(render).join('') || '<p>Пока нет записей</p>') +
    '</details>'
  const active = data.deals.filter((d) => !['cancelled', 'completed'].includes(d.state))
  return (
    '<h1>Управление площадкой</h1>' +
    box(
      'Обзор',
      metrics({
        Участники: data.users.length,
        Кампании: data.campaigns.length,
        'В работе': active.length,
        Споры: active.filter((d) => d.state === 'disputed').length,
      }),
    ) +
    group('Сделки', data.deals, (d) =>
      box(
        esc(d.title),
        '<p>' +
          esc(d.buyer) +
          ' · ' +
          esc(d.author) +
          '</p><strong>' +
          esc(status[d.state]) +
          ' · ' +
          money(d.amount) +
          '</strong><p>До ' +
          esc(d.due) +
          '</p>',
      ),
    ) +
    group('Кампании', data.campaigns, (c) =>
      box(
        esc(c.title),
        '<p>' +
          esc(c.name) +
          ' · ' +
          esc(status[c.state]) +
          '</p><strong>' +
          money(c.used) +
          ' из ' +
          money(c.budget) +
          '</strong><p>Занято ' +
          c.filled +
          ' из ' +
          c.slots +
          ' · до ' +
          esc(c.deadline) +
          '</p>',
      ),
    ) +
    box('Кабинеты', users) +
    link('home', 'Рабочий день')
  )
}

const manageState = (p) =>
  p.state === 'archived'
    ? 'Архив'
    : p.claimed
      ? p.shared
        ? 'Совместное управление'
        : 'Самостоятельный кабинет'
      : p.state === 'pending'
        ? 'Приглашение отправлено'
        : 'Управляется менеджером'
const planState = {
  tentative: 'Предварительная бронь',
  payment: 'Ожидание оплаты',
  confirmed: 'Подтверждено',
  review: 'Требуется согласование',
  waiting: 'Ожидание публикации',
  published: 'Опубликовано',
  cancelled: 'Отменено',
  blocked: 'Дата закрыта',
}
const nowDay = () => new Date(Date.now() + 10800000).toISOString().slice(0, 10)
const shift = (day, n) => new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10)
const late = (e) =>
  !['completed', 'cancelled', 'published', 'blocked'].includes(e.state) && e.start < Date.now()
const dayText = (d) =>
  new Date(d + 'T12:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
const planNav = () =>
  '<div class="biz-actions">' +
  link('calendar', 'Календарь') +
  link('order', '+ Заказ', false) +
  link('finance', 'Финансы') +
  link('analytics', 'Аналитика') +
  link('admin', 'Сделки и кабинеты') +
  '</div>'
const eventRow = (e) =>
  '<div class="booking ' +
  (late(e) ? 'late' : e.state) +
  '">' +
  row(
    e.route || 'order/' + e.id,
    dayText(e.day) + ' · ' + e.clock + ' · ' + e.author,
    [
      e.customer,
      e.campaign,
      e.format,
      late(e) ? 'Просрочено' : planState[e.state] || status[e.state],
      e.amount ? money(e.amount) : '',
    ]
      .filter(Boolean)
      .join(' · '),
  ) +
  '</div>'
const logbook = (d) =>
  [
    ...d.events,
    ...d.deals.map((o) => ({
      ...o,
      route: can('crm') ? 'admin/' + o.id : 'offer/' + o.id,
      start: Date.parse(o.due + 'T23:59:59+03:00'),
      day: o.due,
      clock: 'Срок',
      campaign: o.title,
      customer: o.buyer,
    })),
  ].sort((a, b) => (a.day + a.clock).localeCompare(b.day + b.clock))
function quickDay(d) {
  const date = nowDay(),
    all = logbook(d).filter((e) => !['cancelled', 'blocked', 'completed'].includes(e.state))
  const rows = (label, a) =>
    a.length
      ? '<details><summary>' +
        label +
        ' · ' +
        a.length +
        '</summary>' +
        a.map(eventRow).join('') +
        '</details>'
      : ''
  return (
    planNav() +
    box(
      'План размещений',
      rows(
        'Сегодня',
        all.filter((e) => e.day === date),
      ) +
        rows(
          'Завтра',
          all.filter((e) => e.day === shift(date, 1)),
        ) +
        rows(
          'Напомнить о материале',
          all.filter(
            (e) => e.day <= shift(date, 2) && ['confirmed', 'preparing', 'revision'].includes(e.state),
          ),
        ) +
        rows(
          'Проверить публикацию',
          all.filter((e) => ['waiting', 'approved'].includes(e.state)),
        ) +
        rows('Просрочено', all.filter(late)) +
        rows(
          'Ожидаем оплату',
          all.filter((e) => e.paid < e.amount && e.day >= date),
        ) +
        rows(
          'Задолженности',
          all.filter((e) => e.paid < e.amount && e.day < date),
        ) || '<p>На ближайшие дни задач нет</p>',
    )
  )
}
let calendarFilters = {}
function planner(tab, key, extra, d) {
  const admin = can('crm'),
    publications = d.events.filter((e) => !['cancelled', 'blocked'].includes(e.state))
  const byName = (items, label) => Object.fromEntries(items.map((p) => [p.id, label(p)]))
  const authors = byName(d.publishers, (p) => p.name + ' · @' + p.handle),
    customers = byName(d.clients, (c) => c.company)
  if (tab === 'order') {
    const e = d.events.find((v) => v.id === key)
    if (key && key !== 'new' && !e) return box('Запись недоступна', link('calendar', 'Календарь'))
    if (e?.state === 'cancelled' && !e.client_id) return box('Дата открыта', link('calendar', 'К календарю'))
    if (!admin)
      return e
        ? box(
            e.campaign,
            metrics({
              Дата: dayText(e.day),
              Время: e.clock,
              Стоимость: money(e.amount),
              Формат: e.format,
              Этап: planState[e.state],
            }) +
              '<p>' +
              esc(e.brief) +
              '</p>' +
              link('calendar', 'Календарь'),
          )
        : link('calendar', 'Календарь')
    const block = e?.state === 'blocked' || (route().startsWith('order/new/') && route().endsWith('/block'))
    if (!d.publishers.length) return box('Добавьте автора', link('person/new', 'Добавить блогера'))
    if (!block && !d.clients.length) return box('Добавьте клиента', link('client/new', 'Добавить клиента'))
    const selected = e?.profile_id || calendarFilters.profile_id
    submit('booking', async (f, k) => {
      const amount = block ? 0 : rub(f.amount)
      const paid = block || f.payment === 'no' ? 0 : f.payment === 'yes' ? amount : rub(f.partial || '0')
      if (f.payment === 'part' && !(paid > 0 && paid < amount)) throw Error('Укажите сумму частичной оплаты')
      const data = {
        ...f,
        profile_id: e?.profile_id || f.profile_id,
        state: block ? 'blocked' : f.state,
        amount,
        paid,
        minutes: Number(f.minutes || 60),
        version: e?.version,
        count: Number(f.count || 1),
        interval: Number(f.interval || 1),
      }
      await request('/schedule' + (e ? '/' + e.id : ''), data, k)
      calendarFilters = {}
      go('calendar/' + f.day + '/day')
    })
    if (e && block)
      action('unblock', async () => {
        await request('/schedule/' + e.id, { ...e, state: 'cancelled', clock: '00:00' }, crypto.randomUUID())
        go('calendar/' + e.day + '/day')
      })
    return (
      '<h1>' +
      (block ? 'Закрытые даты' : e ? 'Размещение' : 'Новый заказ') +
      '</h1>' +
      link('calendar', 'К календарю') +
      form(
        'booking',
        (e ? '<strong>' + esc(e.author) + '</strong>' : select('profile_id', 'Блогер', authors, selected)) +
          field(
            'day',
            'Дата · Москва',
            e?.day || (/^\d{4}-\d{2}-\d{2}$/.test(extra) ? extra : nowDay()),
            'date',
          ) +
          (block
            ? ''
            : field('clock', 'Время', e?.clock || '12:00', 'time') +
              field('minutes', 'Длительность, мин', e?.minutes || 60, 'number') +
              select('client_id', 'Клиент', customers, e?.client_id || calendarFilters.client_id) +
              field('campaign', 'Кампания', e?.campaign, 'text', false) +
              field('format', 'Формат', e?.format) +
              field('amount', 'Стоимость, ₽', e ? e.amount / 100 : '') +
              select(
                'payment',
                'Оплата',
                { no: 'Ожидается', part: 'Частичная', yes: 'Оплачено' },
                !e?.paid ? 'no' : e.paid === e.amount ? 'yes' : 'part',
              ) +
              field('partial', 'При частичной оплате, ₽', e ? e.paid / 100 : '', 'text', false) +
              select(
                'state',
                'Этап',
                Object.fromEntries(Object.entries(planState).filter(([s]) => s !== 'blocked')),
                e?.state || 'confirmed',
              ) +
              field('brief', 'ТЗ для автора', e?.brief, 'area', false) +
              field('note', 'Служебный комментарий', e?.note, 'area', false)) +
          (e
            ? ''
            : field('count', 'Сколько раз, включая первую дату (1–10)', 1, 'number') +
              select(
                'interval',
                'Интервал',
                { 1: 'Каждый день', 7: 'Каждую неделю', 14: 'Две недели' },
                block ? '1' : '7',
              )),
        e ? 'Сохранить' : block ? 'Закрыть даты' : 'Сохранить заказ',
      ) +
      (e && block ? button('unblock', 'Открыть дату') : '')
    )
  }
  if (tab === 'finance' || tab === 'analytics') {
    const total = (k) => publications.reduce((s, e) => s + e[k], 0)
    const debt = publications.filter((e) => e.paid < e.amount)
    return (
      '<h1>' +
      (tab === 'finance' ? 'Финансы' : 'Аналитика') +
      '</h1>' +
      planNav() +
      box(
        'Ручные заказы · весь период',
        metrics({
          Заказов: publications.length,
          Опубликовано: publications.filter((e) => e.state === 'published').length,
          Стоимость: money(total('amount')),
          Оплачено: money(total('paid')),
          Остаток: money(total('amount') - total('paid')),
          Просрочено: publications.filter(late).length,
        }) + '<small>Ручной учёт. Переводы не выполняются.</small>',
      ) +
      (tab === 'finance'
        ? box(
            'К оплате',
            debt.map((e) => eventRow({ ...e, amount: e.amount - e.paid })).join('') || 'Долгов нет',
          )
        : box(
            'Размещения по авторам',
            d.publishers
              .map((p) => [p, publications.filter((e) => e.profile_id === p.id)])
              .filter((x) => x[1].length)
              .sort((a, b) => b[1].length - a[1].length)
              .map(([p, a]) =>
                row('person/' + p.id, p.name, a.length + ' · ' + money(a.reduce((s, e) => s + e.amount, 0))),
              )
              .join('') || 'Нет заказов',
          ))
    )
  }
  const day = /^\d{4}-\d\d-\d\d$/.test(key) && Number.isFinite(Date.parse(key)) ? key : nowDay()
  const mode = ['week', 'day', 'month', 'list'].includes(extra) ? extra : 'month'
  const all = logbook(d)
  const nav = (date, m = mode) => 'calendar/' + date + '/' + m
  const start =
    mode === 'week'
      ? shift(day, -((new Date(day).getUTCDay() + 6) % 7))
      : mode === 'month'
        ? day.slice(0, 7) + '-01'
        : day
  const days =
    mode === 'month'
      ? new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7), 0)).getUTCDate()
      : mode === 'week'
        ? 7
        : 1
  const filter = (k, label, options) =>
    select(k, label, { all: 'Все', ...options }, calendarFilters[k] || 'all')
  const listOptions = (k) => Object.fromEntries(all.filter((e) => e[k]).map((e) => [e[k], e[k]]))
  submit('filterPlan', async (f) => {
    calendarFilters = f
    render()
  })
  action('resetPlan', () => {
    calendarFilters = {}
    render()
  })
  const filtered = all.filter((e) =>
    Object.entries(calendarFilters).every(
      ([k, v]) => v === 'all' || (k === 'state' && v === 'late' ? late(e) : e[k] === v),
    ),
  )
  const dates = Array.from({ length: days }, (_, i) => shift(start, i))
  const visible = mode === 'list' ? filtered : filtered.filter((e) => dates.includes(e.day))
  submit('prefs', async (f, k) => {
    await request(
      '/schedule/prefs',
      { hours: [48, 24, 3, 1, 0].filter((h) => f['h' + h]), morning: !!f.morning },
      k,
    )
    feedback('Напоминания сохранены')
  })
  const grid =
    mode === 'month' || mode === 'week'
      ? '<div class="plan-grid">' +
        ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((n) => '<small>' + n + '</small>').join('') +
        '<i></i>'.repeat((new Date(start).getUTCDay() + 6) % 7) +
        dates
          .map((dt) => {
            const entries = visible.filter((e) => e.day === dt && e.state !== 'cancelled')
            const tone = entries.some(late) ? 'late' : entries[0]?.state || 'empty'
            return (
              '<a href="#' +
              nav(dt, 'day') +
              '" class="' +
              esc(tone) +
              ' ' +
              (dt === day ? 'chosen' : '') +
              '">' +
              Number(dt.slice(-2)) +
              '<small>' +
              (entries.length || '·') +
              '</small></a>'
            )
          })
          .join('') +
        '</div>'
      : ''
  return (
    '<h1>Календарь</h1><div class="biz-actions">' +
    Object.entries({ day: 'День', week: 'Неделя', month: 'Месяц', list: 'Список' })
      .map(([k, v]) => link(nav(day, k), v, k !== mode))
      .join('') +
    '</div>' +
    (mode === 'list'
      ? ''
      : '<div class="biz-actions">' +
        link(nav(shift(start, -1)), 'Назад') +
        link(nav(nowDay()), 'Сегодня') +
        link(nav(shift(start, days)), 'Далее') +
        '</div>' +
        box(
          dayText(day) + ' · ' + day.slice(0, 4),
          grid ||
            (!visible.length
              ? all.some((e) => e.day === day && e.state !== 'cancelled')
                ? 'Нет совпадений'
                : 'Свободно'
              : 'Размещений · ' + visible.length),
        )) +
    (admin
      ? '<div class="biz-actions">' +
        link('order/new/' + day, '+ Заказ', false) +
        link('order/new/' + day + '/block', 'Закрыть даты') +
        '</div>'
      : '') +
    '<details><summary>Фильтры' +
    (Object.values(calendarFilters).some((v) => v !== 'all') ? ' · активны' : '') +
    '</summary>' +
    form(
      'filterPlan',
      filter('profile_id', 'Блогер', authors) +
        (admin ? filter('client_id', 'Клиент', customers) : '') +
        filter('campaign', 'Кампания', listOptions('campaign')) +
        filter('format', 'Формат', listOptions('format')) +
        filter('state', 'Статус', {
          ...Object.fromEntries(d.deals.map((o) => [o.state, status[o.state] || o.state])),
          ...planState,
          late: 'Просрочено',
        }),
      'Применить',
    ) +
    button('resetPlan', 'Сбросить') +
    '</details>' +
    '<details><summary>Напоминания</summary>' +
    (!independent()
      ? '<small>Проверяем сроки ручных заказов при открытии рабочего дня и уведомлений.</small>'
      : '') +
    form(
      'prefs',
      [48, 24, 3, 1, 0]
        .map((h) => flag('h' + h, h ? 'За ' + h + ' ч' : 'При просрочке', d.hours.includes(h)))
        .join('') + (admin ? flag('morning', 'Сводка после 09:00 МСК', d.morning) : ''),
      'Сохранить',
    ) +
    '</details>' +
    box('Расписание · МСК', visible.map(eventRow).join('') || 'Нет размещений')
  )
}

async function workspace(tab, key) {
  let d = await request('/crm')
  if (tab === 'home') {
    const dayData = await request('/schedule')
    const due = d.clients.filter((c) => c.next_contact && Date.parse(c.next_contact) <= Date.now())
    const offers = d.leads
      .map((l) => row('leads', l.company, l.product))
      .slice(0, 3)
      .join('')
    return (
      '<h1>Рабочий день</h1>' +
      quickDay(dayData) +
      link('demo', 'Демонстрация vbloge') +
      box(
        'Задачи',
        metrics({
          'Новые заявки': d.leads.length,
          'Пора связаться': due.length,
          'Проверка авторов': d.pending.length,
        }) +
          '<div class="biz-actions">' +
          link('leads', 'Заявки') +
          link('clients', 'Клиенты') +
          link('people', 'Авторы') +
          link('admin', 'Управление площадкой') +
          '</div>',
      ) +
      (offers ? box('Новые обращения', offers) : '') +
      (due.length
        ? box(
            'Связаться с клиентом',
            due
              .map((c) => row('client/' + c.id, c.company, c.task + ' · ' + clientDate(c.next_contact)))
              .join(''),
          )
        : '') +
      (d.pending.length
        ? box(
            'Подтверждение профилей',
            d.pending
              .map((p) => row('person/' + p.id, p.name, p.claimed_at ? 'Проверить аккаунт' : 'Ждём автора'))
              .join(''),
          )
        : '') +
      (d.events.length
        ? box(
            'Журнал',
            d.events
              .slice(0, 10)
              .map(
                (ev) =>
                  '<p>' +
                  esc(ev.name || 'Сервис') +
                  ' · ' +
                  esc(eventName(ev.action)) +
                  '<br><small>' +
                  clientDate(ev.at) +
                  '</small></p>',
              )
              .join(''),
          )
        : '')
    )
  }
  if (tab === 'leads')
    return (
      '<h1>Заявки</h1>' +
      (d.leads
        .map((l) => {
          action('take' + l.id, async () => {
            if (l.kind === 'blogger') return go('person/new/' + l.id)
            const result = await request('/leads/' + l.id + '/convert', {})
            go('client/' + result.id)
          })
          return box(
            l.company,
            `<p>${esc(l.name)} · ${esc(l.city)}<br>${esc(l.contact)}</p><p>${esc(l.product)} · ${esc(kinds[l.kind] || 'Блогер')}</p>
  <small>${money(l.budget)} ${esc(l.desired_date)} ${esc(l.wishes)}</small>` +
              button('take' + l.id, l.kind === 'blogger' ? 'Создать карточку автора' : 'Добавить в CRM'),
          )
        })
        .join('') || box('Новых обращений нет', link('lead', 'Открыть форму')))
    )
  const list = (records) =>
    records
      .map((c) =>
        row(
          'client/' + c.id,
          c.company,
          [c.name, stages[c.stage], clientDate(c.next_contact)].filter(Boolean).join(' · '),
        ),
      )
      .join('') || '<p>Клиентов пока нет</p>'
  if (tab === 'clients') {
    submit('filters', async (f) => {
      $('#records').innerHTML = list((await request('/crm?' + new URLSearchParams(f))).clients)
    })
    return (
      '<h1>Клиенты</h1>' +
      link('client/new', 'Добавить клиента', false) +
      form(
        'filters',
        field('q', 'Поиск', '', 'search', false) + select('stage', 'Этап', { all: 'Все', ...stages }, 'all'),
        'Найти',
      ) +
      '<section class="biz-card" id="records">' +
      list(d.clients) +
      '</section>'
    )
  }
  const c = key === 'new' ? {} : await request('/clients/' + key)
  submit('client', async (f, k) => {
    const saved = await request(
      '/clients',
      {
        ...f,
        budget: rub(f.budget),
        next_contact: f.next_contact ? new Date(f.next_contact).toISOString() : null,
        ...(c.id ? { id: c.id, version: c.version } : {}),
      },
      k,
    )
    go('client/' + saved.id)
  })
  const time = c.next_contact
    ? new Date(Date.parse(c.next_contact) - new Date(c.next_contact).getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16)
    : ''
  return (
    '<h1>' +
    esc(c.company || 'Добавить клиента') +
    '</h1>' +
    (c.id
      ? box(
          'Заказы клиента',
          (await request('/schedule')).events
            .filter((e) => e.client_id === c.id)
            .map(eventRow)
            .join('') || 'Пока нет заказов',
        )
      : '') +
    form(
      'client',
      Object.entries({
        name: 'ФИО',
        company: 'Компания',
        contact: 'Контакт',
        city: 'Город',
        industry: 'Сфера',
        categories: 'Интересующие тематики',
        source: 'Источник',
      })
        .map(([k, label]) =>
          field(k, label, c[k], 'text', ['name', 'company', 'contact', 'city'].includes(k)),
        )
        .join('') +
        field('budget', 'Бюджет, ₽', Number(c.budget || 0) / 100) +
        select('stage', 'Этап', stages, c.stage) +
        field('task', 'Следующее действие', c.task, 'text', false) +
        field('next_contact', 'Когда связаться', time, 'datetime-local', false) +
        field('note', 'Запись о переговорах', '', 'area', false),
      'Сохранить',
    ) +
    (c.id
      ? box(
          'Переговоры',
          c.notes
            .map(
              (n) => `<p>${esc(n.body)}<br><small>${esc(n.name)} · ${clientDate(n.created_at)}</small></p>`,
            )
            .join('') || 'Записей пока нет',
        )
      : '')
  )
}

const platforms = { vk: 'ВКонтакте', telegram: 'Telegram' }
const priceName = (p) => (platforms[p.platform] || p.platform) + ' · ' + p.format + ' · ' + money(p.price)
const photo = (id, alt = '') =>
  id ? `<img class="biz-photo" src="/api/files/${esc(id)}" alt="${esc(alt)}" loading="lazy">` : ''
async function upload(file) {
  if (!file?.size) return null
  if (file.size > 8000000) throw Error('Фото должно быть меньше 8 МБ')
  const bitmap = await createImageBitmap(file)
  const canvas = document.createElement('canvas'),
    s = Math.min(1, 1440 / Math.max(bitmap.width, bitmap.height))
  canvas.width = Math.max(1, Math.round(bitmap.width * s))
  canvas.height = Math.max(1, Math.round(bitmap.height * s))
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  let blob = await new Promise((r) => canvas.toBlob(r, 'image/webp', 0.85))
  if (blob?.type !== 'image/webp') blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.86))
  if (!blob) throw Error('Не удалось подготовить фото')
  return (
    await request(
      '/files',
      new File([blob], blob.type === 'image/webp' ? 'photo.webp' : 'photo.jpg', { type: blob.type }),
    )
  ).id
}
function repeat(key, values, fields, title) {
  let n = 0
  function item(value = {}) {
    const k = key + ++n
    action(k, () => {
      const el = document.getElementById(k)
      delete el.closest('form').dataset.key
      el.remove()
    })
    return `<fieldset id="${k}" data-set="${key}">${fields(value)}${button(k, 'Убрать')}</fieldset>`
  }
  action('add' + key, () => $('#list' + key).insertAdjacentHTML('beforeend', item()))
  return (
    `<div class="biz-repeat" id="list${key}">${values.map(item).join('')}</div>` +
    button('add' + key, 'Добавить ' + title)
  )
}
const extract = (el, key) =>
  [...el.querySelectorAll('[data-set="' + key + '"]')].map((set) =>
    Object.fromEntries(
      [...set.querySelectorAll('[name]')].map((i) => [i.name, i.type === 'checkbox' ? i.checked : i.value]),
    ),
  )
const pricing = (rows) =>
  repeat(
    'rate',
    rows,
    (r) =>
      select('platform', 'Площадка', platforms, r.platform) +
      field('format', 'Формат', r.format) +
      field('price', 'Стоимость, ₽', r.price ? r.price / 100 : '') +
      flag('package', 'Пакет', r.package),
    'формат',
  )
const dates = (rows) =>
  repeat('dates', rows, (d) => field('day', 'Свободная дата', typeof d === 'string' ? d : '', 'date'), 'дату')
const rates = (el) => extract(el, 'rate').map((r) => ({ ...r, price: rub(r.price) }))
const days = (el) => extract(el, 'dates').map((r) => r.day)
const counts = {
  followers: 'Подписчики',
  reach: 'Средний охват',
  views: 'Просмотры',
  likes: 'Отметки «Нравится»',
  comments: 'Комментарии',
  er: 'ER, %',
}
const accountFields = (a) =>
  select('channel', 'Площадка', platforms, a.platform) +
  field('nickname', 'Ник на площадке', a.handle) +
  Object.entries(counts)
    .map(([k, label]) => field(k, label, a[k] ?? '', k === 'er' ? 'text' : 'number'))
    .join('') +
  field('source', 'Источник статистики', a.source) +
  field('measured_on', 'Дата статистики', a.measured_on, 'date') +
  ['gender', 'age', 'geography']
    .map((k, i) => field(k, ['Пол аудитории', 'Возраст аудитории', 'География'][i], a[k], 'text', false))
    .join('')
function personForm(p, self, leadId) {
  submit('person', async (d, k, el) => {
    const accounts = extract(el, 'social').map((a) => {
      for (const name in counts) a[name] = Number(a[name].replace(',', '.'))
      return { ...a, platform: a.channel, handle: a.nickname }
    })
    const portfolio = (p.portfolio || []).filter((_, i) => !d['drop' + i])
    const attachment = await upload(d.example)
    if (attachment) portfolio.push({ title: d.title, attachment_id: attachment })
    const value = {
      accounts,
      portfolio,
      description: d.description,
      barter: !!d.barter,
      ugc: !!d.ugc,
      photo_id: (await upload(d.photo)) || p.photo_id || null,
    }
    for (const name of ['name', 'handle', 'region', 'city', 'category']) value[name] = d[name]
    const result = p.id
      ? await request('/people/' + p.id + '/change', { action: 'edit', version: p.version, value }, k)
      : await request(
          '/people',
          {
            ...value,
            self,
            lead_id: leadId,
            prices: rates(el),
            dates: days(el),
            email: d.email,
            contacts: d.contacts,
            notes: d.notes,
          },
          k,
        )
    go('person/' + result.id)
  })
  return form(
    'person',
    field('name', 'Имя', p.name) +
      field('handle', 'Ник для страницы', p.handle, 'text', !!p.id || self) +
      field('region', 'Регион', p.region, 'text', !!p.id || self) +
      field('city', 'Город', p.city, 'text', !!p.id || self) +
      field('category', 'Тематика', p.category, 'text', !!p.id || self) +
      field('description', 'О себе', p.description, 'area', false) +
      field('photo', 'Портрет', '', 'file', false) +
      flag('barter', 'Возможен бартер', p.barter) +
      flag('ugc', 'Создаю контент для брендов', p.ugc) +
      (!p.id && !self
        ? field('email', 'Почта для автоматической передачи · необязательно', p.email, 'email', false) +
          field('contacts', 'Контакты', p.contacts, 'text', false) +
          field('notes', 'Заметки для владельца', p.notes, 'area', false)
        : '') +
      '<h2>Площадки и аудитория</h2>' +
      repeat('social', p.accounts || [], accountFields, 'площадку') +
      '<h2>Портфолио</h2>' +
      (p.portfolio || [])
        .map((w, i) => photo(w.attachment_id) + flag('drop' + i, 'Убрать «' + w.title + '»'))
        .join('') +
      field('example', 'Пример работы', '', 'file', false) +
      field('title', 'Название работы', '', 'text', false) +
      (!p.id
        ? '<h2>Прайс</h2>' + pricing([]) + '<h2>Календарь</h2>' + dates([])
        : '<small>После изменения данных публикацию нужно будет подтвердить снова.</small>'),
    p.id ? 'Сохранить данные' : 'Сохранить закрытую карточку',
  )
}
async function roster(tab, key, leadId) {
  if ((tab === 'import' || (tab === 'person' && key === 'new')) && !can('roster'))
    return box('Только для владельца', link('home', 'В кабинет'))
  if (tab === 'person' && key === 'self' && !can('respond'))
    return box('Добавьте кабинет блогера', link('settings', 'В профиль'))
  if (tab === 'import') {
    submit('csv', async (d, k, el) => {
      $('#preview').textContent = ''
      const { table } = await import('/table.js')
      const records = await table(d.file)
      const files = new Map()
      for (const f of el.elements.photos.files) {
        if (files.has(f.name)) throw Error('Повтор имени фото ' + f.name)
        files.set(f.name, f)
      }
      const seen = new Set(),
        problems = []
      const batches = []
      for (let i = 0; i < records.length; i += 5) {
        const batch = records.slice(i, i + 5)
        const result = await request('/import', { records: batch, confirm: false })
        batches.push({ records: batch, key: crypto.randomUUID() })
        result.rows.forEach((v, j) => {
          const r = batch[j]
          const ids = [
            '@' + r.handle,
            r.email,
            ...(r.platform ? [r.platform + ':' + (r.nickname || r.handle)] : []),
          ].map((x) => x.toLowerCase().replace(':@', ':').replace(/^@@/, '@'))
          const error =
            v.error ||
            (r.photo && !files.has(r.photo)
              ? 'Нет файла ' + r.photo
              : ids.some((id) => seen.has(id))
                ? 'Повтор в таблице'
                : '')
          ids.forEach((id) => seen.add(id))
          if (error) problems.push(i + j + 2 + ' · ' + error)
        })
      }
      $('#preview').innerHTML = problems.length
        ? problems.map((p) => '<p>' + esc(p) + '</p>').join('')
        : '<strong>Проверено ' +
          records.length +
          '</strong>' +
          records
            .map(
              (r) =>
                '<p>' +
                esc(
                  [r.name, r.city, r.platform, r.followers, r.price ? r.price + ' ₽' : '', r.photo]
                    .filter(Boolean)
                    .join(' · '),
                ) +
                '</p>',
            )
            .join('') +
          button('import', 'Создать закрытые карточки') +
          '<p id="processed"></p>'
      action('import', async () => {
        while (batches.length) {
          const batch = batches[0]
          for (const row of batch.records)
            if (row.photo && !row.photo_id) row.photo_id = await upload(files.get(row.photo))
          await request('/import', { records: batch.records, confirm: true }, batch.key)
          batches.shift()
          $('#processed').textContent =
            'Создано ' +
            (records.length - batches.reduce((n, b) => n + b.records.length, 0)) +
            ' из ' +
            records.length
        }
        go('people')
      })
    })
    return (
      '<h1>Импорт авторов</h1>' +
      form(
        'csv',
        '<p>До 100 авторов. Почта необязательна. В столбце photo укажите имя файла портрета. Карточки сохраняются партиями по 5.</p><a href="/template.csv" download>Скачать шаблон CSV</a><label>Excel или CSV<input type="file" name="file" accept=".xlsx,.csv" required></label><label>Портреты<input type="file" name="photos" multiple accept="image/jpeg,image/webp,image/png"></label>',
        'Проверить',
      ) +
      '<section id="preview"></section>'
    )
  }
  if (tab === 'people' || tab === 'authors') {
    const rows = await request(me?.registered ? '/people' : '/public')
    const manage = tab === 'people'
    const staff = manage && can('roster')
    let filter = {}
    const renderList = (q = '') =>
      rows
        .filter(
          (p) =>
            (manage ? can('roster') || p.own : p.state === 'published' && !p.own) &&
            (!staff ||
              ((!filter.star || p.starred) &&
                (!filter.team || filter.team === 'all' || p.team === filter.team) &&
                (!filter.state || filter.state === 'all' || manageState(p) === filter.state))) &&
            [p.name, p.city, p.region, p.category, p.handle, p.team]
              .join(' ')
              .toLowerCase()
              .includes(q.toLowerCase()),
        )
        .sort((a, b) =>
          filter.sort === 'city'
            ? a.city.localeCompare(b.city, 'ru')
            : filter.sort === 'price'
              ? (a.prices[0]?.price || Infinity) - (b.prices[0]?.price || Infinity)
              : a.name.localeCompare(b.name, 'ru'),
        )
        .map(
          (p) =>
            (staff
              ? '<div class="select-author"><input aria-label="Выбрать ' +
                esc(p.name) +
                '" type="checkbox" value="' +
                esc(p.id) +
                '">'
              : '') +
            row(
              manage ? 'person/' + p.id : 'u/' + p.handle,
              p.name,
              [
                p.category,
                p.city,
                manage
                  ? [p.starred ? '★' : '', p.team, manageState(p)].filter(Boolean).join(' · ')
                  : p.prices.length
                    ? 'от ' + money(Math.min(...p.prices.map((r) => r.price)))
                    : '',
              ]
                .filter(Boolean)
                .join(' · '),
              p.photo_id,
            ) +
            (staff ? '</div>' : ''),
        )
        .join('') || '<p>Подходящих авторов пока нет</p>'
    if (staff) {
      const ids = () => [...document.querySelectorAll('#matches input:checked')].map((e) => e.value)
      action('star', async () => {
        await request('/schedule/group', { ids: ids(), star: true })
        render()
      })
      action('unstar', async () => {
        await request('/schedule/group', { ids: ids(), star: false })
        render()
      })
      action('group', async () => {
        await request('/schedule/group', { ids: ids(), team: $('#group-name').value })
        render()
      })
      action('allPeople', () => {
        const nodes = [...document.querySelectorAll('#matches input')],
          mark = nodes.some((n) => !n.checked)
        nodes.slice(0, 100).forEach((n) => (n.checked = mark))
      })
    }
    submit('search', async (d) => {
      filter = d
      $('#matches').innerHTML = renderList(d.q)
    })
    return (
      '<h1>' +
      (manage ? 'Карточки авторов' : 'Каталог блогеров') +
      '</h1>' +
      (manage && can('roster')
        ? '<div class="biz-actions">' +
          link('person/new', 'Добавить блогера', false) +
          link('import', 'Импорт Excel и CSV') +
          '</div>'
        : '') +
      (manage && can('respond') && !rows.some((p) => p.own)
        ? link('person/self', 'Создать свой профиль', false)
        : '') +
      form(
        'search',
        field('q', 'Имя, город или тематика', '', 'search', false) +
          (staff
            ? '<details><summary>Фильтры и сортировка</summary>' +
              select('sort', 'Сначала', { name: 'По имени', city: 'По городу', price: 'По первой цене' }) +
              select('state', 'Управление', {
                all: 'Все',
                ...Object.fromEntries(rows.map((p) => [manageState(p), manageState(p)])),
              }) +
              select('team', 'Группа', {
                all: 'Все',
                ...Object.fromEntries(rows.filter((p) => p.team).map((p) => [p.team, p.team])),
              }) +
              flag('star', 'Только избранные') +
              '</details>'
            : ''),
        'Найти',
      ) +
      (staff
        ? '<details><summary>Действия с выбранными</summary>' +
          button('allPeople', 'Выбрать до 100 / снять') +
          button('star', 'В избранное') +
          button('unstar', 'Убрать из избранного') +
          '<label>Группа<input id="group-name"></label>' +
          button('group', 'Назначить группу') +
          '</details>'
        : '') +
      '<section class="biz-card" id="matches">' +
      renderList() +
      '</section>'
    )
  }
  if (tab === 'person' && (key === 'self' || key === 'new')) {
    const lead = leadId ? (await request('/crm')).leads.find((l) => l.id === leadId) : null
    return (
      '<h1>Новый профиль</h1>' +
      personForm(
        lead
          ? {
              name: lead.name,
              city: lead.city,
              email: lead.contact.includes('@') ? lead.contact : '',
              contacts: lead.contact,
              notes: lead.product,
            }
          : {},
        key === 'self',
        leadId,
      )
    )
  }
  const pub = tab === 'u',
    p = await request((pub ? '/public/' : '/people/') + encodeURIComponent(key))
  const publicUrl = location.origin + '/#u/' + p.handle
  let html =
    '<h1>' +
    esc(p.name) +
    '</h1>' +
    box(
      p.category + ' · ' + p.city,
      photo(p.photo_id, p.name) +
        '<p>' +
        esc(p.description) +
        '</p><small>' +
        esc(
          [p.region, '@' + p.handle, p.barter ? 'Бартер' : '', p.ugc ? 'UGC' : '']
            .filter(Boolean)
            .join(' · '),
        ) +
        '</small>',
    )
  if (!pub) {
    const change = async (action, value, k) => {
      await request(
        '/people/' + p.id + '/change',
        { action, version: p.version, value, authorized: action === 'publish' },
        k,
      )
      go('person/' + p.id)
    }
    action('invite', async () => {
      const invite = await request('/people/' + p.id + '/invite', { version: p.version })
      await render()
      sheet(
        box(
          'Личная ссылка',
          '<p>Передайте её только автору. Ссылка действует 48 часов, предыдущая уже недействительна.</p><textarea readonly>' +
            esc(invite.url) +
            '</textarea>' +
            button('copy', 'Скопировать'),
        ),
      )
      action('copy', async () => {
        await navigator.clipboard.writeText(invite.url)
        $('#sheet').close()
        feedback('Ссылка скопирована')
      })
    })
    action('pause', () => change('pause'))
    action('archive', () => change('archive'))
    action('schedule', () => {
      calendarFilters = { profile_id: p.id }
      go('calendar')
    })
    html += button('schedule', 'Расписание автора')
    if (p.request) {
      for (const op of ['approve', 'reject'])
        action(op, async () => {
          await request('/people/' + p.id + '/' + op, { version: p.version, applicant: p.request.applicant })
          render()
        })
      html += box(
        'Передача профиля',
        '<p>Сверьте почту с автором через знакомый контакт. Управление получит ' +
          esc(p.request.email) +
          '</p>' +
          button('approve', 'Контакт проверен · передать') +
          button('reject', 'Отклонить'),
      )
    }
    if (p.own && p.state !== 'archived') {
      action('sharing', async () => {
        await request('/people/' + p.id + '/sharing', { version: p.version, enabled: !p.shared })
        render()
      })
      html += button(
        'sharing',
        p.shared ? 'Отключить совместное управление' : 'Разрешить менеджеру менять профиль, прайс и даты',
      )
    }
    if (!p.claimed && can('roster') && p.state !== 'archived')
      html += '<details><summary>Архив</summary>' + button('archive', 'Перенести в архив') + '</details>'

    submit('publish', (_, k) => change('publish', null, k))
    html += box(
      manageState(p) + ' · ' + states[p.state],
      (p.notes ? '<p>' + esc(p.notes) + '</p>' : '') +
        (p.contacts ? '<p>' + esc(p.contacts) + '</p>' : '') +
        (!p.claimed && can('roster') && p.state !== 'archived'
          ? button('invite', p.state === 'pending' ? 'Выпустить новую ссылку' : 'Пригласить блогера')
          : '') +
        (p.state === 'published'
          ? link('u/' + p.handle, 'Открыть страницу') + button('pause', 'Снять с публикации')
          : p.own
            ? form(
                'publish',
                flag('authorize', 'Разрешаю показать профиль, статистику, прайс и календарь', false, true),
                'Опубликовать',
              )
            : ''),
    )
    if (p.rights?.edit) {
      submit('prices', (d, k, el) => change('pricing', rates(el), k))
      submit('calendar', (d, k, el) => change('calendar', days(el), k))
      html +=
        '<details><summary>Изменить профиль</summary>' +
        personForm(p, p.own) +
        '</details>' +
        '<details><summary>Изменить прайс</summary>' +
        form('prices', pricing(p.prices), 'Сохранить прайс') +
        '</details>' +
        '<details><summary>Изменить календарь</summary>' +
        form('calendar', dates(p.dates), 'Сохранить даты') +
        '</details>'
    }
  } else {
    action('share', async () => {
      await navigator.clipboard.writeText(publicUrl)
      feedback('Ссылка скопирована')
    })
    if (!p.own && can('advertise')) {
      submit('order', async (d, k) => {
        await request('/basket/' + p.id, { index: Number(d.index), version: p.version }, k)
        go('basket')
      })
      html += form(
        'order',
        select('index', 'Вариант размещения', Object.fromEntries(p.prices.map((r, i) => [i, priceName(r)]))),
        'Заказать рекламу',
      )
    } else if (!p.own)
      html += me?.registered ? link('settings', 'Подключить кабинет рекламодателя') : accountLinks()
  }
  if (pub) html += button('share', 'Скопировать ссылку')
  html +=
    box(
      'Прайс',
      p.prices.map((r) => '<p>' + esc(priceName(r)) + '</p>').join('') || 'Расценки ещё не указаны',
    ) +
    box(
      'Свободные даты',
      p.dates.map((d) => new Date(d + 'T12:00:00').toLocaleDateString('ru-RU')).join(' · ') ||
        'По согласованию',
    )
  for (const a of p.accounts)
    html += box(
      (platforms[a.platform] || a.platform) + ' · @' + a.handle,
      metrics({ Подписчики: a.followers, Охват: a.reach, ER: a.er + '%', Просмотры: a.views }) +
        '<small>' +
        esc(
          [audience(a.followers), a.age, a.geography, a.gender, 'Данные автора на ' + a.measured_on]
            .filter(Boolean)
            .join(' · '),
        ) +
        '</small>',
    )
  if (p.portfolio.length)
    html += box(
      'Портфолио',
      p.portfolio.map((w) => photo(w.attachment_id, w.title) + '<p>' + esc(w.title) + '</p>').join(''),
    )
  if (p.reviews?.length)
    html += box(
      'Отзывы · ' + (p.reviews.reduce((n, r) => n + r.rating, 0) / p.reviews.length).toFixed(1),
      p.reviews.map((r) => '<p>' + r.rating + ' / 5 · ' + esc(r.body) + '</p>').join(''),
    )
  return html
}

const status = {
  pending: 'На рассмотрении',
  rejected: 'Отклонено',
  withdrawn: 'Отозвано',
  accepted: 'Работа принята',
  preparing: 'Подготовка контента',
  creative: 'Креатив на проверке',
  revision: 'Нужны правки',
  approved: 'Можно публиковать',
  published: 'Опубликовано',
  report: 'Отчёт на проверке',
  completed: 'Завершено',
  cancelled: 'Отменено',
  disputed: 'Спор',
  open: 'Идёт набор',
  paused: 'Пауза',
  closed: 'Набор закрыт',
}
const offerRow = (o) =>
  row(
    'offer/' + o.id,
    (me.id === o.buyer_id ? o.name : o.buyer_name) + (o.unread ? ' · ' + o.unread + ' новых' : ''),
    o.title + ' · ' + money(o.price) + ' · ' + status[o.phase || o.state],
    me.id === o.buyer_id ? o.photo_id : null,
  )
function campaignForm(rows, platformNames = platforms) {
  const open = !rows,
    amount = rows?.reduce((s, r) => s + r.price, 0)
  submit('campaign', async (d, k) => {
    const data = { ...d, budget: rub(d.budget), kind: open ? 'open' : 'direct' }
    if (open)
      Object.assign(data, {
        slots: Number(d.slots),
        cap: rub(d.cap),
        min_followers: Number(d.min_followers || 0),
        max_followers: Number(d.max_followers || 2147483647),
      })
    else
      data.items = rows.map(({ profile_id, version, price, format, platform }) => ({
        profile_id,
        version,
        price,
        format,
        platform,
      }))
    const result = await request('/campaigns', data, k)
    go('campaign/' + result.id)
  })
  return form(
    'campaign',
    field('title', 'Название кампании') +
      field('budget', 'Общий бюджет, ₽', open ? '' : amount / 100) +
      field('deadline', 'Срок размещения', '', 'date') +
      (open
        ? field('slots', 'Количество блогеров', '', 'number') +
          field('cap', 'Максимум за размещение, ₽') +
          field('category', 'Тематика') +
          field('region', 'Регион или город', '', 'text', false) +
          select('platform', 'Площадка', platformNames) +
          field('format', 'Формат') +
          field('min_followers', 'Подписчиков от', '', 'number', false) +
          field('max_followers', 'Подписчиков до', '', 'number', false)
        : '') +
      field('terms', 'Продукт, задача и требования', '', 'area') +
      '<small>Оплата вне платформы. Отправка предложения не списывает деньги.</small>',
    open ? 'Опубликовать кампанию' : 'Отправить предложения',
  )
}
async function marketView(tab, key) {
  if (tab === 'basket') {
    const rows = await request('/basket')
    const stale = rows.some((r) => r.version !== r.current_version || r.state !== 'published')
    return (
      '<h1>Корзина</h1>' +
      link('authors', 'Выбрать ещё автора') +
      (rows.length
        ? box(
            'Размещения · ' + money(rows.reduce((n, r) => n + r.price, 0)),
            rows
              .map((r) => {
                action('remove' + r.profile_id, async () => {
                  await request('/basket/' + r.profile_id + '/remove', {})
                  render()
                })
                return (
                  (r.state === 'published'
                    ? row(
                        'u/' + r.handle,
                        r.name,
                        priceName(r) + (r.version !== r.current_version ? ' · обновите выбор' : ''),
                        r.photo_id,
                      )
                    : '<p>Профиль закрыт</p>') + button('remove' + r.profile_id, 'Убрать из корзины')
                )
              })
              .join(''),
          ) +
          (stale
            ? '<p>Условия изменились. Выберите размещение заново или уберите его.</p>'
            : campaignForm(rows))
        : box('Вы пока не выбрали авторов', 'Откройте страницу блогера и выберите формат рекламы.'))
    )
  }
  if (tab === 'campaigns' || key === 'new') {
    const d = await request('/campaigns')
    if (key === 'new')
      return (
        '<h1>Открытый набор</h1>' +
        campaignForm(null, Object.fromEntries(d.platforms.map((p) => [p, platforms[p] || p])))
      )
    return (
      '<h1>Кампании</h1>' +
      (can('advertise')
        ? link('campaign/new', 'Открыть набор', false) +
          link('basket', 'Корзина') +
          box(
            'Мои кампании',
            d.mine
              .map((c) => row('campaign/' + c.id, c.title, status[c.state] + ' · ' + money(c.budget)))
              .join('') || 'Создайте кампанию из корзины или опубликуйте открытый набор',
          )
        : '') +
      (can('respond')
        ? box(
            'Найти рекламу',
            d.available
              .map((c) =>
                row(
                  'campaign/' + c.id,
                  c.title,
                  [
                    c.category,
                    c.region,
                    c.format,
                    'до ' + money(Math.min(c.cap, c.remaining)),
                    'мест ' + c.free,
                    c.deadline,
                  ]
                    .filter(Boolean)
                    .join(' · '),
                ),
              )
              .join('') || 'Подходящих предложений пока нет. Проверьте публикацию профиля и ваши площадки.',
          )
        : '')
    )
  }
  if (tab === 'campaign') {
    const c = await request('/campaigns/' + key)
    let html =
      '<h1>' +
      esc(c.title) +
      '</h1>' +
      box(
        status[c.state],
        metrics({
          Бюджет: money(c.budget),
          Согласовано: money(c.used),
          Остаток: money(c.left),
          Места: c.selected + ' из ' + c.slots,
        }) +
          '<p>' +
          esc(c.terms) +
          '</p><small>' +
          esc(
            [
              c.category,
              c.region,
              platforms[c.platform],
              c.format,
              'до ' + c.deadline,
              c.kind === 'open' ? 'до ' + money(c.cap) + ' за автора' : '',
            ]
              .filter(Boolean)
              .join(' · '),
          ) +
          '</small>',
      )
    if (c.buyer && c.state !== 'closed') {
      const state = c.state === 'open' ? 'paused' : 'open'
      for (const s of [state, 'closed'])
        action(s, async () => {
          await request('/campaigns/' + key + '/state', { state: s })
          render()
        })
      html +=
        '<div class="biz-actions">' +
        button(state, state === 'paused' ? 'Приостановить' : 'Возобновить') +
        button('closed', 'Закрыть набор') +
        '</div>'
    }
    if (
      !c.buyer &&
      c.free > 0 &&
      c.left > 0 &&
      !c.offers.some((o) => ['pending', 'accepted'].includes(o.state))
    ) {
      submit('apply', async (d, k) => {
        const a = await request(
          '/campaigns/' + key + '/apply',
          { price: rub(d.price), message: d.message },
          k,
        )
        go('offer/' + a.id)
      })
      html += form(
        'apply',
        field('price', 'Стоимость, ₽') + field('message', 'Как вы видите интеграцию?', '', 'area'),
        'Откликнуться',
      )
    }
    return html + box('Предложения', c.offers.map(offerRow).join('') || 'Здесь появятся отклики и переписка')
  }
  if (tab === 'offers') {
    const rows = await request('/offers')
    return (
      '<h1>Чаты и сделки</h1>' +
      box(
        'Переговоры',
        rows
          .filter((r) => r.state === 'pending')
          .map(offerRow)
          .join('') || 'Новых предложений пока нет',
      ) +
      box(
        'Сделки',
        rows
          .filter((r) => r.phase)
          .map(offerRow)
          .join('') || 'После согласования здесь появятся сделки',
      ) +
      (rows.some((r) => ['withdrawn', 'rejected'].includes(r.state))
        ? box(
            'Архив',
            rows
              .filter((r) => ['withdrawn', 'rejected'].includes(r.state))
              .map(offerRow)
              .join(''),
          )
        : '')
    )
  }
  return conversation(key)
}
async function conversation(key) {
  const epoch = pageNo,
    url = '/offers/' + key
  let o = await request(url),
    open = true,
    draftTimer,
    sending = false,
    seen = 0,
    requestId = 0,
    sequence = Promise.resolve(),
    reply = null
  if (epoch !== pageNo) return ''
  const call = (op, d, k) => request(url + '/' + op, d, k)
  const refresh = async (op, d, k) => {
    await call(op, d, k)
    if (open) render()
  }
  const section = () => {
    if (o.state === 'pending') {
      const waiting = o.proposer === me.id
      action('accept', () => refresh('accept', { version: o.version }))
      action('decline', () => refresh('decline', { version: o.version }))
      submit('counter', (d, k) =>
        refresh('counter', { version: o.version, price: rub(d.price), message: d.message }, k),
      )
      return box(
        waiting ? 'Ожидаем ответа' : 'Ваше решение',
        (waiting ? '' : button('accept', 'Принять за ' + money(o.price))) +
          '<details><summary>Предложить другую цену</summary>' +
          form(
            'counter',
            field('price', 'Стоимость, ₽', o.price / 100) + field('message', 'Пояснение'),
            'Отправить условия',
          ) +
          '</details>' +
          button('decline', waiting ? 'Отозвать' : 'Отклонить'),
      )
    }
    if (!o.phase) return ''
    if (o.phase === 'completed' && !o.reviews.some((r) => r.actor === me.id)) {
      submit('review', (d, k) => refresh('review', { rating: Number(d.rating), body: d.body }, k))
      return form(
        'review',
        select('rating', 'Оценка', { 5: '5', 4: '4', 3: '3', 2: '2', 1: '1' }, '5') +
          field('body', 'Отзыв', '', 'area'),
        'Оставить отзыв',
      )
    }
    const opts = Object.entries(steps[o.phase] || {})
      .filter(([, v]) => v[0] === (o.buyer ? 'buyer' : 'author'))
      .sort(([a], [b]) => Number(a === 'revision') - Number(b === 'revision'))
    if (!['completed', 'cancelled', 'disputed'].includes(o.phase)) {
      if (o.phase === 'preparing') opts.push(['cancelled', ['', '', 'Отменить размещение']])
      opts.push(['disputed', ['', '', 'Открыть спор']])
    }
    if (!opts.length) return ''
    const forms = opts
      .map(([next, [side, , label]], i) => {
        submit('step' + i, (d, k) => refresh('step', { version: o.deal_version, next, body: d.body }, k))
        const f = form(
          'step' + i,
          field(
            'body',
            next === 'published'
              ? 'Ссылка на публикацию'
              : next === 'report'
                ? 'Просмотры, охват и результат'
                : 'Комментарий или ссылка',
            '',
            'area',
          ),
          label,
        )
        return i || !side ? '<details><summary>' + label + '</summary>' + f + '</details>' : f
      })
      .join('')
    return box(opts[0][1][0] ? 'Следующий шаг' : 'Ожидаем вторую сторону', forms)
  }
  const deadline = new Date(o.deadline + 'T12:00:00').toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
  })
  const person = o.buyer ? o.name : o.buyer_name
  const html =
    '<h1>' +
    esc(o.title) +
    '</h1>' +
    box(
      person,
      '<div class="biz-terms">' +
        (o.buyer ? photo(o.photo_id, o.name) : '') +
        '<div><strong>' +
        esc(money(o.price)) +
        '</strong><p>' +
        esc(o.format) +
        ' · до ' +
        esc(deadline) +
        '</p><span>' +
        esc(status[o.phase || o.state]) +
        '</span></div></div>' +
        '<details><summary>Условия размещения</summary><p>' +
        esc(o.terms) +
        '</p><small>Расчёты проходят вне vbloge.</small>' +
        (o.buyer && o.profile_state === 'published' ? link('u/' + o.handle, 'Страница автора') : '') +
        '</details>',
    ) +
    section() +
    `<section class="biz-dialog"><h2>Диалог</h2><small id="connection"></small>
  <div class="biz-chat chat-messages" id="thread"></div><div id="reply"></div>
  <form data-form="message" class="chat-compose">
   <label class="icon-button file-pick">${icon('image')}<input type="file" name="file" accept="image/png,image/jpeg,image/webp" aria-label="Добавить фото"></label>
   <textarea name="body" aria-label="Сообщение" rows="1" placeholder="Сообщение">${esc(o.draft)}</textarea>
   <button class="send-chat" type="submit" aria-label="Отправить">${icon('send')}</button>
   <div id="photo-status" class="chat-context"></div>
  </form></section>` +
    (o.history.length
      ? box(
          'История сделки',
          o.history
            .map(
              (e) =>
                '<p>' + esc(status[e.state]) + ' · ' + esc(clientDate(e.at)) + '<br>' + esc(e.body) + '</p>',
            )
            .join(''),
        )
      : '')
  function paint(scroll = false) {
    if (!open || !$('#thread')) return
    const el = $('#thread'),
      bottom = el.scrollHeight - el.scrollTop - el.clientHeight < 48
    el.innerHTML = o.messages
      .map((m) => {
        const mine = m.sender === me.id
        action('reply' + m.id, () => {
          $('#sheet').close()
          reply = m.id
          $('#reply').innerHTML = 'Ответ на «' + esc(m.body.slice(0, 40)) + '» ' + button('clear', 'Убрать')
          $('[data-form=message] textarea').focus()
        })
        if (mine)
          action('edit' + m.id, () => {
            submit('amend', async (d, k) => {
              await call('edit', { body: d.body, id: m.id }, k)
              $('#sheet').close()
              await poll()
            })
            sheet(form('amend', field('body', 'Изменить сообщение', m.body, 'area'), 'Сохранить'))
          })
        const quote = o.messages.find((r) => r.id === m.reply_to)
        action('options' + m.id, () => {
          sheet(
            '<h2>Сообщение</h2>' +
              button('reply' + m.id, 'Ответить') +
              (mine ? button('edit' + m.id, 'Изменить') : ''),
          )
        })
        const time = new Date(m.created_at).toLocaleTimeString('ru-RU', {
          hour: '2-digit',
          minute: '2-digit',
        })
        return `<article class="message bubble ${mine ? 'mine' : ''}">${quote ? '<blockquote class="chat-quote">' + esc(quote.body) + '</blockquote>' : ''}
   ${m.photo_id ? '<a class="message-image" target="_blank" rel="noopener" href="/api/files/' + esc(m.photo_id) + '">' + photo(m.photo_id, 'Фото') + '</a>' : ''}
   <button class="message-body" data-do="options${m.id}"><span>${esc(m.body)}</span><small>${m.edited_at ? 'изм. ' : ''}${time}${mine && o.seen >= m.id ? icon('read', { size: 14 }) : ''}</small></button></article>`
      })
      .join('')
    if (scroll || bottom) el.scrollTop = el.scrollHeight
    const last = o.messages.at(-1)?.id
    if (last && seen < last && !document.hidden && el.scrollHeight - el.scrollTop - el.clientHeight < 48)
      call('seen', { seen: last })
        .then(() => (seen = last))
        .catch(() => {})
  }
  async function poll(force = false) {
    if (!open || (!force && document.hidden)) return
    try {
      const stamp = ++requestId,
        fresh = await request(url)
      if (stamp !== requestId) return
      if (!open || epoch !== pageNo) return
      if (o.version !== fresh.version || o.deal_version !== fresh.deal_version) {
        $('#connection').innerHTML = 'Условия изменились. ' + button('reload', 'Обновить')
        return
      }
      const changed =
        force || fresh.seen !== o.seen || JSON.stringify(fresh.messages) !== JSON.stringify(o.messages)
      o = fresh
      if (changed) paint(force)
      $('#connection').textContent = ''
    } catch {
      if (open) $('#connection').textContent = 'Нет связи. Повторяем подключение…'
    }
  }
  action('reload', () => render())
  action('clear', () => {
    reply = null
    $('#reply').textContent = ''
  })
  function saveDraft(text) {
    sequence = sequence.catch(() => {}).then(() => call('draft', { draft: text }))
    sequence.catch(() => {})
  }
  submit('message', async (d, k, el) => {
    if (!d.body.trim() && !d.file?.size) throw Error('Напишите сообщение или добавьте фото')
    sending = true
    clearTimeout(draftTimer)
    const input = el.querySelector('textarea')
    input.readOnly = true
    el.querySelector('input').disabled = true
    try {
      await sequence.catch(() => {})
      const photo_id = el.dataset.photo || (await upload(d.file))
      if (photo_id) el.dataset.photo = photo_id
      await call('send', { body: d.body, photo_id, reply_to: reply }, k)
      delete el.dataset.photo
      if (!open) return
      input.value = ''
      $('#photo-status').textContent = ''
      el.querySelector('input').value = ''
      delete el.dataset.key
      input.style.height = ''
      tasks.clear()
      await poll(true)
    } finally {
      input.readOnly = false
      el.querySelector('input').disabled = false
      sending = false
    }
  })
  action('mountChat', () => {
    if (!open) return
    paint(true)
    const input = $('[data-form=message] textarea')
    input.form.querySelector('.send-chat').addEventListener('pointerdown', (event) => {
      if (document.activeElement === input) event.preventDefault()
    })
    input.oninput = () => {
      input.style.height = 'auto'
      input.style.height = input.scrollHeight + 'px'
      clearTimeout(draftTimer)
      draftTimer = setTimeout(() => saveDraft(input.value), 400)
    }
    $('[data-form=message] input').onchange = (e) => {
      delete e.target.form.dataset.photo
      $('#photo-status').innerHTML = e.target.files.length
        ? 'Фото прикреплено ' + button('removePhoto', 'Убрать')
        : ''
    }
    action('removePhoto', () => {
      const el = input.form
      el.querySelector('input').value = ''
      delete el.dataset.photo
      delete el.dataset.key
      $('#photo-status').textContent = ''
    })
    timer = setInterval(() => {
      if (!sending) poll()
    }, 3500)
  })
  clean = () => {
    open = false
    clearTimeout(draftTimer)
    clearInterval(timer)
  }
  return html
}

function eventName(event) {
  const [group, code] = event.split('.')
  return (
    {
      'account.suspend': 'Доступ приостановлен',
      'account.resume': 'Доступ восстановлен',
      'booking.new': 'Новое размещение',
      'booking.changed': 'Размещение изменено',
      'profile.request': 'Подтвердите владельца профиля',
      'booking.48': 'Размещение через 48 ч',
      'booking.24': 'Размещение через 24 ч',
      'booking.3': 'Размещение через 3 ч',
      'booking.1': 'Размещение через час',
      'booking.0': 'Срок размещения прошёл',
      morning: 'План на сегодня',
      'lead.new': 'Новая заявка',
      'profile.invite': 'Создано приглашение',
      'profile.claimed': 'Автор получил профиль',
      'profile.pricing': 'Изменился прайс',
      'profile.publish': 'Профиль опубликован',
      'offer.invite': 'Приглашение в кампанию',
      'offer.application': 'Отклик автора',
      'offer.counter': 'Предложена новая цена',
      'deal.created': 'Сделка заключена',
      'deal.review': 'Новый отзыв',
      'message.sent': 'Новое сообщение',
      'message.edit': 'Сообщение изменено',
    }[event] ||
    status[code] ||
    {
      account: 'Регистрация',
      client: 'Изменения в CRM',
      file: 'Загрузка фото',
      lead: 'Обращение',
      profile: 'Изменения профиля',
      campaign: 'Изменения кампании',
      offer: 'Изменения предложения',
      deal: 'Изменения сделки',
    }[group] ||
    'Обновление'
  )
}
function registration() {
  submit('account', async (d, k) => {
    await request('/register', d, k)
    go(claim ? 'claim' : restorePath() || (route().startsWith('u/') ? route() : 'home'))
  })
  const roles = {}
  if (!can('respond')) roles.blogger = 'Блогер'
  if (!can('advertise')) roles.buyer = 'Рекламодатель'
  return Object.keys(roles).length
    ? form(
        'account',
        (me.registered ? '' : field('name', 'Имя', me.name)) +
          select('role', 'Кабинет', roles, claim ? 'blogger' : 'buyer'),
        me.registered ? 'Добавить кабинет' : 'Продолжить',
      )
    : ''
}
function nav(tab) {
  $('#identity').innerHTML = me?.registered ? link('notifications', 'Уведомления') : me ? '' : accountLinks()
  if (!me?.registered) {
    $('#tabs').innerHTML = ''
    return
  }
  const items = [
    ['home', 'Главная'],
    [can('advertise') ? 'authors' : 'campaigns', can('advertise') ? 'Авторы' : 'Заказы'],
    null,
    ['offers', 'Чаты'],
    ['settings', 'Профиль'],
  ]
  $('#tabs').innerHTML = items
    .map((t) =>
      t
        ? `<a href="#${t[0]}" ${tab === t[0] ? 'aria-current="page"' : ''}>${icon({ offers: 'chat', authors: 'users', settings: 'profile' }[t[0]] || t[0])}${t[1]}</a>`
        : '<button data-do="menu" aria-label="Действия">+</button>',
    )
    .join('')
  action('menu', () =>
    sheet(
      '<h2>Действия</h2>' +
        link('demo', 'Демонстрация vbloge') +
        link('calendar', 'Календарь') +
        (can('crm') ? link('order', 'Новый заказ') : '') +
        link('campaigns', 'Кампании') +
        (can('advertise') ? link('basket', 'Корзина') + link('campaign/new', 'Открыть набор') : '') +
        (can('respond') ? link('people', 'Мой профиль блогера') : '') +
        (can('roster')
          ? link('person/new', 'Добавить блогера') +
            link('client/new', 'Добавить клиента') +
            link('leads', 'Заявки')
          : '') +
        (can('crm') ? link('admin', 'Управление площадкой') : link('lead', 'Обратиться к менеджеру')),
    ),
  )
}
async function page(tab, key, extra) {
  if (tab === 'demo')
    return (
      box(
        'Демонстрация vbloge',
        '<p>Кампании, компании, блогеры и сделки на примерах. Все изменения остаются в браузере.</p><a class="btn" href="https://vbloge-premium-2026-preview.gernika7.chatgpt.site/" target="_blank" rel="noopener noreferrer">Открыть демоверсию</a>',
      ) + link('home', 'Вернуться в кабинет')
    )
  if (!me && independent() && (tab === 'lead' || tab === 'join'))
    return box('Войдите для отправки заявки', accountLinks())
  if (tab === 'lead' || tab === 'join') return leadPage(tab === 'join')
  if (tab === 'u' && (!me || me.registered)) return roster(tab, key)
  if (!me && independent() && tab === 'claim' && claim)
    return box(
      'Вас пригласили в vbloge',
      '<a class="btn" href="/account#invite=' + claim + '">Войти или зарегистрироваться</a>',
    )
  if (!me && independent()) return roster('authors')
  if (!me)
    return (
      '<section class="biz-lead"><h1>Реклама у блогеров</h1><p>Выбирайте авторов и договаривайтесь о размещениях напрямую.</p>' +
      accountLinks() +
      '</section>' +
      box('С сопровождением', link('lead', 'Подобрать блогеров') + link('join', 'Стать блогером vbloge'))
    )
  if (!me.registered)
    return box(
      me.ownerSetup ? 'Кабинет владельца' : 'Добро пожаловать',
      esc(me.email) +
        (me.ownerSetup
          ? '<p>Выберите основной кабинет. Управление площадкой откроется автоматически.</p>'
          : '') +
        registration() +
        '<a target="_top" class="btn secondary" href="/signout-with-chatgpt">Сменить аккаунт</a>',
    )
  if (tab === 'claim' && !claim)
    return box(
      'Откройте личную ссылку повторно',
      '<p>Для защиты профиля ссылка не сохраняется после перезагрузки.</p>' + link('home', 'Главная'),
    )
  if (tab === 'claim' && claim) {
    submit('claim', async () => {
      const p = await request('/claim', { token: claim, ownership: true })
      claim = ''
      if (p.pending) {
        $('#view').innerHTML = box(
          'Запрос отправлен',
          'Ожидайте подтверждения менеджера.' + link('home', 'На главную'),
        )
        return
      }
      go('person/' + p.id)
    })
    return box(
      'Получить управление',
      esc(me.email) +
        form(
          'claim',
          flag('ownership', 'Подтверждаю, что это мой профиль', false, true),
          'Принять приглашение',
        ),
    )
  }
  if (tab === 'calendar' || tab === 'order' || (can('crm') && ['finance', 'analytics'].includes(tab)))
    return planner(tab, key, extra, await request('/schedule'))
  if (tab === 'settings' && document.querySelector('meta[name=telegram]')) {
    action('disconnectBot', async () => {
      const r = await fetch('/telegram/disconnect', { method: 'POST' })
      if (!r.ok) throw Error('Не удалось отключить Telegram')
      feedback('Telegram отключён')
    })
    action('connectBot', async () => {
      const r = await fetch('/telegram/link', { method: 'POST' })
      if (!r.ok) throw Error('Не удалось создать ссылку')
      location.assign((await r.json()).url)
    })
  }
  if (tab === 'settings')
    return (
      '<h1>' +
      esc(me.name) +
      '</h1>' +
      box(
        'Кабинеты',
        esc(me.email) +
          (can('crm') ? link('home', 'Кабинет владельца') : '') +
          (document.querySelector('meta[name=telegram]')
            ? button('connectBot', can('crm') ? 'Уведомления в Telegram' : 'Вход и уведомления в Telegram') +
              button('disconnectBot', 'Отключить Telegram')
            : '') +
          link('demo', 'Демонстрация vbloge') +
          registration() +
          (can('respond') ? link('people', 'Профиль блогера') : '') +
          (can('advertise') ? link('authors', 'Подбор авторов') + link('basket', 'Корзина') : '') +
          link('campaigns', 'Кампании') +
          link('lead', 'Заявка на сопровождение') +
          '<a href="/signout-with-chatgpt" target="_top" class="btn secondary">Выйти</a>',
      )
    )
  if (tab === 'notifications') {
    const alerts = await request('/notifications')
    return box(
      'Уведомления',
      alerts
        .map((a) => {
          action('alert' + a.id, async () => {
            await request('/read', { id: a.id })
            go(
              a.event === 'morning'
                ? 'home'
                : a.event.startsWith('deadline.')
                  ? (can('crm') ? 'admin/' : 'offer/') + a.subject
                  : a.event.startsWith('booking.')
                    ? 'order/' + a.subject
                    : a.event.startsWith('profile.')
                      ? 'person/' + a.subject
                      : a.event.startsWith('lead.')
                        ? 'leads'
                        : 'offer/' + a.subject,
            )
          })
          return button(
            'alert' + a.id,
            (a.read_at ? '' : '● ') +
              (a.event === 'morning' ? a.subject : eventName(a.event.replace(/^deadline\./, 'booking.'))) +
              ' · ' +
              clientDate(a.created_at),
          )
        })
        .join('') || 'Пока ничего нового',
    )
  }
  if (['people', 'person', 'authors', 'import'].includes(tab)) return roster(tab, key, extra)
  if (can('crm') && tab === 'admin') return oversight(key)
  if (can('crm') && ['home', 'client', 'clients', 'leads'].includes(tab)) return workspace(tab, key)
  if (['campaign', 'campaigns', 'offers', 'offer', 'basket'].includes(tab)) return marketView(tab, key)
  const offers = await request('/offers')
  return (
    '<section class="biz-lead"><h1>Здравствуйте, ' +
    esc(me.name) +
    '</h1>' +
    (can('advertise') ? link('authors', 'Выбрать блогеров', false) + link('basket', 'Моя корзина') : '') +
    (can('respond')
      ? link('calendar', 'Мой календарь') +
        link('campaigns', 'Найти рекламу', false) +
        link('people', 'Профиль и прайс')
      : '') +
    '</section>' +
    box(
      'Предложения и сделки',
      offers
        .filter((o) => ['pending', 'accepted'].includes(o.state))
        .slice(0, 6)
        .map(offerRow)
        .join('') || 'Здесь появятся предложения и переписка',
    ) +
    link('campaigns', 'Кампании') +
    link('lead', 'Подбор с менеджером')
  )
}
async function render() {
  const n = ++pageNo
  clean()
  clean = () => {}
  feedback('')
  $('#sheet').close()
  tasks = Object.create(null)
  submits = Object.create(null)
  const match = route().match(/^claim=([0-9a-f-]{72})$/)
  if (match) {
    claim = match[1]
    history.replaceState(null, '', '#claim')
  }
  if (claim && route() !== 'claim') claim = ''
  const [tab, key, extra] = route().split('/')
  $('#view').textContent = 'Загружаем…'
  try {
    $('#tabs').innerHTML = ''
    $('#identity').innerHTML = ''
    const actor = await request('/me')
    if (n !== pageNo) return
    me = actor
    if (me?.registered && tab === 'home') {
      const pending = restorePath()
      if (pending) {
        go(pending)
        return
      }
    }
    if (!independent() && can('crm') && ['home', 'notifications'].includes(tab)) {
      try {
        await request('/schedule/refresh', {})
      } catch {
        feedback('Не удалось обновить напоминания')
      }
      if (n !== pageNo) return
    }
    nav(tab)
    const html = await page(tab, key, extra)
    if (n !== pageNo) return
    $('#view').innerHTML = independent() ? html.replaceAll('Почта аккаунта ChatGPT', 'Почта аккаунта') : html
    tasks.mountChat?.()
    window.scrollTo(0, 0)
    $('.business').scrollTop = 0
  } catch (err) {
    if (n !== pageNo) return
    action('retry', render)
    $('#view').innerHTML = box(
      'Не удалось открыть раздел',
      esc(err.message) +
        button('retry', 'Повторить') +
        link('home', 'На главную') +
        '<a target="_top" class="btn secondary" href="/signout-with-chatgpt">Сменить аккаунт</a>',
    )
  }
}
function restorePath() {
  try {
    const path = JSON.parse(sessionStorage.getItem('returnAfterSignIn'))
    sessionStorage.removeItem('returnAfterSignIn')
    if (path && path.until > Date.now() && /^(claim=[a-f0-9-]{72}|u\/[a-z0-9._-]{2,80})$/.test(path.target))
      return path.target
  } catch {}
  return null
}
document.addEventListener('click', (e) => {
  if (e.target.closest('a[href="/signin-with-chatgpt"]')) {
    try {
      sessionStorage.setItem(
        'returnAfterSignIn',
        JSON.stringify({ target: claim ? 'claim=' + claim : route(), until: Date.now() + 600000 }),
      )
    } catch {}
  }
})
$('#pane').addEventListener('click', (e) => {
  if (e.target.closest('a')) $('#sheet').close()
})
window.addEventListener('hashchange', render)
window.addEventListener('pageshow', (e) => {
  if (e.persisted) render()
})
render()
