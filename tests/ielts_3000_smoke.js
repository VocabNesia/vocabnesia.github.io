const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const seed = JSON.parse(html.match(/<script id="seed" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const ielts = seed.filter(w => w.category_id === 'ielts');
const general = seed.filter(w => w.category_id === 'general_vocabulary');
assert.equal(seed.length, 24064);
assert.equal(ielts.length, 3000, 'the bundled IELTS collection contains exactly 3,000 words');
assert.equal(general.length, 64, 'the 64 overflow records remain available in General Vocabulary');
assert(general.every(w => w.source_status === 'unverified' && w.category_legacy?.id === 'unverified'));
assert(general.every(w => w.category_tags?.includes('Sumber belum terverifikasi')));
assert.equal(new Set(seed.map(w => w.id)).size, seed.length);

const executable = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
const start = executable.indexOf('function categoryEnsure');
const end = executable.indexOf('function mergeSeed', start);
assert(start >= 0 && end > start, 'category migration functions are present');
const context = vm.createContext({ seed, structuredClone });
vm.runInContext(`
${html.match(/const IELTS_GENERAL_SEED_IDS=[^;]+;/)[0]}
const seedById = new Map(seed.map(w => [w.id, w]));
const norm = s => String(s ?? '').normalize('NFKC').trim().toLowerCase().replace(/\\s+/g, ' ');
${executable.slice(start, end)}
globalThis.migrate = categoryMigrate;
`, context);

const cloneWordsAsPreviousRelease = () => seed.map(w => {
  const row = {...w, favorite:false, added:''};
  if (general.some(x => x.id === w.id)) {
    row.category_id = 'ielts';
    row.category_en = 'Sumber belum terverifikasi';
    row.category_idn = 'Sumber belum terverifikasi';
    row.category_source = 'seed-migration';
  }
  return row;
});
const previousState = () => ({
  version:1, seedVersion:17, categoryVersion:2,
  categories:[{id:'ielts',name:'IELTS'},{id:'personal',name:'Kosakata pribadi'}],
  defaultCategory:'personal', words:cloneWordsAsPreviousRelease(),
  reviews:{'VN-2773':{attempts:8,correct:6,streak:3,due:'2026-12-03',last:'2026-12-02'}},
  activity:{'2026-12-02':{attempts:8,correct:6,ids:['VN-2773']}}, goal:20, xp_marker:72
});

const fresh = {version:1,seedVersion:17,categoryVersion:0,categories:[],defaultCategory:'personal',words:seed.map(w=>({...w,added:'',favorite:false})),reviews:{},activity:{},goal:10};
context.migrate(fresh);
assert.equal(fresh.words.filter(w => w.category_id === 'ielts').length, 3000);
assert.equal(fresh.words.filter(w => w.category_id === 'general_vocabulary').length, 64);
assert.equal(fresh.categories.find(c => c.id === 'general_vocabulary')?.name, 'General Vocabulary');
assert.equal(fresh.categoryVersion, 3);

const existing = previousState();
const moved = existing.words.find(w => w.id === 'VN-2773');
moved.favorite = true;
const before = JSON.stringify({id:moved.id,word:moved.word,meaning_id:moved.meaning_id,cefr:moved.cefr,source:moved.source,source_status:moved.source_status,legacy:moved.category_legacy,tags:moved.category_tags,reviews:existing.reviews,activity:existing.activity,goal:existing.goal,xp:existing.xp_marker});
context.migrate(existing);
assert.equal(existing.words.filter(w => w.category_id === 'ielts').length, 3000);
assert.equal(existing.words.filter(w => w.category_id === 'general_vocabulary').length, 64);
assert.equal(moved.category_id, 'general_vocabulary');
assert.equal(JSON.stringify({id:moved.id,word:moved.word,meaning_id:moved.meaning_id,cefr:moved.cefr,source:moved.source,source_status:moved.source_status,legacy:moved.category_legacy,tags:moved.category_tags,reviews:existing.reviews,activity:existing.activity,goal:existing.goal,xp:existing.xp_marker}), before, 'only collection fields change; learning and enrichment data stays intact');
const reloaded = JSON.stringify(existing);
context.migrate(existing);
assert.equal(JSON.stringify(existing), reloaded, 'migration is idempotent on reload');

const deleted = previousState();
deleted.words = deleted.words.filter(w => w.id !== 'VN-2773');
context.migrate(deleted);
assert.equal(deleted.words.some(w => w.id === 'VN-2773'), false, 'deleted entries are not restored');
assert.equal(deleted.words.filter(w => w.category_id === 'ielts').length, 3000);
assert.equal(deleted.words.filter(w => w.category_id === 'general_vocabulary').length, 63);

const explicit = previousState();
const userChosen = explicit.words.find(w => w.id === 'VN-2773');
userChosen.category_source = 'user';
context.migrate(explicit);
assert.equal(userChosen.category_id, 'ielts', 'an explicit user category assignment wins');
assert.equal(explicit.words.filter(w => w.category_id === 'ielts').length, 3001);
assert.equal(explicit.words.filter(w => w.category_id === 'general_vocabulary').length, 63);

console.log('PASS: 3,000 IELTS + 64 retained general words; V2→V3 migration, exact counts, deletion/favorite/review/XP/tag protection, explicit category choices, and reload idempotency');
