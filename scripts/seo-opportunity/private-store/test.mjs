import test from 'node:test';
import assert from 'node:assert/strict';
import { Miniflare } from 'miniflare';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { execFile } from 'node:child_process';

const exec = promisify(execFile);
const start = Date.parse('2099-12-21T02:15:00+01:00');

async function setup(t) {
  const dir = await mkdtemp(join(tmpdir(), 'private-gsc-'));
  const reader = join(dir,'key.pem');
  await exec('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=fixture',
    '-keyout',reader,'-out',join(dir,'public.pem')]);
  let mf;
  t.after(async () => {
    await mf?.dispose();
    await rm(dir,{ recursive:true, force:true });
  });
  return async (elapsed = 0) => {
    await mf?.dispose();
    mf = new Miniflare({
      modules:true, compatibilityDate:'2025-09-01', scriptPath:'harness.mjs',
      script:`import worker, {Reports} from './store.mjs';
        export default worker;
        export class Local extends Reports { now() { return ${start + elapsed}; } }`,
      durableObjects:{ REPORTS:{ className:'Local', useSQLite:true } },
      durableObjectsPersist:join(dir,'sqlite'),
      bindings:{ WRITER:'1'.repeat(64), READER:'2'.repeat(64), APPROVED_COMMIT:'a'.repeat(40), ACCESS:'cook-private-v1' },
      outboundService:() => { throw Error('network disabled'); }
    });
    const {port} = await mf.ready;
    const call = async (role, scenario='normal') => {
      try {
        const {stdout} = await exec('python3',['fixture.py',role,port,dir,scenario,String(start+elapsed)],
          { env:{PATH:process.env.PATH,PYTHONDONTWRITEBYTECODE:'1'} });
        if (role === 'write') {
          assert.match(stdout.trim(),/^[a-f0-9]{64}$/);
          await writeFile(join(dir,'receipt'),stdout.trim());
          if (scenario !== 'no-prepare') assert.equal(await call('prepare'), 'prepared');
          return 'ready';
        }
        return stdout.trim();
      } catch (e) {
        if (e.code === 75 && scenario === 'crash') return 'interrupted';
        assert.equal(e.stderr,'blocked\n');
        return 'blocked';
      }
    };
    call.probe = (path, init) => mf.dispatchFetch(`http://local.invalid${path}`, init);
    return call;
  };
}

test('independent writer and reader survive restart and reject replay', async t => {
  const restart = await setup(t);
  let call = await restart();
  assert.equal(await call('write'), 'ready');
  call = await restart(1000);
  assert.equal(await call('write','wrong-run'), 'blocked');
  assert.equal(await call('write'), 'blocked');
  for (const bad of ['wrong-digest','writer','wrong-run','wrong-commit','wrong-project'])
    assert.equal(await call('read',bad),'blocked');
  assert.deepEqual((await Promise.all([call('read'),call('read')])).sort(),['blocked','verified']);
  call = await restart(2000);
  assert.equal(await call('read'),'blocked');
});

test('expiry fails closed before cleanup', async t => {
  const restart = await setup(t);
  const write = await restart();
  assert.equal(await write('write'),'ready');
  const read = await restart(6*3600_000);
  assert.equal(await read('read'),'blocked');
});

test('lost response and failed persistence can be retried only by the same delivery', async t => {
  const restart = await setup(t);
  let call = await restart();
  assert.equal(await call('write'), 'ready');
  assert.equal(await call('read','lost'), 'blocked');
  call = await restart(1000);
  assert.equal(await call('read','other'), 'blocked');
  assert.equal(await call('read','disk-error'), 'blocked');
  assert.equal(await call('read'), 'verified');
  assert.equal(await call('read'), 'blocked');
});

test('no fourth delivery or extension of the lease', async t => {
  const restart = await setup(t);
  const call = await restart();
  assert.equal(await call('write'), 'ready');
  for (let i=0; i<3; i++) assert.equal(await call('read','lost'), 'blocked');
  assert.equal(await call('read'), 'blocked');
});

test('ten-minute deadline denies an otherwise eligible retry', async t => {
  const restart = await setup(t);
  const call = await restart();
  assert.equal(await call('write'), 'ready');
  assert.equal(await call('read','lost'), 'blocked');
  const retry = await restart(600_000);
  assert.equal(await retry('read'), 'blocked');
});

test('lost acknowledgement leaves an encrypted copy and supports ack-only recovery', async t => {
  const restart = await setup(t);
  const call = await restart();
  assert.equal(await call('write'), 'ready');
  assert.equal(await call('read','lost-ack'), 'blocked');
  const retry = await restart(1000);
  assert.equal(await retry('read','recover-ack'), 'verified');
  assert.equal(await retry('read'), 'blocked');
});

test('process death after local save resumes ACK only and expiry removes local payload', async t => {
  const restart = await setup(t);
  const call = await restart();
  assert.equal(await call('write'), 'ready');
  assert.equal(await call('read','crash'), 'interrupted');
  const retry = await restart(1000);
  assert.equal(await retry('prepare'),'blocked');
  assert.equal(await retry('read','recover-ack'), 'verified');
  const expired = await restart(6*3600_000);
  assert.equal(await expired('cleanup'), 'clean');
  assert.equal(await expired('read'),'blocked');
});

test('resume cannot provision missing state', async t => {
  const call = await (await setup(t))();
  assert.equal(await call('write','no-prepare'), 'ready');
  assert.equal(await call('read'), 'blocked');
  assert.equal(await call('prepare'), 'prepared');
  assert.equal(await call('read'), 'verified');
});

test('closed to anonymous HTTP clients without an Access login or cookies', async t => {
  const call = await (await setup(t))();
  assert.equal(await call('write'), 'ready');
  for (const [path, init] of [
    ['/take', {}],
    ['/take', {method:'POST', body:'{}'}],
    ['/take', {method:'POST', body:'{}', headers:{Cookie:'CF_Authorization=fake',Authorization:'Bearer fake'}}],
    ['/take', {method:'POST', body:'{}', headers:{'X-Time':String(start),'X-Signature':'0'.repeat(64)}}],
    ['/claim', {method:'POST', body:'{}'}],
    ['/put', {method:'POST', body:'{}'}],
    ['/ack', {method:'POST', body:'{}'}],
    ['/take?preview=1', {method:'POST', body:'{}'}]
  ]) {
    const response = await call.probe(path, init);
    assert.equal(response.status, 403);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    assert.equal(response.headers.get('Location'), null);
    assert.equal(await response.text(), '');
  }
  assert.equal(await call('read','writer'), 'blocked');
  assert.equal(await call('read'), 'verified');
});
