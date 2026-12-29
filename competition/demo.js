// DEMO ONLY. Local simulation is intentionally untrusted and has no Supabase client.
import {LEVELS,DAY,ZONE,THRESHOLDS,LEAGUES,atLocal,localTime,weekAt,username,league,
  gift,questionPoints,compare,accuracy,shuffled} from './engine.js';

export const DEMO_KEY = 'vocabnesia-competition-demo-v1';
const ME = 'player';
const iso = t => new Date(t).toISOString();
const number = (v,min,max) => {
  if (!Number.isInteger(+v) || +v<min || +v>max) throw Error('Angka di luar batas '+min+'–'+max+'.');
  return +v;
};
const id = () => globalThis.crypto.randomUUID?.() ??
  Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join('');
const isAll = value => !value || value==='all';
const normalized = x => String(x||'').normalize('NFKC').trim().toLowerCase();
const NAMES = ['Nara','Ravi','Keiko','Alya','Bima','Leo','Sofia','Rizki','Indra','Zahra','Mia','Kim','Fajar',
  'Anya','Diego','Naomi','Leila','Owen','Wulan','Yusuf','Yuna','Arga','Hana','Dion','Putri','Noah'];
const CATEGORIES = ['IELTS','Science','Technology','Engineering','Mathematics','Humanities','Arts','Social Sciences'];
const LABELS = ['Peringkat 1','Peringkat 2','Peringkat 3','10% teratas','25% teratas','Peserta'];
const DEFAULT_PRIZES = [1,2,3,4,11,26].map((pos,i)=>({label:LABELS[i],gems:0,...gift(pos,100)}));
const LOCKED = new Set(['FINALIZED','REWARDS_AVAILABLE','ARCHIVED','CANCELLED']);
const PLAYABLE = ['REGISTRATION_OPEN','LIVE'];
const playerLevel = n=> ['Beginner','Elementary','Intermediate','Upper-Intermediate','Advanced','Proficient']
  [[50,200,500,1000,2000].filter(min=>n>=min).length];
const own = (s,season)=>s.rounds.filter(r=>r.owner===ME && (!season || r.season===season));
const valid = r=>!r.review && !r.disqualified;
const current = s=>s.seasons[0];

