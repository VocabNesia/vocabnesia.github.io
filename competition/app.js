import {bridge,filters,questionBank,learning,navigateApp,leaveGame,notifyUser as toast,isBusy} from './bridge.js';
import {createDemo} from './demo.js';
import {renderView} from './views.js';
import {renderAdmin} from './admin.js';
import {home,eligibility,esc} from './home.js';

const tabs={home:'Turnamen',board:'Klasemen',hall:'Hall of Fame',rewards:'Hadiah',profile:'Profil',social:'Komunitas',inbox:'Notifikasi',admin:'Admin'};
const modeKey='vn-competition-mode-v1',cloud=window.VocabNesiaCloud;
const uuid=()=>crypto.randomUUID();
let demo,simulator,state,arena,root,page,round,boardPeriod,pending,paused=false,loading=false,revision=0,timeBase=0;
const now=()=>performance.now()+timeBase;
const sync=value=>{if(value)timeBase=Date.parse(value)-performance.now()};
const formatTime=ms=>{
  const s=Math.max(0,Math.ceil(ms/1000)),days=Math.floor(s/86400);
  return (days?days+' hari ':'')+[Math.floor(s/3600)%24,Math.floor(s/60)%60,s%60].map(x=>String(x).padStart(2,'0')).join(':');
};
function call(action,payload={}) {
  if(!demo)return cloud.competition(action,payload);
  simulator??=createDemo({words:questionBank()});
  return simulator.call(action,payload);
}
function route() {
  return location.hash.split('/')[0]==='#kompetisi'?location.hash.split('/')[1]||'home':null;
}
function setPath() {
  history.replaceState(history.state,'',location.pathname+location.search+(page?'#kompetisi'+(page==='home'?'':'/'+page):''));
}
function selectNav() {
  if(!page)return;
  document.getElementById('breadcrumb').textContent='VocabNesia  /  Kompetisi';
  document.querySelectorAll('#nav button').forEach(b=>{
    const selected=!!b.dataset.vnOpen;
    b.classList.toggle('active',selected);
    b.setAttribute('aria-current',selected?'page':'false');
  });
}
function exit() {
  revision++;
  page=round=state=pending=null;
  loading=paused=false;
  setPath();
  arena.hidden=true;
  arena.innerHTML='';
  document.getElementById('main').hidden=false;
}
async function go(next='home') {
  if(round||pending||isBusy()||!leaveGame())return;
  arena.querySelector('dialog')?.close();
  page=Object.hasOwn(tabs,next)?next:'home';
  setPath();
  document.getElementById('main').hidden=true;
  arena.hidden=false;
  selectNav();
  scrollTo(0,0);
  await refresh();
}
function shell() {
  const unread=state?.notifications?.filter(x=>!x.read).length||0;
  arena.innerHTML=`<div class="vn-row vn-head"><h1 tabindex="-1">Kompetisi</h1>
   <button class="vn-mode" data-vn-act="mode" ${round?'disabled':''}>${demo?'Mode demo · Lokal':'Mode resmi · Online'} ${round?'':'⇄'}</button></div>
   <nav aria-label="Menu kompetisi" class="vn-tabs" ${round?'hidden':''}>${Object.entries(tabs).filter(([key])=>key!=='admin'||state?.admin)
      .map(([key,name])=>`<button data-vn-tab="${key}" aria-current="${key===page?'page':'false'}">${name}${key==='inbox'&&unread?' ('+unread+')':''}</button>`).join('')}</nav>
   <div id="vn-status" role="status"></div><div id="vn-content"></div>`;
  root=arena.querySelector('#vn-content');
  const active=arena.querySelector('[aria-current=page]');
  if(active)active.parentNode.scrollLeft=Math.max(0,active.offsetLeft-20);
}
function errorView(error) {
  paused=true;
  root.innerHTML=`<section class="vn-card" role="alert"><h2>${!demo&&!navigator.onLine?'Tidak ada koneksi':'Sesi belum tersambung'}</h2>
    <p>${esc(error.message||error)}</p><p>${round?'Waktu ronde tetap berjalan. ':''}${demo?'Data simulasi terpisah dari progres belajar.':'Skor resmi hanya diproses server. Data demo tidak dikirim.'}</p>
    <div class="vn-row"><button class="vn-btn" data-vn-act="retry">Coba lagi</button>${!demo&&!round?'<button class="vn-btn secondary" data-vn-act="account">Akun &amp; cloud</button><button class="vn-text" data-vn-act="mode">Pilih mode demo</button>':''}</div></section>`;
}
async function refresh(quiet=false) {
  if(!page)return;
  const seq=++revision;
  loading=true;
  if(!quiet){shell();root.innerHTML='<div role="status" class="vn-load vn-card">Memuat kompetisi…</div>';}
  try {
    const fresh=await call('state');
    if(seq!==revision)return;
    const reconnect=paused;
    paused=false;
    state=fresh;
    sync(state.now);
    if(state.active) {play(state.active);return;}
    if(round||reconnect||!quiet)shell();
    round=pending=null;
    if(page==='admin'&&!state.admin)return go('home');
    const ctx={root,page,call,mutate,go,toast,esc,state,demo,learning,filters,boardPeriod};
    boardPeriod=undefined;
    if(page==='home')home(ctx);
    else if(page==='admin')await renderAdmin(ctx);
    else await renderView({...ctx,learning:page==='profile'?learning():{}});
    if(seq!==revision)return;
    const bell=arena.querySelector('[data-vn-tab=inbox]');
    const count=state.notifications.filter(n=>!n.read).length;
    if(bell)bell.textContent=tabs.inbox+(count?' ('+count+')':'');
    if(!quiet)arena.querySelector('h1').focus({preventScroll:true});
    clock();
  }catch(e){if(seq===revision)errorView(e);}
  finally{if(seq===revision)loading=false;}
}
async function mutate(action,payload) {
  const seq=revision;
  const x=await call(action,payload);
  if(seq===revision)await refresh();
  return x;
}
function modal(body,submit) {
  const dlg=document.createElement('dialog');
  dlg.setAttribute('aria-labelledby','vn-title');
  dlg.className='vn-dialog';
  dlg.innerHTML=`<form><button type="button" aria-label="Tutup" class="vn-text vn-close">×</button>${body}<p role="alert"></p></form>`;
  arena.append(dlg);
  dlg.querySelector('.vn-close').onclick=()=>dlg.close();
  dlg.onclose=()=>dlg.remove();
  dlg.querySelector('form').onsubmit=async e=>{
    e.preventDefault();
    const b=e.submitter;
    if(b)b.disabled=true;
    try {await submit();dlg.close();}
    catch(err){dlg.querySelector('[role=alert]').textContent=err.message;if(b)b.disabled=false;}
  };
  dlg.showModal();
}
function play(r) {
  pending=null;
  round=r;
  paused=false;
  sync(r.now);
  if(!arena.querySelector('.vn-tabs').hidden)shell();
  const q=r.question;
  root.innerHTML=`<section class="vn-card vn-round">
    <div class="vn-row"><strong>${r.practice?'Latihan arena':esc(state.season.id)}</strong>
    <span class="vn-chip">${esc(q.category)} · ${esc(q.level)}</span><span>Soal ${+r.index} / ${+r.count}</span></div>
    <div class="vn-row vn-time"><progress max="${r.seconds*1000}" value="0" aria-label="Waktu menjawab"></progress><strong role="timer"></strong></div>
    <h2 tabindex="-1">${esc(q.prompt)}</h2><div class="vn-answers">${q.options.map((v,i)=>
      `<button data-vn-answer="${i}"><span>${'ABCD'[i]}</span>${esc(v)}</button>`).join('')}</div>
    <div class="vn-row"><b>${+r.score} poin</b> · ${+r.streak} benar beruntun <button class="vn-btn secondary" data-vn-answer="-1">Lewati →</button></div>
    <p class="vn-warning" role="alert"></p>
    <div class="vn-row"><button class="vn-text" data-vn-act="abandon">Keluar ronde</button><span class="vn-muted">Sisa ronde <span id="vn-end"></span></span></div>
  </section>`;
  root.querySelector('h2').focus({preventScroll:true});
  warn();
  clock();
}
function result(r) {
  const training=round.practice;
  round=null;pending=null;
  shell();
  root.innerHTML=`<section class="vn-card vn-result" role="status">
    <span class="vn-chip">${training?'Latihan':'Turnamen'} · ${demo?'Simulasi':'Server'}</span>
    <h2>${r.review?'Menunggu peninjauan':'Ronde selesai'}</h2>
    <strong>${+r.score} poin</strong><p>${+r.correct} dari ${+r.count} benar · ${Math.round(100*r.correct/r.count)}% akurasi · ${(r.ms/1000).toFixed(1)} detik</p>
    <p>${r.review?'Skor ditahan sampai ditinjau admin.':training?'Terus latih kosakata yang belum lancar.':'Peringkat mengikuti aturan ronde terbaik musim ini.'}</p>
    <div class="vn-row"><button class="vn-btn" data-vn-tab="home">Kembali ke turnamen</button><button class="vn-btn secondary" data-vn-${training?'tab="board"':'act="standings"'}>Lihat klasemen</button></div></section>`;
}
async function gameplay(action,payload) {
  if(pending)return;
  const op=pending={action,payload};
  if(round)root.querySelectorAll('button').forEach(b=>b.disabled=true);
  try {
    const r=await call(action,payload);
    if(pending!==op)return;
    pending=null;
    if(action==='abandon'){round=null;return refresh();}
    if(r.done)result(r);else play(r);
  }catch(e){
    if(pending!==op)return;
    pending=null;
    if(round){errorView(e);}
    else{await refresh();toast(e.message);}
  }
}
function start(practice) {
  const form=root.querySelector('#vn-practice');
  const args=practice&&form?Object.fromEntries(new FormData(form)):{};
  return gameplay('start',{season:state.season.id,practice,requestId:uuid(),...args});
}
function answer(choice){
  if(!round||paused||pending)return;
  return gameplay('answer',{token:round.token,id:round.question.id,choice,requestId:uuid()});
}
function clock() {
  if(!page||paused)return;
  if(!round){
    const el=root.querySelector('[data-vn-until]');
    if(!el)return;
    const ms=Date.parse(el.dataset.vnUntil)-now();
    const value=formatTime(ms);
    if(value!==el.textContent)el.textContent=value;
    if(ms<=0&&!loading&&!pending&&!arena.querySelector('dialog'))void refresh();
    return;
  }
  const ms=Date.parse(round.deadline)-now();
  const timer=root.querySelector('[role=timer]');
  if(!timer)return;
  timer.textContent=Math.max(0,ms/1000).toFixed(1)+' dtk';
  root.querySelector('progress').value=Math.max(0,ms);
  root.querySelector('#vn-end').textContent=formatTime(Date.parse(round.roundEnd)-now());
  if(ms<=0&&!pending)void answer(-1);
}
function warn() {
  const el=root.querySelector('.vn-warning'),n=round?.violations;
  if(el&&n)el.textContent=n>2?'Ronde ditandai untuk peninjauan.':n===2?'Peringatan terakhir. Tetap di layar permainan.':'Peringatan pertama. Tetap di layar permainan.';
}
let away=false,lastAway=-Infinity;
function focusChanged() {
  const left=document.hidden||!document.hasFocus();
  if(left===away)return;
  away=left;
  if(!left||!round||round.practice||paused||performance.now()-lastAway<1500)return;
  lastAway=performance.now();
  const token=round.token;
  call('flag',{token,requestId:uuid()}).then(r=>{
    if(round?.token===token){round.violations=r.violations;warn();}
  }).catch(()=>{if(round?.token===token)toast('Sinyal perpindahan layar gagal terkirim.');});
}
async function click(b) {
  const d=b.dataset,a=d.vnAct;
  if(d.vnOpen||d.vnTab)return go(d.vnOpen||d.vnTab);
  if(d.vnAnswer!==undefined)return answer(+d.vnAnswer);
  if(a==='retry')return refresh();
  if(pending)return;
  if(a==='abandon'&&round && confirm('Keluar sekarang? Ronde turnamen tetap dihitung sebagai percobaan.'))return gameplay('abandon',{token:round.token});
  if(round)return;
  if(a==='account'){exit();navigateApp('settings');return;}
  if(a==='mode'){
    demo=!demo;state=null;
    localStorage.setItem(modeKey,demo?'demo':'official');
    return go();
  }
  if(a==='standings'){boardPeriod='tournament';return go('board');}
  if(a==='join')return modal(eligibility(state),async()=>{
    await mutate('register',{season:state.season.id,rules:true,pledge:true});toast('Pendaftaran berhasil.');
  });
  if(a==='start')return modal(`<h2 id="vn-title">Mulai ronde turnamen?</h2>
    <p>${state.season.limit-state.season.attempts} percobaan tersisa. Satu percobaan terpakai saat mulai. Tidak ada jeda. Berpindah layar dapat memicu peninjauan.</p>
    <button class="vn-btn" type="submit">Mulai sekarang</button>`,()=>start(false));
  if(a==='practice'){arena.querySelector('dialog')?.close();return start(true);}
  if(!demo)return;
  if(d.vnStage)return mutate('simulate',{status:d.vnStage});
  if(a==='reset'&&confirm('Hapus hanya simulasi kompetisi di perangkat ini? Progres belajar tetap tersimpan.'))return mutate('reset',{});
}
export function mount() {
  if(document.getElementById('vn-arena'))return;
  for(const file of ['arena','views']) {
    const css=document.createElement('link');
    css.rel='stylesheet';css.href=new URL('./'+file+'.css',import.meta.url);
    document.head.append(css);
  }
  const mode=localStorage.getItem(modeKey);
  demo=mode?mode==='demo':!cloud.configured();
  arena=document.createElement('main');
  arena.id='vn-arena';arena.hidden=true;arena.lang='id';
  document.getElementById('main').after(arena);
  bridge(selectNav,game=>{if(demo)call('localGame',game).catch(e=>toast(e.message));});
  document.addEventListener('click',event=>{
    const b=event.target.closest('button');
    if(!b)return;
    if(page && b.hasAttribute('data-go')){
      if(round||pending){event.stopImmediatePropagation();toast('Selesaikan atau keluar dari ronde terlebih dahulu.');}
      else exit();
      return;
    }
    if(!b.matches('[data-vn-act],[data-vn-stage],[data-vn-answer],[data-vn-tab],[data-vn-open]'))return;
    event.preventDefault();event.stopImmediatePropagation();
    click(b).catch(e=>toast(e.message));
  },true);
  arena.addEventListener('submit',e=>{
    e.stopPropagation();
    if(e.target.id==='vn-practice'){e.preventDefault();void start(true);}
  });
  function routeChanged(){
    if(round||pending){setPath();return;}
    if(route())void go(route());
    else if(page){exit();navigateApp('home');}
  }
  window.addEventListener('hashchange',routeChanged);
  window.addEventListener('vn:account',()=>{
    if(page&&!demo){round=pending=state=null;void refresh();}
  });
  if(isBusy())window.addEventListener('vocabnesia:storage-ready',routeChanged,{once:true});
  else routeChanged();
  window.addEventListener('blur',focusChanged);
  window.addEventListener('focus',focusChanged);
  document.addEventListener('visibilitychange',focusChanged);
  function poll(){
    if(!page||document.hidden||pending||loading||arena.querySelector('dialog,[aria-busy=true]'))return;
    if(paused){if(navigator.onLine)void refresh();return;}
    if(round||!['board','home'].includes(page)||root.querySelector('.vn-result,details[open]:not(.av-advanced),input:focus,select:focus,dialog[open]'))return;
    if(page==='home'&&root.querySelector('#vn-practice select:has(option:checked:not([value=all]))'))return;
    void refresh(true);
  }
  window.addEventListener('online',poll);
  setInterval(poll,25000);
  setInterval(clock,150);
}
