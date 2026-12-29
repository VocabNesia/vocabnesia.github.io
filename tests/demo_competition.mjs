import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDemo, DEMO_KEY } from '../competition/demo.js';
import { questionPoints, compare, weekAt, accuracy, streakRate, gift, league, username, DAY, LEVELS } from '../competition/engine.js';

const words = Array.from({length:300},(_,i)=>({id:'word-'+i,word:'word_'+i,meaning:'arti_'+i,level:LEVELS[i%6],category: i<150?'IELTS':'Technology'}));
const data = () => {
  const bank=new Map([['real-user-state','untouched']]);
  const storage={getItem:key=>bank.get(key)||null,setItem:(key,value)=>bank.set(key,value),removeItem:key=>bank.delete(key)};
  let clock=Date.parse('2027-01-04T00:00:00Z'),idx=0;
  const fresh=()=>createDemo({storage,now:()=>clock,words});
  const {call}=fresh();
  const q=(action,p={})=>call(action,{...p,requestId:p.requestId||String(++idx)});
  const state=()=>call('state');
  const advance=ms=>{clock+=ms;};
  const stage=status=>call('simulate',{status});
  const start=async(override={})=>q('start',{season:(await state()).season.id,...override});
  const enter=async(config={})=>{
    const season=(await state()).season.id;
    await call('admin',{op:'configure',season,config});
    await call('register',{season,rules:true,pledge:true});
    await stage('LIVE');
    return start();
  };
  const answer=(round,choice=-1,props={})=>q('answer',{token:round.token,id:round.question.id,choice,...props});
  const play=async(round,number=Infinity,elapsed=2500)=>{
    let step=round;
    while(!step.done){
      advance(elapsed);
      const index=step.question.prompt.match(/_(\d+)/)[1];
      const option=step.question.options.findIndex(x=>x.endsWith('_'+index));
      assert.ok(option>=0);
      step=await answer(step,step.index<=number?option:-1);
    }
    return step;
  };
  return {fresh,bank,call,q,state,advance,stage,enter,start,answer,play};
};
test('question scoring, rounding, difficulty, streak and timeout',()=>{
  assert.deepEqual(LEVELS.map(l=>questionPoints(true,l,1,0,10000)),[150,165,180,210,240,300]);
  assert.deepEqual([1,2,3,4,5,7,8,10,11,15,16,20].map(streakRate),[10,10,11,11,12,12,13,13,14,14,15,15]);
  assert.equal(questionPoints(true,'C2',16,0,10000),450);
  assert.equal(questionPoints(true,'A1',3,5000,10000),138);
  assert.equal(questionPoints(true,'A1',1,10000,10000),0);
  assert.equal(questionPoints(false,'C2',16,1,10000),0);
  assert.equal(accuracy(1,3),33.33);
  assert.equal(accuracy(0,0),0);
});
test('rank tie-breakers compare exact accuracy, duration, timestamp then player id',()=>{
  const first={score:100,correct:10,total:20,ms:5000,at:200,id:'a'};
  for(const delta of [{score:90},{correct:5,total:11},{ms:5001},{at:201},{id:'b'}])assert.ok(compare(first,{...first,...delta})<0);
  assert.equal(compare(first,{...first,correct:1,total:2}),0);
});
test('season calendar, end-exclusive boundary, DST and ISO week year',()=>{
  const w=weekAt(Date.parse('2027-01-01T13:00:00Z'));
  assert.equal(w.id,'WVT-2026-W53');
  assert.equal(w.end,Date.parse('2027-01-03T16:00:00Z'));
  assert.equal(weekAt(w.end).id,'WVT-2027-W01');
  assert.equal(weekAt(w.end-1).id,w.id);
  const us=weekAt(Date.parse('2027-03-11T12:00:00Z'),'America/New_York');
  assert.equal(us.end-us.published,7*DAY-3600000);
});
test('leagues, non-stacking percentile tiers and username normalization',()=>{
  assert.deepEqual([0,1000,3000,7000,15000,30000,60000,100000].map(p=>league(p)),['Bronze','Silver','Gold','Platinum','Diamond','Master','Grandmaster','Legend']);
  assert.equal(gift(1,100).coins,1000);assert.equal(gift(1,100).xp,0);
  assert.equal(gift(4,31).xp,500);assert.equal(gift(5,31).xp,250);assert.equal(gift(9,31).xp,50);
  assert.equal(username(' Ａｌｙａ '),'Alya');assert.throws(()=>username('<img>'));assert.throws(()=>username('Admin'));
});
test('demo keeps storage private, reset scope, example rewards and historical champions',async()=>{
  const d=data(),x=await d.state();
  assert.equal(x.season.status,'REGISTRATION_OPEN');assert.equal(x.me.sessions,3);
  assert.ok(x.rewards.some(r=>!r.claimedAt));assert.equal(x.history.length,4);
  assert.equal((await d.call('hall')).rows.filter(r=>r.rank===1).length,4);
  await d.call('profile',{name:'Kenji_007',avatar:'🌻'});
  assert.equal((await d.fresh().call('state')).me.name,'Kenji_007');
  await assert.rejects(d.call('profile',{name:'nara'}));
  await d.call('reset');assert.equal(d.bank.has(DEMO_KEY),false);
  assert.equal(d.bank.get('real-user-state'),'untouched');
});
test('paging, search after ranking, combined scope/period filters and new simulated event',async()=>{
  const d=data(),first=await d.call('board',{size:3}),target=(await d.call('board',{size:3,page:2})).rows[0];
  assert.equal(target.rank,4);
  const match=await d.call('board',{search:target.name});
  assert.equal(match.rows.find(r=>r.id===target.id).rank,4);
  assert.equal((await d.call('board',{scope:'friends'})).total,6);
  assert.equal((await d.call('board',{scope:'team',group:'team1'})).total,5);
  assert.equal((await d.call('board',{scope:'class',group:'missing'})).total,0);
  assert.ok((await d.call('board',{category:'IELTS',level:'A1',period:'day'})).total>0);
  d.advance(61000);assert.notEqual((await d.call('board')).now,first.now);
  assert.ok((await d.call('board',{period:'previous'})).rows.length>0);
});
test('eligibility rechecked, consent required, registration and practice using supplied words', async()=>{
  const d=data(),x=await d.state(),season=x.season.id;
  await assert.rejects(d.call('register',{season,rules:true}));
  await d.call('admin',{op:'configure',config:{minSessions:4}});
  await assert.rejects(d.call('register',{season,rules:true,pledge:true}));
  const r=await d.start({practice:true,category:'Technology',level:'C2'});
  assert.equal(r.count,5);assert.equal(r.question.level,'C2');assert.equal(r.question.category,'Technology');
  const done=await d.play(r);
  assert.equal(done.correct,5);
  await d.call('register',{season,rules:true,pledge:true});
  assert.equal((await d.state()).season.joined,true);
  await assert.rejects(d.start());
});
test('single active round, idempotent answer, tampering, invalid token, abandon, attempt cap',async()=>{
  const d=data(),r=await d.enter({limit:2});
  assert.equal('key' in r.question,false);assert.equal('questions' in r,false);
  await assert.rejects(d.answer(r,2,{score:3000}));
  await assert.rejects(d.answer(r,1,{token:'fake'}));
  const a=await d.answer(r,0,{requestId:'reply'});
  assert.deepEqual(await d.answer(r,0,{requestId:'reply'}),a);
  await assert.rejects(d.answer(r,1,{requestId:'reply'}));await assert.rejects(d.answer(r));
  assert.equal((await d.fresh().call('state')).active.index,2);
  await d.call('abandon',{token:r.token});
  const starts=await Promise.allSettled([d.start(),d.start()]);
  assert.equal(starts.filter(r=>r.status==='fulfilled').length,1);
  await d.call('abandon',{token:(await d.state()).active.token});
  await assert.rejects(d.start(),/Batas/);
  assert.equal((await d.state()).season.attempts,2);
});
test('expired questions count toward total and clear a streak',async()=>{
  const d=data(),r=await d.enter();
  d.advance(21000);
  const next=await d.answer(r,2);
  assert.equal(next.index,3);assert.equal(next.score,0);assert.equal(next.streak,0);
  d.advance(200000);
  const result=await d.answer(next,0);
  assert.equal(result.done,true);assert.equal(result.correct,0);assert.equal(result.ms,200000);
  const {self}=await d.call('board',{period:'tournament'});
  assert.equal(self.total,20);assert.equal(self.accuracy,0);
});
test('tab switch debounce, third warning, admin review, audit, immutable results',async()=>{
  const d=data(),r=await d.enter(),payload={token:r.token};
  await d.q('flag',payload);assert.equal((await d.q('flag',payload)).violations,1);
  d.advance(2000);await d.q('flag',payload);d.advance(2000);await d.q('flag',payload);
  assert.ok((await d.play(r)).review);
  assert.equal((await d.call('board',{period:'tournament'})).self,null);
  await d.stage('UNDER_REVIEW');
  await assert.rejects(d.stage('FINALIZED'),/fair play/);
  const report=await d.call('admin',{op:'report'});assert.equal(report.flags.length,1);
  await d.call('admin',{op:'clear',id:'player',reason:'gangguan telepon'});
  await d.stage('FINALIZED');
  await assert.rejects(d.call('admin',{op:'disqualify',id:'player',reason:'terlambat'}));
  assert.ok((await d.call('admin',{op:'report'})).logs.some(r=>r.action==='clear'));
});
test('best three scoring uses correct denominator and discards fourth attempt',async()=>{
  const d=data(),r=await d.enter({mode:'three',count:5});
  const scores=[];
  for(let i=0;i<4;i++)scores.push((await d.play(i===0?r:await d.start(),i)).score);
  const {self}=await d.call('board',{period:'tournament'});
  assert.equal(self.score,scores.reduce((a,b)=>a+b));assert.equal(self.total,15);assert.equal(self.correct,6);assert.equal(self.accuracy,40);
  await assert.rejects(d.call('admin',{op:'configure',config:{count:99}}));
});
test('finalization, exclusive claims, reward history, archived hall and subsequent week', async()=>{
  const d=data(),r=await d.enter();
  const result=await d.play(r);assert.equal(result.correct,20);assert.equal(result.streak,20);
  const original=await d.state();await d.stage('UNDER_REVIEW');await d.stage('FINALIZED');await d.stage('REWARDS_AVAILABLE');
  const x=await d.state();assert.equal(x.history.length,5);
  assert.equal(x.rewards[0].season,original.season.id);
  const reward=x.rewards[0];
  const claims=await Promise.all([d.call('claim',{id:reward.id}),d.fresh().call('claim',{id:reward.id})]);
  assert.equal(claims.reduce((sum,v)=>sum+v.count,0),1);
  assert.equal((await d.state()).me.coins,x.me.coins+reward.coins);
  await d.stage('ARCHIVED');await d.stage('UPCOMING');
  assert.notEqual((await d.state()).season.id,x.season.id);
  assert.equal((await d.call('hall',{season:x.season.id})).rows.find(x=>x.id==='player').score,result.score);
});
test('deadline guard, rollover recovery, and no duplicate allocations on rerun', async()=>{
  const d=data(),r=await d.enter();
  await d.call('abandon',{token:r.token});
  const initial=await d.state();
  d.advance(Date.parse(initial.season.end)-Date.parse(initial.now)-100000);
  await assert.rejects(d.start(),/waktu/);
  d.advance(100001);
  const x=await d.state();assert.notEqual(x.season.id,initial.season.id);
  const points=(await d.call('hall')).rows.length;
  await d.call('admin',{op:'tick'});assert.equal((await d.call('hall')).rows.length,points);
});
test('legacy local game deduplicates, real activities untouched, preferences, friend invitations and group codes', async()=>{
  const d=data(),x=await d.state(),payload={id:'real-result',correct:7,total:10,score:700,ms:30000,mastered:34,xp:1500};
  await d.call('localGame',payload);await d.call('localGame',payload);
  const next=await d.state();assert.equal(next.me.sessions,x.me.sessions+1);assert.equal(next.me.mastered,34);
  await d.call('read');await d.call('prefs',{enabled:false});assert.ok((await d.state()).notifications.every(n=>n.read));
  await d.call('social',{op:'accept',id:x.friends.find(x=>x.status==='incoming').id});
  await d.call('social',{op:'create',kind:'team',name:'Dynamic Team'});
  const g=(await d.state()).groups.find(g=>g.name==='Dynamic Team');
  await d.call('social',{op:'leave',id:g.id});await d.call('social',{op:'join',code:g.code});
  assert.equal((await d.state()).groups.length,3);
});