function seasonAt(now,zone=ZONE) {
  const w=weekAt(now,zone);
  return {id:w.id,zone,registrationAt:iso(w.registration),start:iso(w.start),end:iso(w.end),
    status:'UPCOMING',joined:false,registered:0,participants:0,attempts:0,limit:5,count:20,
    seconds:10,mode:'best',category:'all',level:'all',minSessions:3,minWords:30,base:100,bonus:50,
    leagues:[...THRESHOLDS],prizes:structuredClone(DEFAULT_PRIZES),expiryDays:30,division:'Open',
    dq:[],seeded:false,revision:0};
}
function note(s,key,text,t) {
  if (!s.prefs.enabled || s.notifications.some(n=>n.id===key)) return;
  s.notifications.unshift({id:key,text,date:iso(t),read:false});
  s.notifications.length=Math.min(s.notifications.length,150);
}
function log(s,action,reason,t) {
  s.logs.unshift({action,reason,date:iso(t)});
  s.logs.length=Math.min(s.logs.length,200);
}
function seedRound(s,p,i,t,season=null,ordinal=0){
  const total=season?.count||5;
  const k=(i*17+ordinal*19+Math.floor(t/DAY))%29;
  const correct=Math.floor(total*(0.54+0.45*k/28));
  const ms=Math.round(total*(season?.seconds||10)*1000*(0.31+0.51*(28-k)/28));
  const category=season && !isAll(season.category)?season.category:CATEGORIES[(i+ordinal)%CATEGORIES.length];
  const level=season && !isAll(season.level)?season.level:LEVELS[(i+ordinal)%6];
  let score=0;
  for(let j=0;j<correct;j++) score+=questionPoints(true,season&&isAll(season.level)?LEVELS[j%6]:level,j+1,
    Math.round(ms/total),(season?.seconds||10)*1000,season?.base,season?.bonus);
  return {owner:p.id,id:p.id+'-'+t+'-'+ordinal,season:season?.id||null,at:t,
    total,correct,score,ms,category,level,streak:0,bestStreak:correct,version:'v1'};
}
function seedOpponents(s,season,t) {
  if(season.seeded || season.status==='CANCELLED')return;
  const start=Date.parse(season.start);
  if(t-start<12000)return;
  const participants=s.players.slice(1,19);
  const submitted=new Set(s.rounds.filter(r=>r.season===season.id).map(r=>r.owner));
  participants.forEach((p,i)=>{
    if(submitted.has(p.id)||season.dq.includes(p.id))return;
    const r=seedRound(s,p,i,start+130000+i*40000,season,s.seasons.indexOf(season));
    r.at=Math.max(start+r.ms,r.at);
    if(r.at<=t && r.at<Date.parse(season.end)){
      submitted.add(p.id);s.rounds.push(r);
    }
  });
  season.seeded=participants.every(p=>submitted.has(p.id));
}
function sample(now){
  const w=weekAt(now);
  const t=w.registration+10*3600000;
  const s={offset:t-now,notifications:[],prefs:{enabled:true},logs:[],ledger:[],flags:[],active:null,
    rewards:[],seasons:[],rounds:[],hall:[],unlocked:[],progress:{},maxRise:0,
    players:[{id:ME,name:'Kamu',avatar:'KA',mastered:24,lp:1680,xp:840,coins:0,gems:0,highestLeague:'Silver'},
      ...NAMES.map((name,i)=>({id:'sim-'+i,name,avatar:name.slice(0,2).toUpperCase(),
        mastered:110+(i*173)%2300,lp:950+(i*2347)%31000,xp:340+(i*3521)%18000}))],
    friends:NAMES.slice(0,6).map((name,i)=>({name,id:'sim-'+i,status:i===5?'incoming':'accepted'})),
    groups:[{id:'team1',name:'Word Explorers',kind:'team',code:'VOCAB01',members:[ME,'sim-1','sim-6','sim-9','sim-11']},
      {id:'class1',name:'English Club',kind:'class',code:'CLASS01',members:[ME,...NAMES.slice(0,10).map((_,i)=>'sim-'+i)]}],
    lastRival:t,lastResult:null,events:0};
  for(let j=4;j>=1;j--){
    const prior=seasonAt(weekAt(t,ZONE,-j).registration);
    prior.status='LIVE';prior.joined=true;prior.attempts=1;
    s.seasons.unshift(prior);
    seedOpponents(s,prior,Date.parse(prior.end)-1);
    const mine=seedRound(s,s.players[0],j,Date.parse(prior.start)+1800000,prior,j*4);
    s.rounds.push(mine);
    const end=Date.parse(prior.end);
    prior.status='UNDER_REVIEW';finalize(s,prior,end);distribute(s,prior,end);
    if(j>1){claim(s,'all',end+60000);prior.status='ARCHIVED';}
  }
  s.seasons.unshift(seasonAt(t));
  s.players.forEach((p,i)=>{
    const n=i===0?3:4+i%5;
    for(let j=0;j<n;j++)s.rounds.push(seedRound(s,p,i,t-((j+1)*3300000+i*7500),null,j));
  });
  s.rounds.sort((a,b)=>a.at-b.at);
  s.notifications=s.notifications.filter(n=>n.id.includes(s.seasons[1].id));
  milestones(s,t,false);
  return s;
}
function select(s,period,season,now,cut=false) {
  const from=localTime(now,current(s).zone);
  const week=weekAt(now,current(s).zone);
  const selector=period==='previous'?s.seasons.find(x=>x.id!==current(s).id && ['FINALIZED','ARCHIVED','REWARDS_AVAILABLE'].includes(x.status)):
    s.seasons.find(x=>x.id===season)||current(s);
  const start=period==='week'?week.published:
    period==='day'?atLocal(Math.floor(from/DAY)*DAY,current(s).zone):
    period==='month'?atLocal(Date.UTC(new Date(from).getUTCFullYear(),new Date(from).getUTCMonth(),1),current(s).zone):0;
  const tournament=period==='tournament'||period==='previous';
  let rounds=(cut?s.rounds.slice(0,-1):s.rounds).filter(r=>valid(r) && r.at>=start && r.at<=now &&
    (!tournament || selector && r.season===selector.id));
  if (tournament || period==='session') {
    const picked=new Map();
    for(const r of rounds) {
      const a=picked.get(r.owner)||[];
      a.push(r);
      a.sort(tournament?compare:(x,y)=>y.at-x.at||compare(x,y));
      a.length=Math.min(a.length,tournament&&selector?.mode==='three'?3:1);
      picked.set(r.owner,a);
    }
    rounds=[...picked.values()].flat();
  }
  return rounds;
}
function rows(s,q,now,cut=false) {
  const members=q.scope==='friends'?[ME,...s.friends.filter(f=>f.status==='accepted').map(f=>f.id)]:
    ['team','class'].includes(q.scope)?s.groups.find(g=>g.kind===q.scope && (isAll(q.group)||g.id===q.group) && g.members.includes(ME))?.members||[]:null;
  const players=new Map(s.players.map(p=>[p.id,p]));
  const byPlayer=new Map();
  const filtered=!isAll(q.category)||!isAll(q.level);
  for(const r of select(s,q.period,q.season,now,cut)){
    if(members && !members.includes(r.owner))continue;
    const p=players.get(r.owner);
    for(const part of filtered&&r.parts?r.parts:[r]){
      if(!isAll(q.category)&&part.category!==q.category || !isAll(q.level)&&part.level!==q.level)continue;
      const z=byPlayer.get(r.owner)||{id:p.id,name:p.name,avatar:p.avatar,score:0,total:0,correct:0,ms:0,at:0,
        mastered:p.mastered,bestStreak:0,level:playerLevel(p.mastered),xp:p.xp,league:league(p.lp,current(s).leagues),
        frame:p.id===ME?s.rewards.find(r=>r.claimedAt&&r.frame)?.frame||null:null,
        badges:p.id===ME?[...new Set([...s.unlocked,...s.rewards.filter(a=>a.claimedAt&&a.badge).map(a=>a.badge)])]:
          ['First Competition',...(p.mastered>=100?['Word Collector']:[])]};
      z.total+=part.total;z.correct+=part.correct;z.ms+=part.ms;z.score+=part.score;
      z.bestStreak=Math.max(z.bestStreak,part.bestStreak||0);
      if(r.at>=z.at){z.at=r.at;z.streak=part.streak||0;}
      byPlayer.set(p.id,z);
    }
  }
  return [...byPlayer.values()].sort(compare).map((z,j,list)=>({...z,rank:j+1,
    gap:j?list[j-1].score-z.score:0,achievedAt:iso(z.at),avgMs:Math.round(z.ms/z.total),accuracy:accuracy(z.correct,z.total)}));
}
function board(s,q,t){
  const prev = new Map(rows(s,q,t,true).map(r=>[r.id,r.rank]));
  const data=rows(s,q,t).map(r=>({...r,previous:prev.get(r.id)??null}));
  const candidates=data.filter(r=>normalized(r.name).includes(normalized(q.search)));
  const n=number(q.size||20,1,100), first=(number(q.page||1,1,100000)-1)*n;
  return {rows:candidates.slice(first,first+n),self:data.find(r=>r.id===ME)||null,total:candidates.length,now:iso(t)};
}
function hall(s,q){
  const zone=current(s).zone;
  const list=s.hall.filter(r=>{
    const date=new Date(localTime(Date.parse(r.date)-1,zone));
    return (isAll(q.year)|| +q.year===date.getUTCFullYear()) && (isAll(q.month)|| +q.month===date.getUTCMonth()+1) &&
      (isAll(q.season)||r.season===q.season) && (isAll(q.category)||r.category===q.category) &&
      (isAll(q.division)||normalized(r.division)===normalized(q.division));
  });
  return {rows:list};
}

