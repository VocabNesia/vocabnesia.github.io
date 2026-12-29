const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const seed = JSON.parse(html.match(/<script id="seed" type="application\/json">([\s\S]*?)<\/script>/)[1]);
assert.equal(seed.length, 24064);
assert.equal(seed.filter(w => w.category_id === 'ielts').length, 3000);
const generalIds = seed.filter(w => w.category_id === 'general_vocabulary').map(w => w.id).sort();
assert.equal(generalIds.length, 64);
const executable = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
function extract(startText, endText) {
  const start = executable.indexOf(startText);
  const end = executable.indexOf(endText, start);
  assert(start >= 0 && end > start, `extract ${startText}`);
  return executable.slice(start, end).trim();
}
const constants = executable.slice(executable.indexOf('const BI_FIELDS='), executable.indexOf('\nconst BI_MAX'));
const funcs = [
  extract('function categoryEnsure', 'function mergeSeed'),
  extract('function categoryName', 'function review'),
  extract('function ixText', 'function ixTokens'),
  extract('function ixTokens', 'function ixRow'),
  extract('function ixScope', 'function ixSort'),
  extract('function ixSort', 'function ixFilter'),
  extract('function ixFilter', 'function ixMemory'),
  extract('function ixMemory', '// Query only primary keys'),
  extract('function ixPage(ids,p,size)', 'function ixHTML'),
  extract('function biKey(s)', 'function biParseDelimited'),
  extract('function biString(v)', 'function biParseDelimited'),
  extract('function biStructured(raw,kind)', 'function biParseDelimited'),
  extract('function biPos(s)', 'function biValidate'),
  extract('function biValidate(rows,map,existing,opts={})', 'function biHistory'),
  extract('function categoryValidName', 'function augmentDictionary'),
  extract('function categoryManager()', 'function augmentDictionary'),
];
const context = vm.createContext({ seed, structuredClone, console });
vm.runInContext(`
${extract('const MASTER_VERSION=', ';')};
${extract('const IELTS_GENERAL_SEED_IDS=', ';')};
const BI_MAX=10000, BI_BYTES=20*1024*1024;
const seedById=new Map(seed.map(w=>[w.id,w]));
const norm=s=>String(s??'').normalize('NFKC').trim().toLowerCase().replace(/\\s+/g,' ');
const day=()=>'2026-11-28';
const fmt=n=>Number(n).toLocaleString('id-ID');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const posNames={noun:'Nomina',verb:'Verba',other:'Lainnya'};
let data, categorySearch='',categoryPage=1,categoryMoveTarget='',categorySelected=new Set();
function header(title,desc){return '<h1>'+title+'</h1><p>'+desc+'</p>'}
function normalizeLabels(d){return d}
${constants}
${funcs.join('\n')}
globalThis.api={categoryMigrate,categorySync,categoryName,cats,catOptions,ixText,ixTokens,ixScope,ixSort,ixFilter,ixMemory,ixPage,biValidate,BI_FIELDS,categoryValidName,categoryNewId,categoryRename,categoryDeleteState,categoryManager,setData:x=>data=x};
`, context);
const api = context.api;

