'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {productLinks}=require('../scripts/pseo/shop-model-comparisons.cjs');
const root=path.join(__dirname,'..');
const id='cocotte-fontignac-vintage-31-cm-fonte-maille';
const item={...require('../items/'+id+'/info.json'),id,cover:'items/'+id+'/cover.jpg',
  images:['items/'+id+'/cover.jpg']};
const slug='european-enamelled-cast-iron-makers';
const href='../guides/'+slug+'.html#maker-fontignac';
const links=(code,items=[item],fixture=root,referenceGuideExists=name=>name===slug,guideExists=()=>false)=>
  productLinks({code,id,items,guideExists,referenceGuideExists,root:fixture}).filter(x=>x.href===href);

test('current exact sold Fontignac photo points back to existing bilingual identification section',()=>{
  assert.equal(item.sold,true);
  for (const code of ['en','fr']) {
    assert.equal(links(code).length,1);
    assert.ok(links(code)[0].label.includes('Fontignac'));
    assert.equal(links(code,[],root).length,0);
    assert.equal(links(code,[item,item]).length,0);
    assert.equal(links(code,[{...item,sold:false}]).length,0);
    assert.equal(links(code,[{...item,curated:true}]).length,0);
    assert.equal(links(code,[{...item,cover:'invalid.jpg'}]).length,0);
    assert.equal(links(code,[item],root,()=>false).length,0);
    // Commercial activation never authorizes a documentary reference.
    assert.equal(links(code,[item],root,()=>false,()=>true).length,0);
    assert.equal(productLinks({code,id,items:[item],guideExists:()=>true,root}).filter(x=>x.href===href).length,0);
  }
});

test('wrong cover bytes or incomplete reciprocal guide evidence fail closed',()=>{
  for (const mode of ['image','guide']) {
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cc-fontignac-'));
    try {
      const file=path.join(dir,item.cover);
      fs.mkdirSync(path.dirname(file),{recursive:true});
      if(mode==='image')fs.writeFileSync(file,'wrong photo');
      else fs.copyFileSync(path.join(root,item.cover),file);
      for (const locale of ['en','fr']) {
        const name=path.join(locale,'guides',slug+'.html');
        fs.mkdirSync(path.dirname(path.join(dir,name)),{recursive:true});
        if(mode==='guide' && locale==='fr')fs.writeFileSync(path.join(dir,name),'<h2 id="maker-fontignac">Fontignac</h2>');
        else fs.copyFileSync(path.join(root,name),path.join(dir,name));
      }
      for(const locale of ['en','fr'])assert.equal(links(locale,[item],dir).length,0);
    } finally {fs.rmSync(dir,{recursive:true,force:true});}
  }
});
