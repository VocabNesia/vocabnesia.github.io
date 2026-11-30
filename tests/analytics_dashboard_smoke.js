const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const executable = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
function extract(startText, endText) {
  const start = executable.indexOf(startText);
  const end = executable.indexOf(endText, start);
  assert(start >= 0 && end > start, 'extract ' + startText);
  return executable.slice(start, end).trim();
}
const context = vm.createContext({ console, structuredClone });
vm.runInContext(`
const statsRange='7d';
const translationPending=w=>/^subject_candidate_(?:pending|translation_pending)$/.test(w?.source_status||'')&&!String(w?.meaning_id||'').trim();
const today='2026-11-28';
const day=d=>{if(!d)return today;return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const norm=s=>String(s??'').normalize('NFKC').trim().toLowerCase();
const fmt=n=>Number(n).toLocaleString('id-ID');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const posNames={noun:'Nomina',verb:'Verba',adjective:'Adjektiva',other:'Lainnya'};
let data={words:[],reviews:{},activity:{},goal:10},session=null,storageBusy=false,storageReadOnly=false,screen='progress',gameScope='all';
const review=w=>data.reviews[w.id]||{attempts:0,correct:0,streak:0,due:'',last:''};
const categoryName=id=>id==='biz'?'Bisnis':id||'Tanpa kategori';
const pool=()=>[];
const later=n=>{const [y,m,d]=today.split('-').map(Number);return day(new Date(y,m-1,d+n,12))};
const header=(a,b)=>'<h1>'+a+'</h1><p>'+b+'</p>';
const rewards=()=>'<div class="rewards">rewards</div>',badgePanel=()=>'<div class="badges">badges</div>';
const xp=()=>0,badges=()=>[];
const stat=()=>'',ico=()=>'',mini=()=>'',window={scrollTo(){}};
const notify=()=>{},render=()=>{},prepare=()=>{},save=async()=>true;
${extract('function statsHasStudy', 'function streakDays(){')}
${extract('function statsStreaks', 'function badges(){')}
${extract('function statsTimeBucket(hour=', 'function studyPulse(){')}
${extract('function statsRangeRows', 'function progress(){')}
${extract('function progress(){', 'function settings(){')}
${extract('function rewards(){', 'function badgePanel(){').replace('function rewards(){','function rewardsUI(){')}
${extract('async function record(w,ok)', 'function dailyChallengeRecord()')}
globalThis.api={
 setData:x=>{data=x},getData:()=>data,setRange:x=>{statsRange=x},
 rangeRows:statsRangeRows,accuracy:statsAccuracy,weekMs:statsWeekMs,formatTime:statsFormatTime,
 mastery:statsMastery,forecast:statsForecast,groups:statsGroupRows,hard:statsHardWords,
 buckets:statsTimeBuckets,streaks:statsStreaks,timeBucket:statsTimeBucket,render:progress,record,
 levelInfo:userLevelInfo,homeRewards:rewardsUI
};
`, context);
const api=context.api;
const words=[
  {id:'new',word:'new',meaning_id:'baru',category_id:'biz',part_of_speech:'noun'},
  {id:'known',word:'known',meaning_id:'kenal',category_id:'biz',part_of_speech:'verb'},
  {id:'familiar',word:'familiar',meaning_id:'akrab',category_id:'ielts',part_of_speech:'adjective'},
  {id:'advanced',word:'advanced',meaning_id:'mahir',category_id:'ielts',part_of_speech:'noun'},
  {id:'mastered',word:'mastered',meaning_id:'kuasai',category_id:'biz',part_of_speech:'verb'},
];
const reviews={
  known:{attempts:3,correct:1,streak:0,due:'2026-11-29'},
  familiar:{attempts:2,correct:1,streak:1,due:'2026-12-01'},
  advanced:{attempts:3,correct:3,streak:2,due:'2026-12-05'},
  mastered:{attempts:4,correct:4,streak:3,due:'2026-12-12'},
};
const activity={
  '2026-11-16':{attempts:2,correct:1,ids:['x']},
  '2026-11-17':{attempts:2,correct:1,ids:['x'],studyMs:120000},
  '2026-11-22':{attempts:2,correct:1,ids:['x'],timeBuckets:{morning:{attempts:4,correct:3}}},
  '2026-11-24':{attempts:2,correct:2,ids:['y'],studyMs:150000,timeBuckets:{morning:{attempts:2,correct:2}}},
  '2026-11-25':{attempts:1,correct:1,ids:['z']},
  '2026-11-26':{attempts:1,correct:1,ids:['z']},
  '2026-11-27':{attempts:1,correct:1,ids:['z'],studyMs:60000},
  '2026-11-28':{attempts:1,correct:0,ids:['z'],studyMs:90000},
};
api.setData({words,reviews,activity,goal:10});

