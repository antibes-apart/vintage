'use strict';

const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const view=require('../scripts/pseo/archive-release/grill-view-evidence.cjs');
const root=path.resolve(__dirname,'..');
const sourceDir=path.join(root,'archive');
const records=[...new Set(view.views.map(x=>x.specimen))].map(id=>JSON.parse(fs.readFileSync(path.join(sourceDir,id,'info.json'))));
const ctx={sourceDir,outRoot:root,records,pins:require('../archive/public-photo-release.json').objects,linked:new Map(),
 themes:[{id:view.owner,landing:{route:view.route},objects:records}]};

test('grill surfaces require same pinned two-face specimen and independent wire-rack specimen',()=>{
 const rows=view.select(ctx);
 assert.deepEqual(rows.map(x=>x.role),['plate-top','plate-underside','separate-wire-rack']);
 assert.equal(rows[0].specimen,rows[1].specimen);
 assert.notEqual(rows[1].specimen,rows[2].specimen);
 assert.equal(new Set(rows.map(x=>x.photo.key)).size,3);
 assert.deepEqual(view.select({...ctx,linked:new Map([[rows[0].specimen,true]])}),[]);
 assert.deepEqual(view.select({...ctx,themes:[{...ctx.themes[0],objects:records.slice(1)}]}),[]);
 assert.deepEqual(view.select(ctx,[rows[1],rows[0],rows[2]]),[]);
 assert.deepEqual(view.select(ctx,view.views.map((x,i)=>i===1?{...x,sha:'a'.repeat(64)}:x)),[]);
 assert.deepEqual(view.select(ctx,view.views.map((x,i)=>i===1?{...x,specimen:rows[2].specimen}:x)),[]);
});

for(const code of ['fr','en'])test(code+' grill extension keeps canonical, previous comparison and both exact archive references',()=>{
 const read=f=>fs.readFileSync(path.join(root,code,'archive',f),'utf8');
 const page=read(view.route),part=page.match(/<section class="archive-section" id="cc-grill-top-underside"[\s\S]*?<\/section>/g);
 assert.ok(part&&part.length===1);
 assert.equal((part[0].match(/data-grill-view=/g)||[]).length,3);
 assert.doesNotMatch(part[0],/\/collection\/|data-item-id|Catawiki|href="https?:|@type/);
 assert.equal((page.match(/id="cc-grill-compare"/g)||[]).length,1);
 assert.ok(page.includes(`href="https://cookandcollect.eu/${code}/archive/${view.route}"`));
 for(const slug of new Set(view.views.map(x=>x.specimen))) {
  assert.ok(part[0].includes(`href="${slug}.html"`));
  assert.match(read(slug+'.html'),/archive-not-for-sale/);
  assert.ok(read(slug+'.html').includes(`href="${view.route}#${view.anchor}"`));
 }
});
