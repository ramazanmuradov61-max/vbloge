import {
  uid,
  check,
  str,
  num,
  date,
  slug,
  today,
  capacity,
  eligible,
  transition,
  mayAccept,
} from './domain.js'
const read = async (db, id) =>
  check(await db.one('SELECT * FROM campaigns WHERE id=?', id), 404, 'Кампания не найдена')
const totals = async (db, c) =>
  capacity(
    c,
    (await db.all('SELECT amount FROM deals WHERE campaign_id=?', c.id)).map((x) => x.amount),
  )
const basket = (db, id) =>
  db.all(
    `SELECT b.*,p.name,p.handle,p.photo_id,p.state,p.version AS current_version,p.user_id AS author_id,p.prices
 FROM baskets b JOIN profiles p ON p.id=b.profile_id WHERE b.user_id=? ORDER BY b.profile_id`,
    id,
  )
function guardProfile(db, id, version) {
  db.guard("EXISTS(SELECT 1 FROM profiles WHERE id=? AND version=? AND state='published')", id, version)
}
function guardCapacity(db, cid, price) {
  // Use the committed totals at the instant of the batch, never counters from the client.
  db.guard(
    `EXISTS(SELECT 1 FROM campaigns c WHERE c.id=? AND c.state='open' AND c.deadline>=? AND
  ? BETWEEN 1 AND c.cap AND (SELECT count(*) FROM deals d WHERE d.campaign_id=c.id)<c.slots AND
  (SELECT coalesce(sum(amount),0) FROM deals d WHERE d.campaign_id=c.id)+?<=c.budget)`,
    cid,
    today(),
    price,
    price,
  )
}
function createOffer(ctx, c, p, rate, kind, body) {
  const { db, u, at, audit, notify, platforms } = ctx
  check(
    p.user_id !== c.buyer_id && platforms.includes(rate.platform) && p.state === 'published',
    409,
    'Размещение сейчас недоступно',
  )
  const id = uid()
  db.put('offers', {
    id,
    campaign_id: c.id,
    buyer_id: c.buyer_id,
    profile_id: p.id,
    author_id: p.user_id,
    kind,
    platform: rate.platform,
    format: rate.format,
    price: num(rate.price, 1, c.cap),
    proposer: u.id,
    created_at: at,
  })
  db.put('messages', { offer_id: id, sender: u.id, body, created_at: at })
  notify(u.id === c.buyer_id ? p.user_id : c.buyer_id, 'offer.' + kind, id)
  audit('offer.' + kind, id)
  return id
}
async function checkout(ctx) {
  const { db, u, b, platforms, at, audit } = ctx
  check(u.buyer && ['direct', 'open'].includes(b.kind))
  const open = b.kind === 'open'
  const rows = open ? [] : await basket(db, u.id)
  const budget = num(b.budget, 1),
    slots = open ? num(b.slots, 1, 1000) : rows.length
  const cap = open ? num(b.cap, 1, budget) : budget
  check(open || (rows.length > 0 && rows.length <= 10), 422, 'Выберите от одного до десяти авторов')
  const c = {
    id: uid(),
    buyer_id: u.id,
    title: str(b.title),
    kind: b.kind,
    budget,
    cap,
    slots,
    deadline: date(b.deadline),
    terms: str(b.terms, 3000),
    platform: open ? slug(b.platform) : 'individual',
    format: open ? str(b.format, 80) : 'По прайсу',
    category: str(b.category || '', 100, false),
    region: str(b.region || '', 100, false),
    min_followers: open ? num(b.min_followers) : 0,
    max_followers: open ? num(b.max_followers) : 2147483647,
    created_at: at,
  }
  check(
    c.deadline >= today() && c.max_followers >= c.min_followers && (!open || platforms.includes(c.platform)),
    422,
    'Проверьте сроки, площадку и аудиторию',
  )
  capacity(
    c,
    rows.map((r) => r.price),
  )
  if (!open) {
    check(
      Array.isArray(b.items) &&
        b.items.length === rows.length &&
        rows.every((r, i) => {
          const a = b.items[i]
          return (
            a &&
            a.profile_id === r.profile_id &&
            a.version === r.version &&
            a.price === r.price &&
            a.format === r.format &&
            a.platform === r.platform &&
            r.version === r.current_version
          )
        }),
      409,
      'Корзина или прайс изменились. Проверьте выбор.',
    )
    db.guard('(SELECT count(*) FROM baskets WHERE user_id=?)=?', u.id, rows.length)
  }
  db.put('campaigns', c)
  for (const r of rows) {
    guardProfile(db, r.profile_id, r.version)
    db.guard(
      'EXISTS(SELECT 1 FROM baskets WHERE user_id=? AND profile_id=? AND version=? AND price=? AND format=? AND platform=?)',
      u.id,
      r.profile_id,
      r.version,
      r.price,
      r.format,
      r.platform,
    )
    createOffer(ctx, c, { id: r.profile_id, user_id: r.author_id, state: r.state }, r, 'invite', c.terms)
  }
  if (!open) db.run('DELETE FROM baskets WHERE user_id=?', u.id)
  audit('campaign.created', c.id)
  return { id: c.id }
}
const common = `SELECT o.*,c.title,c.terms,c.deadline,c.cap,p.name,p.handle,p.photo_id,p.state AS profile_state,m.name AS buyer_name,d.state AS phase,d.version AS deal_version
 FROM offers o JOIN campaigns c ON c.id=o.campaign_id JOIN profiles p ON p.id=o.profile_id JOIN members m ON m.id=c.buyer_id LEFT JOIN deals d ON d.id=o.id `