function summary(s,now){
  const a=current(s),player=s.players[0];
  const mine=own(s).filter(valid);
  const history=s.hall.filter(h=>h.id===ME);
  const global=rows(s,{},now).find(r=>r.id===ME);
  const weekly=rows(s,{period:'week'},now).find(r=>r.id===ME);
  const currentRank=rows(s,{period:'tournament'},now).find(r=>r.id===ME);
  const sessions=mine.filter(r=>!r.season).length;
  const matches=mine.filter(r=>r.season);
  const wins=history.filter(h=>h.rank===1).length;
  const level=league(player.lp,a.leagues);
  const played=mine.reduce((n,r)=>n+r.total,0);
  const right=mine.reduce((n,r)=>n+r.correct,0);
  const xp=player.xp;
  return {...player,active:!a.dq.includes(ME),eligible:!a.dq.includes(ME)&&Boolean(player.name)&&
    (sessions>=a.minSessions||player.mastered>=a.minWords),sessions,rank:global?.rank||null,
    weeklyRank:weekly?.rank||null,tournamentRank:currentRank?.rank||null,league:level,
    highestLeague:LEAGUES[Math.max(LEAGUES.indexOf(player.highestLeague),LEAGUES.indexOf(level))],
    score:currentRank?.score||0,best:Math.max(0,...matches.map(r=>r.score)),gap:(currentRank||global)?.gap||0,
    tournaments:new Set(matches.map(r=>r.season)).size,wins,podium:history.filter(h=>h.rank<=3).length,
    total:played,correct:right,accuracy:accuracy(right,played),streak:Math.max(0,...mine.map(r=>r.bestStreak)),
    avgMs:played?Math.round(mine.reduce((n,r)=>n+r.ms,0)/played):0,xp,
    frame:s.rewards.find(r=>r.claimedAt&&r.frame)?.frame||null};
}
function milestones(s,t,notify=true) {
  const wins=s.hall.filter(h=>h.id===ME&&h.rank===1).length, mine=own(s).filter(valid);
  const played=mine.filter(r=>r.season),tourneys=new Set(played.map(r=>r.season)).size;
  const days=[...new Set(mine.map(r=>Math.floor(localTime(r.at,current(s).zone)/DAY)))].sort((a,b)=>a-b);
  let streak=0,record=0;
  days.forEach((d,i)=>{streak=d===days[i-1]+1?streak+1:1;record=Math.max(record,streak);});
  const p=s.players[0],thresholds=current(s).leagues;
  const currentRank=rows(s,{period:'tournament'},t).find(r=>r.id===ME)?.rank;
  const finished=s.hall.filter(r=>r.id===ME);
  const target=[
    ['First Competition',tourneys,1],['First Victory',wins,1],['Weekend Warrior',tourneys,5],
    ['Consistent Learner',record,7],['Word Collector',p.mastered,100],['Vocabulary Expert',p.mastered,1000],
    ['Perfect Accuracy',Number(played.some(r=>r.correct===r.total)),1],
    ['Combo Master',Math.max(0,...played.map(r=>r.bestStreak)),20],
    ['Speed Demon',Number(played.some(r=>r.ms/r.total<4000&&r.correct/r.total>=0.8)),1],
    ['Champion x5',wins,5],['Champion x10',wins,10],['Grandmaster',p.lp,thresholds[6]],['Legend',p.lp,thresholds[7]],
    ['Comeback Hero',s.maxRise,10],['Top 10 Club',Number(currentRank<=10 || finished.some(h=>h.rank<=10)),1],
    ['Hall of Famer',wins,1]
  ];
  return target.map(([name,value,target])=>{
    if(value>=target&&!s.unlocked.includes(name)){
      s.unlocked.push(name);
      if(notify)note(s,'badge-'+name,'Pencapaian baru · '+name,t);
    }
    return {name,value,target,unlocked:s.unlocked.includes(name)};
  });
}
function state(s,t) {
  const a=current(s);
  const achievements=milestones(s,t);
  return {now:iso(t),me:summary(s,t),season:a,active:s.active?present(s.active,t):null,
    rewards:s.rewards,notifications:s.notifications,achievements,history:s.hall.filter(r=>r.id===ME),
    groups:s.groups.filter(g=>g.members.includes(ME)).map(({members,...g})=>g),
    friends:s.friends,admin:true,prefs:s.prefs};
}
function finalize(s,a,t) {
  if (LOCKED.has(a.status))return;
  if(!['ENDED','UNDER_REVIEW'].includes(a.status)||t<Date.parse(a.end))throw Error('Periode turnamen belum berakhir.');
  if(s.flags.some(f=>f.season===a.id&&!f.resolved)) throw Error('Tinjau catatan fair play terlebih dahulu.');
  const list=rows(s,{period:'tournament',season:a.id},t);
  const result=list.map(r=>({...r,season:a.id,date:a.end,category:a.category,division:a.division,revision:a.revision+1}));
  s.hall.unshift(...result);
  a.revision++;a.status='FINALIZED';
  log(s,'finalize',a.id+' · '+list.length+' peserta sah',t);
  if(list.length)note(s,'champ-'+a.id,'Juara '+a.id+' · '+list[0].name,t);
  const ownRank=list.find(r=>r.id===ME);
  if(ownRank)note(s,'finish-'+a.id,'Hasil '+a.id+' telah disahkan. Peringkat Anda #'+ownRank.rank+'.',t);
}
function distribute(s,a,t) {
  if(['REWARDS_AVAILABLE','ARCHIVED'].includes(a.status))return;
  if(a.status!=='FINALIZED')throw Error('Hasil belum disahkan.');
  const table=s.hall.filter(h=>h.season===a.id);
  const result=table.find(r=>r.id===ME);
  if(result && !s.rewards.some(r=>r.season===a.id)){
    const n=result.rank;
    const index=n<=3?n-1:n<=Math.ceil(table.length/10)?3:n<=Math.ceil(table.length/4)?4:5;
    const prize=a.prizes[index];
    s.rewards.unshift({...prize,id:'reward-'+a.id,season:a.id,claimedAt:null,expiresAt:a.expiryDays?iso(t+a.expiryDays*DAY):null});
    note(s,'claim-'+a.id,'Hadiah '+a.id+' tersedia · '+prize.label,t);
  }
  a.status='REWARDS_AVAILABLE';log(s,'distribute',a.id,t);
}
function claim(s,rewardId,t){
  const targets=s.rewards.filter(r=>rewardId==='all'||r.id===rewardId);
  if(!targets.length)throw Error('Hadiah tidak ditemukan.');
  let count=0;
  for(const r of targets){
    if(r.claimedAt||s.ledger.some(row=>row.id===r.id))continue;
    if(r.expiresAt && t>=Date.parse(r.expiresAt)){
      if(rewardId!=='all')throw Error('Hadiah sudah kedaluwarsa.');
      continue;
    }
    r.claimedAt=iso(t);count++;
    for(const wallet of ['coins','gems','xp'])s.players[0][wallet]+=r[wallet]||0;
    s.ledger.push({id:r.id,date:iso(t),coins:r.coins,xp:r.xp,gems:r.gems});
    log(s,'claim',r.id,t);
  }
  return {ok:true,count};
}
function tick(s,t,auto=true) {
  const a=current(s);
  const start=Date.parse(a.start),end=Date.parse(a.end),open=Date.parse(a.registrationAt);
  const previous=a.status;
  if(!LOCKED.has(a.status)){
    if(t>=open && a.status==='UPCOMING')a.status='REGISTRATION_OPEN';
    if(t>=start && a.status==='REGISTRATION_OPEN')a.status='LIVE';
    if(a.status==='LIVE')seedOpponents(s,a,t);
    if(t>=end && a.status==='LIVE')a.status='ENDED';
    if(auto && a.status==='ENDED')a.status='UNDER_REVIEW';
  }
  if(previous!==a.status)log(s,a.status,a.id,t);
  const status=a.status;
  if(status==='REGISTRATION_OPEN'){
    note(s,'reg-'+a.id,'Pendaftaran '+a.id+' sudah dibuka.',t);
    if(t>=start-3600000)note(s,'soon-'+a.id,'Turnamen dimulai kurang dari satu jam lagi.',t);
  }
  if(status==='LIVE'){
    note(s,'live-'+a.id,'Weekend Vocabulary Tournament sedang berlangsung.',t);
    if(end-t<3600000)note(s,'ending-'+a.id,'Turnamen akan ditutup dalam satu jam.',t);
  }
  if(s.active){
    if(!s.active.practice && status!=='LIVE'){
      log(s,'expired','Melewati batas turnamen '+a.id,t);s.active=null;
    }else if(t>=s.active.roundEnd)settle(s,s.active,t);
  }
  if(t-s.lastRival>=60000 && !s.active && PLAYABLE.includes(status)){
    const before=rows(s,{},t).find(r=>r.id===ME)?.rank;
    const p=s.players[1+(s.events++%NAMES.length)];
    s.rounds.push(seedRound(s,p,s.events,t,null,s.events));s.lastRival=t;
    const after=rows(s,{},t).find(r=>r.id===ME)?.rank;
    if(after>before)note(s,'rival-'+s.events,'Posisi global Anda turun ke #'+after+'.',t);
  }
  a.registered=a.status==='UPCOMING'?0:18+Number(a.joined);
  a.participants=new Set(s.rounds.filter(r=>r.season===a.id&&valid(r)).map(r=>r.owner)).size;
  if(auto && a.status==='UNDER_REVIEW' && !s.flags.some(f=>f.season===a.id&&!f.resolved))finalize(s,a,t);
  if(auto && a.status==='FINALIZED')distribute(s,a,t);
  for(const reward of s.rewards){
    const until=Date.parse(reward.expiresAt)-t;
    if(!reward.claimedAt && until>0 && until<=DAY)note(s,'expiry-'+reward.id,'Klaim hadiah '+reward.season+' sebelum kedaluwarsa.',t);
  }
  for(const old of s.seasons.slice(1)){
    if(old.status==='REWARDS_AVAILABLE' && t>=Date.parse(old.end)+Math.max(old.expiryDays,7)*DAY)old.status='ARCHIVED';
  }
  if(auto && t>=end && ['REWARDS_AVAILABLE','ARCHIVED','CANCELLED'].includes(a.status)){
    const next=seasonAt(t,a.zone);
    if(next.id!==a.id&&!s.seasons.some(x=>x.id===next.id)){
      s.seasons.unshift(next);s.hold=false;log(s,'publish',next.id,t);tick(s,t);
    }
  }
}
function simulate(s,status,t) {
  const a=current(s);
  if(s.active)throw Error('Selesaikan ronde terlebih dahulu.');
  const move=instant=>{s.offset+=instant-t;t=instant;};
  if(status==='CANCELLED' && !LOCKED.has(a.status)){cancel(s,a,'Simulasi dihentikan',t);return;}
  if(status==='UPCOMING'){
    if(!LOCKED.has(a.status)){
      move(Date.parse(a.end));tick(s,t,false);finalize(s,a,t);
    }
    if(a.status==='FINALIZED')distribute(s,a,t);
    move(weekAt(Date.parse(a.end),a.zone).published+1000);
    if(weekAt(t,a.zone).id===a.id)move(weekAt(t,a.zone,1).published+1000);
    const next=seasonAt(t,a.zone);
    if(s.seasons.some(x=>x.id===next.id))throw Error('Pekan ini sudah dipublikasikan.');
    s.seasons.unshift(next);s.hold=false;log(s,'publish',next.id,t);return;
  }
  const order=['UPCOMING','REGISTRATION_OPEN','LIVE','ENDED','UNDER_REVIEW','FINALIZED','REWARDS_AVAILABLE','ARCHIVED'];
  if(status===a.status)return;
  if(!order.includes(status)||!order.includes(a.status)||order.indexOf(status)<order.indexOf(a.status))
    throw Error('Fase tidak dapat dimundurkan. Pilih pekan baru atau reset demo.');
  if(status==='REGISTRATION_OPEN')move(Date.parse(a.registrationAt)+1000);
  else if(status==='LIVE')move(Date.parse(a.start)+Math.min(900000,Math.floor((Date.parse(a.end)-Date.parse(a.start))/4)));
  else move(Math.max(t,Date.parse(a.end)));
  s.hold=t>=Date.parse(a.end);tick(s,t,false);
  if(status==='UNDER_REVIEW'){a.status=status;log(s,status,a.id,t);}
  if(['FINALIZED','REWARDS_AVAILABLE','ARCHIVED'].includes(status)&&!LOCKED.has(a.status))finalize(s,a,t);
  if(['REWARDS_AVAILABLE','ARCHIVED'].includes(status))distribute(s,a,t);
  if(status==='ARCHIVED')a.status=status;
}

