const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const seed = JSON.parse(html.match(/<script id="seed" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const tech = seed.filter(w => w.id.startsWith('TEC-'));
const levels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const distribution = Object.fromEntries(levels.map(level => [level, tech.filter(w => w.cefr === level).length]));

assert.equal(seed.length, 24064);
assert.equal(tech.length, 3000);
assert.deepEqual(tech.map(w => w.id), Array.from({length:3000}, (_, i) => `TEC-${String(i + 1).padStart(4, '0')}`));
assert.equal(new Set(tech.map(w => w.word.normalize('NFKC').trim().toLowerCase())).size, 3000);
assert.deepEqual(distribution, {A1:44,A2:167,B1:229,B2:361,C1:2184,C2:15});
assert.equal(tech.filter(w => w.cefr_method.toLowerCase().startsWith('source:cefr-j')).length, 230);
assert.equal(tech.filter(w => w.cefr_method.toLowerCase().startsWith('source:octanove')).length, 30);
assert.equal(tech.filter(w => w.cefr_method.startsWith('estimate:OANC')).length, 363);
assert.equal(tech.filter(w => w.cefr_method.startsWith('estimate:Technology phrase components')).length, 694);
assert.equal(tech.filter(w => w.cefr_method.includes('provisional C1')).length, 1683);
assert.equal(tech.filter(w => w.cefr === 'C2' && !w.cefr_method.startsWith('source:')).length, 0);
assert(tech.every(w => w.category_id === 'technology' && w.meaning_id === '' && w.definition_en && w.cefr_method));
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

const deletedId = 'TEC-0005';
const words = seed.filter(w => w.id !== deletedId).map(w => ({...w, favorite:false, added:'2026-11-20'}));
const auto = words.find(w => w.id === 'TEC-0002');
auto.cefr = 'C2';
auto.cefr_method = 'estimate:field vocabulary';
auto.lexical_status = {...auto.lexical_status, cefr:'estimate:field vocabulary'};
auto.favorite = true;
auto.meaning_id = 'arti tersimpan pengguna';
const manual = words.find(w => w.id === 'TEC-0001');
manual.cefr = 'C1';
manual.cefr_method = 'manual:edited';
manual.lexical_status = {...manual.lexical_status, cefr:'estimate:field vocabulary'};
const moved = words.find(w => w.id === 'TEC-0003');
moved.category_id = 'personal';
moved.cefr = 'C2';
moved.cefr_method = 'estimate:field vocabulary';
const cleared = words.find(w => w.id === 'TEC-0004');
cleared.cefr = '';
cleared.cefr_method = '';

const state = {
  seedVersion:11,
  words,
  reviews:{'TEC-0002':{attempts:8,correct:6,streak:3,due:'2026-12-02'}},
  activity:{'2026-11-30':{attempts:8,correct:6,ids:['TEC-0002']}},
  xp_marker:83,
  goal:20,
  history:[{type:'import',at:'2026-11-30'}]
};
const learningBefore = JSON.stringify({favorite:auto.favorite,meaning:auto.meaning_id,review:state.reviews,activity:state.activity,xp:state.xp_marker,goal:state.goal,history:state.history});
context.sync(state);
assert.equal(state.seedVersion,17);
assert.equal(state.words.length,24063);
assert.equal(state.words.some(w => w.id === deletedId),false,'a deleted Technology word is not restored');
assert.equal(auto.cefr,seed.find(w => w.id === auto.id).cefr);
assert.equal(auto.cefr_method,seed.find(w => w.id === auto.id).cefr_method);
assert.equal(auto.lexical_status.cefr,auto.cefr_method);
assert.equal(manual.cefr,'C1','a manual level remains unchanged');
assert.equal(manual.cefr_method,'manual:edited');
assert.equal(manual.lexical_status.cefr,'manual:edited','a stale automatic status follows the manual method');
assert.equal(moved.category_id,'personal');
assert.equal(moved.cefr,'C2','an explicitly moved category is left alone');
assert.equal(moved.cefr_method,'estimate:field vocabulary');
assert.equal(cleared.cefr,'','an intentionally blank level is preserved');
assert.equal(cleared.cefr_method,'');
assert.equal(JSON.stringify({favorite:auto.favorite,meaning:auto.meaning_id,review:state.reviews,activity:state.activity,xp:state.xp_marker,goal:state.goal,history:state.history}),learningBefore,'learning data and user content survive the migration');

context.sync(state);
assert.equal(state.words.length,24063,'reloading does not duplicate or restore words');
assert.equal(auto.cefr,seed.find(w => w.id === auto.id).cefr);

console.log('PASS: 3,000 Technology CEFR labels, evidence tiers, conservative C2, V11→V14 migration, deleted-word safety, manual/category overrides, and learning-state preservation');