export async function market(ctx) {
  const { db, u, b, write, key, path, op, at, audit, notify, platforms } = ctx
  if (path === 'basket') {
    check(u.buyer)
    if (!write) {
      const rows = await basket(db, u.id)
      return rows.map(({ author_id, prices, ...r }) => r)
    }
    if (op === 'remove') {
      db.run('DELETE FROM baskets WHERE user_id=? AND profile_id=?', u.id, key)
    } else {
      const p = await db.one("SELECT * FROM profiles WHERE id=? AND state='published'", key)
      check(p && p.user_id !== u.id && p.version === b.version, 409, 'Обновите страницу автора')
      const rate = JSON.parse(p.prices)[num(b.index, 0, 39)]
      check(rate && platforms.includes(rate.platform), 409, 'Площадка недоступна')
      guardProfile(db, key, p.version)
      db.guard('(SELECT count(*) FROM baskets WHERE user_id=? AND profile_id<>?)<10', u.id, key)
      db.run(
        `INSERT INTO baskets(user_id,profile_id,version,platform,format,price) VALUES(?,?,?,?,?,?)
    ON CONFLICT(user_id,profile_id) DO UPDATE SET version=excluded.version,platform=excluded.platform,format=excluded.format,price=excluded.price`,
        u.id,
        key,
        p.version,
        rate.platform,
        rate.format,
        rate.price,
      )
    }
    return { ok: true }
  }
  if (path === 'campaigns') {
    if (write && !key) return checkout(ctx)
    const p = u.blogger ? await db.one('SELECT * FROM profiles WHERE user_id=?', u.id) : null
    if (!key) {
      const mine = await db.all('SELECT * FROM campaigns WHERE buyer_id=? ORDER BY created_at DESC', u.id)
      const all = p
        ? await db.all(
            `SELECT c.*,c.slots-count(d.id) AS free,c.budget-coalesce(sum(d.amount),0) AS remaining
    FROM campaigns c LEFT JOIN deals d ON d.campaign_id=c.id WHERE c.kind='open' AND c.state='open' AND c.deadline>=?
    AND NOT EXISTS(SELECT 1 FROM offers o WHERE o.campaign_id=c.id AND o.profile_id=? AND o.state IN ('accepted','pending'))
    GROUP BY c.id ORDER BY c.created_at DESC`,
            today(),
            p.id,
          )
        : []
      return {
        mine,
        available: all.filter(
          (c) => c.free > 0 && c.remaining > 0 && platforms.includes(c.platform) && eligible(p, c),
        ),
        platforms,
      }
    }
    const c = await read(db, key),
      buyer = c.buyer_id === u.id
    check(buyer || (p && eligible(p, c) && platforms.includes(c.platform)))
    if (!write) {
      const offers = await db.all(
        common + ' WHERE o.campaign_id=? AND (o.buyer_id=? OR o.author_id=?)',
        key,
        u.id,
        u.id,
      )
      return { ...c, ...(await totals(db, c)), offers, buyer }
    }
    if (op === 'state') {
      check(buyer && c.state !== 'closed' && ['open', 'paused', 'closed'].includes(b.state))
      db.guard('EXISTS(SELECT 1 FROM campaigns WHERE id=? AND state=?)', key, c.state)
      db.run('UPDATE campaigns SET state=? WHERE id=?', b.state, key)
      audit('campaign.' + b.state, key)
      return { id: key }
    }
    check(!buyer && op === 'apply')
    const price = num(b.price, 1, c.cap)
    guardProfile(db, p.id, p.version)
    guardCapacity(db, key, price)
    return {
      id: createOffer(
        ctx,
        c,
        p,
        { price, platform: c.platform, format: c.format },
        'application',
        str(b.message, 2000),
      ),
    }
  }
  if (path !== 'offers') return
  if (!key && !write) {
    const rows = await db.all(
      common + ' WHERE o.author_id=? OR o.buyer_id=? ORDER BY o.created_at DESC',
      u.id,
      u.id,
    )
    const counts = await db.all(
      `SELECT m.offer_id,count(*) AS n FROM messages m JOIN offers o ON o.id=m.offer_id
   LEFT JOIN chat_state s ON s.user_id=? AND s.offer_id=m.offer_id WHERE m.id>coalesce(s.seen,0) AND m.sender<>?
    AND ? IN(o.buyer_id,o.author_id) GROUP BY m.offer_id`,
      u.id,
      u.id,
      u.id,
    )
    return rows.map((r) => ({ ...r, unread: counts.find((x) => x.offer_id === r.id)?.n || 0 }))
  }
  const o = check(
    await db.one(common + ' WHERE o.id=? AND ? IN(o.buyer_id,o.author_id)', key, u.id),
    404,
    'Диалог не найден',
  )
  const buyer = u.id === o.buyer_id,
    other = buyer ? o.author_id : o.buyer_id
  const signal = (event) => {
    notify(other, event, key)
    audit(event, key)
  }
  if (!write) {
    const state = await db.one('SELECT * FROM chat_state WHERE offer_id=? AND user_id=?', key, u.id)
    const seen = await db.one('SELECT seen FROM chat_state WHERE offer_id=? AND user_id=?', key, other)
    const messages = await db.all(
      'SELECT * FROM messages WHERE offer_id=? AND id<? ORDER BY id DESC LIMIT 100',
      key,
      num(Number(ctx.query.get('before') || Number.MAX_SAFE_INTEGER), 1, Number.MAX_SAFE_INTEGER),
    )
    const history = await db.all('SELECT * FROM deal_history WHERE deal_id=? ORDER BY id', key)
    const reviews = await db.all('SELECT * FROM reviews WHERE deal_id=?', key)
    return {
      ...o,
      buyer,
      messages: messages.reverse(),
      draft: state?.draft || '',
      seen: seen?.seen || 0,
      history,
      reviews,
    }
  }
  if (op === 'seen' || op === 'draft') {
    if (op === 'seen') {
      db.run(
        `INSERT INTO chat_state(offer_id,user_id,seen) SELECT ?,?,coalesce(max(id),0) FROM messages WHERE offer_id=? AND id<=?
     ON CONFLICT(offer_id,user_id) DO UPDATE SET seen=max(chat_state.seen,excluded.seen)`,
        key,
        u.id,
        key,
        num(b.seen),
      )
    } else
      db.run(
        'INSERT INTO chat_state(offer_id,user_id,draft) VALUES(?,?,?) ON CONFLICT(offer_id,user_id) DO UPDATE SET draft=excluded.draft',
        key,
        u.id,
        str(b.draft, 2500, false),
      )
    return { ok: true }
  }
  if (op === 'send') {
    const photo_id = b.photo_id ? str(b.photo_id, 36) : null
    if (photo_id) db.guard('EXISTS(SELECT 1 FROM portraits WHERE id=? AND owner_id=?)', photo_id, u.id)
    db.put('messages', {
      offer_id: key,
      sender: u.id,
      body: str(b.body, 2500, !photo_id),
      photo_id,
      reply_to: b.reply_to ? num(b.reply_to, 1) : null,
      created_at: at,
    })
    db.run("UPDATE chat_state SET draft='' WHERE offer_id=? AND user_id=?", key, u.id)
    signal('message.sent')
  } else if (op === 'edit') {
    db.guard('EXISTS(SELECT 1 FROM messages WHERE id=? AND sender=? AND offer_id=?)', num(b.id, 1), u.id, key)
    db.run(
      'UPDATE messages SET body=?,edited_at=? WHERE id=? AND sender=?',
      str(b.body, 2500),
      at,
      b.id,
      u.id,
    )
    signal('message.edit')
  } else if (op === 'step') {
    const next = transition(o.phase, b.next, buyer ? 'buyer' : 'author'),
      body = str(b.body, 2400)
    if (next === 'published') check(/^https:\/\/[^\s]+$/i.test(body), 422, 'Укажите ссылку на публикацию')
    check(o.deal_version === b.version, 409, 'Обновите сделку')
    db.guard('EXISTS(SELECT 1 FROM deals WHERE id=? AND version=? AND state=?)', key, b.version, o.phase)
    db.run('UPDATE deals SET state=?,version=version+1 WHERE id=?', next, key)
    db.put('deal_history', { deal_id: key, actor: u.id, state: next, body, at })
    signal('deal.' + next)
  } else if (op === 'review') {
    check(o.phase === 'completed')
    db.put('reviews', { deal_id: key, actor: u.id, rating: num(b.rating, 1, 5), body: str(b.body, 1200) })
    signal('deal.review')
  } else {
    check(o.state === 'pending' && o.version === b.version, 409, 'Предложение изменилось')
    db.guard("EXISTS(SELECT 1 FROM offers WHERE id=? AND version=? AND state='pending')", key, b.version)
    if (op === 'counter') {
      check(
        !(await db.one('SELECT member_id FROM suspensions WHERE member_id=?', other)),
        409,
        'Кабинет второй стороны приостановлен',
      )
      const price = num(b.price, 1, o.cap)
      guardCapacity(db, o.campaign_id, price)
      db.run('UPDATE offers SET price=?,version=version+1,proposer=? WHERE id=?', price, u.id, key)
      db.put('messages', { offer_id: key, sender: u.id, body: str(b.message, 1200), created_at: at })
      signal('offer.counter')
    } else if (op === 'accept') {
      mayAccept(o, u.id, b.version)
      db.guard('NOT EXISTS(SELECT 1 FROM suspensions WHERE member_id=?)', other)
      check(platforms.includes(o.platform))
      guardCapacity(db, o.campaign_id, o.price)
      db.guard(
        "EXISTS(SELECT 1 FROM profiles WHERE id=? AND user_id=? AND state='published')",
        o.profile_id,
        o.author_id,
      )
      db.put('deals', {
        id: key,
        campaign_id: o.campaign_id,
        profile_id: o.profile_id,
        amount: o.price,
        state: 'preparing',
        terms: o.terms,
        due: o.deadline,
        created_at: at,
      })
      db.run("UPDATE offers SET state='accepted',version=version+1 WHERE id=?", key)
      db.put('deal_history', { deal_id: key, actor: u.id, state: 'preparing', body: o.terms, at })
      signal('deal.created')
    } else {
      check(op === 'decline')
      const state = o.proposer === u.id ? 'withdrawn' : 'rejected'
      db.run('UPDATE offers SET state=?,version=version+1 WHERE id=?', state, key)
      signal('offer.' + state)
    }
  }
  return { id: key }
}
