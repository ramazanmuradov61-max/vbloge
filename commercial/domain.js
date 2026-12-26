export function check(value, status = 403, message = 'Нет доступа') {
  if (!value) throw Object.assign(Error(message), { status })
  return value
}
export function str(v, max = 160, required = true) {
  check(
    typeof v === 'string' && v.trim().length <= max && (!required || v.trim()),
    422,
    'Проверьте заполнение полей',
  )
  return v.trim()
}
export function num(v, min = 0, max = 100_000_000_000) {
  check(Number.isSafeInteger(v) && v >= min && v <= max, 422, 'Проверьте число')
  return v
}
export function list(v, max) {
  check(Array.isArray(v) && v.length <= max, 422, 'Проверьте количество записей')
  return v
}
export function date(v) {
  check(
    typeof v === 'string' &&
      /^\d{4}-\d\d-\d\d$/.test(v) &&
      Number.isFinite(Date.parse(v)) &&
      new Date(v).toISOString().slice(0, 10) === v,
    422,
    'Проверьте дату',
  )
  return v
}
export const today = () => new Date(Date.now() + 10800000).toISOString().slice(0, 10)
export const uid = () => crypto.randomUUID()
export function slug(v) {
  const s = str(v, 80).toLowerCase().replace(/^@/, '')
  check(/^[a-z0-9._-]{2,80}$/.test(s), 422, 'Ник или площадка должны быть написаны латиницей')
  return s
}
export function address(v) {
  const s = str(v, 254).toLowerCase()
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s), 422, 'Проверьте почту')
  return s
}
export function priceList(v) {
  const seen = new Set()
  return list(v, 40).map((p) => {
    const platform = slug(p.platform),
      format = str(p.format, 80),
      key = platform + '|' + format.toLowerCase()
    check(!seen.has(key), 409, 'Повтор цены')
    seen.add(key)
    return { platform, format, price: num(p.price, 1), package: p.package === true }
  })
}
export function profile(v) {
  const data = {
    description: str(v.description || '', 2000, false),
    barter: !!v.barter,
    ugc: !!v.ugc,
    accounts: list(v.accounts || [], 8).map((a) => {
      const result = {
        platform: slug(a.platform),
        handle: slug(a.handle),
        source: str(a.source),
        measured_on: date(a.measured_on),
      }
      check(result.measured_on <= today(), 422, 'Статистика не может быть из будущего')
      for (const key of ['followers', 'views', 'reach', 'likes', 'comments'])
        result[key] = num(a[key], 0, 2147483647)
      check(Number.isFinite(a.er) && a.er >= 0 && a.er < 10000, 422, 'Проверьте ER')
      for (const key of ['age', 'gender', 'geography']) result[key] = str(a[key] || '', 300, false)
      return { ...result, er: a.er }
    }),
    portfolio: list(v.portfolio || [], 12).map((item) => ({
      title: str(item.title),
      attachment_id: str(item.attachment_id, 36),
    })),
  }
  return {
    name: str(v.name),
    handle: slug(v.handle),
    city: str(v.city),
    region: str(v.region),
    category: str(v.category),
    photo_id: v.photo_id ? str(v.photo_id, 36) : null,
    data: JSON.stringify(data),
  }
}
export function visible(p, privateView = false) {
  const { id, name, handle, category, photo_id, city, region, version, state } = p
  const busy = new Set(JSON.parse(p.busy || '[]'))
  const data = JSON.parse(p.data)
  if (!privateView) data.accounts = data.accounts.map(({ source, ...a }) => a)
  return {
    id,
    name,
    handle,
    city,
    region,
    category,
    photo_id,
    version,
    state,
    ...data,
    prices: JSON.parse(p.prices),
    dates: JSON.parse(p.dates).filter((d) => d >= today() && !busy.has(d)),
  }
}
export function capacity(c, prices) {
  const budget = num(c.budget, 1),
    cap = num(c.cap, 1, budget),
    slots = num(c.slots, 1, 1000)
  check(prices.length <= slots, 409, 'Нет свободных мест')
  const used = prices.reduce((s, p) => s + num(p, 1, cap), 0)
  check(used <= budget, 409, 'Превышен бюджет')
  return { selected: prices.length, used, free: slots - prices.length, left: budget - used }
}
export function eligible(p, c) {
  return (
    p.state === 'published' &&
    p.user_id !== c.buyer_id &&
    c.kind === 'open' &&
    c.state === 'open' &&
    c.deadline >= today() &&
    (!c.region || [p.region, p.city].some((x) => x.toLowerCase() === c.region.toLowerCase())) &&
    JSON.parse(p.data).accounts.some(
      (a) => a.platform === c.platform && a.followers >= c.min_followers && a.followers <= c.max_followers,
    )
  )
}
export function audience(count, bounds = [10000, 100000, 500000]) {
  return ['Нано', 'Микро', 'Средние', 'Крупные'][bounds.filter((b) => count >= b).length]
}
export const steps = {
  preparing: { creative: ['author', 'На согласование', 'Отправить креатив'] },
  creative: {
    revision: ['buyer', 'На доработке', 'Запросить правки'],
    approved: ['buyer', 'Можно публиковать', 'Согласовать'],
  },
  revision: { creative: ['author', 'На согласование', 'Отправить повторно'] },
  approved: { published: ['author', 'Опубликовано', 'Указать публикацию'] },
  published: { report: ['author', 'Отчёт получен', 'Отправить отчёт'] },
  report: {
    accepted: ['buyer', 'Работа принята', 'Принять работу'],
    revision: ['buyer', 'На доработке', 'Запросить правки'],
  },
  accepted: { completed: ['author', 'Завершено', 'Завершить размещение'] },
  disputed: {},
  completed: {},
  cancelled: {},
}
export function transition(from, to, side) {
  check(Object.hasOwn(steps, from) && ['author', 'buyer'].includes(side))
  if (to === 'disputed') {
    check(!['cancelled', 'completed', 'disputed'].includes(from))
    return to
  }
  if (to === 'cancelled') {
    check(from === 'preparing')
    return to
  }
  check(Object.hasOwn(steps[from], to) && steps[from][to][0] === side, 409, 'Этот шаг сейчас недоступен')
  return to
}
export function mayAccept(o, user, version) {
  check(o.buyer_id === user || o.author_id === user)
  check(
    o.state === 'pending' && o.version === version && o.proposer !== user,
    409,
    'Предложение уже изменилось или ждёт ответа другой стороны',
  )
  return true
}
