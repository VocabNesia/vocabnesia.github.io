-- VocabNesia competitions v1. Run as the database owner. The vn schema is private.
begin;
create schema if not exists vn;
revoke all on schema vn from public, anon, authenticated;
set local search_path=pg_catalog,vn;
create or replace function vn.server_time() returns timestamptz language sql volatile as 'select clock_timestamp()';
create or replace function vn.defaults() returns jsonb language sql immutable as $$
 select '{
  "zone":"Asia/Kuala_Lumpur", "category":"all", "level":"all", "mode":"best",
  "count":20, "seconds":10, "limit":5, "minSessions":3, "minWords":30,
  "base":100, "bonus":50, "expiryDays":30, "lpDivisor":10, "speedSeconds":3,
  "prizes":[{"label":"Juara 1","coins":1000,"badge":"Weekly Word Master","frame":"Gold"},
    {"label":"Juara 2","coins":500,"badge":"Silver Champion"},
    {"label":"Juara 3","coins":250,"badge":"Bronze Champion"},
    {"label":"Top 10%","xp":500,"badge":"Weekend Finalist"},
    {"label":"Top 25%","xp":250,"badge":"Rising Star"},{"label":"Peserta","xp":50}],
  "leagues":[{"name":"Bronze","min":0},{"name":"Silver","min":1000},{"name":"Gold","min":3000},
    {"name":"Platinum","min":7000},{"name":"Diamond","min":15000},{"name":"Master","min":30000},
    {"name":"Grandmaster","min":60000},{"name":"Legend","min":100000}]
 }'::jsonb
