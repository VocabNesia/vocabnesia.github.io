'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const seed = JSON.parse(html.match(/<script id="seed" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const draft = JSON.parse(fs.readFileSync(path.join(root, 'data/category_drafts/social_sciences/social_sciences-3000-draft.json'), 'utf8'));
const audit = JSON.parse(fs.readFileSync(path.join(root, 'docs/OTHER_CATEGORIES_INTEGRATION_AUDIT.json'), 'utf8'));
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'data/category_drafts/manifest.json'), 'utf8'));
const reviewText = fs.readFileSync(path.join(root, 'data/category_drafts/social_sciences/social_sciences-cefr-review.csv'), 'utf8');
const levels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const expected = {A1:30,A2:45,B1:129,B2:380,C1:2396,C2:20};
const social = seed.filter(w => w.id.startsWith('SOC-'));
const draftById = new Map(draft.map(w => [w.id, w]));

function parseCsv(text) {
  text = text.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (ch !== '\r') field += ch;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const headers = rows.shift();
  return rows.filter(r => r.some(value => value !== '')).map(values =>
    Object.fromEntries(headers.map((header, i) => [header, values[i] ?? ''])));
}

assert.equal(seed.length, 24064);
assert.equal(social.length, 3000);
assert.deepEqual(social.map(w => w.id), Array.from({length:3000}, (_, i) => 'SOC-' + String(i + 1).padStart(4, '0')));
assert.equal(new Set(social.map(w => w.word.normalize('NFKC').trim().toLowerCase())).size, 3000);
assert(social.every(w => w.category_id === 'social_sciences'));
assert.deepEqual(Object.fromEntries(levels.map(level => [level, social.filter(w => w.cefr === level).length])), expected);
assert.deepEqual(social.map(w => [w.id,w.word,w.part_of_speech,w.cefr,w.cefr_method]),
  draft.map(w => [w.id,w.word,w.part_of_speech,w.cefr,w.cefr_method]));
assert.equal(social.filter(w => w.cefr_method === 'source:CEFR-J 1.6').length, 238);
assert.equal(social.filter(w => w.cefr_method === 'source:Octanove 1.0').length, 35);
assert.equal(social.filter(w => w.cefr_method === 'estimate:OANC academic').length, 227);
assert.equal(social.filter(w => w.cefr_method === 'estimate:OANC written').length, 229);
assert.equal(social.filter(w => w.cefr_method === 'estimate:provisional C1').length, 2271);
assert(social.filter(w => w.cefr === 'C2').every(w => w.cefr_method === 'source:Octanove 1.0'));
assert.equal(audit.social_sciences_cefr_audit.changed_level_count, 1639);
assert.equal(audit.social_sciences_cefr_audit.source_conflict_count, 0);
assert.deepEqual(audit.categories.social_sciences.cefr_distribution, expected);
assert.deepEqual(manifest.categories.social_sciences.cefr_distribution, expected);
assert.equal(audit.master_version, 17);
assert.equal(manifest.master_version, 17);
assert.equal(audit.app_version, '4.28.0');
assert.equal(Object.values(audit.cefr_distribution_total).reduce((sum, n) => sum + n, 0), 18000);
assert.equal(Object.values(audit.cefr_method_distribution_total).reduce((sum, n) => sum + n, 0), 18000);

const review = parseCsv(reviewText);
assert.equal(review.length, 3000, 'one evidence row for every lemma');
const reviewById = new Map(review.map(row => [row.id, row]));
for (const word of social) {
  const evidence = reviewById.get(word.id);
  assert(evidence, 'missing audit evidence for ' + word.id);
  assert.equal(evidence.revised_cefr, word.cefr);
  assert.equal(evidence.cefr_method, word.cefr_method);
  assert(evidence.rationale.length > 20, 'missing rationale for ' + word.id);
  if (word.cefr_method === 'source:CEFR-J 1.6') assert(evidence.cefrj_exact_level, 'missing CEFR-J v1.6 evidence');
  if (word.cefr_method === 'source:Octanove 1.0') assert(evidence.octanove_exact_level, 'missing Octanove evidence');
  if (word.cefr_method.startsWith('estimate:OANC')) assert(Number(evidence.oanc_total_count) > 0, 'missing OANC evidence');
}

const sourcePath = path.join(root, 'sources/cefr/CEFRJ_wordlist_ver1.6.zip');
const sourceSha = crypto.createHash('sha256').update(fs.readFileSync(sourcePath)).digest('hex');
assert.equal(sourceSha, 'c837d2c00ab8954ed8db48e79afd8ef37099570295fec36950dbf9322303a37a');
assert(fs.existsSync(path.join(root, 'docs/SOCIAL_SCIENCES_CEFR_AUDIT_2026-12-02.md')));
assert(fs.existsSync(path.join(root, 'tools/audit_social_sciences_cefr.py')));
assert(!/IELTS/i.test(html.slice(0, html.indexOf('<script id="seed"'))), 'general app branding is unchanged');
assert(html.includes('VOCABNESIA 4.28.0') && html.includes('VocabNesia 4.28.0 ·'));
assert(html.includes('const MASTER_VERSION=17;'));
assert(fs.readFileSync(path.join(root, 'sw.js'), 'utf8').includes('vocabnesia-v428-1'));

