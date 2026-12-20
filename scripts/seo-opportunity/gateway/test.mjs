import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { ledgerDigest } from './reconciliation.mjs';
import assert from 'node:assert/strict';
import { DatabaseSync } from "node:sqlite";
import { mkdtemp, rm, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { Miniflare } from 'miniflare';

const clock = Date.parse('2026-12-21T02:15:00+01:00');
const manual = (receipt, amount = 14400, date = '2026-12-20', project = 'cook') =>
  ({ receipt, project, date, amount, final: true });
const december = [manual('first'), manual('second')];
const body = { id: 'job', keyword: 'test' };
const fingerprint = createHash('sha256').update(JSON.stringify(
  ['cook','keyword_suggestions','test','France','French',20,false,false,true])).digest('hex');

async function setup(t) {
  const path = await mkdtemp(join(tmpdir(), 'singleton-'));
  let mf;
  t.after(async () => {
    await mf?.dispose();
    await rm(path, { recursive: true });
  });
  return async ({ rows = december, time = clock, billing = {}, ...changes } = {}) => {
    await mf?.dispose();
    const fixture = {
      mode: 'emulator-only', clock: time, balance: { asOf: time, amount: 50_000_000 },
      version: '2026-12-19',
      billing: { asOf: time, source: 'synthetic-complete', month: '2026-12', rows,
        total: rows.reduce((sum, r) => sum + r.amount, 0), ...billing },
      ...changes
    };
    // Explicit test double for the original ledger-only scenarios. An explicit
    // missing/failed proof must never be silently replaced.
    if (!Object.hasOwn(changes, 'audit')) {
      const {month,asOf,total} = fixture.billing;
      fixture.audit = {source:'synthetic-audit-v1', paidEnabled:false, accountComplete:true,
        queryStable:true, month, asOf, total, ledgerSha256:await ledgerDigest(fixture.billing.rows)};
    }
    const common = { compatibilityDate: '2025-09-01', modules: true,
      outboundService: () => { throw Error('no network'); } };
    mf = new Miniflare({ durableObjectsPersist: path, workers: [
      { ...common, name: 'gateway', scriptPath: 'gateway.mjs',
        bindings: { LOCAL_FIXTURE: fixture },
        durableObjects: { ACCOUNT: { className: 'Account', useSQLite: true } } },
      ...['cook','apart','other'].map(name => ({
        ...common, name, bindings: { PRINCIPAL: name },
        scriptPath: "caller.mjs", script: "import {internalRequest} from './gateway.mjs'; export default {fetch:internalRequest};",
        durableObjects: { ACCOUNT: { className: 'Account', scriptName: 'gateway', useSQLite: true } }
      }))
    ] });
    await mf.ready;
    const send = async (name = 'cook', payload = body) => {
      const worker = await mf.getWorker(name);
      const response = await worker.fetch('https://local/research', {
        method: 'POST', headers: { 'x-service': 'apart' }, body: JSON.stringify(payload)
      });
      return response.ok ? (await response.json()).state : response.status;
    };
    send.inspect = async () => {
      const dir = join(path, 'gateway-Account');
      const files = (await readdir(dir)).filter(x => x.endsWith('.sqlite') && x !== 'metadata.sqlite');
      assert.equal(files.length, 1);
      const db = new DatabaseSync(join(dir, files[0]), { readOnly:true });
      try {
        return db.prepare('SELECT attempts,state,maximum,actual FROM ledger WHERE fingerprint IS NOT NULL').all();
      } finally {
        db.close();
      }
    };
    return send;
  };
}

test('binding identity, public denial and strict client schema', async t => {
  const send = await (await setup(t))();
  assert.equal(await send('gateway'), 403);
  assert.equal(await send('other'), 403);
  for (const key of ['cost','balance','total','url','project','clock','receipt','action'])
    assert.equal(await send('cook', { ...body, [key]: 0 }), 409);
  assert.equal(await send(), 'settled');
});

test('simultaneous Cook and Apart requests share one Thursday cap', async t => {
  const send = await (await setup(t))({
    time: Date.parse('2026-12-23T23:30:00Z'),
    rows: [...december, manual('external', 580000, '2026-12-24')]
  });
  const states = await Promise.all([send('cook'),send('apart')]);
  assert.equal(states.filter(x => x === 'settled').length, 1);
  assert.ok(states.includes(409) || states.includes('suspended'));
});

const proof = { ...manual('confirmed',14400,'2026-12-21'), claim: 'cook/job', fingerprint };
for (const stop of ['reserved','timeout']) {
  test('restart with ' + stop + ' requires later matching final evidence', async t => {
    const restart = await setup(t);
    let send = await restart({ stop });
    const expected = stop === 'reserved' ? 'reserved' : 'unknown';
    assert.equal(await send(), expected);
    send = await restart({ time: clock + 1000 });
    assert.equal(await send(), expected);
    assert.equal(await send('apart'), 'suspended');
    const holds = await send.inspect();
    assert.equal(holds.length, 1);
    assert.deepEqual({ ...holds[0] }, { attempts:stop === 'reserved' ? 0 : 1,
      state:expected, maximum:16082, actual:null });
    for (const change of [{ final:false }, { fingerprint:'different' }, { project:'apart' }]) {
      send = await restart({ time: clock + 2000, rows:[...december,{ ...proof,...change }] });
      assert.equal(await send(), 409);
    }
    send = await restart({ rows:[...december,proof] });
    assert.equal(await send(), 409);
    const amount = stop === 'reserved' ? 0 : 14400;
    send = await restart({ time: clock + 3000, rows:[...december,{ ...proof,amount }] });
    assert.equal(await send(), 'settled');
    assert.equal(await send('cook',{ ...body,id:'retry' }), 'reuse');
    assert.equal(await send('apart'), 'settled');
  });
}

test('replay and cache after settled restart', async t => {
  const restart = await setup(t);
  let send = await restart();
  assert.equal(await send(), 'settled');
  send = await restart({ time:clock + 1000, rows:[...december,proof] });
  assert.equal(await send(), 'settled');
  assert.equal(await send('cook',{ ...body,keyword:'different' }), 409);
  assert.equal(await send('cook',{ id:'new',keyword:' TEST ' }), 'reuse');
  assert.equal(await send('apart'), 'settled');
});

test('balance alone, stale feeds, unknown month, project and account ceilings', async t => {
  const restart = await setup(t);
  for (const config of [
    { billing:{ source:null } }, { billing:{ total:14400 } }, { billing:{ month:'2026-11' } },
    { billing:{ asOf:clock - 61000 } }, { balance:null }, { balance:{ amount:16081,asOf:clock } },
    { rows:[manual('high',5990000)] }, { rows:[manual('other',9990000,'2026-12-20','apart')] },
    { rows:[manual('monday',985000,'2026-12-21')] }, { time:clock + 86400000 }
  ]) {
    const send = await restart(config);
    assert.equal(await send(), 409, JSON.stringify(config));
  }
});

test('concurrent duplicate requests record only one attempt', async t => {
  const send = await (await setup(t))({ stop:'timeout' });
  await Promise.all(Array.from({ length:8 }, () => send()));
  const entries = await send.inspect();
  assert.equal(entries.length, 1);
  assert.equal(entries[0].attempts, 1);
  assert.equal(entries[0].state, 'unknown');
});

test('late overrun stays charged and freezes the whole account', async t => {
  const restart = await setup(t);
  let send = await restart({ stop:'timeout' });
  assert.equal(await send(), 'unknown');
  send = await restart({ time:clock + 1000, rows:[...december,{ ...proof,amount:17000 }] });
  assert.equal(await send('apart'), 'suspended');
  assert.equal(await send('cook',{ ...body,id:'another' }), 'suspended');
  assert.equal((await send.inspect())[0].actual, 17000);
});

test('offline Labs adapter gates real emulator transactions before reservation', async t => {
  const restart = await setup(t);
  const cases = JSON.parse(execFileSync('python3', ['-B','-c',`
import json
from labs_fixture import fixture, NOW, audit
f = fixture()
ok = audit(f,NOW)
del f["statement"]
print(json.dumps([ok,audit(f,NOW)]))
`],{cwd:'..',encoding:'utf8'}));
  const [audit, labsOnly] = cases;
  const rows = [manual('fixture-1'), manual('fixture-2')];
  const billing = {asOf:clock - 20000};
  for (const evidence of [null, labsOnly, {...audit,queryStable:false}]) {
    const send = await restart({rows,billing,audit:evidence});
    assert.equal(await send(),409);
    assert.equal((await send.inspect()).length,0);
  }
  const mismatched = await restart({rows:[rows[0],manual('fixture-2',14400,'2026-12-21')],billing,audit});
  assert.equal(await mismatched(),409);
  const valid = await restart({rows,billing,audit});
  assert.equal(await valid(),'settled');
});
