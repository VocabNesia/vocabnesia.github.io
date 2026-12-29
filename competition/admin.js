import {esc,options} from './home.js';
import {LEAGUES,THRESHOLDS} from './engine.js';
const field=(name,title,value,type='number')=>`<label>${title}<input name="${name}" type="${type}" value="${esc(value)}" ${type==='number'?'min="0" required':''}></label>`;
const action=(op,title,id='')=>`<button type="button" class="vn-btn secondary" data-admin="${op}" data-user="${esc(id)}">${title}</button>`;
const auditRow=x=>`<p>${esc(x.date)} · <b>${esc(x.name||x.action)}</b> ${esc(x.reason)}</p>`;
const numbers={count:'Jumlah soal',seconds:'Detik per soal',limit:'Batas percobaan',minSessions:'Minimal sesi',minWords:'Minimal kata',base:'Poin dasar',bonus:'Bonus kecepatan',expiryDays:'Masa klaim (hari)'};
function config(s,filters){
  return `<details class="vn-card"><summary>Konfigurasi jadwal dan aturan</summary>
    <form id="vn-config"><p>Waktu input dalam UTC. Zona waktu mengatur kalender dan tampilan.</p>
    <div class="vn-grid">
    ${field('zone','Zona IANA',s.zone,'text')}
    ${['registrationAt','start','end'].map((k,i)=>field(k,['Buka pendaftaran','Mulai','Tutup'][i],new Date(s[k]).toISOString().slice(0,16),'datetime-local')).join('')}
    <label>Kategori<select name="category">${options(['all',...filters.categories],s.category)}</select></label>
    <label>Level<select name="level">${options(['all',...filters.levels],s.level)}</select></label>
    <label>Penilaian<select name="mode"><option value="best">Ronde terbaik</option><option value="three" ${s.mode==='three'?'selected':''}>Tiga terbaik</option></select></label>
    ${Object.entries(numbers).map(([k,v])=>field(k,v,s[k]??({base:100,bonus:50,expiryDays:30})[k])).join('')}</div>
    <details><summary>Ambang liga (LP)</summary><div class="vn-grid">${LEAGUES.map((v,i)=>field('lp'+i,v,s.leagues?.[i]?.min??s.leagues?.[i]??THRESHOLDS[i])).join('')}</div></details>
    <details><summary>Hadiah virtual</summary>${s.prizes.map((p,i)=>`<fieldset><legend>${esc(p.label)}</legend><div class="vn-grid">
      ${['coins','gems','xp','badge','frame'].map((k,j)=>field(k+i,['Koin','Permata','XP','Lencana','Bingkai'][j],p[k]??(j<3?0:''),j<3?'number':'text')).join('')}</div></fieldset>`).join('')}</details>
    <button class="vn-btn" type="submit">Simpan konfigurasi</button></form></details>`;
}
export async function renderAdmin({root,state,filters,call,mutate,toast}) {
  if(!state.admin)throw Error('Hanya untuk admin.');
  const section=document.createElement('div');
  section.className='vn-admin';
  const draw=async season=>{
    const report=await call('admin',{op:'report',season});
    const {metrics,participants,flags,logs,seasons}=report;
    const s=seasons?.find(x=>x.id===season)||state.season;
    const locked=['CANCELLED','FINALIZED','REWARDS_AVAILABLE','ARCHIVED'].includes(s.status);
    section.innerHTML=`<div class="vn-card"><div class="vn-row">
      <h2>Manajemen turnamen</h2><select aria-label="Pilih musim" id="vn-season">${options((seasons||[s]).map(x=>x.id),s.id)}</select>
      <span class="vn-chip">${esc(s.status)}</span>${action('export','Ekspor JSON')}</div>
      <div class="vn-row">${action('tick','Jalankan siklus')}${action('create','Buat pekan baru')}
      ${!locked?action('cancel','Batalkan turnamen'):''}${['ENDED','UNDER_REVIEW'].includes(s.status)?action('finalize','Finalisasi'):''}
      ${s.status==='FINALIZED'?action('distribute','Distribusi hadiah'):''}</div></div>
      ${['UPCOMING','REGISTRATION_OPEN'].includes(s.status)?config(s,filters):''}
      <section class="vn-card"><h3>Analitik</h3><div class="vn-metrics">${Object.entries(metrics).map(([k,v])=>`<span>${esc(k)}<b>${esc(typeof v==='object'?JSON.stringify(v):v)}</b></span>`).join('')}</div></section>
      <details class="vn-card" open><summary>Tinjauan keamanan (${flags.length})</summary>${flags.map(auditRow).join('')||'<p>Tidak ada laporan terbuka.</p>'}</details>
      <details class="vn-card"><summary>Peserta (${participants.length})</summary>
      ${participants.map(p=>`<div class="vn-row"><strong>${esc(p.name)}</strong> · ${+p.score} poin · ${+p.attempts} ronde ${p.disqualified?' · Diskualifikasi':''}
        ${locked?'':action('clear','Loloskan',p.id)+action('disqualify','Diskualifikasi',p.id)}</div>`).join('')}</details>
      <details class="vn-card"><summary>Log audit</summary>${logs.map(auditRow).join('')||'<p>Belum ada tindakan.</p>'}</details>`;
    section.querySelector('#vn-season').onchange=e=>draw(e.target.value).catch(e=>toast(e.message));
    async function send(b,op,fields={}) {
      b.disabled=true;
      try {
        const reason=prompt('Catat alasan tindakan admin untuk '+s.id);
        if(!reason?.trim())return;
        await mutate('admin',{op,season:s.id,reason,...fields});
        toast('Tindakan admin tersimpan.');
      } catch(e){toast(e.message);}
      finally{b.disabled=false;}
    }
    section.onclick=e=>{
      const b=e.target.closest('button[data-admin]');
      if(!b)return;
      const {admin:op,user:id}=b.dataset;
      if(op==='export'){
        const a=document.createElement('a');
        a.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
        a.download=s.id+'-laporan.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
      }else void send(b,op,id?{id}:{});
    };
    section.onsubmit=e=>{
      e.preventDefault();
      const f=Object.fromEntries(new FormData(e.target));
      try {
        const c={mode:f.mode,category:f.category,level:f.level,zone:f.zone};
        for(const k of ['registrationAt','start','end'])c[k]=new Date(f[k]+'Z').toISOString();
        for(const k of Object.keys(numbers))c[k]=+f[k];
        c.leagues=LEAGUES.map((name,i)=>({name,min:+f['lp'+i]}));
        c.prizes=s.prizes.map(({label},i)=>({label,coins:+f['coins'+i],gems:+f['gems'+i],xp:+f['xp'+i],badge:f['badge'+i],frame:f['frame'+i]}));
        void send(e.submitter,'configure',{config:c});
      }catch(err){toast('Periksa tanggal dan isian. '+err.message);}
    };
  };
  await draw(state.season.id);
  root.replaceChildren(section);
}
