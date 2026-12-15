"use strict";

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {createHash} = require('node:crypto');
const test = require('node:test');
const {selectShapes} = require('../scripts/pseo/archive-release/shape-collections.cjs');
const host = 'https://cookandcollect.eu';
const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root,f),'utf8');

test('shape selector rejects changed evidence and safely omits sparse groups', (t) => {
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'cc-shape-test-'));
  t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
  const hash=s=>createHash('sha256').update(s).digest('hex');
  const pinObjects={}, records=[], rows=[];
  const file=path.join(temp,'shape-collections.json');
  const save=(shape)=>fs.writeFileSync(file,JSON.stringify({version:1,shapes:{[shape]:rows}}));
  for (const [i,category] of ['Cocottes','Cocottes','Terrines','Terrines','Grill Pans','Grill Pans'].entries()) {
    const slug='specimen-'+i, key='img/archive-specimens/'+slug+'/view-1.webp';
    const obj={slug,category,en:{title:'Round fixture specimen'},fr:{title:'Pièce ronde de test'},
      date_modified:'2026-12-01', photos:[{key}]};
    const bytes=JSON.stringify(obj), pic='picture-'+i;
    fs.mkdirSync(path.join(temp,slug),{recursive:true});
    fs.mkdirSync(path.dirname(path.join(temp,key)),{recursive:true});
    fs.writeFileSync(path.join(temp,slug,'info.json'),bytes);
    fs.writeFileSync(path.join(temp,key),pic);
    pinObjects[slug]={record_sha256:hash(bytes),assets:[{path:'/'+key,sha256:hash(pic)}]};
    records.push(obj);
    rows.push({slug,recordSha256:hash(bytes)});
  }
  const opts={sourceDir:temp,outRoot:temp,records,pinObjects,occupied:new Set()};
  save('round');
  assert.equal(selectShapes(opts)[0]?.objects.length,6);
  assert.throws(()=>selectShapes({...opts,occupied:new Set(['vintage-round-cookware.html'])}),/occupied/);
  assert.deepEqual(selectShapes({...opts,records:records.slice(1)}),[]);
  assert.deepEqual(selectShapes({...opts,records:[{...records[0],shop_item:'unavailable-example'},...records.slice(1)]}),[]);
  const asset=path.join(temp,records[0].photos[0].key);
  fs.writeFileSync(asset,'tampered');
  assert.deepEqual(selectShapes(opts),[]);
  fs.writeFileSync(asset,'picture-0');
  save('oval');
  assert.deepEqual(selectShapes(opts),[]);
  save('round');
  fs.appendFileSync(path.join(temp,records[0].slug,'info.json'),' ');
  assert.deepEqual(selectShapes(opts),[]);
  rows.push(rows[1]);
  save('round');
  assert.throws(()=>selectShapes(opts),/duplicate/);
});

test('three bilingual archive shapes build six distinct public pages and no alias', () => {
  const labels={round:[15,5],oval:[23,4],rectangular:[11,3]};
  const xml=read('sitemap-archive.xml'), main=read('sitemap.xml');
  const locs=[...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]);
  let added=0;
  for (const [shape,[members, groups]] of Object.entries(labels)) {
    const name='vintage-'+shape+'-cookware.html';
    const paths=['en','fr'].map(l=>host+'/'+l+'/archive/'+name);
    for(const l of ['en','fr']) {
      const file=l+'/archive/'+name, url=host+'/'+file, markup=read(file);
      assert.equal(locs.filter(x=>x===url).length,1);
      assert.ok(!main.includes(url));
      assert.ok(read(l+'/archive/index.html').includes('href="'+name+'"'));
      assert.ok(markup.includes('rel="canonical" href="'+url+'"'));
      for(const [i,x] of paths.entries()) assert.ok(markup.includes('hreflang="'+['en','fr'][i]+'" href="'+x+'"'));
      assert.equal((markup.match(/data-shape-group>/g)||[]).length,groups);
      const cards=[...markup.matchAll(/<a href="([a-z0-9-]+\.html)" class="item-card">/g)].map(m=>m[1]);
      assert.equal(cards.length,members);
      assert.equal(new Set(cards).size,members);
      for(const c of cards) assert.ok(read(l+'/archive/'+c).includes('rel="canonical" href="'+host+'/'+l+'/archive/'+c+'"'));
      assert.match(markup,/Archive examples, not available for sale|Pièces d’archive, non disponibles à la vente/);
      assert.doesNotMatch(markup,/<meta name="robots"[^>]+noindex|schema\.org\/Offer|"@type":"Offer"|data-item-id=/i);
      added++;
    }
  }
  assert.equal(added,6);
  assert.ok(!xml.includes('vintage-square-cookware'));
});


test('visual cocotte comparison links only to existing shape and specimen owners', () => {
  for (const locale of ['en', 'fr']) {
    for (const shape of ['round', 'oval', 'rectangular']) {
      const markup=read(locale+'/archive/vintage-'+shape+'-cookware.html');
      const blocks=[...markup.matchAll(/<section[^>]*id="cc-cocotte-shape-compare"[\s\S]*?<\/section>/g)];
      assert.equal(blocks.length,shape==='rectangular'?0:1);
      if (!blocks.length) continue;
      const links=[...blocks[0][0].matchAll(/href="([^"]+)"/g)].map(m=>m[1]);
      assert.equal(links.length,3);
      assert.equal(links[2],shape==='round'?'vintage-oval-cookware.html':'vintage-round-cookware.html');
      for(const slug of links){
        assert.match(slug,/^[a-z0-9-]+\.html$/);
        assert.ok(read(locale+'/archive/'+slug).includes('rel="canonical" href="'+host+'/'+locale+'/archive/'+slug+'"'));
      }
      assert.match(blocks[0][0],/lid compatibility|compatibilité des couvercles/);
    }
  }
});