$$;
create table if not exists vn.settings (
 id boolean primary key default true check(id), defaults jsonb not null default vn.defaults(),
 last_tick timestamptz, last_week date, last_error text, failures integer not null default 0
);
insert into vn.settings(id) values(true) on conflict do nothing;
create table if not exists vn.admins (uid uuid primary key references auth.users on delete cascade);
create table if not exists vn.players (
 uid uuid primary key references auth.users on delete cascade,
 handle text check(char_length(handle) between 2 and 16), avatar text not null default '' check(length(avatar)<=8),
 suspended boolean not null default false, notify boolean not null default true,
 best_gain integer not null default 0, peak_league text, peak_min integer not null default 0,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index if not exists vn_handles on vn.players(lower(handle));
create table if not exists vn.friends (
 sender uuid references vn.players on delete cascade, recipient uuid references vn.players on delete cascade,
 accepted boolean not null default false, created_at timestamptz not null default now(),
 primary key(sender,recipient), check(sender<>recipient)
);
create unique index if not exists vn_friend_pair on vn.friends(least(sender,recipient),greatest(sender,recipient));
create table if not exists vn.groups (
 id uuid primary key default gen_random_uuid(), name text not null check(length(name) between 2 and 40),
 kind text not null check(kind in ('class','team')), code text not null unique default upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)),
 created_at timestamptz not null default now()
);
create table if not exists vn.members (
 gid uuid references vn.groups on delete cascade, uid uuid references vn.players on delete cascade,
 created_at timestamptz not null default now(), primary key(gid,uid)
);
create table if not exists vn.bank (
 id text primary key, category text not null, level text not null check(level in ('A1','A2','B1','B2','C1','C2')),
 word text not null, meaning text not null, distractors jsonb not null check(jsonb_array_length(distractors)>=3)
);
create index if not exists vn_pool on vn.bank(level,category);
create table if not exists vn.seasons (
 id text primary key, reg timestamptz not null, starts timestamptz not null, ends timestamptz not null,
 check(reg<starts and starts<ends), config jsonb not null,
 status text not null check(status in ('UPCOMING','REGISTRATION_OPEN','LIVE','ENDED','UNDER_REVIEW','FINALIZED','REWARDS_AVAILABLE','ARCHIVED','CANCELLED')),
 finalized_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists vn.memberships (
 season text references vn.seasons, uid uuid references vn.players on delete cascade,
 joined timestamptz not null, rules_version text not null default 'v1', dq boolean not null default false,
 primary key(season,uid)
);
create table if not exists vn.rounds (
 id uuid primary key default gen_random_uuid(), uid uuid not null references vn.players on delete cascade,
 season text references vn.seasons, request_id text not null, unique(uid,request_id),
 foreign key(season,uid) references vn.memberships on delete cascade,
 started timestamptz not null, deadline timestamptz not null, finished timestamptz,
 state text not null default 'active' check(state in ('active','complete','abandoned','review','void')),
 config jsonb not null, formula text not null default 'v1', total int not null check(total between 1 and 100),
 points int not null default 0 check(points>=0), correct int not null default 0, combo int not null default 0,
 best_combo int not null default 0, violations int not null default 0, last_flag timestamptz,
 millis int not null default 0, check(correct between 0 and total), check(deadline>started)
);
create unique index if not exists vn_one_round on vn.rounds(uid) where state='active';
create index if not exists vn_round_history on vn.rounds(uid,season,finished desc);
create index if not exists vn_round_board on vn.rounds(season,state,points desc,finished);
-- A round is frozen on creation. Responses are written once by the locked RPC.
create table if not exists vn.questions (
 id uuid primary key default gen_random_uuid(), rid uuid not null references vn.rounds on delete cascade,
 ordinal integer not null, unique(rid,ordinal), word_id text not null references vn.bank,
 unique(rid,word_id), category text not null, level text not null, prompt text not null, options jsonb not null,
 answer integer not null check(answer between 0 and 3), issued timestamptz, expires timestamptz,
 choice integer check(choice between -1 and 3), responded timestamptz, elapsed integer check(elapsed>=0),
 score integer check(score>=0), request_id text, unique(rid, request_id)
);
create table if not exists vn.progress (
 uid uuid references vn.players on delete cascade, word_id text references vn.bank, streak integer not null check(streak>=0),
 last_seen timestamptz not null, primary key(uid,word_id)
);
create table if not exists vn.results (
 season text references vn.seasons, uid uuid references vn.players on delete cascade, place int not null check(place>0),
 snapshot jsonb not null, finalized_at timestamptz not null,
 primary key(season,uid), unique(season,place)
);
create table if not exists vn.rewards (
 id uuid primary key default gen_random_uuid(), season text not null, uid uuid not null, prize jsonb not null,
 unique(season,uid), foreign key(season,uid) references vn.results on delete cascade,
 granted timestamptz not null, expires timestamptz not null check(expires>granted)
);
create table if not exists vn.wallet (
 reward uuid primary key references vn.rewards on delete cascade, uid uuid not null references vn.players on delete cascade,
 xp integer not null check(xp>=0), coins integer not null check(coins>=0), gems integer not null check(gems>=0),
 inventory jsonb not null, claimed timestamptz not null
);
create index if not exists vn_inventory on vn.wallet(uid,claimed);
create table if not exists vn.messages (
 id uuid primary key default gen_random_uuid(), uid uuid not null references vn.players on delete cascade,
 key text not null, unique(uid,key), body text not null, sent timestamptz not null default now(), seen boolean not null default false
);
create index if not exists vn_inbox on vn.messages(uid,sent desc);
create table if not exists vn.achievements (
 uid uuid references vn.players on delete cascade, name text, earned timestamptz not null default now(), primary key(uid,name)
);
create table if not exists vn.audit (
 id bigint generated by default as identity primary key, actor uuid references vn.players on delete set null,
 season text, action text not null, detail jsonb not null default '{}', at_time timestamptz not null default now()
);
create table if not exists vn.flags (
 id bigint generated by default as identity primary key, uid uuid not null references vn.players on delete cascade,
 rid uuid references vn.rounds on delete cascade, reason text not null, request_id text, unique(rid,request_id),
 at_time timestamptz not null default now(), resolved timestamptz
);
create index if not exists vn_flags_pending on vn.flags(rid) where resolved is null;
create table if not exists vn.throttle (
 uid uuid references vn.players on delete cascade, bucket text not null, since timestamptz not null,
 calls int not null default 1, primary key(uid,bucket)
);
create table if not exists vn.positions (
 uid uuid references vn.players on delete cascade, scope text, place integer, observed timestamptz, primary key(uid,scope)
);
create or replace function vn.message(who uuid,k text,body text) returns void language sql as $$
 insert into vn.messages(uid,key,body) select who,k,body from vn.players where uid=who and notify on conflict do nothing
$$;
create or replace function vn.error(who uuid,r uuid,reason text) returns jsonb language plpgsql as $$
begin
 insert into vn.flags(uid,rid,reason,resolved) values(who,r,reason,now());
 return jsonb_build_object('error',reason);
end $$;
create or replace function vn.points(level text,combo int,elapsed int,ms int,conf jsonb) returns integer language sql immutable as $$
 select round(((conf->>'base')::numeric+(conf->>'bonus')::numeric*greatest(0,least(1,1-elapsed::numeric/ms)))*
 (case level when 'A1' then 1 when 'A2' then 1.1 when 'B1' then 1.2 when 'B2' then 1.4 when 'C1' then 1.6 when 'C2' then 2 end)*
 (case when combo>=16 then 1.5 when combo>=11 then 1.4 when combo>=8 then 1.3 when combo>=5 then 1.2 when combo>=3 then 1.1 when combo>=1 then 1 else 0 end))::int
$$;
create or replace function vn.league(lp bigint) returns text language sql stable as $$
 select l->>'name' from vn.settings s, jsonb_array_elements(s.defaults->'leagues') l
 where (l->>'min')::int<=lp order by (l->>'min')::int desc limit 1
$$;
create or replace view vn.valid as
 select r.* from vn.rounds r join vn.players p on p.uid=r.uid
 left join vn.memberships m on m.uid=r.uid and m.season=r.season
 left join vn.seasons s on s.id=r.season
 where r.state='complete' and (r.season is null or (not m.dq and s.status<>'CANCELLED'))
 and not p.suspended;
create or replace function vn.summary(who uuid) returns jsonb language sql stable as $$
 with stats as (select count(*) filter(where season is null) sessions,
 coalesce(sum(points),0) score, coalesce(sum(floor(points::numeric/(config->>'lpDivisor')::int)),0)::bigint lp,
 coalesce(sum(correct),0) correct, coalesce(sum(total),0) total, coalesce(sum(millis),0) ms,
 coalesce(max(best_combo),0) combo, coalesce(max(points) filter(where season is not null),0) best,
 count(distinct season) tours from vn.valid where uid=who),
 bank as (select count(*) mastered from vn.progress where uid=who and streak>=3),
 wallet as (select coalesce(sum(xp),0) xp,coalesce(sum(coins),0) coins,coalesce(sum(gems),0) gems from vn.wallet where uid=who),
 trophies as (select count(*) filter(where place=1) wins,count(*) filter(where place<=3) podium from vn.results where uid=who)
 select jsonb_build_object('id',who,'name',coalesce(handle,''),'avatar',coalesce(nullif(avatar,''),upper(left(handle,2)),'VN'),
 'sessions',sessions,'mastered',mastered,'xp',xp+correct*10,'lp',lp,'coins',coins,'gems',gems,'league',vn.league(lp),
 'highestLeague',coalesce(peak_league,vn.league(lp)),'wins',wins,'podium',podium,'tournaments',tours,
 'score',score,'best',best,'correct',correct,'total',total,'accuracy',coalesce(round(correct*100.0/nullif(total,0),2),0),
 'streak',combo,'bestStreak',combo,'avgMs',coalesce(round(ms::numeric/nullif(total,0)),0),
 'active',not suspended,'level',case when mastered>=2000 then 'Proficient' when mastered>=1000 then 'Advanced'
 when mastered>=500 then 'Upper-Intermediate' when mastered>=200 then 'Intermediate' when mastered>=50 then 'Elementary' else 'Beginner' end,
 'badges',coalesce((select jsonb_agg(name) from vn.achievements where uid=who),'[]'::jsonb)
 || coalesce((select jsonb_agg(prize->>'badge') from vn.rewards rw join vn.wallet w on w.reward=rw.id where rw.uid=who and prize->>'badge' is not null),'[]'::jsonb))
 from stats,bank,wallet,trophies,vn.players where uid=who
$$;

-- Narrow to the scoring rounds before computing any tie breakers. A previous season
-- reads frozen results, never the current user's mutable profile.
create or replace function vn.ranking(period text,sid text,cat text,lvl text,viewer uuid,scope text,filter_gid text,at_t timestamptz)
returns table(athlete uuid,pts bigint,hits bigint,qty bigint,duration bigint,reached timestamptz,peak int,place bigint,delta bigint)
language sql stable as $$
 with limits as (
 select case when period in ('day','week','month') then date_trunc(period, at_t at time zone (defaults->>'zone')) at time zone (defaults->>'zone') else '-infinity'::timestamptz end begin_at from vn.settings
 ), selected as (
 select r.*,row_number() over(partition by r.uid order by
   case when period='session' then r.finished end desc,
   r.points desc,r.correct desc,r.millis,r.finished,r.id) selection
 from vn.valid r,limits where r.finished>=begin_at and r.finished<=at_t
 and (period<>'tournament' or r.season=sid)
 and (scope='all' or (scope='friends' and (r.uid=viewer or exists(select 1 from vn.friends f where f.accepted and
   ((f.sender=r.uid and f.recipient=viewer) or (f.recipient=r.uid and f.sender=viewer)))))
   or (scope in ('team','class') and exists(select 1 from vn.members m join vn.groups g on g.id=m.gid
    join vn.members yours on yours.gid=m.gid and yours.uid=viewer where m.uid=r.uid and g.kind=scope and m.gid::text=filter_gid)))
 ), counted as (
 select * from selected where case when period='session' then selection=1
 when period='tournament' then selection<=case when config->>'mode'='three' then 3 else 1 end else true end
 ), scores as (
 select uid,points::bigint score,correct::bigint right_count,total::bigint n,millis::bigint elapsed,finished,best_combo
 from counted where cat='all' and lvl='all'
 union all
 select r.uid,sum(q.score),count(*) filter(where q.choice=q.answer),count(*),sum(q.elapsed),r.finished,r.best_combo
 from counted r join vn.questions q on q.rid=r.id where (cat<>'all' or lvl<>'all')
 and (cat='all' or q.category=cat) and (lvl='all' or q.level=lvl) group by r.uid,r.id,r.finished,r.best_combo
 ), agg as (
 select uid,sum(score)::bigint p,sum(right_count)::bigint h,sum(n)::bigint amount,sum(elapsed)::bigint ms,
 max(finished) achieved,max(best_combo) combo from scores group by uid
 )
 select uid,p,h,amount,ms,achieved,combo,row_number() over w,coalesce(lag(p) over w - p,0)
 from agg window w as (order by p desc,h::numeric/amount desc,ms,achieved,uid)
$$;
create or replace function vn.row_data(a uuid,p bigint,h bigint,n bigint,ms bigint,achieved timestamptz,combo int,pos bigint,gap bigint)
returns jsonb language sql stable as $$
 select (vn.summary(a)-'coins'-'gems'-'active')||jsonb_build_object(
 'rank',pos,'score',p,'correct',h,'total',n,'ms',ms,'avgMs',round(ms::numeric/n),
 'achievedAt',achieved,'accuracy',round(h*100.0/n,2),'gap',gap,'streak',combo,'bestStreak',combo)
$$;
create or replace function vn.board(who uuid,req jsonb,sid text,t timestamptz) returns jsonb language plpgsql as $$
declare
 p text:=coalesce(req->>'period','all'); sc text:=coalesce(req->>'scope','all'); cat text:=coalesce(req->>'category','all');
 lvl text:=coalesce(req->>'level','all'); grp text:=nullif(left(req->>'group',64),'all'); term text:=left(trim(coalesce(req->>'search','')),32);
 amount int:=least(100,greatest(1,coalesce((req->>'size')::int,20))); pg int:=least(10000,greatest(1,coalesce((req->>'page')::int,1)));
 k text; outp jsonb; last_rank int; curr int; myrow jsonb; season_row vn.seasons;
begin
 if p not in ('all','day','week','month','session','previous','tournament') or sc not in ('all','friends','team','class') then raise exception 'Filter tidak dikenal.'; end if;
 if p='previous' then
  select * into season_row from vn.seasons where finalized_at is not null and ends<=t order by ends desc limit 1;
 elsif p='tournament' then
  select * into season_row from vn.seasons where id=sid;
 end if;
 if p='previous' or season_row.finalized_at is not null then
  with filtered as (
   select r.uid,r.place,r.snapshot val from vn.results r where r.season=season_row.id
   and (cat='all' or season_row.config->>'category'=cat) and (lvl='all' or season_row.config->>'level'=lvl)
   and (sc='all' or (sc='friends' and (who=r.uid or exists(select 1 from vn.friends f where accepted and
    ((f.sender=r.uid and f.recipient=who) or (f.sender=who and f.recipient=r.uid)))))
   or (sc in ('class','team') and exists(select 1 from vn.groups g join vn.members a on g.id=a.gid and a.uid=r.uid
   join vn.members b on b.gid=g.id and b.uid=who where g.kind=sc and g.id::text=grp)))
  ), found as (select * from filtered where strpos(lower(val->>'name'),lower(term))>0)
  select jsonb_build_object('rows',coalesce((select jsonb_agg(val order by place) from (select * from found order by place offset (pg-1)*amount limit amount) sub),'[]'::jsonb),
   'total',(select count(*) from found),'self',(select val from filtered where uid=who),'now',t) into outp;
  return outp;
 end if;
 -- Record observations only for the unfiltered rankings; users cannot manufacture a badge via filters.
 k:=concat_ws('/',p,case when p='tournament' then sid end,sc,grp,cat,lvl);
 with allrows as materialized (
  select b.*,pos.place prior,pl.handle from vn.ranking(p,sid,cat,lvl,who,sc,grp,t) b
  join vn.players pl on pl.uid=b.athlete left join vn.positions pos on pos.uid=b.athlete and pos.scope=k
 ), found as (select * from allrows where strpos(lower(handle),lower(term))>0),
 page as (select * from found order by place offset (pg-1)*amount limit amount)
 select jsonb_build_object('rows',coalesce((select jsonb_agg(vn.row_data(athlete,pts,hits,qty,duration,reached,peak,place,delta)||
  jsonb_build_object('previous',prior) order by place) from page),'[]'::jsonb),
  'total',(select count(*) from found),'self',(select vn.row_data(athlete,pts,hits,qty,duration,reached,peak,place,delta)||
  jsonb_build_object('previous',prior) from allrows where athlete=who),'now',t) into outp;
 myrow:=outp->'self'; curr:=(myrow->>'rank')::int; last_rank:=(myrow->>'previous')::int;
 if curr is not null and sc='all' and cat='all' and lvl='all' and coalesce(grp,'')='' and p in ('tournament','all','week') then
  if last_rank is distinct from curr then
   insert into vn.positions values(who,k,curr,t) on conflict(uid,scope) do update set place=excluded.place,observed=excluded.observed;
   if last_rank is not null then
    perform vn.message(who,k||':'||last_rank||'>'||curr||':'||t::date,
     (case when curr<last_rank then 'Peringkat naik' else 'Peringkat turun' end)||' dari #'||last_rank||' ke #'||curr||'.');
    if p='tournament' and curr<last_rank then update vn.players set best_gain=greatest(best_gain,last_rank-curr) where uid=who; end if;
   end if;
   if curr<=10 then perform vn.message(who,k||':top10:'||date_trunc('week',t)::date,'Anda masuk 10 besar!'); end if;
  end if;
 end if;
 return outp;
end $$;
create or replace function vn.eligibility(who uuid,cfg jsonb) returns boolean language sql stable as $$
 select exists(select 1 from vn.players p join auth.users u on u.id=p.uid where p.uid=who and not p.suspended
 and p.handle is not null and not coalesce(u.is_anonymous,false) and (u.banned_until is null or u.banned_until<=now())
 and (u.email_confirmed_at is not null or u.phone_confirmed_at is not null))
 and ((select count(*) from vn.valid where uid=who and season is null)>=(cfg->>'minSessions')::int
 or (select count(*) from vn.progress where uid=who and streak>=3)>=(cfg->>'minWords')::int)
$$;
create or replace function vn.season_data(s vn.seasons,who uuid) returns jsonb language sql stable as $$
 select s.config||jsonb_build_object('leagues',(select jsonb_agg((v->>'min')::int order by ord) from jsonb_array_elements(s.config->'leagues') with ordinality x(v,ord)),'id',s.id,'status',s.status,'registrationAt',s.reg,'start',s.starts,'end',s.ends,'division','Open',
 'registered',(select count(*) from vn.memberships where season=s.id and not dq),
 'participants',(select count(distinct uid) from vn.rounds where season=s.id and state<>'void'),
 'joined',exists(select 1 from vn.memberships where season=s.id and uid=who and not dq),
 'attempts',(select count(*) from vn.rounds where season=s.id and uid=who and state<>'void'))
$$;
create or replace function vn.achieve(who uuid,stats jsonb) returns jsonb language plpgsql as $$
declare
 streak_days int; perfect int; fast int; top_ten int; gain int; entry record; unlocked boolean; output jsonb:='[]'; minpts int;
begin
 with days as (select distinct (finished at time zone (config->>'zone'))::date d from vn.valid where uid=who and season is null),
 periods as (select d-row_number() over(order by d)::int run from days)
 select coalesce(max(cnt),0) into streak_days from (select count(*) cnt from periods group by run) blocks;
 select coalesce(max((correct=total)::int),0),coalesce(max((millis<=(config->>'speedSeconds')::int*1000*total and correct*5>=4*total)::int),0)
 into perfect,fast from vn.valid where uid=who and season is not null;
 select count(*) into top_ten from vn.results where uid=who and place<=10;
 select best_gain into gain from vn.players where uid=who;
 select (v->>'min')::int into minpts from vn.settings, jsonb_array_elements(defaults->'leagues') v where v->>'name'=stats->>'league';
 update vn.players set peak_league=stats->>'league',peak_min=minpts where uid=who and (peak_league is null or minpts>peak_min);
 if found and minpts>0 then perform vn.message(who,'league:'||minpts,'Promosi liga '||(stats->>'league')||'!'); end if;
 for entry in select * from (values
 ('First Competition',(stats->>'tournaments')::int,1),('First Victory',(stats->>'wins')::int,1),('Weekend Warrior',(stats->>'tournaments')::int,5),
 ('Consistent Learner',streak_days,7),('Word Collector',(stats->>'mastered')::int,100),('Vocabulary Expert',(stats->>'mastered')::int,1000),
 ('Perfect Accuracy',perfect,1),('Combo Master',(stats->>'bestStreak')::int,20),('Speed Demon',fast,1),
 ('Champion x5',(stats->>'wins')::int,5),('Champion x10',(stats->>'wins')::int,10),('Grandmaster',(stats->>'lp')::int,60000),
 ('Legend',(stats->>'lp')::int,100000),('Comeback Hero',gain,10),('Top 10 Club',top_ten,1),('Hall of Famer',(stats->>'wins')::int,1)
 ) as goals(name,value,target) loop
  if entry.value>=entry.target then
   insert into vn.achievements(uid,name) values(who,entry.name) on conflict do nothing;
   if found then perform vn.message(who,'badge:'||entry.name,'Lencana baru · '||entry.name); end if;
   unlocked:=true;
  else
   unlocked:=exists(select 1 from vn.achievements a where a.uid=who and a.name=entry.name);
  end if;
  output:=output||jsonb_build_object('name',entry.name,'target',entry.target,'value',entry.value,'unlocked',unlocked);
 end loop;
 return output;
end $$;

create or replace function vn.advance(sid text,t timestamptz,until_state text default 'REWARDS_AVAILABLE') returns void language plpgsql as $$
declare s vn.seasons; old text; n int;
begin
 select * into s from vn.seasons where id=sid for update;
 if not found or s.status in ('ARCHIVED','CANCELLED') then return; end if;
 loop
  old:=s.status;
  if old='UPCOMING' and t>=s.reg then s.status:='REGISTRATION_OPEN';
  elsif old='REGISTRATION_OPEN' and t>=s.starts then s.status:='LIVE';
  elsif old='LIVE' and t>=s.ends then
   update vn.rounds set state='abandoned',finished=deadline where season=s.id and state='active';
   s.status:='ENDED';
  elsif old='ENDED' then s.status:='UNDER_REVIEW';
  elsif old='UNDER_REVIEW' then
   if exists(select 1 from vn.rounds where season=s.id and state='review') then return; end if;
   -- Reconcile every retained score against server-recorded questions before sealing it.
   if exists(select 1 from vn.valid r where r.season=s.id and
    (r.finished>s.ends or r.finished>r.deadline or
    (select count(*) from vn.questions q where q.rid=r.id and q.responded is not null)<>r.total
     or (select sum(q.score) from vn.questions q where q.rid=r.id)<>r.points
     or (select count(*) from vn.questions q where q.rid=r.id and q.answer=q.choice)<>r.correct))
   then raise exception 'Data ronde tidak konsisten, tinjau sebelum finalisasi.'; end if;
   insert into vn.results(season,uid,place,snapshot,finalized_at)
   select s.id,athlete,place,vn.row_data(athlete,pts,hits,qty,duration,reached,peak,place,delta)||
   jsonb_build_object('season',s.id,'category',s.config->>'category','division','Open','date',s.ends),t
   from vn.ranking('tournament',s.id,'all','all',null,'all',null,t);
   s.status:='FINALIZED';
   perform vn.message(uid,s.id||':result',case when place=1 then 'Juara ' else 'Turnamen selesai · ' end||s.id||' · #'||place)
    from vn.results where season=s.id;
  elsif old='FINALIZED' then
   select count(*) into n from vn.results where season=s.id;
   insert into vn.rewards(season,uid,prize,granted,expires)
    select s.id,uid,s.config->'prizes'->(case when place<=3 then place-1 when place<=ceil(n*0.1) then 3 when place<=ceil(n*0.25) then 4 else 5 end),
     t,case when (s.config->>'expiryDays')::int=0 then 'infinity'::timestamptz else t+make_interval(days=>(s.config->>'expiryDays')::int) end
    from vn.results where season=s.id on conflict do nothing;
   perform vn.message(uid,s.id||':prize','Hadiah '||s.id||' siap diklaim.') from vn.rewards where season=s.id;
   s.status:='REWARDS_AVAILABLE';
  elsif old='REWARDS_AVAILABLE' and t>=s.ends+interval '7 days' then s.status:='ARCHIVED';
  else exit; end if;
  update vn.seasons set status=s.status,updated_at=t,finalized_at=case when s.status='FINALIZED' then t else finalized_at end where id=s.id;
  insert into vn.audit(season,action,at_time) values(s.id,s.status,t);
  if until_state=s.status then exit; end if;
 end loop;
end $$;
create or replace function vn.tick() returns void language plpgsql security definer set search_path=pg_catalog,vn set timezone='UTC' as $$
declare d date; localweek date; z text; t timestamptz:=vn.server_time(); c jsonb; row_s vn.seasons; k text;
begin
 if not pg_try_advisory_xact_lock(401560091) then return; end if;
 select defaults,defaults->>'zone',last_week into c,z,d from vn.settings for update;
 localweek:=date_trunc('week',t at time zone z)::date;
 d:=coalesce(d,localweek);
 while d<=localweek loop
  k:=to_char(d,'"WVT-"IYYY-"W"IW');
  if not exists(select 1 from vn.seasons where id=k or (status<>'CANCELLED' and starts<((d+7)::timestamp at time zone z) and ends>((d+4+time '18:00') at time zone z))) then
   insert into vn.seasons(id,reg,starts,ends,config,status)
   values(k,(d+1)::timestamp at time zone z,(d+4+time '18:00') at time zone z,(d+7)::timestamp at time zone z,c,'UPCOMING') on conflict do nothing;
  end if;
  d:=d+7;
 end loop;
 for row_s in select * from vn.seasons where status not in ('CANCELLED','ARCHIVED') order by starts loop
  perform vn.advance(row_s.id,t);
  if t>=row_s.reg and t<row_s.ends then
   k:=case when t>=row_s.ends-interval '1 hour' then 'Segera berakhir' when t>=row_s.starts then 'Turnamen dimulai'
    when t>=row_s.starts-interval '1 hour' then 'Segera dimulai' else 'Pendaftaran dibuka' end;
   insert into vn.messages(uid,key,body)
   select uid,row_s.id||k,k||' · '||row_s.id from vn.players p where notify and not suspended and
    (k='Pendaftaran dibuka' or exists(select 1 from vn.memberships m where m.season=row_s.id and m.uid=p.uid))
    and not exists(select 1 from vn.messages a where a.uid=p.uid and a.key=row_s.id||k) on conflict do nothing;
  end if;
 end loop;
 perform vn.message(r.uid,'expires:'||r.id,'Hadiah '||r.season||' kedaluwarsa dalam 24 jam.')
 from vn.rewards r where r.expires>t and r.expires<=t+interval '1 day' and not exists(select 1 from vn.wallet where reward=r.id);
 update vn.settings set last_tick=t,last_week=localweek,last_error=null;
exception when others then
 update vn.settings set failures=failures+1,last_error=sqlerrm;
 insert into vn.audit(action,detail) values('scheduler_error',jsonb_build_object('reason',sqlerrm));
end $$;
create or replace function vn.present(r vn.rounds,t timestamptz) returns jsonb language plpgsql as $$
declare q vn.questions; answer_view jsonb;
begin
 if r.id is null then return null; end if;
 answer_view:=jsonb_build_object('now',t,'practice',r.season is null,'score',r.points,'correct',r.correct,'count',r.total,
  'streak',r.combo,'violations',r.violations,'ms',r.millis,'review',r.state='review');
 if r.state<>'active' then return answer_view||jsonb_build_object('done',true,'abandoned',r.state in ('abandoned','void')); end if;
 select * into q from vn.questions where rid=r.id and responded is null order by ordinal limit 1;
 return answer_view||jsonb_build_object('token',r.id,'index',q.ordinal,'seconds',(r.config->>'seconds')::int,
  'deadline',q.expires,'roundEnd',r.deadline,'question',jsonb_build_object('id',q.id,'prompt',q.prompt,'options',q.options,'category',q.category,'level',q.level));
end $$;
create or replace function vn.play(who uuid,act text,req jsonb,s vn.seasons,t timestamptz) returns jsonb language plpgsql as $$
declare
 r vn.rounds; q vn.questions; cfg jsonb; b vn.bank; c text; l text; levels text[]; i int; n int; lim int; diff text;
 guessed int; amt int; elapsed_ms int; mark text:=req->>'requestId'; opts jsonb; dt timestamptz;
 practice boolean:=coalesce((req->>'practice')::boolean,false); sid text; early int; maxpts int;
begin
 if act<>'abandon' and coalesce(length(mark),0) not between 1 and 128 then raise exception 'ID permintaan tidak valid.'; end if;
 if req ?| array['score','points','correct','ms','elapsed','total','xp','now','user_id'] then return vn.error(who,null,'Pengiriman skor ditolak.'); end if;
 if act='start' then
  select * into r from vn.rounds where uid=who and request_id=mark;
  if found then return vn.present(r,t); end if;
  if exists(select 1 from vn.rounds where uid=who and state='active') then return vn.error(who,null,'Selesaikan ronde aktif terlebih dahulu.'); end if;
  if practice then
   select defaults || jsonb_build_object('count',5,'category',coalesce(req->>'category','all'),'level',coalesce(req->>'level','all')) into cfg from vn.settings;
  else
   sid:=s.id; cfg:=s.config;
   if sid is null or s.status<>'LIVE' or t<s.starts or t>=s.ends or not vn.eligibility(who,cfg)
   or not exists(select 1 from vn.memberships where uid=who and season=sid and not dq) then raise exception 'Ronde belum dibuka atau syarat belum terpenuhi.'; end if;
   if (select count(*) from vn.rounds where uid=who and season=sid and state<>'void')>=(cfg->>'limit')::int then raise exception 'Jatah percobaan habis.'; end if;
  end if;
  n:=(cfg->>'count')::int; lim:=(cfg->>'seconds')::int; c:=cfg->>'category'; l:=cfg->>'level';
  select array_agg(level order by level) into levels from (
   select level,count(*) available from vn.bank where (c='all' or category=c) and (l='all' or level=l) group by level
  ) bank_counts where available>=least(4,n);
  if levels is null then raise exception 'Bank soal belum mencukupi. Pilih filter lain.'; end if;
  -- Same difficulty order for all competitors, preserving the exact maximum after combo bonuses.
  -- A sparse level is filled deterministically by the next available bucket, never by client choice.
  insert into vn.rounds(uid,season,config,total,request_id,started,deadline)
   values(who,sid,cfg,n,mark,t,t+make_interval(secs=>n*lim)) returning * into r;
  for i in 1..n loop
   diff:=levels[1+(i-1)%cardinality(levels)];
   select bk.* into b from vn.bank bk
   where bk.level=any(levels) and (c='all' or bk.category=c) and not exists(select 1 from vn.questions qq where qq.rid=r.id and qq.word_id=bk.id)
   order by (bk.level<>diff),bk.level,random() limit 1;
   if not found then raise exception 'Bank soal belum mencukupi. Pilih filter lain.'; end if;
   select jsonb_agg(item order by random()) into opts from (
    (select value item from jsonb_array_elements_text(b.distractors) order by random() limit 3) union all select b.meaning
   ) x;
   insert into vn.questions(rid,ordinal,word_id,category,level,prompt,options,answer)
   values(r.id,i,b.id,b.category,b.level,b.word,opts,(select ord-1 from jsonb_array_elements_text(opts) with ordinality x(v,ord) where v=b.meaning));
  end loop;
  t:=vn.server_time();dt:=t+make_interval(secs=>n*lim);
  if not practice and dt>s.ends then raise exception 'Sisa waktu turnamen tidak cukup.'; end if;
  update vn.rounds set started=t,deadline=dt where id=r.id returning * into r;
  update vn.questions set issued=t,expires=t+make_interval(secs=>lim) where rid=r.id and ordinal=1;
  return vn.present(r,t);
 end if;
 select * into r from vn.rounds where uid=who and id::text=req->>'token' for update;
 if not found then return vn.error(who,null,'Token ronde tidak valid.'); end if;
 if act='answer' and exists(select 1 from vn.questions where rid=r.id and request_id=mark and id::text=req->>'id' and responded is not null) then return vn.present(r,t); end if;
 if r.state<>'active' or t>=r.deadline or (r.season is not null and (s.status<>'LIVE' or t>=s.ends or s.id is distinct from r.season)) then
  return vn.error(who,r.id,'Ronde telah ditutup.');
 end if;
 if act='abandon' then
  update vn.rounds set state='abandoned',finished=t where id=r.id; return '{"ok":true}';
 elsif act='flag' then
  if (r.last_flag is null or r.last_flag<=t-interval '1 second') then
   insert into vn.flags(uid,rid,reason,request_id,at_time) values(who,r.id,'Perpindahan tab',mark,t) on conflict do nothing;
   if found then update vn.rounds set violations=violations+1,last_flag=t where id=r.id returning * into r; end if;
  end if;
  return jsonb_build_object('violations',r.violations);
 end if;
 select * into q from vn.questions where rid=r.id and responded is null order by ordinal limit 1;
 if q.id::text is distinct from req->>'id' or exists(select 1 from vn.questions where rid=r.id and request_id=mark)
  then return vn.error(who,r.id,'Soal tidak aktif atau sudah dijawab.'); end if;
 if coalesce(req->>'choice','')!~'^(-1|[0-3])$' then return vn.error(who,r.id,'Pilihan tidak valid.'); end if;
 lim:=(r.config->>'seconds')::int;
 elapsed_ms:=least(lim*1000,greatest(0,floor(extract(epoch from t-q.issued)*1000)::int));
 guessed:=case when t>=q.expires then -1 else (req->>'choice')::int end;
 r.combo:=case when guessed=q.answer then r.combo+1 else 0 end;
 amt:=vn.points(q.level,r.combo,elapsed_ms,lim*1000,r.config);
 if elapsed_ms<250 and guessed>=0 then insert into vn.flags(uid,rid,reason,at_time) values(who,r.id,'Respons <250 ms',t); end if;
 update vn.questions set responded=t,choice=guessed,score=amt,elapsed=elapsed_ms,request_id=mark where id=q.id;
 update vn.rounds set points=points+amt,correct=correct+(guessed=q.answer)::int,combo=r.combo,
  best_combo=greatest(best_combo,r.combo),millis=floor(extract(epoch from t-started)*1000)::int where id=r.id returning * into r;
 if q.ordinal<r.total then
  update vn.questions set issued=t,expires=least(r.deadline,t+make_interval(secs=>lim)) where rid=r.id and ordinal=q.ordinal+1;
 else
  select sum(vn.points(level,ordinal,0,lim*1000,r.config)) into maxpts from vn.questions where rid=r.id;
  if r.points>maxpts then raise exception 'Skor di luar rentang.'; end if;
  select count(*) into early from vn.questions where rid=r.id and elapsed<250 and choice>=0;
  if early>=3 or r.violations>=3 or (select count(distinct choice)=1 and min(choice)>=0 and count(*)>=10 from vn.questions where rid=r.id) then
   if r.season is null then r.state:='abandoned'; else r.state:='review'; end if;
   insert into vn.flags(uid,rid,reason,at_time) values(who,r.id,'Ronde ditahan untuk peninjauan',t);
  else
   r.state:='complete';
   if r.season is null then
    if not exists(select 1 from vn.questions where rid=r.id and choice>=0) then r.state:='abandoned';
    else
     insert into vn.progress as p(uid,word_id,streak,last_seen)
     select who,word_id,(choice=answer)::int,t from vn.questions where rid=r.id
     on conflict(uid,word_id) do update set streak=case when excluded.streak=1 then p.streak+1 else 0 end,last_seen=t;
    end if;
   end if;
   if r.state='complete' and r.points>coalesce((select max(points) from vn.valid where uid=who and season is not distinct from r.season),0)
    then perform vn.message(who,'best:'||r.id,'Rekor pribadi baru · '||r.points||' poin'); end if;
  end if;
  update vn.rounds set state=r.state,finished=t where id=r.id returning * into r;
 end if;
 return vn.present(r,t);
end $$;

create or replace function vn.manage(who uuid,req jsonb,t timestamptz) returns jsonb language plpgsql as $$
declare
 op text:=req->>'op'; sid text:=req->>'season'; target uuid; s vn.seasons; c jsonb:=req->'config';
 monday date; z text; reason text:=left(coalesce(req->>'reason',''),300); start_t timestamptz; end_t timestamptz; reg_t timestamptz; ls jsonb; n int;
begin
 if not exists(select 1 from vn.admins where uid=who) then raise exception 'Akses khusus admin.'; end if;
 if op='report' then
  return jsonb_build_object(
  'metrics',(select jsonb_build_object(
   'registrations',(select count(*) from vn.memberships where season=sid),
   'activeParticipants',count(distinct uid),'completed',count(*) filter(where state='complete'),
   'averageAttempts',coalesce(round(count(*)::numeric/nullif(count(distinct uid),0),2),0),
   'averageScore',coalesce(round(avg(points) filter(where state='complete')),0),
   'averageAccuracy',coalesce(round(100.*sum(correct) filter(where state='complete')/nullif(sum(total) filter(where state='complete'),0),2),0),
   'completionRate',coalesce(round(100.*count(*) filter(where state='complete')/nullif(count(*),0),2),0),
   'weeklyActive',(select count(distinct uid) from vn.valid where finished>=t-interval '7 days'),
   'monthlyActive',(select count(distinct uid) from vn.valid where finished>=t-interval '30 days'),
   'practiceToday',(select count(*) from vn.valid where season is null and finished>=date_trunc('day',t)),
   'masteredWords',(select count(*) from vn.progress where streak>=3),
   'returningPlayers',(select count(*) from vn.memberships m where m.season=sid and exists(select 1 from vn.memberships b where b.uid=m.uid and b.joined<m.joined)),
   'claims',(select count(*) from vn.wallet w join vn.rewards r on r.id=w.reward where r.season=sid),
   'pendingReview',count(*) filter(where state='review'),
   'validationFailures',(select count(*) from vn.flags where resolved is not null),
   'schedulerFailures',(select failures from vn.settings)) from vn.rounds where season=sid),
  'participants',coalesce((select jsonb_agg(jsonb_build_object('id',p.uid,'name',p.handle,
     'attempts',(select count(*) from vn.rounds r where r.uid=p.uid and r.season=sid),
     'score',coalesce(b.pts,0),'disqualified',m.dq)) from vn.memberships m join vn.players p on m.uid=p.uid
     left join vn.ranking('tournament',sid,'all','all',who,'all',null,t) b on b.athlete=m.uid where m.season=sid),'[]'::jsonb),
  'flags',coalesce((select jsonb_agg(info) from (select jsonb_build_object('id',p.uid,'name',p.handle,'reason',f.reason,'date',f.at_time,'resolved',f.resolved) info
   from vn.flags f join vn.players p using(uid) left join vn.rounds r on r.id=f.rid where r.season=sid or f.rid is null order by f.id desc limit 250) sub),'[]'::jsonb),
  'logs',coalesce((select jsonb_agg(info) from (select jsonb_build_object('action',a.action,'reason',a.detail->>'reason','date',a.at_time,'season',a.season) info
    from vn.audit a order by a.id desc limit 150) sub),'[]'::jsonb),
  'seasons',coalesce((select jsonb_agg(vn.season_data(sub,who) order by sub.starts desc) from vn.seasons sub),'[]'::jsonb));
 end if;
 if op='tick' then perform vn.tick(); return '{"ok":true}'; end if;
 perform pg_advisory_xact_lock(401560091);
 if op='create' and c is null then
  select defaults->>'zone' into z from vn.settings;
  select date_trunc('week',greatest(t,max(ends)) at time zone z)::date into monday from vn.seasons;
  while (monday+4+time '18:00') at time zone z<=t or exists(select 1 from vn.seasons where id=to_char(monday,'"WVT-"IYYY-"W"IW')) loop
   monday:=monday+7;
  end loop;
  sid:=to_char(monday,'"WVT-"IYYY-"W"IW');
  c:=jsonb_build_object('registrationAt',(monday+1)::timestamp at time zone z,
   'start',(monday+4+time '18:00') at time zone z,'end',(monday+7)::timestamp at time zone z);
 end if;
 select * into s from vn.seasons where id=sid for update;
 if op='create' and found then raise exception 'ID turnamen sudah dipakai.'; end if;
 if op<>'create' and not found then raise exception 'Musim tidak ditemukan.'; end if;
 if op in ('configure','create') then
  if s.id is not null and (t>=s.starts or s.status not in ('UPCOMING','REGISTRATION_OPEN')) then raise exception 'Aturan sudah dikunci.'; end if;
  if c is null or jsonb_typeof(c)<>'object' then raise exception 'Konfigurasi wajib diisi.'; end if;
  c:=coalesce(s.config,(select defaults from vn.settings))||jsonb_strip_nulls(c);
  reg_t:=coalesce((c->>'registrationAt')::timestamptz,s.reg);start_t:=coalesce((c->>'start')::timestamptz,s.starts);
  end_t:=coalesce((c->>'end')::timestamptz,s.ends);
  if op='create' and coalesce(sid,'')='' then sid:=to_char(start_t at time zone (c->>'zone'),'"WVT-"IYYY-"W"IW'); end if;
  if sid!~'^[A-Za-z0-9_-]{2,40}$' or not exists(select 1 from pg_timezone_names where name=c->>'zone') or start_t<=t
    or (c->>'count')::int not between 1 and 100 or (c->>'seconds')::int not between 3 and 120 or (c->>'limit')::int not between 1 and 20
    or (c->>'minSessions')::int not between 0 and 1000 or (c->>'minWords')::int not between 0 and 24064
    or (c->>'base')::int not between 1 and 1000 or (c->>'bonus')::int not between 0 and 1000
    or (c->>'lpDivisor')::int not between 1 and 10000 or (c->>'expiryDays')::int not between 0 and 3650 or c->>'mode' not in ('best','three')
    or jsonb_array_length(c->'prizes')<>6 or jsonb_array_length(c->'leagues')<>8 or end_t-start_t<make_interval(secs=>(c->>'seconds')::int*(c->>'count')::int)
    or exists(select 1 from vn.seasons where status<>'CANCELLED' and id<>sid and starts<end_t and ends>start_t)
    or exists(select 1 from jsonb_array_elements(c->'prizes') p where jsonb_typeof(p)<>'object'
     or coalesce((p->>'xp')::int,0) not between 0 and 1000000 or coalesce((p->>'coins')::int,0) not between 0 and 1000000
     or coalesce((p->>'gems')::int,0) not between 0 and 1000000 or p ?|array['voucher','cash','sponsor'])
    then raise exception 'Jadwal bertabrakan atau konfigurasi di luar batas.'; end if;
  select jsonb_agg(jsonb_build_object('name',vn.defaults()->'leagues'->(ord::int-1)->>'name','min',coalesce(v->>'min',v#>>'{}')::int) order by ord)
   into ls from jsonb_array_elements(c->'leagues') with ordinality x(v,ord);
  if (ls->0->>'min')::int<>0 or exists(select 1 from (select (v->>'min')::int pt,lag((v->>'min')::int) over(order by ord) prev
      from jsonb_array_elements(ls) with ordinality x(v,ord)) a where pt is null or pt<=prev) then raise exception 'Batas liga harus meningkat.'; end if;
  c:=(c-'start'-'end'-'registrationAt')||jsonb_build_object('leagues',ls);
  select count(*) into n from vn.bank where ((c->>'category')='all' or category=c->>'category') and ((c->>'level')='all' or level=c->>'level');
  if n<(c->>'count')::int then raise exception 'Bank soal belum mencukupi.'; end if;
  update vn.settings set defaults=defaults||jsonb_build_object('zone',c->>'zone','leagues',ls);
  insert into vn.seasons(id,reg,starts,ends,config,status) values(sid,reg_t,start_t,end_t,c,case when reg_t<=t then 'REGISTRATION_OPEN' else 'UPCOMING' end)
   on conflict(id) do update set reg=reg_t,starts=start_t,ends=end_t,config=c,status=excluded.status,updated_at=t;
  perform vn.message(uid,'config:'||sid||':'||t,'Jadwal atau aturan '||sid||' berubah. Tinjau sebelum bermain.') from vn.memberships where season=sid;
 elsif op in ('finalize','distribute') then
  if t<s.ends or s.status='CANCELLED' then raise exception 'Turnamen belum berakhir atau dibatalkan.'; end if;
  perform vn.advance(sid,t,case when op='finalize' then 'FINALIZED' else 'REWARDS_AVAILABLE' end);
  if exists(select 1 from vn.seasons where id=sid and status='UNDER_REVIEW') then raise exception 'Selesaikan peninjauan terlebih dahulu.'; end if;
 elsif op in ('cancel','disqualify','clear') then
  if s.finalized_at is not null or s.status='CANCELLED' or nullif(trim(reason),'') is null then raise exception 'Hasil terkunci atau alasan belum diisi.'; end if;
  if op='cancel' then
   update vn.seasons set status='CANCELLED',updated_at=t where id=sid;
   update vn.rounds set state='abandoned',finished=t where season=sid and state='active';
   perform vn.message(uid,sid||':cancel','Turnamen dibatalkan · '||reason) from vn.memberships where season=sid;
  else
   target:=(req->>'id')::uuid;
   update vn.memberships set dq=op='disqualify' where uid=target and season=sid;
   if not found then raise exception 'Peserta tidak ditemukan.'; end if;
   update vn.rounds set state=case when op='clear' then 'complete' else 'abandoned' end,finished=coalesce(finished,t)
    where season=sid and uid=target and (state='review' or (state='active' and op='disqualify'));
   update vn.flags set resolved=t where rid in (select id from vn.rounds where season=sid and uid=target) and resolved is null;
   perform vn.message(target,sid||':'||op||t,case when op='clear' then 'Lolos peninjauan · ' else 'Diskualifikasi · ' end||reason);
  end if;
 else raise exception 'Perintah admin tidak dikenal.'; end if;
 insert into vn.audit(actor,season,action,detail,at_time) values(who,sid,op,req,t);
 return jsonb_build_object('ok',true,'season',sid);
end $$;

create or replace function vn.state(who uuid,s vn.seasons,t timestamptz) returns jsonb language plpgsql as $$
declare stats jsonb; badges jsonb; r vn.rounds; tour record;
begin
 stats:=vn.summary(who);
 badges:=vn.achieve(who,stats);
 select place,pts into tour from vn.ranking('tournament',s.id,'all','all',who,'all',null,t) where athlete=who;
 select * into r from vn.rounds where uid=who and state='active';
 return jsonb_build_object(
  'now',t,'me',stats||jsonb_build_object('eligible',vn.eligibility(who,s.config),
   'rank',(select place from vn.ranking('all',s.id,'all','all',who,'all',null,t) where athlete=who),
   'weeklyRank',(select place from vn.ranking('week',s.id,'all','all',who,'all',null,t) where athlete=who),
   'tournamentRank',tour.place,'score',coalesce(tour.pts,0),
   'gap',(select delta from vn.ranking('all',s.id,'all','all',who,'all',null,t) where athlete=who)),
  'achievements',badges,'season',vn.season_data(s,who),'active',vn.present(r,t),'admin',exists(select 1 from vn.admins where uid=who),
  'prefs',jsonb_build_object('enabled',(select notify from vn.players where uid=who)),
  'rewards',coalesce((select jsonb_agg(jsonb_build_object('coins',0,'xp',0,'gems',0)||rw.prize||
      jsonb_build_object('id',rw.id,'season',rw.season,'claimedAt',w.claimed,'expiresAt',case when isfinite(rw.expires) then rw.expires end) order by rw.granted desc)
    from vn.rewards rw left join vn.wallet w on w.reward=rw.id where rw.uid=who),'[]'::jsonb),
  'notifications',coalesce((select jsonb_agg(item) from (select jsonb_build_object('id',id,'text',body,'date',sent,'read',seen) item
    from vn.messages where uid=who order by sent desc limit 100) sub),'[]'::jsonb),
  'history',coalesce((select jsonb_agg(snapshot order by finalized_at desc) from vn.results where uid=who),'[]'::jsonb),
  'friends',coalesce((select jsonb_agg(jsonb_build_object('id',p.uid,'name',p.handle,'status',case when f.accepted then 'accepted' when f.sender=who then 'outgoing' else 'incoming' end))
    from vn.friends f join vn.players p on p.uid=case when f.sender=who then f.recipient else f.sender end where who in (f.sender,f.recipient)),'[]'::jsonb),
  'groups',coalesce((select jsonb_agg(jsonb_build_object('id',g.id,'kind',g.kind,'name',g.name,'code',g.code)) from vn.groups g join vn.members m on m.gid=g.id where m.uid=who),'[]'::jsonb));
end $$;

create or replace function public.vn_competition(action text,payload jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,vn set timezone='UTC' as $$
declare
 who uuid:=auth.uid(); t timestamptz:=vn.server_time(); pl vn.players; s vn.seasons;
 nm text; op text:=payload->>'op'; target uuid; sid text; calls_n int; kind_b text; cap int;
begin
 if who is null or not exists(select 1 from auth.users u where u.id=who and not coalesce(u.is_anonymous,false)
  and (u.email_confirmed_at is not null or u.phone_confirmed_at is not null) and (u.banned_until is null or u.banned_until<=t))
 then raise exception 'Masuk dengan akun terverifikasi.' using errcode='42501'; end if;
 if coalesce(jsonb_typeof(payload),'')<>'object' or pg_column_size(payload)>20000 then raise exception 'Permintaan tidak valid.'; end if;
 insert into vn.players(uid) values(who) on conflict do nothing;
 select * into pl from vn.players where uid=who for update;
 if pl.suspended then raise exception 'Akun ditangguhkan.' using errcode='42501'; end if;
 t:=vn.server_time();
 kind_b:=case when action='answer' then 'answer' when action in ('state','board','hall') then 'read' else 'write' end;
 cap:=case kind_b when 'answer' then 180 when 'read' then 90 else 50 end;
 insert into vn.throttle as th(uid,bucket,since) values(who,kind_b,t)
 on conflict(uid,bucket) do update set
  since=case when th.since<=t-interval '1 minute' then t else th.since end,
  calls=case when th.since<=t-interval '1 minute' then 1 else least(cap+1,th.calls+1) end returning calls into calls_n;
 if calls_n>cap then
  if not exists(select 1 from vn.flags where uid=who and reason='Batas permintaan' and at_time>t-interval '1 minute')
   then perform vn.error(who,null,'Batas permintaan'); end if;
  return jsonb_build_object('error','Terlalu banyak permintaan. Coba lagi sebentar.');
 end if;
 if action in ('state','start','register','board') and exists(select 1 from vn.settings where last_tick is null or last_tick<t-interval '1 minute'
  or (t at time zone (defaults->>'zone'))::date>=last_week+7) then perform vn.tick(); end if;
 if action='admin' then return vn.manage(who,payload,t); end if;
 if action in ('state','start','register','board','answer','flag','abandon') then
  update vn.rounds set state='abandoned',finished=deadline where uid=who and state='active' and deadline<=t;
  if action in ('answer','flag','abandon') then
   select season into sid from vn.rounds where uid=who and id::text=payload->>'token';
  elsif action in ('start','register','board') then sid:=nullif(payload->>'season','all'); end if;
  if sid is not null then select * into s from vn.seasons where id=sid for share;
  else
   select * into s from vn.seasons where status<>'CANCELLED' and ends>t order by starts limit 1;
   if not found then select * into s from vn.seasons order by starts desc limit 1; end if;
  end if;
  if action='state' then
   if s.id is null then raise exception 'Jadwal turnamen belum tersedia.'; end if;
   return vn.state(who,s,t);
  end if;
  if action='board' then return vn.board(who,payload,s.id,t); end if;
 end if;
 if action='profile' then
  nm:=normalize(trim(payload->>'name'),NFKC);
  if nm is null or nm!~'^[[:alnum:]_]{3,16}$' or lower(nm)~'(anjing|bangsat|kontol|memek|ngentot|fuck|shit|admin|moderator)'
    or coalesce(payload->>'avatar','') ~ '[<>&[:cntrl:]]' then raise exception 'Nama atau avatar tidak valid.'; end if;
  update vn.players set handle=nm,avatar=coalesce(payload->>'avatar',''),updated_at=t where uid=who;
 elsif action='hall' then
  return jsonb_build_object('rows',coalesce((select jsonb_agg(a.snapshot order by ss.ends desc,a.place) from vn.results a join vn.seasons ss on ss.id=a.season
   where (coalesce(payload->>'season','all')='all' or payload->>'season'=a.season)
    and (coalesce(payload->>'year','all')='all' or extract(year from (ss.ends-interval '1 second') at time zone (ss.config->>'zone'))::text=payload->>'year')
    and (coalesce(payload->>'month','all')='all' or extract(month from (ss.ends-interval '1 second') at time zone (ss.config->>'zone'))::int=(nullif(payload->>'month','all'))::int)
    and (coalesce(payload->>'category','all')='all' or ss.config->>'category'=payload->>'category')
    and lower(coalesce(payload->>'division','all')) in ('open','all')),'[]'::jsonb));
 elsif action='prefs' then update vn.players set notify=(payload->>'enabled')::boolean where uid=who;
 elsif action='read' then update vn.messages set seen=true where uid=who and not seen;
 elsif action='claim' then
  insert into vn.wallet(reward,uid,xp,coins,gems,inventory,claimed)
    select a.id,who,coalesce((a.prize->>'xp')::int,0),coalesce((a.prize->>'coins')::int,0),
     coalesce((a.prize->>'gems')::int,0),a.prize,t from vn.rewards a
    where a.uid=who and a.expires>t and (payload->>'id'='all' or a.id::text=payload->>'id') on conflict do nothing;
  if not found then return jsonb_build_object('error','Tidak ada hadiah yang dapat diklaim.'); end if;
 elsif pl.handle is null then raise exception 'Buat nama pemain terlebih dahulu.';
 elsif action='social' then
  nm:=normalize(trim(payload->>'name'),NFKC);
  if op='friend' then
   select uid into target from vn.players where lower(handle)=lower(nm) and not suspended;
   if target is null or target=who then raise exception 'Pemain tidak ditemukan.'; end if;
   insert into vn.friends values(who,target,false,t) on conflict do nothing;
  elsif op='accept' then update vn.friends set accepted=true where sender::text=payload->>'id' and recipient=who;
  elsif op='remove' then delete from vn.friends where (sender=who and recipient::text=payload->>'id') or (recipient=who and sender::text=payload->>'id');
  elsif op in ('create','join') then
   if op='create' then
    if nm~'[<>&[:cntrl:]]' then raise exception 'Nama grup tidak valid.'; end if;
    insert into vn.groups(name,kind) values(nm,payload->>'kind') returning id into target;
   else
    select id into target from vn.groups where code=upper(trim(payload->>'code'));
    if target is null then raise exception 'Kode grup tidak valid.'; end if;
   end if;
   insert into vn.members(gid,uid) values(target,who) on conflict do nothing;
  elsif op='leave' then delete from vn.members where gid::text=payload->>'id' and uid=who;
  else raise exception 'Operasi sosial tidak dikenal.'; end if;
 elsif action='register' then
  if s.id is null or s.id is distinct from payload->>'season' or s.status not in ('REGISTRATION_OPEN','LIVE') or t<s.reg or
    t+make_interval(secs=>(s.config->>'count')::int*(s.config->>'seconds')::int)>s.ends
    or not vn.eligibility(who,s.config) or not payload @> '{"rules":true,"pledge":true}'
    or exists(select 1 from vn.memberships where uid=who and season=s.id and dq) then raise exception 'Syarat pendaftaran belum terpenuhi atau sudah ditutup.'; end if;
  insert into vn.memberships(season,uid,joined) values(s.id,who,t) on conflict do nothing;
 elsif action in ('start','answer','flag','abandon') then
  return vn.play(who,action,payload,s,vn.server_time());
 else return vn.error(who,null,'Operasi tidak dikenal.'); end if;
 return '{"ok":true}';
end $$;
do $$
declare obj text;
begin
 for obj in select tablename from pg_tables where schemaname='vn' loop
  execute format('alter table vn.%I enable row level security',obj);
 end loop;
end $$;
revoke all on all tables in schema vn from public,anon,authenticated;
revoke all on all sequences in schema vn from public,anon,authenticated;
revoke all on all functions in schema vn from public,anon,authenticated;
revoke all on function public.vn_competition(text,jsonb) from public,anon;
grant execute on function public.vn_competition(text,jsonb) to authenticated;
select vn.tick();
commit;