assert.equal(api.rangeRows('7d').length,6,'7-day view includes today and six prior days');
assert.equal(api.accuracy('7d').attempts,8);
assert.equal(api.accuracy('7d').percent,75);
assert.equal(api.accuracy('7d').delta,25,'accuracy change is compared in percentage points with the preceding equal period');
assert.equal(api.accuracy('30d').attempts,12);
assert.equal(api.accuracy('all').attempts,12);
assert.equal(api.accuracy('all').delta,null,'all-time view has no misleading period delta');
assert.equal(api.weekMs(0),300000,'current calendar week study time is summed');
assert.equal(api.weekMs(1),120000,'prior calendar week study time is separate');
assert.equal(api.formatTime(300000),'5 menit');
const mastery=api.mastery();
assert.deepEqual(JSON.parse(JSON.stringify(mastery.items.map(x=>x.count))),[1,1,1,1,1]);
assert.equal(mastery.mastered,1);
assert.equal(mastery.inProgress,3);
assert.equal(mastery.newCount,1);
const levelCases=[[0,'Beginner','0–49',50,'Elementary'],[49,'Beginner','0–49',1,'Elementary'],[50,'Elementary','50–199',150,'Intermediate'],[199,'Elementary','50–199',1,'Intermediate'],[200,'Intermediate','200–499',300,'Upper-Intermediate'],[499,'Intermediate','200–499',1,'Upper-Intermediate'],[500,'Upper-Intermediate','500–999',500,'Advanced'],[999,'Upper-Intermediate','500–999',1,'Advanced'],[1000,'Advanced','1.000–1.999',1000,'Proficient'],[1999,'Advanced','1.000–1.999',1,'Proficient'],[2000,'Proficient','2.000+',0,'']];
for(const [count,name,range,remaining,next] of levelCases){const level=api.levelInfo(count);assert.equal(level.name,name,`${count} mastered words maps to ${name}`);assert.equal(level.range,range);assert.equal(level.remaining,remaining);assert.equal(level.nextName,next)}
const homeRewards=api.homeRewards();assert(homeRewards.includes('LEVEL KOSAKATA')&&homeRewards.includes('Beginner'),'home shows the mastery-based vocabulary level');
assert.equal(api.forecast().filter(x=>x.count).length,3);
assert.equal(api.forecast()[0].count,1,'tomorrow review forecast includes due records');
assert.equal(api.forecast()[2].count,1,'third-day forecast includes due records');
assert.equal(api.forecast()[6].count,1,'seventh-day forecast includes due records');
const streak=api.streaks();
assert.equal(streak.current,5,'current streak counts consecutive activity through today');
assert.equal(streak.longest,5,'longest streak uses stored local history');
assert.equal(api.groups(w=>w.category_id,key=>key).find(x=>x.key==='biz').total,3);
assert.equal(api.groups(w=>w.part_of_speech,key=>key).find(x=>x.key==='verb').mastered,1);
assert.equal(api.hard()[0].w.id,'known','most-missed words rank by lifetime incorrect answers');
assert.equal(api.buckets('7d').find(x=>x.key==='morning').attempts,6);
assert.equal(api.buckets('7d').find(x=>x.key==='morning').percent,83);
for(const [hour,key] of [[5,'morning'],[11,'morning'],[12,'afternoon'],[16,'afternoon'],[17,'evening'],[20,'evening'],[21,'night'],[4,'night']])assert.equal(api.timeBucket(hour),key);
const dashboard=api.render();
for(const label of ['7 Hari','30 Hari','Semua Waktu','Kosakata dikuasai','Level pengguna','Beginner','0–49 kata','Kebiasaan belajar','Jadwal review tujuh hari ke depan','Latih'])assert(dashboard.includes(label),`dashboard includes ${label}`);
assert(dashboard.includes('<details')&&dashboard.includes('data-stats-range="7d"'),'dashboard uses expandable detail sections and time filters');
const recordData={words,reviews:{},activity:{},goal:10};api.setData(recordData);
(async()=>{
  await api.record(words[0],true);
  assert.equal(recordData.activity['2026-11-28'].attempts,1);
  assert.equal(recordData.activity['2026-11-28'].timeBuckets[api.timeBucket()].correct,1,'new answer records a coarse local time-of-day bucket');
  console.log('PASS: dashboard metrics and UI, mastery-level thresholds 0/49/50/199/200/499/500/999/1000/1999/2000, and user level on home/dashboard');
})().catch(error=>{console.error(error);process.exitCode=1});