test('registration during live window and gradual arrivals survive refresh',async()=>{
  const d=data(),{now,season}=await d.state();
  d.advance(Date.parse(season.start)-Date.parse(now)+13000);
  assert.equal((await d.state()).season.status,'LIVE');
  await d.call('register',{season:season.id,rules:true,pledge:true});
  assert.equal((await d.state()).season.participants,0);
  d.advance(900000);
  assert.equal((await d.fresh().call('state')).season.participants,18);
  d.advance(900000);
  assert.equal((await d.state()).season.participants,18);
  await d.stage('UNDER_REVIEW');
  await assert.rejects(d.call('register',{season:season.id,rules:true,pledge:true}));
});
test('empty practice and suspicious responses do not unlock eligibility or add league points',async()=>{
  const d=data(),initial=await d.state();
  await d.play(await d.start({practice:true}),0);
  await d.play(await d.start({practice:true}),5,100);
  const after=await d.state();
  assert.equal(after.me.sessions,initial.me.sessions);
  assert.equal(after.me.lp,initial.me.lp);
  const fast=await d.play(await d.enter(),20,100);
  assert.equal(fast.review,true);
  await d.call('admin',{op:'disqualify',id:'player',reason:'Diuji'});
  assert.equal((await d.state()).me.active,false);
  assert.equal((await d.call('board',{period:'tournament'})).self,null);
});
test('practice mastery requires three consecutive correct responses for each word',async()=>{
  const d=data();
  const initial=await d.state();
  let clock=Date.parse('2027-01-04T00:00:00Z');
  const {call}=createDemo({words:words.slice(0,5),now:()=>clock,storage:{
    getItem:key=>d.bank.get(key),setItem:(k,v)=>d.bank.set(k,v)
  }});
  for(let i=0;i<3;i++){
    let step=await call('start',{practice:true,requestId:'start'+i});
    while(!step.done){
      clock+=1200;
      const index=step.question.prompt.match(/_(\d+)/)[1];
      const choice=step.question.options.findIndex(x=>x.endsWith('_'+index));
      step=await call('answer',{token:step.token,id:step.question.id,choice,requestId:step.question.id});
    }
    assert.equal((await call('state')).me.mastered,initial.me.mastered+(i===2?5:0));
  }
});
