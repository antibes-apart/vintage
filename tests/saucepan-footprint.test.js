'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const {test} = require('node:test');
const {select, render} = require('../scripts/pseo/archive-release/saucepan-footprint.cjs');
const specs = require('../scripts/pseo/archive-release/saucepan-footprint.json');
const pins = require('../archive/public-photo-release.json').objects;

test('the full comparison requires both reviewed photos and their current public owner', () => {
  const outRoot = path.join(__dirname, '..');
  const sourceDir = path.join(outRoot, 'archive');
  const records = specs.map(({specimen}) => require(path.join(sourceDir, specimen, 'info.json')));
  const themes = [{id: 'archive-saucepans', objects: records}];
  const inputs = {themes, records, pins, linked: new Set(), sourceDir, outRoot};
  assert.equal(select(inputs).length, 2);
  assert.deepEqual(select({...inputs, themes: []}), []);
  assert.deepEqual(select({...inputs, linked: new Set([records[0].slug])}), []);
  const entry = pins[records[0].slug];
  assert.deepEqual(select({...inputs, pins: {...pins, [records[0].slug]: {...entry, assets: []}}}), []);
  assert.equal(render('archive-saucepans', [], 'en', String), '');
});
