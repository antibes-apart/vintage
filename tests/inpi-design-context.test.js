'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const mod=require('../scripts/pseo/inpi-design-context.cjs');
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const grill=require('../archive/'+mod.records.grill.owner+'/info.json');
const fondue={id:mod.records.fondue.owner,category:'Fondues',cover:mod.records.fondue.photo,images:[mod.records.fondue.photo]};
test('exact source and byte-pinned owner photograph support bilingual historical context',()=>{
  for(const locale of ['en','fr']){
    const g=mod.renderArchive(grill,locale,esc),f=mod.renderCollection(fondue,locale,esc);
    assert.ok(g.includes(mod.records.grill.source));
    assert.ok(f.includes(mod.records.fondue.source));
    assert.ok(g.includes('../../'+mod.records.grill.photo));
    assert.ok(f.includes('../../'+mod.records.fondue.photo));
    assert.match(g,locale==='en'?/23 November 1967.*2 August 1968/:/23 novembre 1967.*2 août 1968/);
    assert.match(g,locale==='en'?/neither the exact registered model, maker nor the manufacture date/:/ni le modèle exact, ni le fabricant, ni sa date de fabrication/);
    assert.match(f,locale==='en'?/enclosed heater rather than this open cradle/:/réchaud enveloppant.*diffère du support ouvert/);
    assert.match(f,locale==='en'?/does not establish.*exact model or manufacture date/:/ne suffit pas.*modèle commun exact ni une date de fabrication/);
    assert.doesNotMatch(g+f,/<img|Product|Offer|InStock|OutOfStock/);
  }
});
test('photo loss, changed bytes, wrong route, missing photo and unsupported locale fail closed; stock state is independent',()=>{
  for(const lang of ['en','fr']){
    for(const read of [()=>Buffer.from('different'),()=>{throw Error('missing');}]){
      assert.equal(mod.renderArchive(grill,lang,esc,read),'');
      assert.equal(mod.renderCollection(fondue,lang,esc,read),'');
    }
    assert.equal(mod.renderArchive({...grill,slug:'wrong'},lang,esc),'');
    assert.equal(mod.renderArchive({...grill,photos:[]},lang,esc),'');
    assert.equal(mod.renderCollection({...fondue,id:'wrong'},lang,esc),'');
    assert.equal(mod.renderCollection({...fondue,images:[]},lang,esc),'');
    assert.equal(mod.renderCollection({...fondue,cover:'wrong'},lang,esc),'');
    assert.equal(mod.renderCollection({...fondue,sold:true},lang,esc),mod.renderCollection({...fondue,sold:false},lang,esc));
  }
  assert.equal(mod.renderArchive(grill,'de',esc),'');
  assert.equal(mod.renderCollection(fondue,'de',esc),'');
});
test('both generated owners preserve canonical and reciprocal alternates; only two language pairs receive the block',()=>{
  const owners=[['archive',mod.records.grill],['collection',mod.records.fondue]];
  for(const locale of ['en','fr']){
    for(const [kind,r] of owners){
      const route=kind+'/'+r.owner+'.html';
      const html=fs.readFileSync(locale+'/'+route,'utf8');
      assert.equal((html.match(/id="cc-inpi-design-context"/g)||[]).length,1);
      assert.ok(html.includes('rel="canonical" href="https://cookandcollect.eu/'+locale+'/'+route+'"'));
      assert.ok(html.includes('hreflang="en" href="https://cookandcollect.eu/en/'+route+'"'));
      assert.ok(html.includes('hreflang="fr" href="https://cookandcollect.eu/fr/'+route+'"'));
      assert.ok(html.includes(r.source));
      if(kind==='archive')assert.doesNotMatch(html,/"@type"\s*:\s*"Offer"/);
      else assert.match(html,/"@type"\s*:\s*"Offer"/);
    }
    assert.doesNotMatch(fs.readFileSync(locale+'/archive/grill-plate-with-curved-ribs-and-end-channel.html','utf8'),/cc-inpi-design-context/);
    assert.doesNotMatch(fs.readFileSync(locale+'/collection/vintage-le-creuset-paon-fondue-set-made-in-france.html','utf8'),/cc-inpi-design-context/);
  }
});
