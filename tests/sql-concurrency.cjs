'use strict';
// Real PostgreSQL integration test. Only a new private Unix socket and a disposable database are used.
// Supply PG_BIN pointing to initdb, pg_ctl and postgres. Install pg in NODE_PATH.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const {setTimeout:sleep}=require('node:timers/promises');
const {Client}=require('pg');
const {sql}=require('../tools/competition-bank.cjs');
if(!process.env.PG_BIN)throw new Error('Set PG_BIN to a PostgreSQL bin directory.');
const root=fs.mkdtempSync('/tmp/vn-pg-');
const data=path.join(root,'data');
const log=path.join(root,'server.log');
const run=(name,args)=>execFileSync(path.join(process.env.PG_BIN,name),args,{encoding:'utf8',env:{PATH:process.env.PATH,LANG:'C'},timeout:45000});
const sessions=Array.from({length:3},()=>new Client({host:root,port:5432,user:'vn_owner',database:'postgres',ssl:false,statement_timeout:10000}));
const [owner,a,b]=sessions;
const uid='ba11cc00-0000-4444-8888-000000000001';
const first=async(client,s,p)=>(await client.query(s,p)).rows[0];
const call=async(client,action,payload={})=>(await first(client,'select public.vn_competition($1,$2) as data',[action,payload])).data;
const clock=async time=>Promise.all(sessions.map(c=>c.query("select set_config('vn.clock',$1,false)",[new Date(time).toISOString()])));
let started=false;
async function race(action,x,y) {
 await owner.query('BEGIN');
 let pending;
 let both=false;
 try {
  await owner.query('select uid from vn.players where uid=$1 for update',[uid]);
  pending=Promise.allSettled([call(a,action,x),call(b,action,y)]);
  for(let i=0;i<150;i++){
   const {blocked}=await first(owner,'select cardinality(pg_blocking_pids($1))>0 and cardinality(pg_blocking_pids($2))>0 as blocked',[a.processID,b.processID]);
   if(blocked){both=true;break}
   await sleep(20);
  }
 } finally {await owner.query('ROLLBACK')}
 const settled=await pending;
 const failure=settled.find(p=>p.status==='rejected');
 if(failure)throw failure.reason;
 assert.equal(both,true,'Both independent backends must contend on the lock');
 return settled.map(p=>p.value);
}
(async()=>{
 run('initdb',['-D',data,'-U','vn_owner','-E','UTF8','--locale=C','--auth-local=trust','--auth-host=reject','--no-sync']);
 fs.appendFileSync(path.join(data,'postgresql.conf'),"\nlisten_addresses=''\nunix_socket_directories='"+root+"'\nunix_socket_permissions=0700\n");
 run('pg_ctl',['-D',data,'-l',log,'-w','-t','25','start']);started=true;
 await Promise.all(sessions.map(c=>c.connect()));
 const info=await first(owner,"select current_setting('server_version') as version,current_setting('listen_addresses') as tcp");
 assert.equal(info.tcp,'');
 assert.equal(new Set(sessions.map(c=>c.processID)).size,3);
 console.log('PostgreSQL',info.version,'TCP disabled, distinct backend PIDs',sessions.map(c=>c.processID));
 await owner.query("create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key,is_anonymous bool default false,email_confirmed_at timestamptz default now(),phone_confirmed_at timestamptz,banned_until timestamptz);create function auth.uid() returns uuid language sql as $$select current_setting('request.user_id',true)::uuid$$");
 await owner.query('insert into auth.users(id) values($1)',[uid]);
 await owner.query(fs.readFileSync(path.join(__dirname,'../supabase/competition.sql'),'utf8'));
 await owner.query("delete from vn.seasons; update vn.settings set last_tick=null,last_week=null;create or replace function vn.server_time() returns timestamptz language sql volatile as $$select current_setting('vn.clock')::timestamptz$$");
 await owner.query(sql(Array.from({length:72},(_,i)=>['word-'+i,'IELTS',['A1','A2','B1','B2','C1','C2'][i%6],'Prompt '+i,'Answer','["x","y","z"]'])));
 const start=Date.parse('2027-01-01T19:00:00+08:00');
 await clock(start);
 await owner.query("select vn.tick();update vn.seasons set config=config || '{\"minSessions\":0}'::jsonb");
 for(const c of [a,b]){
  await c.query('set role authenticated');
  await c.query("select set_config('request.user_id',$1,false)",[uid]);
 }
 await call(a,'profile',{name:'Alya'});
 const season=(await call(a,'state')).season.id;
 assert.equal((await call(a,'register',{season,rules:true,pledge:true})).ok,true);
 const rounds=await race('start',{season,requestId:'device-a'},{season,requestId:'device-b'});
 assert.equal(rounds.filter(r=>r.token).length,1);
 assert.equal(rounds.filter(r=>r.error).length,1);
 assert.equal((await first(owner,"select count(*)::int as n from vn.rounds where state='active'")).n,1);
 console.log('PASS competing starts, one active tournament round, one denial');
 let game=rounds.find(r=>r.token);
 const answer=(g,id)=>({token:g.token,id:g.question.id,requestId:id,choice:g.question.options.indexOf('Answer')});
 await clock(start+1000);
 const answers=await race('answer',answer(game,'answer-a'),answer(game,'answer-b'));
 assert.equal(answers.filter(r=>r.index===2).length,1);
 assert.equal(answers.filter(r=>r.error).length,1);
 assert.equal((await first(owner,"select count(*)::int as n from vn.questions where responded is not null")).n,1);
 console.log('PASS competing answers, one accepted, one denial');
 game=answers.find(r=>r.index===2);
 while(!game.done){
  await clock(start+1000*game.index);
  game=await call(a,'answer',answer(game,'answer-'+game.index));
  assert.ok(!game.error);
 }
 assert.equal(game.correct,20);assert.equal(game.review,false);
 await clock('2027-01-04T00:01:00+08:00');
 await owner.query('select vn.tick()');
 const {rewards}=await call(a,'state');
 assert.equal(rewards.length,1);
 const claims=await race('claim',{id:'all'},{id:rewards[0].id});
 assert.equal(claims.filter(r=>r.ok).length,1);
 assert.equal(claims.filter(r=>r.error).length,1);
 assert.deepEqual(await first(owner,'select count(*)::int n,sum(coins)::int coins from vn.wallet'),{n:1,coins:1000});
 assert.equal((await call(b,'state')).me.coins,1000);
 console.log('PASS competing claims, one ledger entry, exactly 1,000 coins on both devices');
 assert.equal((await call(a,'state')).me.coins,1000);
})().catch(e=>{
 console.error(e.message,e.where||'');
 if(fs.existsSync(log))console.error(fs.readFileSync(log,'utf8').slice(-850));
 process.exitCode=1;
}).finally(async()=>{
 await Promise.allSettled(sessions.map(c=>c.end()));
 if(started)run('pg_ctl',['-D',data,'-m','fast','-w','stop']);
 if(!fs.existsSync(path.join(data,'postmaster.pid')))fs.rmSync(root,{recursive:true,force:true});
});
