import {LEAGUES,THRESHOLDS,weekAt} from './engine.js';
export const esc = val=>String(val??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n = val => Number(val||0).toLocaleString('id-ID');
const rank = val=>val?'#'+n(val):'—';
const status = {UPCOMING:'Segera hadir',REGISTRATION_OPEN:'Pendaftaran dibuka',LIVE:'Sedang berlangsung',
  ENDED:'Berakhir',UNDER_REVIEW:'Dalam peninjauan',FINALIZED:'Hasil final',REWARDS_AVAILABLE:'Hadiah tersedia',
  ARCHIVED:'Diarsipkan',CANCELLED:'Dibatalkan'};
export function options(values,selected='all',first='Semua') {
  return values.map(v=>`<option value="${esc(v)}" ${v===selected?'selected':''}>${v==='all'?esc(first):esc(v)}</option>`).join('');
}
const art = `<svg class="vn-art" viewBox="0 0 280 225" aria-hidden="true">
 <defs>
 <linearGradient id="cup" x1=".03" x2=".97" y2=".18"><stop stop-color="#ed8119"/><stop offset=".22" stop-color="#ffd658"/><stop offset=".42" stop-color="#ffe987"/><stop offset=".73" stop-color="#ffbd28"/><stop offset="1" stop-color="#ed7815"/></linearGradient>
 <linearGradient id="foot" x2=".2" y2="1"><stop stop-color="#a19afc"/><stop offset="1" stop-color="#5245bf"/></linearGradient>
 </defs>
 <circle cx="139" cy="111" r="100" fill="#fff" opacity=".055"/><circle cx="139" cy="111" r="83" fill="#fff" opacity=".08"/>
 <ellipse cx="140" cy="203" rx="73" ry="9" fill="#22135e" opacity=".35"/>
 <g fill="none" stroke="url(#cup)" stroke-width="11" stroke-linejoin="round"><path d="M87 53H54q0 63 58 66M193 53h33q0 63-58 66"/></g>
 <path fill="url(#cup)" d="M80 34h120q-4 89-51 103v13q2 11 24 14v10h-66v-10q22-3 24-14v-13Q84 123 80 34Z"/>
 <path d="M94 45q2 49 24 66" stroke="#fff4b5" stroke-width="6" stroke-linecap="round" fill="none"/>
 <rect x="74" y="27" width="132" height="13" rx="6" fill="#ffeb89"/><path fill="#ce6316" d="m140 55 9 17 19 3-14 14 3 19-17-9-17 9 3-19-14-14 19-3z"/>
 <path fill="#fff4ae" d="m140 51 9 17 19 3-14 14 3 19-17-9-17 9 3-19-14-14 19-3z"/>
 <rect x="94" y="171" width="92" height="32" rx="7" fill="#302277"/><rect x="94" y="166" width="92" height="32" rx="7" fill="url(#foot)"/>
 <rect x="117" y="174" width="46" height="15" rx="3" fill="#ffdb68"/>
 <g fill="#fff2ab"><path d="m45 97 4 11 11 4-11 4-4 11-4-11-11-4 11-4ZM225 8l4 11 11 4-11 4-4 11-4-11-11-4 11-4ZM207 119l4 11 11 4-11 4-4 11-4-11-11-4 11-4Z"/></g>
 <g fill="none" stroke-width="6"><path stroke="#ff9880" d="m27 39 10 11m196 106 14 9M81 5l4 11"/><path stroke="#7be1ef" d="m23 159 12-11M254 64l-10 11M81 144l-5 13"/></g></svg>`;
export function prize(p) {
  return [p.badge,p.coins?n(p.coins)+' koin':'',p.xp?n(p.xp)+' XP':'',p.gems?n(p.gems)+' permata':'',p.frame?'Bingkai '+p.frame:''].filter(Boolean).map(esc).join(' · ')||'—';
}
export function eligibility({me:m,season:s}) {
  const valid = Boolean(m.active && m.name);
  const progress = Math.min(100,100*Math.max(s.minSessions?m.sessions/s.minSessions:1,s.minWords?m.mastered/s.minWords:1));
  const req = (x,t)=>`<li><b>${x?'✓':'○'}</b> ${t}</li>`;
  const pass = valid && progress>=100 && m.eligible;
  return `<h2 id="vn-title">Pendaftaran turnamen</h2>
   <p>${esc(s.id)} · Divisi Terbuka</p>
   <ul class="vn-check">${req(valid,'Akun aktif dan nama pemain valid')}
   ${req(progress>=100,`${n(m.sessions)}/${n(s.minSessions)} sesi latihan arena atau ${n(m.mastered)}/${n(s.minWords)} kata dikuasai`)}</ul>
   <progress aria-label="Syarat latihan" value="${progress}" max="100"></progress>
   ${!valid?'<button class="vn-btn secondary" data-vn-tab="profile">Lengkapi profil</button>':''}
   ${progress<100?`<p>Selesaikan ${n(s.minSessions-m.sessions)} sesi latihan arena lagi untuk membuka akses.</p>`:''}
   <p>${n(s.limit)} percobaan. Waktu berjalan terus. Berpindah tab tiga kali memicu peninjauan. Indikator ini tidak dapat mendeteksi semua alat bantu eksternal.</p>
   <label class="vn-check"><input type="checkbox" name="rules" required> Saya menerima aturan, termasuk percobaan yang tetap dihitung saat keluar.</label>
   <label class="vn-check"><input type="checkbox" name="pledge" required> Saya berjanji bermain jujur tanpa kamus, bot, AI, manipulasi skor, atau eksploitasi celah.</label>
   <div class="vn-row"><button type="button" class="vn-btn secondary" data-vn-act="practice">Latihan dulu</button>
   <button class="vn-btn" type="submit" ${pass?'':'disabled'}>Daftar sekarang</button></div>`;
}
export function home({state,root,learning,filters,demo}) {
  const {me:m,season:s}=state;
  const local=learning(), weak=local.weak[0];
  const next=weekAt(Date.parse(s.end)+1000,s.zone);
  const date=val=>new Date(val).toLocaleString('id-ID',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:s.zone});
  const left = Math.max(0,s.limit-s.attempts);
  const live=s.status==='LIVE', signup=s.status==='REGISTRATION_OPEN';
  const timeLeft=Date.parse(s.end)-Date.parse(state.now)>=s.seconds*s.count*1000;
  const cta= !s.joined && (signup || (live&&timeLeft)) ? '<button data-vn-act="join">Daftar turnamen →</button>':
     live && s.joined && left && timeLeft?'<button data-vn-act="start">Mulai ronde →</button>':
     s.status==='REWARDS_AVAILABLE'?'<button data-vn-tab="rewards">Lihat hadiah →</button>':
     `<button disabled>${s.joined && signup?'✓ Terdaftar':live?!s.joined?'Pendaftaran ditutup':!left?'Percobaan habis':'Waktu tidak cukup':s.status==='UPCOMING'?'Belum dibuka':status[s.status]}</button>`;
  const until = s.status==='UPCOMING'?['Pendaftaran dibuka dalam',s.registrationAt]:
    signup?['Turnamen dimulai dalam',s.start]:live?['Sisa waktu turnamen',s.end]:null;
  const leagues=s.leagues?.map(v=>v.min??v) || THRESHOLDS;
  const up=leagues.findIndex(v=>v>m.lp);
  const ready=state.rewards.filter(r=>!r.claimedAt&&(!r.expiresAt||Date.parse(r.expiresAt)>Date.parse(state.now)));
  const featured=state.achievements.filter(a=>a.unlocked).slice(0,3);
  const xpGoal=(Math.floor((m.xp||0)/1000)+1)*1000;
  const step={UPCOMING:['REGISTRATION_OPEN','Buka pendaftaran'],REGISTRATION_OPEN:['LIVE','Mulai turnamen'],LIVE:['UNDER_REVIEW','Tutup turnamen'],
    ENDED:['UNDER_REVIEW','Tinjau'],UNDER_REVIEW:['FINALIZED','Finalisasi'],FINALIZED:['REWARDS_AVAILABLE','Bagikan hadiah']}[s.status]||['UPCOMING','Pekan berikutnya'];
  root.innerHTML=`<section class="vn-banner">
    ${art}<div class="vn-intro"><div class="vn-row"><span class="vn-live">${status[s.status]}</span><strong>${esc(s.id)}</strong></div>
    <h2>Weekend Vocabulary<br>Tournament</h2>
    <div class="vn-row">${n(s.count)} soal &nbsp;·&nbsp; ${n(s.seconds)} detik per soal &nbsp;·&nbsp; ${n(left)}/${n(s.limit)} percobaan tersisa</div>
    ${until?`<div class="vn-clock">${until[0]} <strong role="timer" data-vn-until="${esc(until[1])}"></strong></div>`:''}
    <div class="vn-row vn-cta">${cta}<button data-vn-act="standings">Klasemen turnamen</button></div></div>
    <div class="vn-strip"><span>${n(s.registered)} terdaftar · ${n(s.participants)} aktif</span><span>Peringkatmu <b>${rank(m.tournamentRank)}</b></span>
    <span>Hadiah utama <b>${n(s.prizes?.[0]?.coins)} koin</b></span></div></section>
    ${demo?`<div class="vn-simulator vn-row"><b>Simulasi lokal</b><span>Pemain dan hadiah contoh. Waktu simulasi.</span>
      <button class="vn-btn secondary" data-vn-stage="${step[0]}">${step[1]} →</button>
      <button data-vn-act="reset" class="vn-text">Reset demo</button></div>`:''}
    <div class="vn-kpis">${[['Peringkat global',rank(m.rank),m.gap?n(m.gap)+' poin ke atas':'Pekan ini '+rank(m.weeklyRank)],
      ['Liga',esc(m.league),n(m.lp)+' LP'],['Skor turnamen',n(m.score),'Terbaik '+n(m.best)],['Hadiah',n(ready.length),'Siap diklaim']].map(([title,val,detail],i)=>
        `<button class="vn-card" data-vn-${i===2?'act="standings"':'tab="'+['board','profile','','rewards'][i]+'"'}><span>${title}</span><strong>${val}</strong><small>${detail}</small></button>`).join('')}</div>
    <div class="vn-grid vn-dashboard"><div>
    <form id="vn-practice" class="vn-card"><h3>Latihan arena</h3>
    <p>${weak?`Ulangi topik dari kata <strong>${esc(weak.word)}</strong> yang sering terlewat.`:'Jawab lima soal untuk melatih ketepatan dan kecepatan.'} Latihan tidak memakai jatah turnamen.</p>
    <div class="vn-grid"><label>Kategori<select name="category">${options(['all',...filters.categories],weak?.category,'Semua kategori')}</select></label>
    <label>Level kata<select name="level">${options(['all',...filters.levels],weak?.level,'Semua level')}</select></label></div>
    <div class="vn-row"><button type="submit" class="vn-btn">Mulai latihan →</button><span class="vn-muted">${n(m.sessions)} sesi selesai</span></div></form>
    <section class="vn-card"><h3>Jadwal · ${esc(s.zone)}</h3>
    <p>Pendaftaran mulai ${date(s.registrationAt)}. Masih bisa bergabung saat turnamen berlangsung jika cukup waktu untuk satu ronde.</p>
    <p>Turnamen &nbsp; ${date(s.start)} – ${date(s.end)} (batas eksklusif)</p>
    <p>Perkiraan turnamen berikutnya &nbsp; ${date(next.start)}</p>
    <details><summary>Aturan dan penilaian</summary>
    <p>Divisi Terbuka · ${s.category==='all'?'Semua kategori':esc(s.category)} · ${s.level==='all'?'Semua level':esc(s.level)}. ${s.mode==='three'?'Jumlah tiga ronde terbaik':'Ronde terbaik'} menentukan peringkat. Jika seri, urutan ditentukan oleh akurasi, durasi, waktu pencapaian, lalu ID.</p>
    <p>Benar bernilai ${n(s.base??100)} ditambah bonus kecepatan hingga ${n(s.bonus??50)}, dikalikan bobot level (1–2×) dan rentetan benar (1–1,5×). Salah, lewat dan waktu habis bernilai nol serta memutus rentetan. Tanpa jeda atau bantuan.</p>
    <p>Skor resmi hanya dari sesi arena tervalidasi. Level kata tidak menyatakan sertifikasi CEFR.</p></details></section></div>
    <div><section class="vn-card"><h3>Menuju ${esc(LEAGUES[up]||'puncak liga')}</h3>
    <p>${n(m.lp)} ${up<0?'LP · Liga tertinggi':'/ '+n(leagues[up])+' LP'}</p>
    <progress aria-label="Poin liga" max="${up<0?1:leagues[up]}" value="${up<0?1:m.lp}"></progress>
    <p>${n(m.xp)} / ${n(xpGoal)} XP arena</p><progress aria-label="XP arena" value="${m.xp||0}" max="${xpGoal}"></progress>
    <div class="vn-row">${featured.map(a=>`<span class="vn-chip">${esc(a.name)}</span>`).join('')}<button class="vn-text" data-vn-tab="profile">Lihat pencapaian →</button></div></section>
    <section class="vn-card"><h3>Hadiah pekan ini</h3>${(s.prizes||[]).map(p=>`<div class="vn-prize"><strong>${esc(p.label)}</strong><span>${prize(p)}</span></div>`).join('')}</section></div></div>`;
}
