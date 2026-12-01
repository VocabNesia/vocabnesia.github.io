const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const seed = JSON.parse(html.match(/<script id="seed" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const draft = JSON.parse(fs.readFileSync(path.join(root, 'data/category_drafts/humanities/humanities-3000-draft.json'), 'utf8'));
const audit = JSON.parse(fs.readFileSync(path.join(root, 'docs/OTHER_CATEGORIES_INTEGRATION_AUDIT.json'), 'utf8'));
const levels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const humanities = seed.filter(w => w.id.startsWith('HUM-'));
const draftById = new Map(draft.map(w => [w.id, w]));
const distribution = Object.fromEntries(levels.map(level => [level, humanities.filter(w => w.cefr === level).length]));

assert.equal(seed.length, 24064);
assert.equal(humanities.length, 3000);
assert.deepEqual(humanities.map(w => w.id), Array.from({length: 3000}, (_, i) => `HUM-${String(i + 1).padStart(4, '0')}`));
assert.equal(new Set(humanities.map(w => w.word.normalize('NFKC').trim().toLowerCase())).size, 3000);
assert.deepEqual(distribution, {A1:57,A2:69,B1:166,B2:392,C1:2292,C2:24});
assert.deepEqual(humanities.map(w => [w.id, w.word, w.part_of_speech, w.cefr, w.cefr_method]),
  draft.map(w => [w.id, w.word, w.part_of_speech, w.cefr, w.cefr_method]));
assert.equal(humanities.filter(w => w.cefr_method === 'source:CEFR-J 1.5').length, 287);
assert.equal(humanities.filter(w => w.cefr_method === 'source:Octanove 1.0').length, 48);
assert.equal(humanities.filter(w => w.cefr_method === 'estimate:OANC academic').length, 316);
assert.equal(humanities.filter(w => w.cefr_method === 'estimate:OANC written').length, 173);
assert.equal(humanities.filter(w => w.cefr_method.includes('provisional C1')).length, 2176);
assert(humanities.filter(w => w.cefr === 'C2').every(w => w.cefr_method.startsWith('source:')));
assert.equal(draftById.get('HUM-2777').cefr, 'A2', 'CEFR-J takes precedence over Octanove for nature');
assert.equal(draftById.get('HUM-2897').cefr, 'B2', 'CEFR-J takes precedence over Octanove for personification');
assert.equal(draft.length, 3000);
assert.equal(audit.humanities_cefr_audit.changed_level_count, 1293);
assert.equal(audit.humanities_cefr_audit.source_conflict_count, 2);
assert.equal(Object.values(audit.cefr_method_distribution_total).reduce((sum, count) => sum + count, 0), 18000);
assert.equal(Object.values(audit.cefr_distribution_total).reduce((sum, count) => sum + count, 0), 18000);
assert.deepEqual(audit.humanities_cefr_audit.evidence_tiers, {
  exact_reference_lemma_pos: 335,
  estimate_oanc_academic_frequency: 316,
  estimate_oanc_total_written_frequency: 173,
  provisional_specialist_C1_no_reference_frequency: 2176
});
assert.deepEqual(audit.categories.humanities.cefr_distribution, distribution);
assert.equal(fs.readFileSync(path.join(root, 'data/category_drafts/humanities/humanities-cefr-review.csv'), 'utf8').trim().split('\n').length, 3001);
assert(!/IELTS/i.test(html.slice(0, html.indexOf('<script id="seed"'))), 'general app branding remains VocabNesia');
assert(html.includes('VOCABNESIA 4.26.0') && html.includes('VocabNesia 4.26.0 ·'));
assert(html.includes('const MASTER_VERSION=17;'));
assert(fs.readFileSync(path.join(root, 'sw.js'), 'utf8').includes('vocabnesia-v426-1'));

const executable = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
const syncStart = executable.indexOf('function syncMaster(d){');
const categoryStart = executable.indexOf('function categoryEnsure', syncStart);
assert(syncStart >= 0 && categoryStart > syncStart);
const context = vm.createContext({seed, structuredClone, console, window:{VocabNesiaSubjectMeanings:{}}});
vm.runInContext(`
const MASTER_VERSION=17;
const seedById=new Map(seed.map(w=>[w.id,w]));
const norm=s=>String(s??'').normalize('NFKC').trim().toLowerCase().replace(/\\s+/g,' ');
${executable.slice(syncStart, categoryStart)}
globalThis.sync=syncMaster;
`, context);

const revisedAutoSeed = draft.find(w => w.cefr_method.startsWith('source:CEFR-J'));
const revisedEstimateSeed = draft.find(w => w.cefr_method.startsWith('estimate:OANC'));
const revisedOctanoveSeed = draft.find(w => w.cefr_method.startsWith('source:Octanove'));
const usedIds = new Set([revisedAutoSeed.id, revisedEstimateSeed.id, revisedOctanoveSeed.id]);
const manualSeed = draft.find(w => w.cefr_method.startsWith('estimate:') && !usedIds.has(w.id));
usedIds.add(manualSeed.id);
const blankSeed = draft.find(w => w.cefr_method.startsWith('estimate:') && !usedIds.has(w.id));
const otherSeed = seed.find(w => w.id.startsWith('ENG-'));
const auto = {...revisedAutoSeed, cefr:'C2', cefr_method:'source:CEFR-J 1.5', favorite:true, added:'2026-12-01', meaning_id:'arti pribadi'};
auto.category_id='personal';
const autoEstimate = {...revisedEstimateSeed, cefr:'C2', cefr_method:'estimate:field vocabulary'};
const autoOctanove = {...revisedOctanoveSeed, cefr:'B1', cefr_method:'source:Octanove C1/C2'};
const manual = {...manualSeed, cefr:'B1', cefr_method:'manual:edited', lexical_status:{cefr:'estimate: specialized field vocabulary; editorial review required'}};
const blank = {...blankSeed, cefr:'', cefr_method:'estimate:field vocabulary'};
const unrelated = {...otherSeed, cefr:'A1', cefr_method:'source:CEFR-J 1.5'};
const deletedId='HUM-2999';
const words=[auto,autoEstimate,autoOctanove,manual,blank,unrelated];
const state={seedVersion:14,words,reviews:{[auto.id]:{attempts:8,correct:6,streak:3,due:'2026-12-03'}},activity:{'2026-12-01':{attempts:8,correct:6,ids:[auto.id]}},xp_marker:83,goal:20,history:[{type:'import',at:'2026-12-01'}]};
const learningBefore=JSON.stringify({favorite:auto.favorite,added:auto.added,meaning:auto.meaning_id,category:auto.category_id,reviews:state.reviews,activity:state.activity,xp:state.xp_marker,goal:state.goal,history:state.history});
context.sync(state);
assert.equal(state.seedVersion,17);
assert.equal(state.words.length,6);
assert.equal(state.words.some(w=>w.id===deletedId),false,'deleted Humanities words are never restored');
assert.equal(auto.cefr,revisedAutoSeed.cefr);
assert.equal(auto.cefr_method,revisedAutoSeed.cefr_method);
assert.equal(auto.category_id,'personal','a user category move survives the CEFR migration');
assert.equal(autoEstimate.cefr,revisedEstimateSeed.cefr,'a legacy automatic estimate receives its audited label');
assert.equal(autoEstimate.cefr_method,revisedEstimateSeed.cefr_method);
assert.equal(autoOctanove.cefr,revisedOctanoveSeed.cefr);
assert.equal(autoOctanove.cefr_method,revisedOctanoveSeed.cefr_method);
assert.equal(manual.cefr,'B1','manual CEFR remains unchanged');
assert.equal(manual.cefr_method,'manual:edited');
assert.equal(manual.lexical_status.cefr,'manual:edited','stale automatic status follows the manual method');
assert.equal(blank.cefr,'','an intentionally blank CEFR remains blank');
assert.equal(blank.cefr_method,'estimate:field vocabulary','a blank CEFR with a stale automatic method is left untouched');
assert.equal(unrelated.cefr,'A1','the Humanities migration does not touch another category');
assert.equal(unrelated.cefr_method,'source:CEFR-J 1.5');
assert.equal(JSON.stringify({favorite:auto.favorite,added:auto.added,meaning:auto.meaning_id,category:auto.category_id,reviews:state.reviews,activity:state.activity,xp:state.xp_marker,goal:state.goal,history:state.history}),learningBefore,'learning records and user content remain unchanged');
context.sync(state);
assert.equal(state.words.length,6,'reload does not duplicate or restore words');
assert.equal(auto.cefr,revisedAutoSeed.cefr);

console.log('PASS: all 3,000 Humanities CEFR labels/methods, exact distribution, V15→V17 (including later guarded updates) Arts migration plus legacy category upgrades, manual/blank and personal-category preservation, deleted-word safety, unrelated-category and learning-state protection, and reload');
