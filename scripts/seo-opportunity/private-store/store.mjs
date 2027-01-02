// One private namespace for Cook only. No provider or outbound requests.
const encoder = new TextEncoder();
const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2,'0')).join('');
const sha = async bytes => hex(await crypto.subtle.digest('SHA-256', bytes));
const check = ok => { if (!ok) throw Error('blocked'); };
const denied = () => new Response(null, { status:403, headers:{'Cache-Control':'no-store'} });
const validKey = s => typeof s === 'string' && /^[a-f0-9]{64}$/.test(s);
const paris = now => new Intl.DateTimeFormat('sv-SE', { timeZone:'Europe/Paris' }).format(now);
const ttl = 6 * 3600_000;

export default {
  async fetch(request, env) {
    try {
      if (env.ACCESS !== 'cook-private-v1') return denied();
      return await env.REPORTS.get(env.REPORTS.idFromName('cook-gsc-v1')).fetch(request);
    } catch { return denied(); }
  }
};

function validate(b, commit) {
  check(Object.keys(b).sort().join() === 'attempt,commit,cycle,project,property,ref,repository,run,workflow');
  check(b.repository === 'antibes-apart/vintage' && b.project === 'cook-and-collect' &&
    b.property === 'sc-domain:cookandcollect.eu' && b.ref === 'refs/heads/main' &&
    b.workflow === '.github/workflows/cook-gsc-private.yml' &&
    b.attempt === '1' && typeof b.run === 'string' && /^[1-9][0-9]{0,15}$/.test(b.run) &&
    typeof b.commit === 'string' && /^[0-9a-f]{40}$/.test(b.commit) && b.commit === commit &&
    typeof b.cycle === 'string' && /^cook-gsc-\d{4}-\d{2}-\d{2}$/.test(b.cycle) &&
    [1,4].includes(new Date(b.cycle.slice(9)).getUTCDay()));
}

export class Reports {
  constructor(ctx, env) {
    this.env = env;
    this.storage = ctx.storage;
    this.sql = (statement,...params) => ctx.storage.sql.exec(statement,...params).toArray();
    this.sql(`CREATE TABLE IF NOT EXISTS reports (
      cycle TEXT PRIMARY KEY, run TEXT UNIQUE, binding TEXT UNIQUE,
      expires INTEGER, status TEXT, digest TEXT, ciphertext TEXT,
      delivery TEXT, leaseEnd INTEGER, reads INTEGER DEFAULT 0)`);
  }

  now() { return Date.now(); }

  async alarm() {
    this.sql("UPDATE reports SET ciphertext=NULL,status='expired' WHERE expires<=? AND status IN ('ready','held','leased')", this.now());
    const [next] = this.sql("SELECT min(expires) AS due FROM reports WHERE status IN ('ready','held','leased')");
    if (next.due) await this.storage.setAlarm(next.due);
  }

  async fetch(req) {
    try {
      const { pathname, search } = new URL(req.url);
      const { WRITER, READER, APPROVED_COMMIT } = this.env;
      check(req.method === 'POST' && !search && ['/claim','/put','/take','/ack'].includes(pathname));
      check(validKey(WRITER) && validKey(READER) && WRITER !== READER);
      const size = Number(req.headers.get('Content-Length'));
      check(size > 0 && size <= (pathname === '/put' ? 3_000_000 : 2048));
      const ts = req.headers.get('X-Time');
      const sig = req.headers.get('X-Signature');
      check(validKey(sig) && /^\d{13}$/.test(ts) && Math.abs(this.now() - Number(ts)) <= 60_000);
      const key = await crypto.subtle.importKey('raw', encoder.encode(['/take','/ack'].includes(pathname) ? READER : WRITER),
        { name:'HMAC', hash:'SHA-256' }, false, ['verify','sign']);
      const raw = await req.text();
      const input = encoder.encode('request\n' + pathname + '\n' + ts + '\n' + raw);
      check(await crypto.subtle.verify('HMAC',key,Uint8Array.from(sig.match(/../g),x => parseInt(x,16)),input));
      const body = JSON.parse(raw);
      const b = body.binding;
      validate(b, APPROVED_COMMIT);
      const binding = JSON.stringify(b);
      check(Object.keys(body).sort().join() === (pathname === '/put' ? 'binding,ciphertext' : ['/take','/ack'].includes(pathname) ? 'binding,delivery,digest' : 'binding'));
      let digest;
      if (pathname === '/put') {
        const bytes = Uint8Array.from(atob(body.ciphertext), c => c.charCodeAt(0));
        // DER CMS AuthEnvelopedData OID. Recipient authentication remains client-side.
        check(bytes.length >= 256 && bytes.length <= 2_000_000 &&
          hex(bytes.slice(0,24)).includes('060b2a864886f70d0109100117'));
        digest = await sha(bytes);
      }
      const now = this.now();
      check(Math.abs(now - Number(ts)) <= 60_000);
      if (pathname === '/claim') {
        check(b.cycle === 'cook-gsc-' + paris(now));
        // Set the cleanup alarm before accepting any payload. Never extend a prior hold.
        const current = await this.storage.getAlarm();
        if (!current || current > now + ttl) await this.storage.setAlarm(now + ttl);
      }
      const receipt = this.storage.transactionSync(() => {
        if (pathname === '/claim') {
          this.sql("INSERT INTO reports(cycle,run,binding,expires,status,digest,ciphertext) VALUES(?,?,?,?,'held',NULL,NULL)", b.cycle,b.run,binding,now+ttl);
          return { binding:b, status:'held' };
        }
        const [record] = this.sql('SELECT * FROM reports WHERE binding=?', binding);
        check(record && record.expires > now);
        if (pathname === '/put') {
          check(record.status === 'held' && now <= record.expires - ttl + 300_000);
          this.sql("UPDATE reports SET status='ready',digest=?,ciphertext=? WHERE binding=?",
            digest,body.ciphertext,binding);
          return { binding:b, status:'ready', digest };
        }
        const delivery = body.delivery;
        check(validKey(delivery) && record.digest === body.digest);
        if (pathname === '/ack') {
          check(record.delivery === delivery && ['leased','acknowledged'].includes(record.status));
          if (record.status === 'leased') {
            check(now < record.leaseEnd);
            this.sql("UPDATE reports SET status='acknowledged',ciphertext=NULL WHERE binding=?", binding);
          }
          return { binding:b, status:'acknowledged', digest:record.digest, delivery };
        }
        check(record.status === 'ready' || (record.status === 'leased' &&
          record.delivery === delivery && now < record.leaseEnd && record.reads < 3));
        const leaseEnd = record.leaseEnd ?? Math.min(record.expires, now + 600_000);
        this.sql("UPDATE reports SET status='leased',delivery=?,leaseEnd=?,reads=reads+1 WHERE binding=?",
          delivery, leaseEnd, binding);
        return { binding:b, status:'leased', digest:record.digest, delivery, ciphertext:record.ciphertext };
      });
      const output = JSON.stringify(receipt);
      const mac = await crypto.subtle.sign('HMAC',key,encoder.encode('response\n' + sig + '\n' + output));
      return new Response(output,{ headers:{ 'X-Signature':hex(mac), 'Cache-Control':'no-store' } });
    } catch { return denied(); }
  }
}
