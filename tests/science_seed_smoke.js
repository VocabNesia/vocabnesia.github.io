const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const seed = JSON.parse(html.match(/<script id="seed" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const science = seed.filter(w => w.id.startsWith('SCI-'));
const legacy = seed.filter(w => !w.id.startsWith('SCI-'));
assert.equal(seed.length, 6064);
assert.equal(legacy.length, 3064);
assert.equal(science.length, 3000);
assert.equal(new Set(seed.map(w => w.id)).size, 6064, 'all seed IDs are unique');
const norm = s => String(s ?? '').normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
assert.equal(new Set(seed.map(w => norm(w.word))).size, 6064, 'all seed lemmas are unique');
assert.deepEqual(science.map(w => w.id), Array.from({length: 3000}, (_, i) => `SCI-${String(i + 1).padStart(4, '0')}`));
assert(science.every(w => w.category_id === 'science' && w.category_en === 'Science'));
assert(science.every(w => w.meaning_id && w.definition_en && w.source));
assert.equal(science.filter(w => w.source_synset_id).length, 2981);
assert.equal(science.filter(w => w.lexical_provenance?.definition_en?.dataset === 'VocabNesia editorial draft').length, 19);
assert(science.every(w => w.cefr && w.cefr_method.startsWith('estimate:')));
assert(science.every(w => /review required/i.test(w.translation_method)));
assert.equal(science.filter(w => w.lexical_provenance?.definition_en?.license === 'CC BY 4.0').length, 2981);
assert.equal(science.filter(w => w.example_en).length, 0);
assert.equal(science.filter(w => w.usage_en).length, 0);
assert(!/IELTS/i.test(html.slice(0, html.indexOf('<script id="seed"'))), 'general app header does not use IELTS branding');
assert(html.includes('Arti perlu ditinjau'), 'draft translation status is visible on dictionary cards');
assert(html.includes('VOCABNESIA 4.6') && html.includes('VocabNesia 4.6 ·'), 'sidebar and footer version labels match');

const executable = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
function extract(startText, endText) {
  const start = executable.indexOf(startText);
  const end = executable.indexOf(endText, start);
  assert(start >= 0 && end > start, `extract ${startText}`);
  return executable.slice(start, end).trim();
}
const categoryFunctions = extract('function categoryEnsure', 'function mergeSeed');
const syncFunction = extract('function syncMaster(d)', 'function categoryEnsure');
const context = vm.createContext({ seed, structuredClone, console });
vm.runInContext(`
const MASTER_VERSION=6;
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
assert.equal(state.seedVersion, 6);
assert.equal(state.words.length, 6064, 'adds 3,000 Science records without restoring a deleted IELTS record');
assert.equal(state.words.some(w => w.id === deletedLegacyId), false);
assert.equal(state.words.filter(w => w.category_id === 'ielts').length, 3063);
assert.equal(state.words.filter(w => w.category_id === 'science').length, 3000);
assert.equal(state.categories.find(c => c.id === 'science')?.name, 'Sains');
assert.equal(JSON.stringify({favorite:personal.favorite, added:personal.added, review:state.reviews['U-private'], activity:state.activity, xp:state.xp_marker, goal:state.goal}), preserved);

// Once version 6 is committed, later reloads never restore a removed Science word.
const removedScienceId = science[0].id;
state.words = state.words.filter(w => w.id !== removedScienceId);
api.syncMaster(state);
api.categoryMigrate(state);
assert.equal(state.words.some(w => w.id === removedScienceId), false);
assert.equal(state.words.length, 6063);

// A fresh install registers Science separately while all old seed rows become IELTS.
const fresh = {version:1, seedVersion:6, categoryVersion:0, categories:[], defaultCategory:'personal', words:seed.map(w => ({...w, favorite:false, added:''})), reviews:{}, activity:{}, goal:10};
api.categoryMigrate(fresh);
assert.equal(fresh.words.filter(w => w.category_id === 'ielts').length, 3064);
assert.equal(fresh.words.filter(w => w.category_id === 'science').length, 3000);
assert.equal(fresh.categories.find(c => c.id === 'science')?.name, 'Sains');

console.log('PASS: 6,064 seed rows, 3,000 Science entries, visible draft metadata, additive V4.5 migration, category preservation, deletion safety, and fresh-install grouping');
