// No public route, live tariff, network transport or provider credentials.
import { coversBilling } from './reconciliation.mjs';

const deny = () => new Response(null, { status: 403 });
export default { fetch: deny };

const limits = new Map([['cook', 6_000_000], ['apart', 2_000_000]]);
const money = n => Number.isSafeInteger(n) && n >= 0;
const requireSafe = ok => { if (!ok) throw Error('blocked'); };
const localDay = time => new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Paris', dateStyle: 'short'
}).format(time);
const current = (ts, now) => money(ts) && ts <= now && now - ts <= 60_000 &&
  localDay(ts) === localDay(now);
const result = state => Response.json({ state });

// Internal service binding only. Project comes from the calling service's
// immutable binding, never a caller header, body, or URL segment.
export function internalRequest(request, env) {
  if (!limits.has(env.PRINCIPAL) || request.method !== 'POST' ||
      new URL(request.url).pathname !== '/research') return deny();
  const account = env.ACCOUNT.get(env.ACCOUNT.idFromName('provider-account-v1'));
  return account.fetch('https://internal/research', {
    method: 'POST', body: request.body, headers: { 'x-service': env.PRINCIPAL }
  });
}

export class Account {
  constructor(ctx, env) {
    this.store = ctx.storage;
    this.fixture = env.LOCAL_FIXTURE;
    this.sql = (query, ...args) => this.store.sql.exec(query, ...args).toArray();
    this.sql(`CREATE TABLE IF NOT EXISTS ledger (
      id TEXT PRIMARY KEY, project TEXT NOT NULL, day TEXT NOT NULL,
      fingerprint TEXT, state TEXT NOT NULL, maximum INTEGER NOT NULL,
      actual INTEGER, created INTEGER NOT NULL, receipt TEXT UNIQUE,
      version TEXT, attempts INTEGER DEFAULT 0)`);
  }

  // Private, service-provided export. Only synthetic evidence is supported.
  importBilling(billing, now, day) {
    requireSafe(billing?.source === 'synthetic-complete' && billing.month === day.slice(0,7)
      && current(billing.asOf, now) && money(billing.total) && Array.isArray(billing.rows));
    const seen = new Set();
    for (const row of billing.rows) {
      const { receipt, project, date, amount, claim } = row;
      requireSafe(typeof receipt === 'string' && receipt && !seen.has(receipt) &&
        limits.has(project) && money(amount) && typeof date === 'string' &&
        new Date(date).toISOString().slice(0,10) === date && date <= day &&
        date.startsWith(billing.month + '-') && row.final === true);
      seen.add(receipt);
      if (claim === undefined) {
        this.sql(`INSERT INTO ledger(id,project,day,state,maximum,actual,created,receipt)
          VALUES(?,?,?,'settled',?,?,?,?) ON CONFLICT(id) DO NOTHING`,
          'manual/' + receipt, project, date, amount, amount, billing.asOf, receipt);
        requireSafe(this.sql(`SELECT 1 FROM ledger WHERE id=? AND project=? AND day=?
          AND actual=?`, 'manual/' + receipt, project, date, amount).length);
      } else {
        const [entry] = this.sql('SELECT * FROM ledger WHERE id=?', claim);
        requireSafe(entry?.fingerprint && entry.project === project && entry.day === date &&
          entry.created < billing.asOf && row.fingerprint === entry.fingerprint &&
          (entry.receipt === null || entry.receipt === receipt) &&
          (entry.actual === null || entry.actual === amount));
        this.sql("UPDATE ledger SET state='settled',actual=?,receipt=? WHERE id=?",
          amount, receipt, claim);
      }
    }
    const [summary] = this.sql(`SELECT coalesce(sum(actual),0) AS total,count(receipt) AS n
      FROM ledger WHERE substr(day,1,7)=?`, billing.month);
    requireSafe(summary.total === billing.total && seen.size === summary.n);
  }

