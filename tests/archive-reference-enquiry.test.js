'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {select, render} = require('../scripts/commerce/archive-reference-enquiry.cjs');
const {cohorts} = require('../scripts/commerce/archive-reference-enquiry.json');
const {objects:pins} = require('../archive/public-photo-release.json');
const sources = Object.keys(cohorts[0].records);
const source = sources[0];
const records = sources.map(id => require('../archive/' + id + '/info.json'));
const input = {records, pins, linked:new Map(), sourceDir:'archive'};
const marker = /<!--cc-archive-reference-enquiry-->([\s\S]*?)<!--\/cc-archive-reference-enquiry-->/g;

test('only reviewed standalone records with intact pins can generate an archive enquiry', () => {
  assert.deepEqual([...select(input)], sources);
  const omit = opts => assert.ok(!select({...input, ...opts}).has(source));
  omit({pins:{...pins, [source]:{...pins[source],gallery_owner:'archive-cocottes'}}});
  omit({pins:{...pins, [source]:{...pins[source],record_sha256:'a'.repeat(64)}}});
  omit({linked:new Map([[source, {}]])});
  for (const delta of [{shop_item:'example'}, {brand:'other'}, {category:'Terrines'}, {slug:'../somewhere'}])
    omit({records:[{...records[0],...delta}]});
  assert.equal(select(input, [cohorts[0],cohorts[0]]).size,0);
  assert.equal(render(new Set(sources),records[0],'en','https://cookandcollect.eu/fr/archive/'+source+'.html',x=>x),'');
});

test('both builds expose only scoped archive enquiries with the exact non-sale public reference', () => {
  for (const locale of ['en','fr']) {
    const dir = locale + '/archive/';
    const found = [];
    for (const name of fs.readdirSync(dir).filter(n=>n.endsWith('.html'))) {
      const file = fs.readFileSync(dir+name,'utf8');
      const matches = [...file.matchAll(marker)];
      if (!matches.length) continue;
      found.push(name.slice(0,-5));
      assert.equal(matches.length,1);
      const block = matches[0][1], record = records.find(r=>r.slug===name.slice(0,-5));
      assert.ok(record);
      const canonical = 'https://cookandcollect.eu/'+dir+name;
      assert.match(file, /class="archive-not-for-sale"/);
      assert.ok(file.includes('rel="canonical" href="'+canonical+'"'));
      assert.doesNotMatch(file, /"@type"\s*:\s*"Offer"/);
      assert.doesNotMatch(block, /<form|<script|data-enquiry|data-similar-piece-enquiry|\bEUR\b|€|catawiki/i);
      const href = new URL(block.match(/href="([^"]+)"/)[1]);
      assert.equal(href.origin,'https://wa.me');
      assert.equal(href.pathname,'/33627335434');
      assert.deepEqual([...href.searchParams.keys()],['text']);
      assert.ok(href.searchParams.get('text').endsWith(record[locale].title+'\n'+canonical));
      assert.match(href.searchParams.get('text'),locale==='en'?/not the pictured object/:/pas l’objet présenté/);
    }
    assert.deepEqual(found.sort(),[...sources].sort());
  }
});
