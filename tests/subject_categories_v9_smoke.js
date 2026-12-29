const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const seed = JSON.parse(html.match(/<script id="seed" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const translationAsset = fs.readFileSync(path.join(__dirname, '../data/subject-translation-drafts-v1.js'), 'utf8');
const gameQuality = require('../game-question-quality.js');
const translationContext = vm.createContext({ window: {} });
vm.runInContext(translationAsset, translationContext);
const translationMap = translationContext.window.VocabNesiaSubjectMeanings;
const executable = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
function extract(startText, endText) {
  const start = executable.indexOf(startText);
  const end = executable.indexOf(endText, start);
  assert(start >= 0 && end > start, `extract ${startText}`);
  return executable.slice(start, end).trim();
}

const functions = [
  extract('function syncMaster(d)', 'function categoryEnsure'),
  extract('function translationPending(w)', 'function sourceLabel(w)'),
  extract('function categoryEnsure', 'function mergeSeed'),
  extract('function validBackup(d)', 'function speak'),
  extract('function pool(s)', 'function scopeOptions'),
  extract('function gamePool(', 'function gameCategoryOptions'),
  extract('function gameCategoryOptions()', 'function gameMenu'),
  extract('function challengeRank(id)', 'function dailyChallengeIds'),
  extract('function dailyChallengeIds()', 'function dailyChallengeCard'),
  extract('function statsMastery(', 'function statsForecast('),
  extract('function statsForecast(', 'function statsGroupRows('),
  extract('function statsGroupRows(', 'function statsHardWords('),
];
const context = vm.createContext({ seed, structuredClone, console, window: { VocabNesiaSubjectMeanings: translationMap, VocabNesiaGameQuality: gameQuality } });
vm.runInContext(`
${html.match(/const IELTS_GENERAL_SEED_IDS=[^;]+;/)[0]}
const MASTER_VERSION=9;
const seedById=new Map(seed.map(w=>[w.id,w]));
const norm=s=>String(s??'').normalize('NFKC').trim().toLowerCase().replace(/\\s+/g,' ');
const day=()=> '2026-11-30';
const later=n=>{const d=new Date(2026,10,30);d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const review=w=>data.reviews[w.id]||{attempts:0,correct:0,streak:0,due:'',last:''};
const isDue=w=>false;
const statsShift=(d,n)=>d;
const fmt=n=>Number(n).toLocaleString('id-ID');
const esc=s=>String(s??'').replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',\"'\":'&#39;'}[c]));
const CEFR_LEVELS={A1:'Beginner',A2:'Elementary',B1:'Intermediate',B2:'Upper Intermediate',C1:'Advanced',C2:'Proficient'};
let gameScope='all',gameCategory='all',gameCefr='all';
let data;
${functions.join('\n')}
globalThis.api={
  syncMaster,categoryMigrate,validBackup,translationPending,applySubjectTranslationDrafts,stripSubjectTranslationDrafts,
  setData:x=>{data=x},getData:()=>data,
  gamePool:(s='all',c='all',l='all')=>gamePool(s,c,l),
  categoryOptions:()=>gameCategoryOptions(),cefrOptions:()=>gameCefrOptions(),
  setGameFilters:(category,cefr)=>{gameCategory=category;gameCefr=cefr},
  dailyChallengeIds,
  mastery:words=>statsMastery(words),forecast:words=>statsForecast(words,'2026-11-30'),
  grouped:words=>statsGroupRows(w=>w.category_id,x=>x,words)
};
`, context);
const api = context.api;
const norm = s => String(s ?? '').normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
const prefixes = ['TEC','ENG','MAT','HUM','ART','SOC'];
const subject = seed.filter(w => prefixes.some(prefix => w.id.startsWith(prefix + '-')));
assert.equal(seed.length, 24064);
assert.equal(Object.keys(translationMap).length, 18000, 'static sidecar supplies 18,000 translations');
assert.equal(subject.length, 18000);
assert.equal(new Set(seed.map(w=>w.id)).size, 24064);
assert.equal(new Set(seed.map(w=>norm(w.word))).size, 24064);
for (const [id,category] of [['TEC','technology'],['ENG','engineering'],['MAT','mathematics'],['HUM','humanities'],['ART','arts'],['SOC','social_sciences']]) {
  const rows=subject.filter(w=>w.id.startsWith(id+'-'));
  assert.equal(rows.length,3000,`${category} has 3,000 seed candidates`);
  assert(rows.every(w=>w.category_id===category&&w.source_status==='subject_candidate_pending'&&!w.meaning_id&&w.definition_en&&w.source_synset_id&&w.cefr&&['A1','A2','B1','B2','C1','C2'].includes(w.cefr)&&w.cefr_method&&w.category_tags?.length&&w.part_of_speech));
}
assert(!/IELTS/i.test(html.slice(0,html.indexOf('<script id="seed"'))),'general app branding stays IELTS-free');
assert(html.includes('Kandidat · perlu ditinjau')&&html.includes('Terjemahan belum tersedia'));
assert(html.includes('candidateMatchBadge(w)')&&html.includes('CEFR ${esc(w.cefr)}'),'subject category and level details render on dictionary cards');
assert(html.includes('Open English WordNet 2025 · ')&&html.includes('CC BY 4.0'),'compact seed entries still display OEWN attribution');

const legacySeed=seed.filter(w=>w.id.startsWith('IELTS-')||w.id.startsWith('VN-')||w.id.startsWith('SCI-'));
const removed=legacySeed.find(w=>w.id.startsWith('IELTS-')).id;
const overridden={...legacySeed.find(w=>w.id.startsWith('IELTS-')&&w.id!==removed),category_id:'custom-my-course',category_en:'My Course',category_idn:'Kursus saya',favorite:true};
const words=legacySeed.filter(w=>w.id!==removed&&w.id!==overridden.id).map(w=>({...w,added:'',favorite:false,example_en:w.example_en||'',example_id:w.example_id||''}));
words.push({...overridden,added:'',example_en:overridden.example_en||'',example_id:overridden.example_id||''});
const sameAsCandidate=subject[0];
const collision={id:'U-collision',word:sameAsCandidate.word,meaning_id:'arti milik pengguna',part_of_speech:'noun',category_id:'personal',category_en:'Kosakata pribadi',category_idn:'Kosakata pribadi',usage_en:'',added:'2026-11-29',favorite:true,spelling_variants:[],example_en:'',example_id:'',personal:true};
const personal={id:'U-private',word:'my private word',meaning_id:'arti pribadi',part_of_speech:'noun',category_id:'personal',category_en:'Kosakata pribadi',category_idn:'Kosakata pribadi',usage_en:'',added:'2026-11-29',favorite:true,spelling_variants:[],example_en:'',example_id:'',personal:true};
words.push(collision,personal);
const state={version:1,seedVersion:7,categoryVersion:1,categories:[{id:'ielts',name:'IELTS'},{id:'science',name:'Sains'},{id:'technology',name:'Teknologi'},{id:'engineering',name:'Rekayasa'},{id:'mathematics',name:'Matematika'},{id:'humanities',name:'Humaniora'},{id:'arts',name:'Seni'},{id:'social_sciences',name:'Ilmu Sosial'},{id:'custom-topic',name:'Teknologi'},{id:'personal',name:'Kosakata pribadi'}],defaultCategory:'personal',words,reviews:{'U-private':{attempts:9,correct:7,streak:3,due:'2026-12-01',last:'2026-11-29'},[overridden.id]:{attempts:4,correct:3,streak:2,due:'2026-12-02',last:'2026-11-29'}},activity:{'2026-11-29':{attempts:13,correct:10,ids:['U-private',overridden.id]}},goal:20,xp_marker:128};
const preserved=JSON.stringify({private:personal,favorite:overridden.favorite,category:overridden.category_id,reviews:state.reviews,activity:state.activity,goal:state.goal,xp:state.xp_marker});
api.syncMaster(state);
api.categoryMigrate(state);
assert.equal(state.seedVersion,9);
assert.equal(state.words.length,24064,'V9 migration is additive and lets an existing same-spelling personal word win');
assert.equal(state.words.some(w=>w.id===removed),false,'removed IELTS words are not restored');
assert.equal(state.words.find(w=>w.id==='U-collision').meaning_id,'arti milik pengguna');
assert.equal(state.words.filter(w=>prefixes.some(p=>w.id.startsWith(p+'-'))).length,17999,'one seed collision is skipped without replacing the personal entry');
for(const [id,name] of Object.entries({science:'Science',technology:'Technology',engineering:'Engineering',mathematics:'Mathematics',humanities:'Humanities',arts:'Arts',social_sciences:'Social Sciences'})) assert.equal(state.categories.find(c=>c.id===id)?.name,name,`${id} uses its English collection name`);
assert.equal(state.categoryVersion,3,'category label and IELTS collection migration is recorded');
assert.equal(state.categories.find(c=>c.id==='custom-topic')?.name,'Teknologi','custom category names are not translated');
assert.equal(state.words.find(w=>w.id==='SCI-0001')?.category_idn,'Sains','Indonesian word metadata remains intact');
assert.equal(state.words.find(w=>w.id===overridden.id).category_id,"custom-my-course","a user's explicit category remains intact");
assert.equal(JSON.stringify({private:state.words.find(w=>w.id==='U-private'),favorite:state.words.find(w=>w.id===overridden.id).favorite,category:state.words.find(w=>w.id===overridden.id).category_id,reviews:state.reviews,activity:state.activity,goal:state.goal,xp:state.xp_marker}),preserved,'favorites, category choices, review history, activity, goal and XP remain intact');

const retired=state.words.find(w=>w.id==='TEC-0002');
state.words=state.words.filter(w=>w.id!==retired.id);
api.syncMaster(state);
assert(!state.words.some(w=>w.id===retired.id),'a V9 user deletion stays deleted on later reloads');

// V8 users receive only missing level metadata. Their explicit CEFR/category and learning state win.
const migrationBlank={...subject[0],cefr:'',cefr_method:'',category_id:'my-category',favorite:true};
const migrationCleared={...subject[2],category_tags:[],candidate_match:'',cefr:'',cefr_method:''};
const migrationManual={...subject[1],cefr:'B2',cefr_method:'manual:my-level',category_id:'my-category',favorite:true};
const v8={seedVersion:8,words:[migrationBlank,migrationManual,migrationCleared],reviews:{[migrationBlank.id]:{attempts:3,correct:2,streak:1}},activity:{'2026-11-29':{attempts:3,correct:2,ids:[migrationBlank.id]}},xp_marker:55};
api.syncMaster(v8);
assert.equal(v8.seedVersion,9);
assert.equal(v8.words.find(w=>w.id===migrationBlank.id).cefr,subject[0].cefr,'missing CEFR is filled for existing V8 records');
assert.equal(v8.words.find(w=>w.id===migrationManual.id).cefr,'B2','user CEFR is preserved');
assert.equal(v8.words.find(w=>w.id===migrationManual.id).category_id,'my-category','user category is preserved');
assert.equal(v8.reviews[migrationBlank.id].attempts,3);
assert.equal(v8.xp_marker,55);
assert.deepEqual(v8.words.find(w=>w.id===migrationCleared.id).category_tags,[],'explicitly cleared topic tags stay cleared');
assert.equal(v8.words.find(w=>w.id===migrationCleared.id).candidate_match,'','user metadata is not backfilled');
const deletedV8={seedVersion:8,words:[],reviews:{},activity:{}};
api.syncMaster(deletedV8);
assert(!deletedV8.words.some(w=>w.id===subject[0].id),'a candidate deleted before V9 is not restored');

const blank=state.words.find(w=>w.id==='TEC-0003');
assert(api.translationPending(blank),'stored seed state remains blank before the static overlay');
api.setData(state);
assert(!api.gamePool('all','all','all').some(w=>w.id===blank.id),'untranslated candidates are gated before the overlay');
assert(!api.dailyChallengeIds().includes(blank.id),'untranslated candidates are gated from Daily Challenge before the overlay');
api.applySubjectTranslationDrafts(state);
assert(!api.translationPending(blank),'static Indonesian definition draft makes the candidate practice-ready');
assert(api.gamePool('all','all','all').some(w=>w.id===blank.id));
assert(api.dailyChallengeIds().length>0&&api.dailyChallengeIds().every(id=>state.words.some(w=>w.id===id&&w.meaning_id)));
assert.equal(api.mastery(state.words).total,state.words.length,'mastery includes every learning-ready translated candidate');
assert(api.grouped(state.words).some(row=>row.key==='technology'),'translated candidates can appear in category mastery');
const explicitMeaning={...subject[1],meaning_id:'arti yang dipilih pengguna'};
api.applySubjectTranslationDrafts({words:[explicitMeaning]});
assert.equal(explicitMeaning.meaning_id,'arti yang dipilih pengguna','a user translation is never overwritten');
const persistedState=api.stripSubjectTranslationDrafts(structuredClone(state));
assert(persistedState.words.filter(w=>translationMap[w.id]).every(w=>w.meaning_id===''&&!w.translation_method),'static draft text is excluded from persisted records');
assert.equal(persistedState.words.find(w=>w.id==='U-private').meaning_id,'arti pribadi');
assert.equal(persistedState.words.find(w=>w.id==='U-collision').meaning_id,'arti milik pengguna');

const fresh={version:1,seedVersion:9,categoryVersion:0,categories:[],defaultCategory:'personal',words:seed.map(w=>{const x={...w,added:'',favorite:false};if(!/^subject_candidate_/.test(w.source_status||'')){x.example_en=w.example_en||'';x.example_id=w.example_id||''}return x}),reviews:{},activity:{},goal:10};
api.categoryMigrate(fresh);
api.applySubjectTranslationDrafts(fresh);
api.setData(fresh);
const categoriesUi=api.categoryOptions();
assert(categoriesUi.includes('Semua kategori (24.064 total · 24.064 siap latihan)'), 'all category counts include the static gloss overlay');
for(const name of ['Technology','Engineering','Mathematics','Humanities','Arts','Social Sciences']) assert(categoriesUi.includes(`${name} (3.000 total · 3.000 siap latihan)`),`${name} is fully ready for practice`);
assert(categoriesUi.includes('IELTS (3.000 total · 3.000 siap latihan)'));
assert(categoriesUi.includes('General Vocabulary (64 total · 64 siap latihan)'));
assert(categoriesUi.includes('Science (3.000 total · 3.000 siap latihan)'));
const levelUi=api.cefrOptions();
const levelRows=[...levelUi.matchAll(/<option value="(A1|A2|B1|B2|C1|C2)"[^>]*>.*?\((\d[\d.]*) total · (\d[\d.]*) siap latihan\)<\/option>/g)];
const numeric=s=>Number(s.replace(/\./g,''));
assert.equal(levelRows.length,6,'all six CEFR levels appear with counts');
assert.equal(levelRows.reduce((sum,row)=>sum+numeric(row[2]),0),24064,'CEFR totals cover the whole dictionary');
assert.equal(levelRows.reduce((sum,row)=>sum+numeric(row[3]),0),24064,'all CEFR-assigned words are available for practice');
api.setGameFilters('technology','all');
const categoryLevels=[...api.cefrOptions().matchAll(/<option value="(A1|A2|B1|B2|C1|C2)"[^>]*>.*?\((\d[\d.]*) total · (\d[\d.]*) siap latihan\)<\/option>/g)];
assert.equal(categoryLevels.reduce((sum,row)=>sum+numeric(row[2]),0),3000,'category selection narrows CEFR totals');
assert.equal(categoryLevels.reduce((sum,row)=>sum+numeric(row[3]),0),3000,'all Technology words are ready');
assert(api.validBackup(persistedState),'a snapshot without static glosses remains a valid backup');
const bytes=Buffer.byteLength(JSON.stringify(api.stripSubjectTranslationDrafts(structuredClone(fresh))));
assert(bytes<20*1024*1024,`default snapshot with sidecar stripped fits 20 MiB (${bytes} bytes)`);
console.log(`PASS: 24,064 unique seed entries; 18,000 static drafts; additive V9 migration; user-state/deletion/collision safety; ready game/Daily Challenge/mastery pools; all category/CEFR counts; backup validation; ${bytes} byte default snapshot`);