const executable = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
const syncStart = executable.indexOf('function syncMaster(d){');
const categoryStart = executable.indexOf('function categoryEnsure', syncStart);
assert(syncStart >= 0 && categoryStart > syncStart, 'seed synchronization function exists');
const context = vm.createContext({seed, structuredClone, console, window:{VocabNesiaSubjectMeanings:{}}});
const migrationHarness = [
  'const MASTER_VERSION=17;',
  "const norm=s=>String(s??'').normalize('NFKC').trim().toLowerCase().replace(/\\s+/g,' ');",
  executable.slice(syncStart, categoryStart),
  'globalThis.sync=syncMaster;',
].join('\n');
vm.runInContext(migrationHarness, context);

const automatic = draft.find(w => w.cefr_method === 'source:CEFR-J 1.6');
const octanoveSeed = draft.find(w => w.cefr_method === 'source:Octanove 1.0');
const estimateSeed = draft.find(w => w.cefr_method === 'estimate:OANC academic');
const blankSeed = draft.find(w => ![automatic.id,octanoveSeed.id,estimateSeed.id].includes(w.id));
const manual = {...estimateSeed, cefr:'B1', cefr_method:'manual:reviewed', lexical_status:{cefr:'manual:reviewed'}};
const blank = {...blankSeed, cefr:'', cefr_method:'estimate:field vocabulary'};
const moved = {...automatic, cefr:'C1', cefr_method:'source:CEFR-J 1.5', category_id:'my-social-collection',
  category_en:'My Social Collection', favorite:true, meaning_id:'arti pribadi', added:'2026-12-01'};
const octanove = {...octanoveSeed, cefr:'B1', cefr_method:'source:Octanove C1/C2 exact word+POS'};
const deletedId = 'SOC-3000';
assert(Number(seed.find(w => w.id === deletedId).introduced_version || 0) <= 16, 'deleted seed predates V17');
const unrelated = {...seed.find(w => w.id.startsWith('ART-')), cefr:'A1', cefr_method:'source:CEFR-J 1.5'};
const state = {
  seedVersion:16, words:[moved,octanove,estimateSeed,manual,blank,unrelated],
  reviews:{[moved.id]:{attempts:9,correct:7,streak:4,due:'2026-12-04'}},
  activity:{'2026-12-01':{attempts:9,correct:7,ids:[moved.id]}},
  xp_marker:125, goal:20, history:[{type:'review',at:'2026-12-01'}],
};
const protectedState = JSON.stringify({favorite:moved.favorite,meaning:moved.meaning_id,category:moved.category_id,
  categoryName:moved.category_en,added:moved.added,reviews:state.reviews,activity:state.activity,
  xp:state.xp_marker,goal:state.goal,history:state.history});
context.sync(state);
assert.equal(state.seedVersion,17);
assert.equal(state.words.length,6, 'migration never re-adds deleted seed words');
assert.equal(state.words.some(w => w.id === deletedId),false);
assert.equal(moved.cefr,automatic.cefr);
assert.equal(moved.cefr_method,automatic.cefr_method);
assert.equal(moved.category_id,'my-social-collection', 'a personal category assignment survives');
assert.equal(octanove.cefr,octanoveSeed.cefr);
assert.equal(octanove.cefr_method,octanoveSeed.cefr_method);
assert.equal(manual.cefr,'B1');
assert.equal(manual.cefr_method,'manual:reviewed');
assert.equal(blank.cefr,'');
assert.equal(blank.cefr_method,'estimate:field vocabulary');
assert.equal(unrelated.cefr,'A1', 'migration only refreshes Social Sciences IDs');
assert.equal(JSON.stringify({favorite:moved.favorite,meaning:moved.meaning_id,category:moved.category_id,
  categoryName:moved.category_en,added:moved.added,reviews:state.reviews,activity:state.activity,
  xp:state.xp_marker,goal:state.goal,history:state.history}), protectedState);
context.sync(state);
assert.equal(state.words.length,6, 'repeat migration is idempotent');
assert.equal(state.seedVersion,17);

console.log('PASS: 3,000 Social Sciences CEFR labels and evidence; CEFR-J v1.6 source hash; V16 to V17 migration preserves personal categories, manual/blank values, deleted words and learning state; reload is idempotent');