function questions(words,category,level,count){
  const pool=shuffled(words.filter(w=>w.word&&w.meaning&&LEVELS.includes(w.level)&&(isAll(category)||category===w.category)));
  const levels=LEVELS.filter(l=>isAll(level)||l===level).filter(l=>pool.some(w=>w.level===l));
  if(!levels.length)throw Error('Tidak ada kata untuk kombinasi filter ini.');
  const byLevel=levels.map(l=>pool.filter(w=>w.level===l));
  const used=new Set();
  return Array.from({length:count},(_,i)=>{
    // Keep the difficulty sequence fixed so the streak-weighted ceiling stays identical.
    const candidates=byLevel[i%levels.length];
    const row=candidates.find(w=>!used.has(w.id));
    if(!row)throw Error('Kosakata untuk level ini belum cukup. Coba semua kategori atau kurangi jumlah soal.');
    used.add(row.id);
    const choices=[row];
    for (const list of [candidates,pool]) {
      const offset=Math.floor(Math.random()*list.length);
      for (let j=0;j<list.length;j++) {
        if(choices.length===4)break;
        const other=list[(j+offset)%list.length];
        if(other.category!==row.category || choices.some(c=>normalized(c.word)===normalized(other.word) ||
          normalized(c.meaning)===normalized(other.meaning) ||
          globalThis.VocabNesiaGameQuality?.sameMeaning?.(c.meaning,other.meaning)))continue;
        choices.push(other);
      }
    }
    if(choices.length!==4)throw Error('Pilihan jawaban unik tidak cukup. Coba kategori lain.');
    const reverse=i%2===1;
    const options=shuffled(choices);
    return {id:id(),wordId:row.id,level:row.level,category:row.category,key:options.indexOf(row),
      prompt:reverse?'Pilih kata untuk “'+row.meaning+'”':'Apa arti “'+row.word+'”?',options:options.map(w=>reverse?w.word:w.meaning)};
  });
}
function present(r,t) {
  const {id,prompt,options,category,level}=r.questions[r.index];
  return {token:r.token,practice:r.practice,index:r.index+1,count:r.count,seconds:r.seconds,
    deadline:iso(Math.min(r.shown+r.seconds*1000,r.roundEnd)),roundEnd:iso(r.roundEnd),now:iso(t),
    question:{id,prompt,options,category,level},score:r.score,correct:r.correct,streak:r.streak,violations:r.violations};
}
function requireSeason(s,p,t) {
  const a=current(s);
  if(p.season!==a.id || !PLAYABLE.includes(a.status) || t<Date.parse(a.registrationAt) || t>=Date.parse(a.end))
    throw Error('Pendaftaran turnamen tidak tersedia.');
  if(!summary(s,t).eligible)throw Error('Syarat turnamen belum terpenuhi.');
}
function start(s,p,t,words) {
  const a=current(s),practice=p.practice===true;
  if(s.active)throw Error('Masih ada ronde aktif. Lanjutkan ronde tersebut.');
  const count=practice?5:a.count,seconds=practice?10:a.seconds;
  if(!practice){
    requireSeason(s,p,t);
    if(!a.joined)throw Error('Daftar dan setujui aturan terlebih dahulu.');
    if(a.status!=='LIVE'||t<Date.parse(a.start))throw Error('Turnamen belum dimulai.');
    if(t+count*seconds*1000>=Date.parse(a.end))throw Error('Sisa waktu turnamen tidak cukup.');
    if(a.attempts>=a.limit)throw Error('Batas percobaan sudah tercapai.');
  }
  const {category='all',level='all'}=practice?p:a;
  const set=questions(words,category,level,count);
  if(!practice)a.attempts++;
  s.active={token:id(),practice,count,seconds,started:t,shown:t,roundEnd:t+count*seconds*1000,category,level,
    season:practice?null:a.id,base:practice?100:a.base,bonus:practice?50:a.bonus,
    questions:set,parts:[],index:0,score:0,correct:0,streak:0,bestStreak:0,violations:0,lastFlag:0,review:false};
  return present(s.active,t);
}
function flag(s,r,t,reason,review=false){
  if(review)r.review=true;
  s.flags.unshift({id:ME,name:s.players[0].name,reason,date:iso(t),season:r.season,
    round:r.token,resolved:!review});
  log(s,'flag',reason,t);
}
function credit(s,x,t){
  const a=current(s),p=s.players[0];
  const old=league(p.lp,a.leagues);
  const best=Math.max(0,...own(s,x.season).filter(r=>r.id!==x.id&&valid(r)&&!!r.season===!!x.season).map(r=>r.score));
  p.xp+=x.correct*10;
  p.lp+=Math.floor(x.score/10);
  if(!x.season){
    for(const part of x.parts){
      const key='word-'+part.wordId;
      const before=s.progress[key]||0;
      s.progress[key]=part.correct ? before+1:0;
      p.mastered+=Number(s.progress[key]>=3)-Number(before>=3);
    }
  }
  const next=league(p.lp,a.leagues);
  if(LEAGUES.indexOf(next)>LEAGUES.indexOf(old)){
    p.highestLeague=LEAGUES[Math.max(LEAGUES.indexOf(next),LEAGUES.indexOf(p.highestLeague))];
    note(s,'league-'+next,'Promosi liga · '+next,t);
  }
  if(x.score>best)note(s,'best-'+x.id,'Rekor pribadi baru · '+x.score+' poin.',t);
}
function append(s,r,t) {
  s.rounds.push(r);
  if(!valid(r))return;
  if(!r.legacy)credit(s,r,t);
  const rank=board(s,{period:r.season?'tournament':'all'},t).self;
  if(rank?.previous>rank?.rank){
    s.maxRise=Math.max(s.maxRise,rank.previous-rank.rank);
    note(s,'up-'+r.id,'Peringkat naik ke #'+rank.rank+'.',t);
  }
  if(rank?.rank<=10 && (!rank.previous||rank.previous>10))note(s,'top-'+r.id,'Anda masuk 10 besar!',t);
  milestones(s,t);
}
function settle(s,r,t,choice=-1){
  const limit=r.seconds*1000;
  const questionId=r.questions[r.index].id;
  do {
    const q=r.questions[r.index];
    const deadline=Math.min(r.roundEnd,r.shown+limit);
    const elapsed=Math.max(0,Math.min(t,deadline)-r.shown);
    const right=t<deadline&&choice===q.key;
    r.streak=right?r.streak+1:0;r.bestStreak=Math.max(r.bestStreak,r.streak);
    const points=questionPoints(right,q.level,r.streak,elapsed,limit,r.base,r.bonus);
    r.score+=points;r.correct+=Number(right);
    r.parts.push({category:q.category,level:q.level,score:points,correct:Number(right),total:1,ms:elapsed,
      streak:r.streak,bestStreak:r.streak,choice:t>=deadline?-1:choice,wordId:q.wordId});
    r.index++;r.shown=Math.min(t,deadline);
    choice=-1;
  } while(r.index<r.count && t>=Math.min(r.shown+limit,r.roundEnd));
  if(r.index<r.count)return present(r,t);
  const ms=Math.min(r.roundEnd,t)-r.started;
  const suspicious=r.parts.filter(x=>x.choice>=0&&x.ms<250).length>=3 ||
    (r.parts.length>=10&&r.parts.every(x=>x.choice>=0&&x.choice===r.parts[0].choice));
  if(!r.practice && suspicious)flag(s,r,t,'Jawaban terlalu cepat atau pola pilihan berulang',true);
  const ignored=r.practice && (suspicious || r.parts.every(x=>x.choice===-1));
  const done={done:true,count:r.count,practice:r.practice,score:r.score,correct:r.correct,ms,
    streak:r.bestStreak,review:r.review,now:iso(t)};
  if(ignored)log(s,'abandon','Latihan kosong atau pola jawaban tidak wajar',t);
  else append(s,{owner:ME,id:r.token,season:r.season,at:Math.min(t,r.roundEnd),total:r.count,correct:r.correct,ms,
    score:r.score,streak:r.streak,bestStreak:r.bestStreak,parts:r.parts,category:r.category,level:r.level,review:r.review,version:'v1'},t);
  s.lastResult={token:r.token,questionId,done};s.active=null;
  return done;
}
function localGame(s,p,t){
  if(!p.id || s.rounds.some(r=>r.id===p.id))return {ok:true};
  const total=number(p.total,1,100000),correct=number(p.correct,0,total);
  const player=s.players[0];
  player.mastered=Math.max(player.mastered,number(p.mastered||0,0,10000000));
  player.xp=Math.max(player.xp,number(p.xp||0,0,100000000));
  append(s,{id:p.id,owner:ME,legacy:true,score:number(p.score,0,10000000),correct,total,ms:number(p.ms,0,864000000),
    category:p.category||'all',level:p.level||'all',season:null,at:t,streak:p.streak||0,bestStreak:p.streak||0},t);
  return {ok:true};
}
function social(s,p) {
  const f=s.friends.find(f=>f.id===p.id),g=s.groups.find(g=>g.id===p.id);
  if(p.op==='friend'){
    const peer=s.players.slice(1).find(player=>normalized(player.name)===normalized(p.name));
    if(!peer)throw Error('Pemain demo tidak ditemukan. Coba nama dari klasemen.');
    if(s.friends.some(x=>x.id===peer.id))throw Error('Pemain ini sudah ada di daftar teman atau undangan.');
    s.friends.push({id:peer.id,name:peer.name,status:'outgoing'});
  }else if(p.op==='accept'&&f?.status==='incoming')f.status='accepted';
  else if(p.op==='remove'&&f)s.friends=s.friends.filter(x=>x!==f);
  else if(p.op==='create' && ['team','class'].includes(p.kind)){
    const name=String(p.name||'').normalize('NFKC').trim();
    if(!/^[\p{L}\p{N}_ -]{2,40}$/u.test(name))throw Error('Nama grup harus terdiri dari 2–40 huruf, angka, spasi, garis bawah, atau tanda hubung.');
    s.groups.push({id:id(),name,kind:p.kind,code:id().slice(0,8).toUpperCase(),members:[ME]});
  }else if(p.op==='join'){
    const x=s.groups.find(g=>normalized(g.code)===normalized(p.code));
    if(!x)throw Error('Kode grup tidak ditemukan dalam simulasi.');
    if(!x.members.includes(ME))x.members.push(ME);
  }else if(p.op==='leave'&&g)g.members=g.members.filter(x=>x!==ME);
  else throw Error('Permintaan sosial tidak valid.');
}

