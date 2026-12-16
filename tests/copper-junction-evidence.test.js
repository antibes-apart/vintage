'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {test} = require('node:test');
const {renderCopperJunctionEvidence} = require('../scripts/pseo/copper-junction-evidence.cjs');
const evidence = require('../scripts/pseo/copper-junction-evidence.json');

test('junction panel requires both pinned photographs of the same documented object', t => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-junction-'));
  t.after(() => fs.rmSync(fixture, {recursive: true, force: true}));
  const folder = path.join('selection', evidence.specimen);
  const source = path.join(__dirname, '..', folder);
  const dest = path.join(fixture, folder);
  fs.mkdirSync(dest, {recursive: true});
  const record = path.join(dest, 'info.json');
  fs.writeFileSync(record, JSON.stringify({title: evidence.title, status: 'Sold'}));
  for (const view of evidence.views) fs.copyFileSync(path.join(source, view.file), path.join(dest, view.file));
  const actual = renderCopperJunctionEvidence(fixture, 'en');
  assert.match(actual, /cc-copper-junction-evidence/);
  assert.doesNotMatch(actual, /href=.*collection|Available|Sold/);
  fs.writeFileSync(path.join(dest, evidence.views[0].file), 'Changed exterior image');
  assert.equal(renderCopperJunctionEvidence(fixture, 'en'), '');
});
