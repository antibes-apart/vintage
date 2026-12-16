'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const {createHash} = require('node:crypto');
const {compareMeasurements} = require('./selector-evidence.cjs');
const named = (...s) => new Set(s);
const cohort = named('piece-a','piece-b');
const photo = (id, file) => Buffer.from(id + '/' + file);
const pin = (subject, file='2.jpg', view='tape-endpoints') => ({subject, file, view, sha256:createHash('sha256').update(photo(subject,file)).digest('hex')});
const item = (id, extra={}) => ({id, axis:'opening-long', method:'inner-rim-to-inner-rim-long',
  unit:'cm', range:[24,25], status:'reviewed', photos:[pin(id)], ...extra});
const a = item('piece-a'), b = item('piece-b');
const run = (rows, subjects=cohort, read=photo) => compareMeasurements(rows,subjects,read);
test('sorts equal measuring methods and keeps original approximate intervals', () => {
  assert.deepEqual(run([b,a]),[{axis:'opening-long',values:[{id:'piece-a',range:[24,25],unit:'cm'},{id:'piece-b',range:[24,25],unit:'cm'}]}]);
});
test('does not pool long with short axes or outside grips', () => {
  assert.deepEqual(run([a,item('piece-b',{axis:'opening-short',method:'inner-rim-to-inner-rim-short'})]),[]);
  assert.deepEqual(run([a,item('piece-b',{axis:'storage-width',method:'outer-grip-to-outer-grip'})]),[]);
});
test('requires explicit review, matching unit, valid interval and photos', () => {
  for (const change of [{status:'held'},{unit:'mm'},{range:[25,24]},{range:[0,0]},
    {range:[24,Infinity]},{photos:[]},{method:'title-model-number'},{method:'one-end-on-grip'}]) {
    assert.deepEqual(run([a,item('piece-b',change)]),[]);
  }
});
test('omits phantom specimen, changed bytes, another specimen’s photos and unsafe paths', () => {
  assert.deepEqual(run([a,b],named('piece-a')),[]);
  assert.deepEqual(run([null,a,b],cohort,()=>{throw Error('missing photo');}),[]);
  assert.deepEqual(run([a,b],cohort,(id,f)=>id==='piece-a' ? photo(id,f) : Buffer.from('new')),[]);
  for (const q of [pin('piece-a'),pin('piece-b','../2.jpg'),{...pin('piece-b'),sha256:'f'.repeat(64)}]) {
    assert.deepEqual(run([a,item('piece-b',{photos:[q]})]),[]);
  }
});
test('duplicate measurements fail closed regardless of order or status', () => {
  const held = item('piece-b',{status:'held'});
  assert.deepEqual(run([a,b,held]),[]);
  assert.deepEqual(run([a,held,b]),[]);
});
test('water capacity needs same named fill point, two different photos, liters and no dimensional inference', () => {
  const cap = id => item(id,{axis:'capacity',method:'water-at-specified-fill-line',unit:'l',
    fillPoint:'below-interior-rim-1cm',range:[2.5,2.5],photos:[pin(id,'2.jpg','fill-reference'),pin(id,'3.jpg','measured-water')]});
  assert.equal(run([cap('piece-a'),cap('piece-b')])[0].axis,'capacity');
  for (const change of [{photos:[pin('piece-b'),pin('piece-b')]},{fillPoint:'top-of-rim'}, {method:'volume-estimated-from-dimensions'}]){
    assert.deepEqual(run([cap('piece-a'),{...cap('piece-b'), ...change}]),[]);
  }
});
test('both published sample cohorts stay off when endpoints or calibration are unresolved', () => {
  const held = require('./oval-cocotte-evidence.json');
  assert.equal(held.length,4);
  assert.deepEqual(run(held, new Set(held.map(x=>x.id))),[]);
});
