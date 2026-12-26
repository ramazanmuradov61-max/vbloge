import {
  profile,
  priceList,
  visible,
  capacity,
  mayAccept,
  transition,
  eligible,
  audience,
  date,
} from '../domain.js'
export function rules() {
  let n = 0
  const assert = (condition, name) => {
    if (!condition) throw Error(name)
    n++
  }
  const forbid = (fn, name) => {
    let blocked = false
    try {
      fn()
    } catch (e) {
      blocked = e.status >= 400 && e.status < 500
    }
    assert(blocked, name)
  }
  const c = { budget: 20000000, slots: 10, cap: 2000000 }
  const prices = [1800000, 1900000, 2000000]
  const totals = capacity(c, prices)
  assert(
    totals.used === 5700000 && totals.selected === 3 && totals.left === 14300000 && totals.free === 7,
    'budget example',
  )
  forbid(() => capacity(c, [2000001]), 'over cap')
  forbid(() => capacity({ ...c, budget: 5500000 }, prices), 'over budget')
  forbid(() => capacity({ ...c, slots: 2 }, prices), 'over slots')
  forbid(() => capacity(c, [0]), 'zero')
  forbid(() => capacity(c, [-1]), 'negative')
  forbid(() => capacity(c, [1.55]), 'fraction')
  forbid(() => date('2027-02-29'), 'invalid date')
  const sample = { version: 3, state: 'pending', author_id: 'a', buyer_id: 'b', proposer: 'b' }
  assert(mayAccept(sample, 'a', 3), 'author accepts invite')
  assert(mayAccept({ ...sample, proposer: 'a' }, 'b', 3), 'buyer accepts application')
  forbid(() => mayAccept(sample, 'c', 3), 'outsider')
  forbid(() => mayAccept(sample, 'a', 2), 'stale')
  forbid(() => mayAccept({ ...sample, state: 'accepted' }, 'a', 3), 'duplicate')
  forbid(() => mayAccept(sample, 'b', 3), 'own')
  let state = 'preparing'
  for (const [side, next] of [
    ['author', 'creative'],
    ['buyer', 'revision'],
    ['author', 'creative'],
    ['buyer', 'approved'],
    ['author', 'published'],
    ['author', 'report'],
    ['buyer', 'accepted'],
    ['author', 'completed'],
  ]) {
    forbid(() => transition(state, next, side === 'author' ? 'buyer' : 'author'), 'wrong side ' + next)
    state = transition(state, next, side)
    assert(state === next, 'next ' + next)
  }
  forbid(() => transition(state, 'creative', 'author'), 'reopen')
  forbid(() => transition('preparing', 'published', 'author'), 'skip approval')
  forbid(() => transition('report', 'accepted', 'owner'), 'owner shortcut')
  const fields = profile({
    name: 'Аида',
    handle: '@Aida',
    city: 'Дербент',
    region: 'Дагестан',
    category: 'Кафе',
    accounts: [
      {
        platform: 'vk',
        handle: 'aida',
        source: 'закрытый файл',
        measured_on: '2026-01-01',
        er: 3.2,
        followers: 12000,
        reach: 4300,
        likes: 100,
        comments: 10,
        views: 9200,
      },
    ],
  })
  const p = {
    ...fields,
    id: 'p',
    state: 'published',
    user_id: 'a',
    notes: 'внутреннее',
    contacts: 'почта',
    prices: '[]',
    dates: '[]',
  }
  const publicData = visible(p)
  assert(
    !publicData.notes && !publicData.user_id && !publicData.contacts && !publicData.accounts[0].source,
    'redaction',
  )
  assert(publicData.handle === 'aida', 'slug')
  const filters = {
    buyer_id: 'b',
    kind: 'open',
    state: 'open',
    deadline: '2099-01-01',
    region: 'Дагестан',
    platform: 'vk',
    min_followers: 10000,
    max_followers: 20000,
  }
  assert(eligible(p, filters), 'eligible')
  for (const patch of [
    { buyer_id: 'a' },
    { state: 'paused' },
    { kind: 'direct' },
    { deadline: '2000-01-01' },
    { platform: 'telegram' },
    { region: 'Москва' },
    { min_followers: 15000 },
    { max_followers: 11000 },
  ])
    assert(!eligible(p, { ...filters, ...patch }), 'filter ' + JSON.stringify(patch))
  assert(!eligible({ ...p, state: 'draft' }, filters), 'draft')
  assert(
    audience(10000) === 'Микро' &&
      audience(500000) === 'Крупные' &&
      audience(100, [50, 90, 120]) === 'Средние',
    'tiers',
  )
  const rate = { platform: 'vk', format: 'Клип', price: 100 }
  forbid(() => priceList([rate, rate]), 'duplicate price')
  return { assertions: n, totals, state }
}