  async fetch(request) {
    try {
      const f = this.fixture;
      requireSafe(f?.mode === 'emulator-only');
      const project = request.headers.get('x-service');
      const input = await request.json();
      requireSafe(limits.has(project) && Object.keys(input).sort().join() === 'id,keyword' &&
        typeof input.id === 'string' && /^[a-z0-9_-]{1,64}$/.test(input.id) &&
        typeof input.keyword === 'string' && input.keyword.length <= 80);
      const keyword = input.keyword.normalize('NFKC').trim().toLowerCase().replace(/\s+/gu,' ');
      requireSafe(keyword && keyword.length <= 80);
      const task = [project, 'keyword_suggestions', keyword, 'France', 'French', 20, false, false, true];
      const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(task)));
      const fingerprint = Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2,'0')).join('');
      const id = project + '/' + input.id;
      // The clock is an immutable service fixture, never request data.
      const now = f.clock;
      requireSafe(money(now));
      // No ledger mutation or reservation until the independent fixture proof agrees.
      requireSafe(await coversBilling(f.audit, f.billing));
      const day = localDay(now);
      const cycle = new Map([[1, 1_000_000], [4, 600_000]]).get(new Date(day).getUTCDay());
      const maximum = Math.ceil((10_000 + 21 * 220) * 11 / 10);
      const decision = this.store.transactionSync(() => {
        this.importBilling(f.billing, now, day);
        const [prior] = this.sql('SELECT * FROM ledger WHERE id=?', id);
        if (prior) {
          requireSafe(prior.fingerprint === fingerprint);
          return prior.state;
        }
        if (this.sql("SELECT 1 FROM ledger WHERE state!='settled' OR actual>maximum LIMIT 1").length)
          return 'suspended';
        // Totals alone cannot identify a missing transaction, even a zero-cost one.
        requireSafe(!this.sql("SELECT 1 FROM ledger WHERE receipt IS NULL LIMIT 1").length);
        requireSafe(cycle && day >= '2026-12-01' && day < '2027-02-01' &&
          current(f.balance?.asOf, now) && money(f.balance.amount) && f.balance.amount >= maximum &&
          typeof f.version === 'string' && new Date(f.version).toISOString().slice(0,10) === f.version &&
          f.version <= day);
        if (this.sql(`SELECT 1 FROM ledger WHERE fingerprint=? AND
          (created>? OR version>=?)`, fingerprint, now - 30*86400000, f.version).length)
          return 'reuse';
        const [spent] = this.sql(`SELECT
          coalesce(sum(actual) FILTER (WHERE project=?),0) AS allocated,
          coalesce(sum(actual) FILTER (WHERE day=?),0) AS daily
          FROM ledger WHERE substr(day,1,7)=?`, project, day, day.slice(0,7));
        requireSafe(f.billing.total + maximum <= 10_000_000 &&
          spent.allocated + maximum <= limits.get(project) && spent.daily + maximum <= cycle);
        this.sql(`INSERT INTO ledger(id,project,day,fingerprint,state,maximum,created,version)
          VALUES(?,?,?,?,'reserved',?,?,?)`, id, project, day, fingerprint, maximum, now, f.version);
        return 'new';
      });
      if (decision !== 'new') return result(decision);
      await this.store.sync();
      if (f.stop === 'reserved') return result('reserved');
      // Only this invocation can win the transition. An interrupted send is unknown.
      const won = this.store.transactionSync(() => this.sql(`UPDATE ledger
        SET state='unknown',attempts=1 WHERE id=? AND state='reserved' AND attempts=0 RETURNING id`, id));
      requireSafe(won.length === 1);
      await this.store.sync();
      if (f.stop === 'timeout') return result('unknown');
      // Fixed in-process fake response. No fetch, retries or client settlement.
      const actual = 14_400;
      requireSafe(this.sql(`UPDATE ledger SET state='settled',actual=?
        WHERE id=? AND state='unknown' RETURNING id`, actual, id).length === 1);
      return result('settled');
    } catch {
      return new Response(null, { status: 409 });
    }
  }
}
