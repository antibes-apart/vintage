'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const {test} = require('node:test');
const {select, render} = require('../scripts/pseo/archive-release/decorated-ware-evidence.cjs');
const specs = require('../scripts/pseo/archive-release/decorated-ware-evidence.json');
const pins = require('../archive/public-photo-release.json').objects;

test('decorated ware requires the pinned underside and face views of released archive specimens', () => {
  const outRoot = path.join(__dirname, '..');
  const sourceDir = path.join(outRoot, 'archive');
  const records = [...new Set(specs.map(row => row.specimen))]
    .map(slug => require(path.join(sourceDir, slug, 'info.json')));
  const inputs = {records, pins, linked: new Set(), sourceDir, outRoot};
  assert.deepEqual(select(inputs).map(row => row.image), specs.map(row => row.asset.path));
  const vase = records[0].slug;
  const mark = specs.find(row => row.feature === 'vase-underside').asset.path;
  const revoked = {...pins, [vase]: {...pins[vase], assets: pins[vase].assets.filter(asset => asset.path !== mark)}};
  assert.deepEqual(select({...inputs, pins: revoked}), []);
  assert.deepEqual(select({...inputs, linked: new Set([vase])}), []);
  assert.equal(render('other', [], 'fr', String), '');
  assert.equal(render('staub', select(inputs), 'fr', String), '');
});
