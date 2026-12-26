export async function inspectViews(getSource) {
  const scripts = ['domain', '../assets/js/components/icons', 'web/client']
    .map(getSource)
    .join('\n')
    .replace(/^import .*$/gm, '')
    .replace(/^export /gm, '')
    .replace(/\nrender\(\)\s*$/, '')
  const p = {
    id: 'a',
    name: 'Мария <unsafe>',
    handle: 'maria',
    state: 'published',
    category: 'Кафе',
    city: 'Дербент',
    region: 'Дагестан',
    prices: [{ format: 'Клип', platform: 'vk', price: 1800000 }],
    accounts: [{ platform: 'vk', handle: 'maria', views: 1000, reach: 910, followers: 5000, er: 4 }],
    dates: [],
    rights: { edit: true },
    claimed: true,
    publication: true,
    portfolio: [],
  }
  const c = {
    id: 'c',
    title: 'Меню',
    terms: 'Требования',
    buyer_id: 'b',
    kind: 'open',
    budget: 20000000,
    cap: 2000000,
    selected: 1,
    slots: 10,
    used: 1800000,
    left: 18200000,
    deadline: '2099-01-01',
    state: 'open',
  }
  const o = {
    id: 'o',
    title: c.title,
    author_id: 'a',
    buyer_id: 'b',
    proposer: 'b',
    profile_id: 'a',
    price: 1800000,
    version: 1,
    state: 'pending',
    messages: [],
    history: [],
    reviews: [],
    name: p.name,
    handle: p.handle,
    buyer_name: 'Кафе',
    format: 'Клип',
    deadline: c.deadline,
  }
  const ctrl = new Function(
    'document',
    'window',
    'location',
    'setTimeout',
    scripts +
      `
 return async function(actor,get,...parts){
  me=actor;tasks={};submits={};request=get
  const body=await page(...parts)
  return {body,tasks,submits}
 }`,
  )(
    {
      addEventListener() {},
      querySelector() {
        return { addEventListener() {} }
      },
    },
    { addEventListener() {} },
    { origin: 'https://fixture.invalid', hash: '#order' },
    () => null,
  )
  let screens = 0,
    controls = 0
  for (const [role, id, permissions, paths] of [
    [
      'buyer',
      'b',
      ['advertise'],
      'home settings authors u/maria campaigns campaign/new campaign/c basket offers offer/o notifications',
    ],
    [
      'blogger',
      'a',
      ['respond'],
      'home settings people person/self person/a campaigns campaign/c offers offer/o',
    ],
    [
      'owner',
      'm',
      ['roster', 'crm', 'approve'],
      'home admin leads people clients client/new settings person/new person/a import finance analytics order order/z notifications calendar calendar/2030-01-02/week calendar/2030-01-02/day calendar/2030-01-02/list',
    ],
    ['guest', null, [], 'home lead join u/maria'],
  ]) {
    const actor = id ? { id, permissions, registered: true, name: role } : null
    const person = { ...p, own: id === 'a' }
    const fixtures = {
      '/people': [person],
      '/public/maria': person,
      '/people/a': person,
      '/notifications': [],
      '/campaigns': { mine: [c], available: [c], platforms: ['vk'] },
      '/campaigns/c': { ...c, buyer: id === 'b', offers: id === 'b' ? [o] : [] },
      '/basket': [
        {
          profile_id: 'a',
          state: p.state,
          version: 1,
          current_version: 1,
          ...p.prices[0],
          name: p.name,
          handle: p.handle,
        },
      ],
      '/offers': [o],
      '/offers/o': { ...o, buyer: id === 'b' },
      '/schedule': {
        events: [
          {
            id: 'z',
            profile_id: 'a',
            client_id: 't',
            clock: '11:00',
            day: '2030-01-02',
            format: 'Клип',
            campaign: 'Кафе',
            amount: 2000000,
            paid: 750000,
            state: 'confirmed',
            author: 'Мария',
            customer: 'Кафе',
            minutes: 60,
          },
        ],
        deals: [],
        publishers: [person],
        clients: [{ id: 't', company: 'Кафе' }],
        hours: [1, 3],
      },
      '/admin': {
        users: [
          { id: 'm', name: 'Владелец' },
          { id: 'u', name: 'Test', buyer: 1 },
        ],
        deals: [],
        campaigns: [c],
      },
      '/crm': {
        clients: [],
        leads: [{ id: 'l', company: 'Кафе', kind: 'managed', budget: 3000000 }],
        pending: [p],
        events: [],
      },
    }
    const get = async (path) => {
      if (!fixtures[path]) throw Error(path)
      return fixtures[path]
    }
    for (const path of paths.split(' ')) {
      const { body, tasks, submits } = await ctrl(actor, get, ...path.split('/'))
      if (body.length < 30 || body.includes('<unsafe>')) throw Error(role + ' ' + path)
      for (const [, type, key] of body.matchAll(/data-(do|form)="([^"]+)"/g)) {
        if (typeof (type === 'do' ? tasks : submits)[key] !== 'function') throw Error('control ' + key)
        controls++
      }
      screens++
    }
  }
  return { screens, controls }
}