function configure(a,c,t,words){
  if(!['UPCOMING','REGISTRATION_OPEN'].includes(a.status))throw Error('Aturan turnamen sudah dikunci.');
  const zone=c.zone??a.zone;
  localTime(t,zone);
  if(zone!==a.zone){
    const w=weekAt(Date.parse(a.start),zone);
    Object.assign(a,{zone,registrationAt:iso(w.registration),start:iso(w.start),end:iso(w.end)});
  }
  for(const f of ['registrationAt','start','end'])if(c[f])a[f]=iso(Date.parse(c[f]));
  for(const [key,bounds] of Object.entries({count:[1,100],seconds:[1,120],limit:[1,50],minSessions:[0,1000],minWords:[0,100000],base:[1,1000],bonus:[0,500],expiryDays:[0,365]}))
    if(c[key]!=null)a[key]=number(c[key],...bounds);
  if(!(Date.parse(a.registrationAt)<Date.parse(a.start)&&Date.parse(a.start)>t&&
    Date.parse(a.end)-Date.parse(a.start)>a.count*a.seconds*1000))throw Error('Periksa waktu pendaftaran, mulai, dan selesai.');
  for(const k of ['mode','category','level'])if(c[k])a[k]=String(c[k]);
  if(!['best','three'].includes(a.mode)||!isAll(a.level)&&!LEVELS.includes(a.level)||
    !isAll(a.category)&&!words.some(w=>w.category===a.category))throw Error('Filter atau mode tidak valid.');
  if(c.leagues){
    const thresholds=c.leagues.map(x=>number(x?.min??x,0,99999999));
    if(thresholds.length!==8||thresholds[0]!==0||thresholds.some((n,i)=>i>0&&n<=thresholds[i-1]))throw Error('Ambang liga harus naik dimulai dari nol.');
    a.leagues=thresholds;
  }
  if(c.prizes){
    if(!Array.isArray(c.prizes)||c.prizes.length!==6)throw Error('Enam tingkatan hadiah harus diisi.');
    a.prizes=c.prizes.map((row,i)=>({label:String(row.label||LABELS[i]).slice(0,60),coins:number(row.coins||0,0,1000000),
      xp:number(row.xp||0,0,1000000),gems:number(row.gems||0,0,1000000),badge:String(row.badge||'').slice(0,50),frame:String(row.frame||'').slice(0,30)}));
  }
  a.status=Date.parse(a.registrationAt)>t?'UPCOMING':'REGISTRATION_OPEN';
}
function cancel(s,a,reason,t){
  if(LOCKED.has(a.status))throw Error('Hasil telah dikunci.');
  a.status='CANCELLED';if(s.active?.season===a.id)s.active=null;
  for(const r of s.rounds)if(r.season===a.id)r.disqualified=true;
  note(s,'cancel-'+a.id,'Turnamen '+a.id+' dibatalkan. '+reason,t);
}
function report(s,a,t){
  const rounds=s.rounds.filter(r=>r.season===a.id&&valid(r));
  const roster=s.players.filter((p,i)=>i===0?a.joined:i<=18);
  const ratings=rows(s,{period:'tournament',season:a.id},t);
  const flags=s.flags.filter(x=>x.season===a.id&&!x.resolved);
  const count=days=>new Set(s.rounds.filter(r=>valid(r)&&t-r.at<=days*DAY).map(r=>r.owner)).size;
  const sum=key=>rounds.reduce((n,r)=>n+r[key],0);
  const played=ratings.length;
  const prior=s.seasons[s.seasons.indexOf(a)+1];
  const last=prior?s.hall.filter(x=>x.season===prior.id):[];
  const returning=ratings.filter(r=>last.some(x=>x.id===r.id)).length;
  const levelCounts={};
  for (const p of roster) {const l=playerLevel(p.mastered);levelCounts[l]=(levelCounts[l]||0)+1;}
  const metrics={'Pendaftaran':a.registered,'Peserta aktif':played,'Selesai (%)':accuracy(played,a.registered),
    'Rata-rata poin':Math.round(ratings.reduce((n,r)=>n+r.score,0)/(played||1)),'Akurasi (%)':accuracy(sum('correct'),sum('total')),
    'Rata-rata ronde':Number((rounds.length/(played||1)).toFixed(2)),'Aktif 7 hari':count(7),'Aktif 30 hari':count(30),
    'Peserta kembali':returning,'Retensi (%)':accuracy(returning,last.length),'Klaim hadiah (%)':accuracy(s.ledger.length,s.rewards.length),
    'Tinjauan terbuka':flags.length,'Ronde ditandai (%)':accuracy(new Set(flags.map(f=>f.round)).size,rounds.length+flags.length),
    'Latihan 24 jam':s.rounds.filter(r=>!r.season&&t-r.at<=DAY).length,'Pertumbuhan peserta':played-last.length,...levelCounts};
  return {metrics,participants:roster.map(p=>({id:p.id,name:p.name,score:ratings.find(r=>r.id===p.id)?.score||0,
    attempts:p.id===ME?a.attempts:s.rounds.filter(r=>r.owner===p.id&&r.season===a.id).length,disqualified:a.dq.includes(p.id)})),
    flags,logs:s.logs,seasons:s.seasons};
}
function admin(s,p,t,words){
  let a=s.seasons.find(x=>x.id===p.season)||current(s);
  if(p.op==='report')return report(s,a,t);
  if(p.season&&p.season!==a.id)throw Error('Turnamen tidak ditemukan.');
  if(p.op==='configure')configure(a,p.config||{},t,words);
  else if(p.op==='create'){
    if(!LOCKED.has(a.status))throw Error('Selesaikan atau batalkan turnamen sebelumnya terlebih dahulu.');
    simulate(s,'UPCOMING',t);a=current(s);t=Date.parse(a.registrationAt)-DAY+1000;
    if(p.config)configure(a,p.config,t,words);
  }
  else if(p.op==='finalize')finalize(s,a,t);
  else if(p.op==='distribute')distribute(s,a,t);
  else if(p.op==='tick'){s.hold=false;tick(s,t);}
  else if(['cancel','disqualify','clear'].includes(p.op)){
    if(LOCKED.has(a.status))throw Error('Hasil telah dikunci.');
    const reason=String(p.reason||'').trim();
    if(!reason)throw Error('Masukkan alasan tindakan.');
    if(p.op==='cancel')cancel(s,a,reason,t);
    else {
      if(!s.players.some(player=>player.id===p.id))throw Error('Pemain tidak ditemukan.');
      if(p.op==='disqualify'){
        if(!a.dq.includes(p.id))a.dq.push(p.id);
        if(p.id===ME&&s.active?.season===a.id)s.active=null;
      }else a.dq=a.dq.filter(x=>x!==p.id);
      for(const r of s.rounds.filter(r=>r.season===a.id&&r.owner===p.id)){
        const pending=r.review;
        r.disqualified=p.op==='disqualify';r.review=false;
        if(pending&&!r.disqualified&&r.owner===ME)credit(s,r,t);
      }
      for(const f of s.flags.filter(f=>f.season===a.id&&f.id===p.id))f.resolved=true;
      if(p.id===ME)note(s,'review-'+t,'Hasil tinjauan '+a.id+' · '+reason,t);
    }
  }else throw Error('Aksi admin tidak tersedia.');
  log(s,p.op,[a.id,p.id,p.reason].filter(Boolean).join(' · '),t);
  return {ok:true};
}
function route(s,action,p,t,words) {
  if(action==='state')return state(s,t);
  if(action==='board')return board(s,p,t);
  if(action==='hall')return hall(s,p);
  if(action==='admin')return admin(s,p,t,words);
  if(action==='simulate')simulate(s,p.status,t);
  else if(action==='social')social(s,p);
  else if(action==='profile'){
    const name=username(p.name);
    if(s.players.slice(1).some(q=>normalized(q.name)===normalized(name)))throw Error('Nama pemain sudah dipakai.');
    const face=String(p.avatar||'').trim();
    s.players[0].name=name;
    s.players[0].avatar=/^[\p{L}\p{N}\p{Extended_Pictographic}\uFE0F]{1,3}$/u.test(face)?face:name.slice(0,2).toUpperCase();
  }else if(action==='read')s.notifications.forEach(n=>n.read=true);
  else if(action==='prefs')s.prefs.enabled=p.enabled===true;
  else if(action==='claim')return claim(s,p.id,t);
  else if(action==='register'){
    requireSeason(s,p,t);
    if(p.pledge!==true||p.rules!==true)throw Error('Setujui aturan dan janji fair play.');
    current(s).joined=true;
  }else if(action==='start')return start(s,p,t,words);
  else if(action==='localGame')return localGame(s,p,t);
  else if(['answer','flag','abandon'].includes(action)){
    const r=s.active;
    if(!r||r.token!==p.token){
      if(action==='answer'&&s.lastResult?.token===p.token&&s.lastResult.questionId===p.id)return s.lastResult.done;
      throw Error('Token ronde tidak valid atau sudah kedaluwarsa.');
    }
    if(action==='abandon'){s.active=null;log(s,'abandon',r.season||'Latihan',t);}
    if(action==='answer'){
      if(r.questions[r.index].id!==p.id)throw Error('Soal tidak sesuai atau sudah dijawab.');
      if(!Number.isInteger(p.choice)||p.choice< -1||p.choice>3)throw Error('Pilihan tidak sesuai.');
      return settle(s,r,t,p.choice);
    }
    if(action==='flag'){
      if(!r.practice&&t-r.lastFlag>1500){
        r.lastFlag=t;r.violations++;
        flag(s,r,t,'Berpindah layar '+r.violations+' kali',r.violations>=3);
      }
      return {violations:r.violations};
    }
  }else throw Error('Aksi simulasi tidak didukung.');
  return {ok:true};
}
export function createDemo({words=[],storage=globalThis.localStorage,now=Date.now}={}) {
  function run(action,p) {
    const raw=storage.getItem(DEMO_KEY);
    if(action==='reset'){storage.removeItem(DEMO_KEY);return {ok:true};}
    const clock=now();
    const s=raw?JSON.parse(raw):sample(clock);
    const t=clock+s.offset;
    if(['start','answer','flag'].includes(action)){
      if(!p.requestId)throw Error('ID permintaan diperlukan.');
      const prior=s.receipt;
      if(prior?.id===p.requestId){
        if(prior.body!==JSON.stringify([action,p]))throw Error('ID permintaan pernah digunakan.');
        if(!prior.response.done && !s.active)throw Error('Ronde telah ditutup.');
        return prior.response;
      }
      if(['score','points','correct','ms','elapsed','total','xp','now','user_id'].some(k=>k in p))
        throw Error('Skor tidak boleh dikirim dari pemain.');
    }
    tick(s,t,!s.hold);
    const result=route(s,action,p,t,words);
    if(['start','answer','flag'].includes(action))s.receipt={id:p.requestId,body:JSON.stringify([action,p]),response:result};
    const next=JSON.stringify(s);
    if(raw!==next)storage.setItem(DEMO_KEY,next);
    return result;
  }
  return {async call(action,payload={}) {
    if(globalThis.navigator?.locks?.request)return navigator.locks.request(DEMO_KEY,async()=>run(action,payload));
    return run(action,payload);
  }};
}
