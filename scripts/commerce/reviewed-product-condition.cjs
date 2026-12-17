'use strict';

// Vintage stock is not automatically used or new. Only an explicit editorial
// review backed by affirmative exact wording in both published languages can
// change the existing used default. A title alone would not prove condition.
function reviewedNewCondition(info) {
 return info?.openaiDiscovery?.reviewed===true && info.openaiDiscovery.condition==='new' &&
  /^Vintage but never used\s*$/im.test(info.description??'') &&
  /^Vintage mais jamais utilis[ée]e?\s*$/im.test(info.fr?.description??'');
}
// A single commercial bundle cannot be called new when some components
// are used. Allow a clearly documented mixed set only with explicit review.
function reviewedMixedUsedSet(info,lane) {
 return !!lane && info?.openaiDiscovery?.reviewed===true &&
  info.openaiDiscovery.condition==='used' && info.openaiDiscovery.mixedSet===true &&
  /\bunused\b/i.test(lane.condition??'') && /\bsigns of use\b/i.test(lane.condition??'') &&
  /\bjamais servi\b/i.test(lane.fr?.condition??'') && /\btraces d['’]usage\b/i.test(lane.fr?.condition??'');
}
module.exports={reviewedNewCondition,reviewedMixedUsedSet};
