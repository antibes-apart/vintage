'use strict';
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const forms = require('../scripts/pseo/archive-release/saucepan-forms.cjs');
const root = path.resolve(__dirname,'..');
const inputs = {
  sourceDir:path.join(root,'archive'),outRoot:root,themes:[{id:'archive-saucepans'}],
  objects:['le-creuset-saucepan-listed-ref-14-a659392054','cousances-set-of-five-shaded-red-enamelled-saucepans-2d330f'].map(slug=>({slug})),
  catalog:JSON.parse(fs.readFileSync(path.join(root,'manifest.json')))
};

test('form comparison requires both separate archive records and the existing category',()=>{
  for(const key of ['objects','themes']) assert.equal(forms.select({...inputs,[key]:[]}),null);
  assert.equal(forms.select({...inputs,objects:inputs.objects.slice(1)}),null);
  assert.equal(forms.render(null,'fr',String),'');
  const html=forms.render(forms.select({...inputs,catalog:{items:[]}}),'en',String);
  assert.match(html,/MADE IN FRANCE COUSANCES 14/);
  assert.doesNotMatch(html,/collection\/|schema.org|item-price/);
});

test('each regular example drops independently when evidence or sale eligibility changes',()=>{
  const [first,second]=forms.products.map(row=>inputs.catalog.items.find(x=>x.id===row.id));
  for(const patch of [{sold:true},{hidden:true},{curated:true},{reserved:true},{directSale:false},{images:[]}]){
    const catalog={items:[{...first,...patch},second]};
    const rows=forms.select({...inputs,catalog});
    assert.ok(!rows.some(row=>row.id===first.id));
    assert.deepEqual(rows,forms.select({...inputs,catalog:{items:[second]}}));
  }
});

for(const lang of ['fr','en']) test(lang+' saucepan comparison has distinct reciprocal owners',()=>{
  const rows=forms.select(inputs);
  const hub=fs.readFileSync(lang+'/archive/index.html','utf8');
  assert.equal(hub.split('id="'+forms.anchor+'"').length,2);
  const block=hub.split('id="'+forms.anchor+'"')[1].split('</section>')[0];
  assert.match(block,/MADE IN FRANCE COUSANCES 14/);
  for(const {slug} of inputs.objects) {
    assert.ok(block.includes(slug+'.html#'));
    const html=fs.readFileSync(lang+'/archive/'+slug+'.html','utf8');
    assert.ok(html.includes('href="./#'+forms.anchor+'"'));
    assert.doesNotMatch(html,/"@type":"Offer"/);
  }
  for(const {id} of forms.products){
    const html=fs.readFileSync(lang+'/collection/'+id+'.html','utf8');
    const active=rows.some(row=>row.id===id);
    assert.equal(block.includes('../collection/'+id+'.html'),active);
    assert.equal(html.split('data-saucepan-forms').length,active?2:1);
  }
});

test('a repeat archive build removes stale product links and never duplicates the note', t=>{
  const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'cc-forms-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,'en','collection',forms.products[0].id+'.html');
  fs.mkdirSync(path.dirname(file),{recursive:true});
  const original='\n        <div class="shipping-note">Shipping</div>';
  fs.writeFileSync(file,original);
  forms.update(dir,forms.products,String);
  forms.update(dir,forms.products,String);
  assert.equal(fs.readFileSync(file,'utf8').split('data-saucepan-forms').length,2);
  forms.update(dir,null,String);
  assert.equal(fs.readFileSync(file,'utf8'),original);
});
