const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const quality = require('../game-question-quality.js');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const seed = JSON.parse(html.match(/<script id="seed" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const executable = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
function extract(startText, endText) {
  const start = executable.indexOf(startText);
  const end = executable.indexOf(endText, start);
  assert(start >= 0 && end > start, 'extract ' + startText);
  return executable.slice(start, end).trim();
}
const functions = [
  extract('function xp(){', 'function streakDays(){'),
  extract('async function record(w,ok)', 'function dailyChallengeRecord()'),
  extract('function dailyChallengeRecord()', 'function pool(s)')
];
const context = vm.createContext({ seed, structuredClone, console, VocabNesiaGameQuality:quality });
const setup = [
  "const norm=s=>String(s??'').normalize('NFKC').trim().toLowerCase().replace(/\\\\s+/g,' ');",
  "const translationPending=w=>/^subject_candidate_(?:pending|translation_pending)$/.test(w?.source_status||'')&&!String(w?.meaning_id||'').trim();",
  "const day=(d=new Date(2026,10,28))=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');",
  "const later=n=>{let d=new Date(2026,10,28);d.setDate(d.getDate()+n);return day(d)};",
  "const dueIds=new Set();",
  "let data,session=null,storageBusy=false,storageReadOnly=false,screen='home';",
  "const isDue=w=>dueIds.has(w.id);",
  "const statsTimeBucket=()=> 'morning';",
  "const review=w=>data.reviews[w.id]||{attempts:0,correct:0,streak:0,due:day(),last:day()};",
  "const save=async()=>true,notify=()=>{},render=()=>{},prepare=()=>{};",
  "const window={scrollTo:()=>{},VocabNesiaGameQuality};",
  "function go(s){screen=s;session=null}"
].join('\n');
const apiCode = [
  "globalThis.api={",
  "setData:x=>data=x,",
  "setDueIds:x=>{dueIds.clear();x.forEach(id=>dueIds.add(id))},",
  "ids:dailyChallengeIds,start:startDailyChallenge,record,xp,progress:dailyChallengeProgress,",
  "getData:()=>data,getSession:()=>session,setSession:x=>session=x,getScreen:()=>screen",
  "};"
].join('\n');
vm.runInContext(setup + '\n' + functions.join('\n') + '\n' + apiCode, context);

const api = context.api;
(async () => {
  const due = seed.slice(0, 3).map(w => w.id);
  const data = {
    words:seed,
    reviews:{},
    activity:{
      '2026-11-27':{attempts:0,correct:0,ids:[],challenge:{ids:[due[0]],answeredIds:[],correct:0}}
    }
  };
  api.setData(data);
  api.setDueIds(due);
  const ids = Array.from(api.ids());
  assert.equal(ids.length, 5, 'daily challenge selects five words');
  assert.equal(JSON.stringify(Array.from(api.ids())), JSON.stringify(ids), 'selection is stable during a local day');
  assert(!ids.includes(due[0]), 'a recent challenge word is avoided when alternatives are available');
  assert.equal(ids.filter(id => due.includes(id)).length, 2, 'up to two due words receive priority');

  await api.start();
  let session = api.getSession();
  assert.equal(session.kind, 'daily');
  assert.equal(session.words.length, 5);
  assert.equal(api.getData().activity[apiDay()].challenge.ids.length, 5);

  await api.record(session.words[0], true);
  await api.record(session.words[1], false);
  const answered = Array.from(api.getData().activity[apiDay()].challenge.answeredIds);
  api.setSession(null);
  await api.start();
  session = api.getSession();
  assert.equal(session.words.length, 3, 'reload resumes with unanswered words');
  assert(!session.words.some(w => answered.includes(w.id)), 'answered words do not repeat after reload');

  for (const word of session.words) await api.record(word, true);
  const challenge = api.getData().activity[apiDay()].challenge;
  assert.equal(challenge.answeredIds.length, 5);
  assert.equal(challenge.correct, 4);
  assert.equal(challenge.bonusXp, 25);
  assert.equal(api.progress(challenge).complete, true);
  assert.equal(api.xp(), 67, 'base answer XP and completion bonus are both counted once');

  api.setSession(null);
  await api.start();
  assert.equal(api.getSession(), null, 'completed challenge cannot be replayed');
  assert.equal(api.getScreen(), 'challenge');
  assert.equal(api.xp(), 67, 'reopening a completed challenge does not award XP again');
  console.log('PASS: due-word selection, daily stability, recent-word avoidance, saved progress, resume, SRS/activity scoring, one-time completion bonus, and replay protection');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

function apiDay() { return '2026-11-28'; }
