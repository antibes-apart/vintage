'use strict';

const {createHash} = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {variantsFor} = require('../scripts/images/card-thumbnails.cjs');

test('thumbnail choice fails closed for replaced sources, missing files and unrelated paths', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-thumbnails-'));
  const cover = 'items/specimen/cover.jpg';
  const thumbnail = path.join(root, 'items/specimen/thumbs/cover-480.webp');
  const bytes = Buffer.alloc(100, 1);
  try {
    fs.mkdirSync(path.dirname(thumbnail), {recursive: true});
    fs.writeFileSync(path.join(root, cover), bytes);
    const entries = {[cover]: {sourceSha256: createHash('sha256').update(bytes).digest('hex'), widths: [480, 768]}};
    fs.writeFileSync(thumbnail, Buffer.alloc(50, 2));
    assert.deepEqual(variantsFor(cover, root, entries), [{file: 'items/specimen/thumbs/cover-480.webp', width: 480}]);
    assert.deepEqual(variantsFor('../cover.jpg', root, entries), []);
    fs.writeFileSync(path.join(root, cover), Buffer.alloc(100, 2));
    assert.deepEqual(variantsFor(cover, root, entries), []);
    fs.writeFileSync(path.join(root, cover), bytes);
    fs.rmSync(thumbnail);
    assert.deepEqual(variantsFor(cover, root, entries), []);
  } finally { fs.rmSync(root, {recursive: true, force: true}); }
});
