/* Pure questionnaire. The reviewed projection owns all dating conditions and periods. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DatingEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const known = value => typeof value === 'string' && value !== 'unknown';
  const values = feature => Array.isArray(feature) ? feature : [feature];
  const matches = (rule, a) => Object.entries(rule.requires).every(([key, options]) =>
    known(a[key]) && options.includes(a[key]));

  function candidates(data, brand, a) {
    return data.families.filter(f => f.brand === brand &&
      (!known(a.category) || a.category === f.category) &&
      (!known(a.shape) || a.shape === f.shape) && (!known(a.model) || a.model === f.design));
  }

  function conflict(data, brand, a) {
    if (a.assembly === 'conflict') return 'component-conflict';
    const mismatch = data.conflicts.find(c => (!c.brand || c.brand === brand) && matches(c, a));
    if (mismatch) return mismatch.reason;
    const maker = data.brands.find(b => b.id === brand);
    if (maker && data.brands.some(b => b.bodyMarks.includes(a.mark)) && !maker.bodyMarks.includes(a.mark)) {
      return 'brand-conflict';
    }
    return null;
  }

  function compatibleVariant(variant, a) {
    return Object.entries(variant.features).every(([key, feature]) =>
      !feature || !known(a[key]) || values(feature).includes(a[key]));
  }

  function next(data, brand, a) {
    const families = candidates(data, brand, a);
    if (!families.length || conflict(data, brand, a)) return null;
    const variants = families.flatMap(f => f.variants).filter(v => compatibleVariant(v, a));
    const rules = families.flatMap(f => f.rules);
    // An explicit unknown cannot become positive evidence in a later step.
    const possible = rules.filter(r => Object.entries(r.requires).every(([k, options]) =>
      !Object.hasOwn(a, k) || options.includes(a[k])));
    const separates = key => variants.some(v => v.features[key]);
    const needed = key => possible.some(r => Object.hasOwn(r.requires, key));
    const covered = rules.length > 0;
    const needsLid = rules.some(r => ['lid','lidMark','knob','underside'].some(k => Object.hasOwn(r.requires,k)));
    const hasLid = a.lid !== 'missing';
    for (const question of data.questions) {
      const {id} = question;
      if (Object.hasOwn(a, id)) continue;
      if (id === 'category') return {...question, options: question.options.filter(o =>
        families.some(f => f.category === o.id) || o.id === 'unknown')};
      if (id === 'shape') return {...question, options: question.options.filter(o =>
        families.some(f => f.shape === o.id) || ['other', 'unknown'].includes(o.id))};
      if (id === 'model') {
        const designs = new Set(families.map(f => f.design));
        return {...question, options: question.options.filter(o =>
          designs.has(o.id) || o.id === 'other' || o.id === 'unknown')};
      }
      if (!known(a.model) || !known(a.shape)) return null;
      if (id === 'mark') return question;
      if (id === 'handles' && (separates(id) || covered)) return question;
      if (id === 'base' && (needed(id) || separates(id))) return question;
      if (id === 'layout' && known(a.base) && separates(id)) return question;
      if (id === 'lid' && needsLid) return question;
      if (['lidMark', 'knob', 'underside', 'assembly'].includes(id) && !hasLid) continue;
      if (id === 'lidMark' && (needed(id) || (needsLid && a.category === 'cocottes'))) return question;
      if (id === 'knob' && a.lid === 'wordmark') return question;
      if (id === 'assembly' && (needsLid || a.category === 'cocottes') && possible.some(rule => matches(rule, a))) return question;
      if (['finish', 'origin', 'knob', 'underside'].includes(id) && needed(id)) return question;
    }
    return null;
  }

  function result(data, brand, a) {
    const possible = candidates(data, brand, a);
    const out = {status: 'undetermined', families: possible.map(({id, label, shape}) => ({id, label, shape})),
      estimates: [], contexts: [], signatures: [], limitations: []};
    const issue = conflict(data, brand, a);
    if (issue) {
      out.limitations.push(issue);
      return out;
    }
    if (possible.length !== 1 || !known(a.shape) || !known(a.model)) {
      out.limitations.push('identity-uncertain');
      return out;
    }
    const f = possible[0];
    out.contexts = f.contexts;
    // Do not present unresolved variants simply because they have no known
    // contradictory traits. At least one observed characteristic must agree.
    out.signatures = f.variants.filter(v => compatibleVariant(v, a) &&
      Object.entries(v.features).some(([k, feature]) => feature && known(a[k])))
      .map(v => ({id: v.id, features: v.features, confidence: 'candidate'}));
    const applicable = f.rules.filter(r => matches(r, a));
    if (applicable.length) {
      const max = Math.max(...applicable.map(r => r.priority));
      out.estimates = applicable.filter(r => r.priority === max);
      out.status = out.estimates.length === 1 && out.estimates[0].kind === 'operational-estimate'
        ? 'estimated' : 'conditional';
    } else {
      out.status = f.contexts.length ? 'context-only' : 'undetermined';
      out.limitations.push('no-supported-interval');
    }
    return out;
  }

  function colourRefinement(data, brand, familyId, estimate, colourId) {
    if (!estimate || !colourId) return null;
    const family = data.families.find(f => f.id === familyId && f.brand === brand);
    if (!family?.rules.includes(estimate)) return null;
    const c = data.colours.find(c => c.id === colourId && c.familyIds.includes(familyId));
    if (!c || !Number.isInteger(c.from) || (estimate.period.to !== null && c.from > estimate.period.to) ||
        (estimate.period.from !== null && c.from <= estimate.period.from)) return null;
    return {period: {from: c.from, to: estimate.period.to}, source: c.source, kind: 'conditional-colour-context'};
  }
  return {candidates, next, result, colourRefinement};
});
