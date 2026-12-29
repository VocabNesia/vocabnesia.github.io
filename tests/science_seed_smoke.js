const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const seed = JSON.parse(html.match(/<script id="seed" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const science = seed.filter(w => w.id.startsWith('SCI-'));
const legacy = seed.filter(w => w.id.startsWith('IELTS-') || w.id.startsWith('VN-'));
const subjects = seed.filter(w => /^(TEC|ENG|MAT|HUM|ART|SOC)-/.test(w.id));
assert.equal(seed.length, 24064);
assert.equal(legacy.length, 3064);
assert.equal(science.length, 3000);
assert.equal(subjects.length, 18000);
assert.equal(new Set(seed.map(w => w.id)).size, 24064, 'all seed IDs are unique');
const norm = s => String(s ?? '').normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
assert.equal(new Set(seed.map(w => norm(w.word))).size, 24064, 'all seed lemmas are unique');
assert.deepEqual(science.map(w => w.id), Array.from({length: 3000}, (_, i) => `SCI-${String(i + 1).padStart(4, '0')}`));
assert(science.every(w => w.category_id === 'science' && w.category_en === 'Science'));
assert(science.every(w => w.meaning_id && w.definition_en && w.source));
assert.equal(science.filter(w => w.source_synset_id).length, 2981);
assert.equal(science.filter(w => w.source_synset_id && w.source_lexfile).length, 2981, 'all OEWN-backed records include verified lexfile metadata');
assert.equal(science.filter(w => w.lexical_provenance?.definition_en?.dataset === 'VocabNesia editorial draft').length, 19);
assert(science.every(w => ['A1','A2','B1','B2','C1','C2'].includes(w.cefr) && w.cefr_method));
assert.equal(science.filter(w => w.cefr_method.startsWith('source:')).length, 101, 'exact lemma+POS references are distinguished from estimates');
assert.equal(science.filter(w => w.cefr_method.startsWith('estimate:OANC academic-frequency')).length, 122);
assert.equal(science.filter(w => w.cefr_method.startsWith('estimate:Science specialist-term rubric')).length, 2777);
assert.deepEqual(Object.fromEntries(['A1','A2','B1','B2','C1','C2'].map(level => [level, science.filter(w => w.cefr === level).length])), {A1:4,A2:18,B1:57,B2:95,C1:2815,C2:11});
assert(science.every(w => w.lexical_status?.cefr === w.cefr_method), 'the CEFR source-status note matches the displayed CEFR method');
assert(science.every(w => /review required/i.test(w.translation_method)));
assert.equal(science.filter(w => w.lexical_provenance?.definition_en?.license === 'CC BY 4.0').length, 2981);
assert.equal(science.filter(w => w.example_en).length, 0);
assert.equal(science.filter(w => w.usage_en).length, 0);
assert(!/IELTS/i.test(html.slice(0, html.indexOf('<script id="seed"'))), 'general app header does not use IELTS branding');
assert(html.includes('Draf mesin · perlu ditinjau'), 'draft translation status is visible on dictionary cards');
assert(subjects.every(w => !w.meaning_id && w.definition_en && w.source_synset_id && w.source_status === 'subject_candidate_pending'));
assert(html.includes('VOCABNESIA 4.30.0') && html.includes('VocabNesia 4.30.0 ·'), 'sidebar and footer version labels match');

const executable = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
function extract(startText, endText) {
  const start = executable.indexOf(startText);
  const end = executable.indexOf(endText, start);
  assert(start >= 0 && end > start, `extract ${startText}`);
  return executable.slice(start, end).trim();
}
const categoryFunctions = extract('function categoryEnsure', 'function mergeSeed');
const syncFunction = extract('function syncMaster(d)', 'function categoryEnsure');
const context = vm.createContext({ seed, structuredClone, console, window: { VocabNesiaSubjectMeanings: {} } });
vm.runInContext(`
${html.match(/const IELTS_GENERAL_SEED_IDS=[^;]+;/)[0]}
const MASTER_VERSION=17;
const seedById=new Map(seed.map(w=>[w.id,w]));
const norm=s=>String(s??'').normalize('NFKC').trim().toLowerCase().replace(/\\s+/g,' ');
const fmt=n=>Number(n).toLocaleString('id-ID');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
${syncFunction}
${categoryFunctions}
globalThis.api={syncMaster,categoryMigrate};
`, context);
const api = context.api;

// A V4.5 user has all legacy records except one, plus personal learning state.
const deletedLegacyId = legacy[32].id;
const words = legacy.filter(w => w.id !== deletedLegacyId).map(w => ({...w, favorite:false, added:''}));
const personal = {id:'U-private', word:'my private word', meaning_id:'arti pribadi', part_of_speech:'noun', category_id:'personal', added:'2026-11-29', favorite:true, personal:true};
words.push(personal);
const state = {
  version:1, seedVersion:5, categoryVersion:0, categories:[], defaultCategory:'personal',
  words, reviews:{'U-private':{attempts:8,correct:6,streak:3,due:'2026-12-01',last:'2026-11-29'}},
  activity:{'2026-11-29':{attempts:8,correct:6,ids:['U-private']}}, xp_marker:42, goal:20
};
const preserved = JSON.stringify({favorite:personal.favorite, added:personal.added, review:state.reviews['U-private'], activity:state.activity, xp:state.xp_marker, goal:state.goal});
api.syncMaster(state);
api.categoryMigrate(state);
assert.equal(state.seedVersion, 17);
assert.equal(state.words.length, 24064, 'adds Science and six subject collections without restoring a deleted IELTS record');
assert.equal(state.words.some(w => w.id === deletedLegacyId), false);
assert.equal(state.words.filter(w => w.category_id === 'ielts').length, 2999);
assert.equal(state.words.filter(w => w.category_id === 'science').length, 3000);
for (const category of ['technology','engineering','mathematics','humanities','arts','social_sciences']) assert.equal(state.words.filter(w => w.category_id === category).length, 3000);
assert.equal(state.categories.find(c => c.id === 'science')?.name, 'Science');
assert.equal(JSON.stringify({favorite:personal.favorite, added:personal.added, review:state.reviews['U-private'], activity:state.activity, xp:state.xp_marker, goal:state.goal}), preserved);

// Once version 10 is committed, later reloads never restore a removed Science word.
const removedScienceId = science[0].id;
state.words = state.words.filter(w => w.id !== removedScienceId);
api.syncMaster(state);
api.categoryMigrate(state);
assert.equal(state.words.some(w => w.id === removedScienceId), false);
assert.equal(state.words.length, 24063);

// V9 users receive updated Science labels only for untouched automatic labels.
// User edits and learning state remain intact, and deleted Science words stay deleted.
const oldAuto = {...science.find(w => w.id === 'SCI-0004'), cefr:'C2', cefr_method:'estimate: specialized Science draft; requires editorial review', lexical_status:{...(science.find(w => w.id === 'SCI-0004').lexical_status||{}),cefr:'estimate: specialized Science draft; requires editorial review'}, favorite:true, added:'2026-11-30'};
const manual = {...science.find(w => w.id === 'SCI-0005'), cefr:'C1', cefr_method:'manual:edited', lexical_status:{...(science.find(w => w.id === 'SCI-0005').lexical_status||{}),cefr:'estimate: specialized Science draft; requires editorial review'}, favorite:true, added:'2026-11-29'};
const v9State = {seedVersion:9, words:[oldAuto,manual], reviews:{'SCI-0004':{attempts:9,correct:7,streak:4,due:'2026-12-02'},'SCI-0005':{attempts:3,correct:2,streak:1}}, activity:{'2026-11-30':{attempts:12,correct:9,ids:['SCI-0004']}}, xp_marker:81, goal:20};
const v9Learning = JSON.stringify({auto:{favorite:oldAuto.favorite,added:oldAuto.added,review:v9State.reviews['SCI-0004']},manual:{cefr:manual.cefr,method:manual.cefr_method,favorite:manual.favorite,added:manual.added,review:v9State.reviews['SCI-0005']},activity:v9State.activity,xp:v9State.xp_marker,goal:v9State.goal});
api.syncMaster(v9State);
assert.equal(v9State.seedVersion,17);
assert.equal(oldAuto.cefr,science.find(w=>w.id==='SCI-0004').cefr,'an untouched old Science estimate receives the revised label');
assert.equal(oldAuto.cefr_method,science.find(w=>w.id==='SCI-0004').cefr_method);
assert.equal(manual.cefr,'C1','manual CEFR stays unchanged');
assert.equal(manual.cefr_method,'manual:edited');
assert.equal(oldAuto.lexical_status.cefr,oldAuto.cefr_method,'the CEFR source-status note migrates with an untouched automatic level');
assert.equal(manual.lexical_status.cefr,manual.cefr_method,'a manual level keeps its value and receives an accurate manual status note');
assert.equal(v9State.words.length,2,'the label migration does not repopulate unrelated or deleted words');
assert.equal(JSON.stringify({auto:{favorite:oldAuto.favorite,added:oldAuto.added,review:v9State.reviews['SCI-0004']},manual:{cefr:manual.cefr,method:manual.cefr_method,favorite:manual.favorite,added:manual.added,review:v9State.reviews['SCI-0005']},activity:v9State.activity,xp:v9State.xp_marker,goal:v9State.goal}),v9Learning,'favorites, progress, activity, XP, and goals are preserved');

// V10 users also receive the corrected conservative specialist estimate.
const oldRubric = {...science.find(w => w.id === 'SCI-0001'), cefr:'C2', cefr_method:'estimate:Science specialist-term rubric; review required', lexical_status:{...(science.find(w => w.id === 'SCI-0001').lexical_status||{}),cefr:'estimate:Science specialist-term rubric; review required'}, favorite:true, added:'2026-11-30'};
const v10State = {seedVersion:10, words:[oldRubric], reviews:{'SCI-0001':{attempts:6,correct:4,streak:2,due:'2026-12-03'}}, activity:{'2026-11-30':{attempts:6,correct:4,ids:['SCI-0001']}}, xp_marker:51};
api.syncMaster(v10State);
assert.equal(v10State.seedVersion,17);
assert.equal(oldRubric.cefr,science.find(w=>w.id==='SCI-0001').cefr);
assert.equal(oldRubric.cefr,'C1','a V10 length-based C2 is downgraded to the provisional specialist estimate');
assert.equal(oldRubric.cefr_method,science.find(w=>w.id==='SCI-0001').cefr_method);
assert.equal(oldRubric.lexical_status.cefr,oldRubric.cefr_method);
assert.equal(oldRubric.favorite,true);
assert.equal(v10State.reviews['SCI-0001'].attempts,6);
assert.equal(v10State.xp_marker,51);

// A V4.6 user gets only guarded V7 corrections. User-edited tags and all
// learning state survive, and a previously deleted Science ID stays deleted.
const v6Words = seed.filter(w => w.id !== 'SCI-0001').map(w => ({...w, category_tags:[...(w.category_tags||[])], favorite:false, added:''}));
const v6Biomedicine = v6Words.find(w => w.id === 'SCI-2479');
v6Biomedicine.category_tags = ['Ekologi dan lingkungan'];
v6Biomedicine.favorite = true;
const v6Biometrics = v6Words.find(w => w.id === 'SCI-2480');
v6Biometrics.category_tags = ['Catatan pengguna'];
const v6Parity = v6Words.find(w => w.id === 'SCI-2491');
v6Parity.category_tags = ['Ekologi dan lingkungan'];
const v6Variance = v6Words.find(w => w.id === 'SCI-2908');
v6Variance.meaning_id = 'perbedaan';
v6Variance.translation_method = 'Google Translate (en→id); machine draft, human review required';
v6Variance.lexical_status.translation_id = v6Variance.translation_method;
const v6Randomization = v6Words.find(w => w.id === 'SCI-0004');
v6Randomization.source_lexfile = '';
const v6State = {seedVersion:6, words:v6Words, reviews:{'SCI-2479':{attempts:4,correct:3,streak:2}}, activity:{'2026-11-29':{attempts:4,correct:3,ids:['SCI-2479']}}, xp_marker:33};
const v6Learning = JSON.stringify({favorite:v6Biomedicine.favorite,review:v6State.reviews,activity:v6State.activity,xp:v6State.xp_marker});
api.syncMaster(v6State);
assert.equal(v6State.seedVersion, 17)
assert.equal(v6State.words.some(w => w.id === 'SCI-0001'), false, 'v7 does not restore a deleted Science record');
assert.equal(JSON.stringify(v6Biomedicine.category_tags), JSON.stringify(['Biologi dan biomedis']));
assert.equal(JSON.stringify(v6Biometrics.category_tags), JSON.stringify(['Catatan pengguna']), 'a customized thematic tag is not overwritten');
assert.equal(JSON.stringify(v6Parity.category_tags), JSON.stringify(['Fisika']));
assert.equal(v6Variance.meaning_id, 'varians; ukuran sebaran nilai dari rerata');
assert.equal(v6Variance.translation_method, 'Editorial terminology correction; review required');
assert.equal(v6Randomization.source_lexfile, 'noun.act', 'a blank source lexfile is backfilled from the verified master');
assert.equal(JSON.stringify({favorite:v6Biomedicine.favorite,review:v6State.reviews,activity:v6State.activity,xp:v6State.xp_marker}), v6Learning, 'favorite, review, activity, and XP remain intact');

// A fresh install registers Science separately; 64 unverified overflow rows stay in General Vocabulary.
const fresh = {version:1, seedVersion:11, categoryVersion:0, categories:[], defaultCategory:'personal', words:seed.map(w => ({...w, favorite:false, added:''})), reviews:{}, activity:{}, goal:10};
api.categoryMigrate(fresh);
assert.equal(fresh.words.filter(w => w.category_id === 'ielts').length, 3000);
assert.equal(fresh.words.filter(w => w.category_id === 'science').length, 3000);
assert.equal(fresh.categories.find(c => c.id === 'science')?.name, 'Science');
assert.equal(fresh.words.length, 24064);

console.log('PASS: 24,064 seed rows, Science CEFR evidence tiers, V4.5/V4.6/V4.8/V9->V14 migrations, manual-level protection, user-state preservation, deletion safety, and fresh-install grouping');
