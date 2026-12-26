import { check, str } from './domain.js'

// Platform oversight intentionally excludes message bodies, private files and invitation secrets.
export async function admin({ u, db, key, op, write, b, audit, at }) {
  check(u?.owner)
  if (!write && !key) {
    return {
      users:
        await db.all(`SELECT m.id,m.name,m.buyer,m.blogger,m.created_at,s.reason,s.created_at AS suspended_at,
        p.id AS profile,p.handle FROM members m LEFT JOIN suspensions s ON m.id=s.member_id
        LEFT JOIN profiles p ON p.user_id=m.id ORDER BY m.created_at DESC`),
      campaigns:
        await db.all(`SELECT c.title,c.state,c.budget,c.slots,c.deadline,m.name,count(d.id) AS filled,
       coalesce(sum(d.amount),0) AS used FROM campaigns c JOIN members m ON c.buyer_id=m.id
       LEFT JOIN deals d ON c.id=d.campaign_id GROUP BY c.id ORDER BY c.created_at DESC`),
      deals: await db.all(`SELECT d.id,c.title,p.name AS author,m.name AS buyer,d.state,d.amount,d.due FROM deals d
       JOIN campaigns c ON c.id=d.campaign_id JOIN members m ON c.buyer_id=m.id
       JOIN profiles p ON d.profile_id=p.id ORDER BY d.due,d.created_at`),
    }
  }
  check(write && key && key !== u.id && ['suspend', 'resume'].includes(op))
  check(await db.one('SELECT id FROM members WHERE id=?', key), 404)
  if (op === 'suspend') {
    const reason = str(b.reason, 300)
    db.put('suspensions', { member_id: key, actor: u.id, reason, created_at: at })
    db.run(
      "UPDATE profiles SET state='paused',publication_at=NULL,version=version+1 WHERE user_id=? AND state='published'",
      key,
    )
    db.run("UPDATE campaigns SET state='paused' WHERE buyer_id=? AND state='open'", key)
  } else {
    db.guard('EXISTS(SELECT 1 FROM suspensions WHERE member_id=?)', key)
    db.run('DELETE FROM suspensions WHERE member_id=?', key)
  }
  audit('account.' + op, key)
  return { ok: true }
}
