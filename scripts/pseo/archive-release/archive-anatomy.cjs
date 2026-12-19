'use strict';

const collector = require('./collector-photo-requests.cjs');
const configured = require('./archive-anatomy-profiles.json');
const owners = Object.freeze({
  'archive-baking-serving-dishes':'reference-archive-baking-serving-dishes.html',
  'archive-cocottes':'reference-archive-cocottes.html',
  'archive-frying-pans':'reference-archive-frying-pans.html'
});

function select(inputs, data=configured) {
  const routes=new Set(), sections=new Set(), read=new Map();
  for(const [id,payload] of Object.entries(data)) {
    if(!Object.hasOwn(owners,id)||routes.has(owners[id])) throw Error('Invalid archive anatomy canonical owner');
    routes.add(owners[id]);
    const theme=inputs.themes.find(r=>r.id===id&&r.landing?.route===owners[id]);
    // Do not generate an alternate owner if a family is removed or moved.
    if(!theme) continue;
    const membership=new Set(theme.objects.map(o=>o.slug));
    const profiles=collector.select({...inputs,records:inputs.records.filter(o=>membership.has(o.slug))},payload);
    for(const p of profiles) {
      if(sections.has(p.id)) throw Error('Duplicate archive anatomy canonical section');
      sections.add(p.id);
    }
    if(profiles.length) read.set(id,profiles);
  }
  return read;
}

const shortcuts = (sections,id,l,esc)=>collector.shortcuts(sections.get(id)||[],l,esc);
const render = (sections,id,l,esc)=>collector.render(sections.get(id)||[],l,esc);
function backLinks(sections,slug,l,esc) {
  return [...sections].map(([id,profiles])=>collector.backLinks(profiles,slug,l,esc,owners[id])).join('');
}
module.exports={select,shortcuts,render,backLinks};