const base = seed.map(w => ({ ...w, added:'', favorite:false }));
const deletedId = base[24].id;
base.splice(24, 1);
const overridden = { ...base[0], category_id:'custom-my-course', category_en:'My course', category_idn:'Kursus saya', favorite:true };
base[0] = overridden;
const personal = { ...seed[10], id:'U-private', word:'private entry', meaning_id:'arti pribadi', category_id:'personal', added:'2026-11-27', favorite:true, personal:true };
const oldState = {
  version:1, seedVersion:4, categoryVersion:0, categories:[{id:'empty-keep',name:'Kategori kosong'}], defaultCategory:'custom-my-course',
  words:[...base, personal], reviews:{[personal.id]:{attempts:5,correct:4,streak:2,due:'2026-11-29',last:'2026-11-28'}},
  activity:{'2026-11-28':{attempts:5,correct:4,ids:[personal.id]}}, goal:10, xp_marker:42
};
const beforePrivate = JSON.stringify({id:personal.id,word:personal.word,meaning_id:personal.meaning_id,favorite:personal.favorite,review:oldState.reviews[personal.id],activity:oldState.activity,goal:oldState.goal});
api.categoryMigrate(oldState);
api.setData(oldState);
assert.equal(oldState.words.length, seed.length, 'migration does not restore a deleted seed word');
assert.equal(oldState.words.some(w=>w.id===deletedId), false, 'deleted seed ID remains deleted');
assert.equal(oldState.words.filter(w=>w.category_id==='ielts').length, 2998, '3,000 IELTS words minus one deletion and one personal override');
assert.deepEqual(oldState.words.filter(w=>w.category_id==='general_vocabulary').map(w=>w.id).sort(), generalIds, 'the 64 rebalanced IDs remain in General Vocabulary');
const migratedFirst = oldState.words.find(w=>w.id===seed[1].id);
assert.equal(oldState.words.filter(w=>w.category_id==='science').length, 3000, 'new seed records retain Science category');
assert.equal(migratedFirst.category_id, 'ielts');
assert.equal(migratedFirst.category_legacy.id, seed[1].category_legacy.id);
assert(migratedFirst.category_tags.includes(seed[1].category_idn));
assert.equal(migratedFirst.category_idn, seed[1].category_idn, 'the original thematic metadata remains intact');
const retainedOverride = oldState.words.find(w=>w.id===overridden.id);
assert.equal(retainedOverride.category_id, 'custom-my-course', 'a detectable personal category override remains assigned');
assert.equal(oldState.categories.find(c=>c.id==='empty-keep').name, 'Kategori kosong', 'empty categories persist');
assert.equal(oldState.defaultCategory, 'custom-my-course');
assert.equal(api.categoryRename('empty-keep','  Ruang kerja  ').name,'Ruang kerja');
assert.equal(api.categoryRename('empty-keep','IELTS').error,'Nama kategori tersebut sudah digunakan.');
const preservedBeforeDelete=JSON.stringify({word:retainedOverride.word,favorite:retainedOverride.favorite,review:oldState.reviews[retainedOverride.id]});
const deletion=api.categoryDeleteState('custom-my-course','personal');
assert.equal(deletion.count,1);
assert.equal(retainedOverride.category_id,'personal');
assert.equal(JSON.stringify({word:retainedOverride.word,favorite:retainedOverride.favorite,review:oldState.reviews[retainedOverride.id]}),preservedBeforeDelete,'deleting a category moves its words without deleting or changing practice state');
assert(oldState.categories.some(c=>c.id==='empty-keep'),'unused categories survive other category changes');
assert.equal(JSON.stringify({id:personal.id,word:personal.word,meaning_id:personal.meaning_id,favorite:personal.favorite,review:oldState.reviews[personal.id],activity:oldState.activity,goal:oldState.goal}), beforePrivate, 'favorites, review history, activity, XP inputs and goal are unchanged');
const reloaded = JSON.parse(JSON.stringify(oldState));
const categoriesBefore = JSON.stringify(reloaded.categories);
api.categoryMigrate(reloaded);
assert.equal(JSON.stringify(reloaded.categories), categoriesBefore, 'reload preserves the category registry');
assert.equal(reloaded.words.some(w=>w.id===deletedId), false, 'reload never restores deleted words');

api.setData(oldState);
const names = api.cats();
assert(names.some(([id,name])=>id==='empty-keep'&&name==='Ruang kerja'));
assert.equal(api.categoryName('ielts'), 'IELTS');
assert.match(api.categoryValidName('  IELTS  ').error, /sudah digunakan/);
assert.equal(api.categoryValidName('  Business English  ').name, 'Business English');
const newCategoryId=api.categoryNewId('Business English');
assert.equal(newCategoryId, 'custom-business-english');
oldState.categories.push({id:newCategoryId,name:'Business English'});
assert.equal(api.categoryNewId('Business English'), 'custom-business-english-2');
const managerHTML = api.categoryManager();
for (const label of ['Tambah kategori','Simpan nama','Hapus kategori','Pilih semua hasil','Pindahkan pilihan','defaultCategory']) assert(managerHTML.includes(label), `manager UI includes ${label}`);

const lex = oldState.words.find(w=>w.category_id==='ielts');
assert(api.ixText(lex).includes(lex.category_tags[0].toLowerCase()), 'thematic tags stay searchable');
const allIds = api.ixMemory(oldState,{q:'',category:'all',cefr:'all',scope:'all',mode:'prefix'});
assert.equal(allIds.length, oldState.words.length);
assert.equal(api.ixPage(allIds,1,24).keys.length, 24);
assert.equal(api.ixPage(allIds,2,24).page, 2);
assert.equal(api.ixPage(allIds,99999,24).page, Math.ceil(allIds.length/24), 'pagination clamps to the last page');

const fields = api.BI_FIELDS;
const row = fields.map(k=>k==='word'?'imported word':k==='meaning_id'?'arti impor':k==='category'?'IELTS':'');
const map = Object.fromEntries(fields.map((k,i)=>[k,i]));
const imported = api.biValidate([row],map,[],{categories:[{id:'ielts',name:'IELTS'}],defaultCategory:'personal',defaultCategoryName:'Kosakata pribadi'}).valid[0];
assert.equal(imported.category_id,'ielts','bulk import resolves a registered category');
const customRow = fields.map(k=>k==='word'?'another word':k==='meaning_id'?'arti kedua':k==='category'?'Study Plans':'');
const custom = api.biValidate([customRow],map,[],{categories:[{id:'ielts',name:'IELTS'}],defaultCategory:'personal',defaultCategoryName:'Kosakata pribadi'}).valid[0];
assert.equal(custom.category_id,'custom-study-plans','bulk import preserves a new freeform category');
console.log('PASS: seed categorization, safe reload migration, deleted-word retention, favorites/review history, category overrides, empty categories, category manager UI, search/pagination, and bulk import category mapping');
