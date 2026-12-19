'use strict';

const axes=new Set(['unknown','opening-rim-span','overall-handle-span','inner-length','inner-width','outer-length','outer-width','body-height','total-height','lid-seat-width','lid-seat-length']);
const surfaces=new Set(['unknown','lid','base']);
const units=new Set(['mm','cm','l']);
const kind=new Set(['listing','photo','archive-photo']);
const photo=ref=>ref.kind==='photo'||ref.kind==='archive-photo';
const slug=/^[a-z0-9][a-z0-9-]*$/;
const hash=/^[a-f0-9]{64}$/;
function validSource(ref) {
  if(!ref || !kind.has(ref.kind) || !slug.test(ref.specimenId??'')) return false;
  if(ref.kind==='listing')return true;
  if(!hash.test(ref.sha256??''))return false;
  if(ref.kind==='photo')return /^\d+\.jpg$/i.test(ref.file??'');
  const prefix='/img/archive-specimens/'+ref.specimenId+'/';
  return typeof ref.file==='string'&&ref.file.startsWith(prefix)&&/^view-[1-9][0-9]*\.webp$/.test(ref.file.slice(prefix.length));
}
function validate(record) {
  const fail=reason=>{throw new Error('Invalid comparison record: '+reason);};
  if(!record || !slug.test(record.specimenId??'') ||
    !(record.makerId===null||slug.test(record.makerId??''))) fail('identity');
  if(record.reference!==null && (!['model','observed-mark'].includes(record.reference.kind) ||
    !/^[\w -]{1,24}$/.test(record.reference.literal??'') ||
    !surfaces.has(record.reference.surface) || !validSource(record.reference.source) ||
    record.reference.source.specimenId!==record.specimenId ||
    (record.reference.kind==='observed-mark' && (record.reference.surface==='unknown' || !photo(record.reference.source))))) fail('reference');
  if(!Array.isArray(record.measurements)) fail('measurements');
  for(const entry of record.measurements){
    if(!axes.has(entry.axis)||!units.has(entry.unit)||!Array.isArray(entry.range)||
      entry.range.length!==2||entry.range.some(n=>!Number.isFinite(n)||n<=0)||
      entry.range[0]>entry.range[1]||!validSource(entry.source)||
      entry.source.specimenId!==record.specimenId||
      (entry.axis!=='unknown'&&!photo(entry.source))||
      (entry.axis!=='unknown'&&entry.unit==='l')) fail('measurement evidence');
  }
  return record;
}
function asComparable(measurement) {
  return measurement.axis!=='unknown' && photo(measurement.source);
}
module.exports={validate,asComparable};
