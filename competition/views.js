// Arena templates. All account and game data crossing into HTML is escaped here.
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]);
const valid = value => value !== '' && value != null && Number.isFinite(Number(value));
const fmt = value => valid(value) ? Number(value).toLocaleString('id-ID', { maximumFractionDigits: 1 }) : '—';
const pct = value => valid(value) ? fmt(value) + '%' : '—';
const place = value => Number(value) > 0 ? '#' + fmt(value) : '—';
const seconds = ms => valid(ms) ? fmt(ms / 1000) + ' dtk' : '—';
const dateLabel = (value, zone) => {
  if (!value || !Number.isFinite(+new Date(value))) return '—';
  const options = { day: 'numeric', month: 'short', year: 'numeric', timeZone: zone || 'Asia/Kuala_Lumpur' };
  return new Date(value).toLocaleDateString('id-ID', options);
};
const icons = {
  cup: '<path d="M7 3h10v7a5 5 0 0 1-10 0V3Zm0 2H3v2a5 5 0 0 0 4.5 5M17 5h4v2a5 5 0 0 1-4.5 5M12 15v5m-4 1h8"/>',
  crown: '<path d="m3 6 5 4 4-7 4 7 5-4-2 11H5L3 6Zm3 14h12"/>',
  medal: '<path d="M7 12 3 3h6l3 6 3-6h6l-4 9"/><circle cx="12" cy="15" r="6"/><path d="M12 13v4m-2-2h4"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v9h14v-9M12 8v13M12 8C9 8 5 8 5 5a2 2 0 0 1 2-2c3 0 5 5 5 5Zm0 0s2-5 5-5a2 2 0 0 1 2 2c0 3-4 3-7 3Z"/>',
  users: '<circle cx="9" cy="8" r="4"/><path d="M2 20v-2a5 5 0 0 1 5-4h4a5 5 0 0 1 5 4v2M16 4a4 4 0 0 1 0 8m2 3c3 1 4 2 4 5"/>',
  bell: '<path d="M5 10a7 7 0 0 1 14 0c0 4 2 6 2 7H3c0-1 2-3 2-7Zm5 10a2.5 2.5 0 0 0 4 0"/>',
  filter: '<path d="M3 6h18M6 12h12M9 18h6"/>',
  refresh: '<path d="M20 10a8 8 0 1 0-1 7M20 4v6h-6"/>',
  search: '<circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M15 9a4 4 0 1 0 0 6"/>',
  gem: '<path d="M2 9 7 3h10l5 6-10 12L2 9ZM2 9h20M8 9l4 12 4-12-4-6-4 6Z"/>',
  star: '<path d="m12 2 3.2 6.6 7.1 1-5.1 5 1.2 7.1-6.4-3.4-6.4 3.4 1.2-7.1-5.1-5 7.1-1L12 2Z"/>',
  tick: '<path d="m5 12 4 4L19 6"/>',
  chart: '<path d="M3 4v17h18M7 15l4-5 3 2 6-8"/>',
};
const svg = name => `<svg class="av-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${icons[name] || ''}</svg>`;
function avatarFor({name = '', frame = '', avatar = ''}) {
  const face = [...String(avatar || '')];
  const letters = face.length && face.length <= 3 ? face.join('') :
    [...String(name || '').trim()].slice(0, 2).join('').toLocaleUpperCase('id-ID');
  const hue = [...String(name)].reduce((h, c) => (h * 31 + c.codePointAt(0)) % 7, 0);
  return `<span aria-hidden="true" class="av-avatar av-a${hue}${/gold/i.test(frame) ? ' av-gold' : ''}">${escape(letters || '?')}</span>`;
}
function metric(label, value) {
  return `<div><dt>${escape(label)}</dt><dd>${escape(value ?? '—')}</dd></div>`;
}
function bar(label, current, total) {
  const progress = total > 0 ? Math.max(0, Math.min(100, Math.round(100 * (Number(current) || 0) / total))) : 0;
  return `<progress aria-label="${escape(label)}" value="${progress}" max="100">${progress}%</progress>`;
}
function selectField(label, key, selected, values) {
  return `<label>${escape(label)}<select name="${key}">${values.map(x => {
    const [v, title] = Array.isArray(x) ? x : [x, x];
    return `<option value="${escape(v)}"${String(v) === String(selected) ? ' selected' : ''}>${escape(title)}</option>`;
  }).join('')}</select></label>`;
}
const empty = (title, hint = '', icon = 'cup') => `<div class="av-empty"><span>${svg(icon)}</span><strong>${escape(title)}</strong>${hint ? `<p>${escape(hint)}</p>` : ''}</div>`;
const badges = items => `<div class="av-badges">${(items || []).map(b => `<span>${svg('medal')}${escape(b.name || b.title || b)}</span>`).join('')}</div>`;

const action = (key, title, id = '', extra = '') =>
  `<button type="button" class="vn-btn secondary ${extra}" data-av-do="${key}" data-id="${escape(id)}">${title}</button>`;
const panel = (title, body, tools = '') =>
  `<section class="vn-card av-panel"><div class="av-heading"><h3>${escape(title)}</h3>${tools}</div>${body}</section>`;
const getLevel = number => ['Beginner','Elementary','Intermediate','Upper-Intermediate','Advanced','Proficient'][[50,200,500,1000,2000].filter(limit => number >= limit).length];
const performance = row => `<dl class="av-facts">
  ${metric('Peringkat', place(row.rank))}${metric('Sebelumnya', place(row.previous))}
  ${metric('Poin ke posisi di atas', fmt(row.gap))}${metric('Skor', fmt(row.score))}
  ${metric('Jawaban benar', fmt(row.correct))}${metric('Jumlah soal', fmt(row.total))}
  ${metric('Akurasi', pct(row.accuracy))}${metric('Durasi', seconds(row.ms))}
  ${metric('Respons rata-rata', seconds(row.avgMs))}${metric('Kombo', fmt(row.streak))}
  ${metric('Kombo terbaik', fmt(row.bestStreak))}${metric('Kata dikuasai', fmt(row.mastered))}
  ${metric('Level kosakata', row.level || (valid(row.mastered) ? getLevel(row.mastered) : '—'))}
  ${metric('XP', fmt(row.xp))}${metric('Liga', row.league)}
</dl>${badges(row.badges)}`;

const periods = [['all','Sepanjang waktu'],['month','Bulan ini'],['week','Pekan ini'],['day','Hari ini'],['session','Sesi terkini'],['previous','Musim lalu'],['tournament','Turnamen']];
const scopes = [['all','Global'],['friends','Teman'],['class','Kelas'],['team','Tim']];
const cefr = { A1:'Beginner', A2:'Elementary', B1:'Intermediate', B2:'Upper Intermediate', C1:'Advanced', C2:'Proficient' };
const storageKey = (ctx, page) => `vocabnesia:arena:filters:v1:${ctx.demo ? 'demo' : 'live'}:${ctx.state.me.id}:${page}`;
const memoryFilters = new Map();
const settings = (ctx, page, defaults) => {
  const key = storageKey(ctx,page);
  let saved = memoryFilters.get(key);
  if (!saved) try { saved = JSON.parse(localStorage.getItem(key)); } catch {}
  return Object.fromEntries(Object.entries(defaults).map(([k,v]) =>
    [k, typeof saved?.[k] === typeof v ? saved[k] : v]));
};
const persist = (ctx, page, value) => {
  const key = storageKey(ctx,page);
  try {
    localStorage.setItem(key, JSON.stringify(value));
    memoryFilters.delete(key);
  } catch { memoryFilters.set(key,{...value}); }
};
const options = (all, values) => [['all',all], ...Array.from(new Set((values || []).filter(x => x && x !== 'all')))];
function movement(row) {
  const n = Number(row.previous) - Number(row.rank);
  if (!Number(row.previous) || !Number.isFinite(n)) return '<span class="av-change" aria-label="Belum ada peringkat sebelumnya">—</span>';
  const label = `${n > 0 ? 'Naik' : n < 0 ? 'Turun' : 'Tetap'}${n ? ' '+Math.abs(n) : ''} · sebelumnya #${fmt(row.previous)}`;
  return `<span title="${label}" aria-label="${label}" class="av-change ${n > 0 ? 'av-up' : n < 0 ? 'av-down' : ''}">${n > 0 ? '↑' : n < 0 ? '↓' : '='}${n ? fmt(Math.abs(n)) : ''}</span>`;
}
function podium(rows, me) {
  return `<div class="av-podium" role="group" aria-label="Tiga peringkat teratas">${rows.map(r =>
    `<button type="button" class="av-pod av-pod-${Number(r.rank)}" data-av-do="player" data-id="${escape(r.id)}" aria-label="Peringkat ${fmt(r.rank)}, ${escape(r.name)}, ${fmt(r.score)} poin. Buka statistik">
       <span class="av-portrait">${Number(r.rank) === 1 ? svg('crown') : ''}${avatarFor(r)}</span>
       <span class="av-pod-name"><bdi>${escape(r.name)}</bdi>${r.id === me.id ? ' · Anda' : ''}</span>
       <span class="av-pod-points">${fmt(r.score)} <small>poin</small></span>
       <span class="av-plinth"><span>${svg('medal')}${fmt(r.rank)}</span></span>
     </button>`).join('')}</div>`;
}
function boardRow(row, id) {
  const mine = row.id === id;
  return `<button type="button" class="av-line${mine ? ' av-you' : ''}${row.rank <= 10 ? ' av-top' : ''}${mine && row.rank > 10 ? ' av-pin' : ''}" data-av-do="player" data-id="${escape(row.id)}">
    <span class="av-rank">${place(row.rank)}${movement(row)}</span>
    <span class="av-person">${avatarFor(row)}<span><bdi>${escape(row.name)}</bdi>${mine ? '<em>Anda</em>' : ''}
      <small>${escape(row.league || '')}${row.league ? ' · ' : ''}${valid(row.mastered) ? fmt(row.mastered) + ' kata' : 'Lihat statistik'}</small></span></span>
    <span class="av-col">${pct(row.accuracy)}<small>${fmt(row.correct)}/${fmt(row.total)} benar</small></span>
    <span class="av-col av-response">${seconds(row.avgMs)}<small>per soal</small></span>
    <span class="av-score">${fmt(row.score)}<small>${row.rank > 1 && valid(row.gap) ? 'Selisih ' + fmt(row.gap) : 'poin'}</small></span>
  </button>`;
}
function showPlayer(container, row, extra = '') {
  if (!row) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'av-dialog';
  dialog.setAttribute('aria-label', 'Statistik ' + row.name);
  dialog.innerHTML = `<div class="av-heading"><h3 class="av-person">${avatarFor(row)}<bdi>${escape(row.name)}</bdi></h3>
    <form method="dialog"><button class="vn-btn secondary" aria-label="Tutup">${svg('close')}</button></form></div>
    ${extra}${performance(row)}`;
  container.append(dialog);
  dialog.addEventListener('close', () => dialog.remove(), {once:true});
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
  dialog.showModal();
}
const leaderboardDefaults = {period:'all', scope:'all', group:'all', category:'all', level:'all', search:'', page:1, size:20};
const sane = (choices, value) => choices.some(v => (Array.isArray(v) ? v[0] : v) === value) ? value : 'all';
function boardFilters(ctx, f, groups, expanded) {
  const selected = f.scope === 'class' || f.scope === 'team';
  const more = f.category !== 'all' || f.level !== 'all' || selected;
  return `<form class="av-board-form" data-av-form="filters">
    <div class="av-filterbar">
      ${selectField('Periode', 'period', f.period, periods)}
      ${selectField('Papan', 'scope', f.scope, scopes)}
      <label class="av-search">Nama pemain<span>${svg('search')}<input name="search" type="search" placeholder="Cari pemain" maxlength="16" value="${escape(f.search)}"></span></label>
      <button class="vn-btn">Cari</button>
    </div>
    <details class="av-advanced" ${expanded || more ? 'open' : ''}><summary>${svg('filter')} Filter lanjutan${more ? ' · aktif' : ''}</summary>
      <div class="av-controls">
        ${selected && groups.length ? selectField(f.scope === 'class' ? 'Kelas' : 'Tim', 'group', f.group, groups.map(g => [g.id, g.name])) : ''}
        ${selectField('Kategori kosakata','category',f.category,options('Semua kategori',ctx.filters.categories))}
        ${selectField('Level kata','level',f.level,[['all','Semua level'], ...ctx.filters.levels.filter(l => cefr[l]).map(l => [l,l+' · '+cefr[l]])])}
        ${action('clear','Atur ulang')}
      </div>
    </details>
  </form>`;
}
async function board(ctx, el, expanded) {
  const { state, filters } = ctx;
  const f = settings(ctx, 'board', leaderboardDefaults);
  if (ctx.boardPeriod) {
    Object.assign(f, leaderboardDefaults, {period:ctx.boardPeriod});
    persist(ctx, 'board', f);
    ctx.boardPeriod = '';
  }
  f.scope = sane(scopes, f.scope);
  f.period = sane(periods, f.period);
  f.category = sane(filters.categories, f.category);
  f.level = sane(filters.levels, f.level);
  f.page = Math.max(1, Math.floor(f.page));
  f.size = leaderboardDefaults.size;
  const groups = (state.groups || []).filter(g => g.kind === f.scope);
  if (!groups.some(g => g.id === f.group)) f.group = groups[0]?.id || 'all';
  const noGroup = ['class','team'].includes(f.scope) && !groups.length;
  const data = noGroup ? {rows:[],total:0} : await ctx.call('board', {...f, season:f.period === 'tournament' ? state.season?.id : undefined});
  const pages = Math.max(1, Math.ceil(data.total / f.size));
  if (f.page > pages) {
    persist(ctx, 'board', {...f, page:pages});
    return board(ctx,el,expanded);
  }
  const { rows = [], self } = data;
  const leaders = f.search ? [] : rows.filter(r => Number(r.rank) <= 3);
  const rest = rows.filter(r => !leaders.includes(r));
  const selfVisible = rows.some(r => r.id === state.me.id);
  const showSelf = self && self.rank > 10 && !selfVisible && !f.search;
  const heading = `<div class="av-heading"><h2>Papan peringkat</h2>
    <div class="av-actions">${action('social',svg('users') + ' Teman & grup')}${action('refresh',svg('refresh')+' Perbarui')}</div></div>`;
  const stats = `<div class="av-heading av-note"><span>${fmt(data.total)} pemain</span><span>${data.now ? 'Diperbarui ' + new Date(data.now).toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'}) + ' · waktu lokal' : ''}</span></div>`;
  const fallback = noGroup ? empty('Anda belum bergabung', 'Buka Teman & grup untuk membuat atau bergabung dengan ' + (f.scope === 'class' ? 'kelas.' : 'tim.'),'users') :
    f.search ? empty('Pemain tidak ditemukan', 'Coba nama atau filter lain.', 'search') : empty('Belum ada skor di papan ini', 'Selesaikan satu ronde atau sesuaikan filternya.');
  el.innerHTML = `<section class="vn-card av-panel">${heading}${boardFilters(ctx,f,groups,expanded)}
    ${!noGroup ? stats : ''}${leaders.length ? podium(leaders, state.me) : ''}
    ${rest.length ? `<div class="av-table"><div class="av-line av-labels"><span>Posisi</span><span>Pemain</span><span class="av-col">Akurasi</span><span class="av-col av-response">Respons</span><span>Skor</span></div>
      ${rest.map(r => boardRow(r,state.me.id)).join('')}</div>` : !rows.length ? fallback : ''}
    ${pages > 1 ? `<div class="av-pager"><button class="vn-btn secondary" data-av-do="prev" ${f.page <= 1 ? 'disabled' : ''}>Kembali</button>
      <span>${fmt(f.page)} / ${fmt(pages)}</span><button class="vn-btn secondary" data-av-do="next" ${f.page >= pages ? 'disabled' : ''}>Lanjut</button></div>` : ''}
    ${showSelf ? boardRow(self,state.me.id) : ''}
    <p class="av-note">Pilih pemain untuk melihat statistik. Jika skor sama, urutannya mengikuti akurasi, durasi, waktu pencapaian, lalu ID pemain.</p>
  </section>`;
  return {
    player: id => showPlayer(el, [...rows,self].find(r => r?.id === id)),
    filters: fields => persist(ctx,'board',{...f,...fields,page:1,search:fields.search.trim()}),
    clear: () => persist(ctx,'board',leaderboardDefaults),
    prev: () => persist(ctx,'board',{...f,page:f.page-1}),
    next: () => persist(ctx,'board',{...f,page:f.page+1}),
  };
}

function calendar(activity, now) {
  const map = new Map(activity.map(x => [x.date, Number(x.count)]));
  const day = 86400000;
  const d = new Date(now || Date.now());
  const last = Date.UTC(d.getFullYear(),d.getMonth(),d.getDate());
  const cells = Array.from({length:84}, (_,i) => {
    const key = new Date(last - (83-i)*day).toISOString().slice(0,10);
    const n = map.get(key) || 0;
    return `<span title="${key} · ${fmt(n)} soal" class="av-h${n > 20 ? 3 : n > 5 ? 2 : n > 0 ? 1 : 0}"></span>`;
  });
  const active = cells.filter(s => !s.includes('av-h0')).length;
  return `<div class="av-activity" role="img" aria-label="${active} hari aktif selama 12 pekan terakhir">${cells.join('')}</div>
    <p class="av-note">${active} hari aktif dalam 12 pekan. Warna yang lebih pekat berarti lebih banyak soal dikerjakan.</p>`;
}
function chart(rows, key, title, formatter = fmt) {
  const points = rows.filter(r => valid(r[key])).slice(0,12).reverse();
  if (!points.length) return '';
  const n = points.length;
  const values = points.map(x => Number(x[key]));
  const top = key === 'accuracy' ? 100 : Math.max(1,...values);
  const xy = values.map((x,i) => [
    n === 1 ? 125 : 6 + (238*i)/(n-1),
    58 - 48 * (key === 'rank' ? (top - x + 1) / top : x/top)
  ]);
  return `<figure class="av-chart">
    <figcaption>${escape(title)} <b>${formatter(values[n - 1])}</b></figcaption>
    <svg viewBox="0 0 250 66" role="img" aria-label="${escape(title)}. ${escape(points.map(r => r.season+' '+formatter(r[key])).join(', '))}">
      <path d="M2 58h246M2 34h246M2 10h246" stroke="var(--vn-line)" stroke-dasharray="3 3"/>
      <polyline points="${xy.map(p => p.join(',')).join(' ')}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      ${xy.map(([x,y],i) => `<circle cx="${x}" cy="${y}" r="3.5" fill="currentColor"><title>${escape(points[i].season)} · ${formatter(values[i])}</title></circle>`).join('')}
    </svg>
    <small>${escape(points[0].season)}${n > 1 ? ' → '+escape(points[n-1].season) : ''}</small>
  </figure>`;
}
function wallet(me) {
  return `<div class="av-wallet"><span>${svg('coin')}${fmt(me.coins)} koin</span><span>${svg('gem')}${fmt(me.gems)} permata</span><span>${svg('star')}${fmt(me.xp)} XP</span></div>`;
}
function playerForm(me) {
  const faces = ['🐯','🐼','🦊','🐨','🐸','🦁','🐳','🦜'];
  return `<form class="av-controls" data-av-form="profile">
    <label>Nama pemain<input name="name" value="${escape(me.name)}" required minlength="3" maxlength="16" autocomplete="nickname" autocapitalize="none" spellcheck="false" aria-describedby="av-name-hint"></label>
    ${selectField('Avatar', 'avatar', faces.includes(me.avatar) ? me.avatar : '', [['','Inisial nama'],...faces])}
    <button class="vn-btn">Simpan profil</button>
  </form><p class="av-note" id="av-name-hint">Gunakan 3–16 huruf, angka, atau garis bawah. Nama dan avatar tampil pada papan peringkat.</p>`;
}
const achievementItems = (unlocks = []) => unlocks.length ?
  `<ul class="av-awards">${unlocks.map(b => `<li class="${b.unlocked ? 'av-earned' : ''}">
    <span class="av-symbol">${svg(b.unlocked ? 'medal' : 'star')}</span><div><strong>${escape(b.name)}</strong>
    <small>${b.unlocked ? 'Diraih' : fmt(b.value || 0) + ' / ' + fmt(b.target)}</small>
    ${!b.unlocked && b.target > 0 ? bar(b.name,b.value,b.target) : ''}</div></li>`).join('')}</ul>` :
  empty('Belum ada pencapaian', 'Ikuti latihan dan turnamen untuk meraih lencana.', 'medal');
function profile(ctx, el) {
  const { me, history = [], achievements = [], rewards = [], season } = ctx.state;
  const l = ctx.learning || {};
  const frame = rewards.find(x => x.claimedAt && /gold/i.test(x.frame))?.frame;
  const summary = `<div class="av-heading"><div class="av-person av-intro">${avatarFor({...me,frame})}<div><h2><bdi>${escape(me.name || 'Profil pemain')}</bdi></h2>
    <span>${escape(me.league)} · ${fmt(me.lp)} poin liga</span></div></div>${action('social',svg('users')+' Teman & grup')}</div>
    ${wallet(me)}<details ${!me.name ? 'open' : ''}><summary>${me.name ? 'Edit profil' : 'Buat nama pemain'}</summary>${playerForm(me)}</details>`;
  const competitive = `<dl class="av-facts">
    ${metric('Global',place(me.rank))}${metric('Pekan ini',place(me.weeklyRank))}${metric('Turnamen',place(me.tournamentRank))}
    ${metric('Liga tertinggi',me.highestLeague || me.league)}${metric('Diikuti',fmt(me.tournaments))}${metric('Menang',fmt(me.wins))}
    ${metric('Podium',fmt(me.podium))}${metric('Rasio menang',me.tournaments ? pct(100*me.wins/me.tournaments) : '—')}
    ${metric('Skor terbaik',fmt(me.best))}${metric('Akurasi',pct(me.accuracy))}
    ${metric('Kombo terbaik',fmt(me.bestStreak ?? Math.max(Number(me.streak)||0,...history.map(r => Number(r.streak)||0))))}
    ${metric('Respons rata-rata',seconds(me.avgMs))}
    ${metric('Latihan terverifikasi',fmt(me.sessions))}${metric('Kata terverifikasi',fmt(me.mastered))}
  </dl>`;
  const local = `<dl class="av-facts">${metric('Kata dipelajari',fmt(l.words))}${metric('Dikuasai',fmt(l.mastered))}${metric('Sedang diulang',fmt(l.review))}
    ${metric('Akurasi belajar',pct(l.accuracy))}${metric('Hari beruntun',fmt(l.streak))}${metric('Sesi latihan',fmt(l.sessions))}
    ${metric('Level kosakata',l.level || (valid(l.mastered) ? getLevel(l.mastered) : '—'))}${metric('XP belajar',fmt(l.xp))}</dl>
    <details><summary>Penguasaan per kategori</summary>${(l.byCategory || []).map(c =>
      `<div class="av-meter"><span>${escape(c.name)}</span><b>${fmt(c.mastered)}/${fmt(c.total)}</b>${bar(c.name,c.mastered,c.total)}</div>`).join('') || '<p>Belum ada kategori.</p>'}</details>
    <h4>Aktivitas belajar</h4>${calendar(l.activity || [],ctx.demo ? Date.now() : ctx.state.now)}`;
  const trend = history.length ? `<div class="av-charts">
    ${chart(history,'score','Skor turnamen')}${chart(history,'rank','Peringkat',place)}${chart(history,'accuracy','Akurasi',pct)}
    ${chart(history,'mastered','Kata dikuasai')}${chart(history,'xp','XP kompetisi')}${chart(history,'avgMs','Waktu respons',seconds)}
    </div><details><summary>Riwayat turnamen</summary>${history.map(h => `<div class="av-item"><span>${escape(h.season)}<small>${dateLabel(h.date,season?.zone)}</small></span>
      <b>${place(h.rank)}</b><span>${fmt(h.score)} poin<small>${pct(h.accuracy)} benar</small></span></div>`).join('')}</details>` : empty('Riwayat masih kosong', 'Grafik tersedia setelah hasil turnamen ditetapkan.', 'chart');
  el.innerHTML = `<section class="vn-card av-panel">${summary}</section>
    <div class="av-pair">${panel('Statistik kompetisi',competitive)}${panel('Belajar di perangkat ini',local)}</div>
    ${panel('Perkembangan antarmusim',trend)}
    ${panel('Pencapaian',achievementItems(achievements),`<span>${fmt(achievements.filter(x=>x.unlocked).length)} / ${fmt(achievements.length)}</span>`)}`;
}
function social(ctx, el) {
  const { friends = [], groups = [] } = ctx.state;
  const states = {accepted:'Berteman',incoming:'Mengundang Anda',outgoing:'Menunggu persetujuan'};
  const contacts = `<form class="av-controls" data-av-form="friend"><label>Nama pemain<input name="name" required maxlength="16" minlength="3" placeholder="Nama yang tepat" autocapitalize="none"></label><button class="vn-btn">Undang teman</button></form>
    ${friends.map(f=> `<div class="av-item"><div class="av-person">${avatarFor(f)}<div><bdi>${escape(f.name)}</bdi>
      <small>${states[f.status] || 'Permintaan pertemanan'}</small></div></div><div class="av-actions">
      ${f.status === 'incoming' ? action('accept','Terima',f.id) : ''}${action('remove',f.status === 'incoming' ? 'Tolak' : f.status === 'outgoing' ? 'Batalkan' : 'Hapus',f.id)}</div></div>`).join('') ||
       empty('Belum ada teman','Undang teman dengan nama pemain mereka.','users')}`;
  const roster = `<form class="av-controls" data-av-form="join"><label>Kode undangan<input name="code" maxlength="64" required placeholder="Kode kelas atau tim" autocapitalize="characters" spellcheck="false"></label><button class="vn-btn">Gabung</button></form>
    <details><summary>Buat kelas atau tim</summary><form class="av-controls" data-av-form="create">
      ${selectField('Jenis','kind','team',[['team','Tim'],['class','Kelas']])}
      <label>Nama grup<input name="name" minlength="2" maxlength="40" required></label><button class="vn-btn">Buat</button></form></details>
    ${groups.map(g=>`<div class="av-item"><div><strong>${escape(g.name)}</strong><small>${g.kind === 'class' ? 'Kelas' : 'Tim'} · Kode undangan</small>
      <code dir="ltr">${escape(g.code)}</code></div><div class="av-actions">${action('roster','Peringkat',g.id)}${action('leave','Keluar',g.id)}</div></div>`).join('') ||
      empty('Belum ada grup','Bergabunglah dengan kelas atau tim untuk melihat peringkat antaranggota.', 'users')}`;
  el.innerHTML = `<div class="av-heading"><h2>Teman & grup</h2>${action('board','Papan peringkat')}</div>
    <div class="av-pair">${panel('Teman',contacts)}${panel('Kelas & tim',roster)}</div>`;
  return {roster:id => {
    const g = groups.find(g => g.id === id);
    if (g) {
      persist(ctx,'board',{...leaderboardDefaults,scope:g.kind,group:g.id});
      ctx.go('board');
    }
  }};
}
function rewards(ctx,el) {
  const {me, season, rewards:list = [], now} = ctx.state;
  const expired = r => r.expiresAt && +new Date(r.expiresAt) <= +new Date(now);
  const eligible = list.filter(r => !r.claimedAt && !expired(r));
  const claimed = list.filter(r => r.claimedAt);
  const items = row => [row.coins && fmt(row.coins)+' koin',row.gems && fmt(row.gems)+' permata',row.xp && fmt(row.xp)+' XP',row.badge,row.frame && 'Bingkai '+row.frame].filter(Boolean);
  const reward = r => {
    const status = r.claimedAt ? 'Diklaim '+dateLabel(r.claimedAt,season?.zone) : expired(r) ? 'Kedaluwarsa '+dateLabel(r.expiresAt,season?.zone) : r.expiresAt ? 'Tersedia hingga '+dateLabel(r.expiresAt,season?.zone) : 'Tanpa batas waktu';
    return `<div class="av-item"><span class="av-symbol">${svg(r.claimedAt ? 'tick' : 'gift')}</span>
      <div class="av-grow"><strong>${escape(r.label || r.season)}</strong> <small>${r.label ? escape(r.season) + ' · ' : ''}${status}</small>
      <div class="av-prize">${items(r).map(escape).join(' · ')}</div></div>
      ${!r.claimedAt && !expired(r) ? action('claim','Klaim',r.id) : ''}</div>`;
  };
  const collection = [...new Set(claimed.flatMap(r => [r.badge,r.frame && 'Bingkai '+r.frame]).filter(Boolean))];
  el.innerHTML = `${panel('Inventaris',wallet(me) + badges(collection))}
    ${panel('Hadiah tersedia',eligible.map(reward).join('') || empty('Tidak ada hadiah tertunda','Hadiah baru muncul setelah hasil turnamen disahkan.','gift'),
      eligible.length ? action('claim','Klaim semua ('+eligible.length+')','all') : '')}
    ${panel('Riwayat hadiah',list.filter(r => r.claimedAt || expired(r)).map(reward).join('') || '<p>Hadiah yang diklaim atau kedaluwarsa akan muncul di sini.</p>')}`;
}
function inbox(ctx,el) {
  const list = ctx.state.notifications || [];
  const unread = list.filter(n => !n.read).length;
  const active = ctx.state.prefs?.enabled !== false;
  el.innerHTML = panel('Notifikasi',`<div class="av-item"><div>Notifikasi dalam aplikasi<small>${active ? 'Aktif' : 'Nonaktif'}</small></div>
    ${action('prefs',active ? 'Nonaktifkan' : 'Aktifkan')}</div>
    ${list.map(n => `<div class="av-item ${!n.read ? 'av-new' : ''}"><span class="av-symbol">${svg('bell')}</span>
      <div class="av-grow">${escape(n.text)}<small>${!n.read ? 'Baru · ' : ''}${dateLabel(n.date,ctx.state.season?.zone)}</small></div></div>`).join('') ||
      empty('Belum ada notifikasi', 'Informasi turnamen dan pencapaian akan tampil di sini.', 'bell')}`,
      unread ? action('read','Tandai dibaca (' + unread + ')') : '');
}

const hallDefaults = {year:'all',month:'all',category:'all',division:'all',season:'all'};
const bestFirst = (a,b) => b.score-a.score || b.accuracy-a.accuracy || a.ms-b.ms ||
  String(a.achievedAt || a.date).localeCompare(String(b.achievedAt || b.date)) || String(a.id).localeCompare(String(b.id));
function monthKey(row, zone) {
  const stamp = new Date(new Date(row.date).getTime() - 1);
  if (!Number.isFinite(stamp.getTime())) return 'Tanggal belum tersedia';
  return stamp.toLocaleDateString('id-ID',{month:'long',year:'numeric',timeZone:row.zone || zone || 'Asia/Kuala_Lumpur'});
}
async function hall(ctx,el) {
  const f = settings(ctx, 'hall',hallDefaults);
  const {rows = []} = await ctx.call('hall',f);
  const {season,now,history = []} = ctx.state;
  const champions = rows.filter(r => +r.rank === 1).sort((a,b) => +new Date(b.date)-new Date(a.date));
  const monthNames = Array.from({length:12},(_,i) => [String(i+1),new Date(2026,i,1).toLocaleString('id-ID',{month:'long'})]);
  const years = new Set([String(new Date(now).getFullYear()), f.year]);
  const dates = new Set();
  const yearLabels = new Map();
  for (const row of [...history,...rows]) {
    const zone = row.zone || season?.zone || 'Asia/Kuala_Lumpur';
    const key = zone + '/' + row.date;
    if (dates.has(key)) continue;
    dates.add(key);
    const end = new Date(new Date(row.date).getTime() - 1);
    if (!yearLabels.has(zone)) yearLabels.set(zone,new Intl.DateTimeFormat('id-ID',{year:'numeric',timeZone:zone}));
    if (Number.isFinite(end.getTime())) years.add(yearLabels.get(zone).format(end));
  }
  for(let i=1;i<=5;i++)years.add(String(new Date(now).getFullYear()-i));
  const seasonIds = [...new Set([...rows.map(r=>r.season), ...history.map(x=>x.season),f.season])].sort().reverse();
  const filters = `<form class="av-controls av-hall-filters" data-av-form="archive">
    ${selectField('Tahun','year',f.year,options('Semua tahun',[...years].sort().reverse()))}
    ${selectField('Bulan','month',f.month,[['all','Semua bulan'],...monthNames])}
    ${selectField('Musim','season',f.season,options('Semua musim',seasonIds))}
    ${selectField('Kategori','category',f.category,options('Semua kategori',ctx.filters.categories))}
    ${selectField('Divisi','division',f.division,options('Semua divisi',['Open',...rows.map(r=>r.division),f.division]))}
    ${action('clear','Atur ulang')}</form>`;
  const grouping = new Map();
  const months = new Map();
  for (const row of [...rows].sort(bestFirst)) {
    const player = grouping.get(row.id) || {row,wins:0,starts:0,bestAccuracy:0,titles:[]};
    player.starts++;
    player.bestAccuracy = Math.max(player.bestAccuracy,Number(row.accuracy) || 0);
    grouping.set(row.id,player);
    if (+row.rank !== 1) continue;
    player.wins++;
    player.titles.push(row.season);
    const key = monthKey(row,season?.zone);
    const monthly = months.get(key) || new Map();
    const p = monthly.get(row.id) || {row,wins:0};
    p.wins++;
    monthly.set(row.id,p);
    months.set(key,monthly);
  }
  const byWins = (a,b) => b.wins-a.wins || bestFirst(a.row,b.row);
  const players = [...grouping.values()].sort(byWins);
  const recordRow = (row,label,value) => row ? `<button class="av-record" data-av-do="champion" data-id="${escape(row.id)}" type="button">
    <span class="av-note">${escape(label)}</span><span class="av-person">${avatarFor(row)}<bdi>${escape(row.name)}</bdi></span><b>${escape(value)}</b></button>` : '';
  const best = (key,label,formatter=fmt,dir=1) => {
    const row = rows.filter(r=>valid(r[key]) && (key !== 'ms' || r.ms > 0)).sort((a,b)=>dir*(b[key]-a[key]) || bestFirst(a,b))[0];
    return row ? recordRow(row,label,formatter(row[key])) : '';
  };
  const active = [...players].sort((a,b)=>b.starts-a.starts || byWins(a,b))[0];
  const weekly = champions.map(r=>recordRow(r,r.season,fmt(r.score)+' poin'));
  const monthly = [...months.entries()].sort((a,b) => +new Date([...b[1].values()][0].row.date)-new Date([...a[1].values()][0].row.date)).map(([month,bucket])=>{
    const p=[...bucket.values()].sort(byWins)[0];
    return recordRow(p.row,month,fmt(p.wins)+' gelar');
  });
  const recordGrid = values => `<div class="av-records">${values.join('')}</div>`;
  const header = panel('Hall of Fame',filters + '<p class="av-note">Hanya hasil final yang termasuk dalam catatan ini. Semua rekor mengikuti filter di atas.</p>');
  el.innerHTML = header + (!champions.length ? empty('Belum ada juara','Belum ada hasil final untuk pilihan ini.') :
    `<div class="av-records av-crowned">${champions.slice(0,2).map((row,i)=>recordRow(row,(i ? 'Juara sebelumnya' : 'Juara terkini')+' · '+row.season,fmt(row.score)+' poin')).join('')}</div>
    ${panel('Rekor kompetisi',recordGrid([
      recordRow(players[0].row,'Kemenangan terbanyak',fmt(players[0].wins)+' gelar'),
      best('score','Skor tertinggi'),best('accuracy','Akurasi terbaik',pct),best('bestStreak','Kombo terpanjang') || best('streak','Kombo terpanjang'),
      best('ms','Penyelesaian tercepat',seconds,-1),recordRow(active.row,'Paling aktif',fmt(active.starts)+' turnamen')
    ]))}
    ${panel('Juara pekanan',recordGrid(weekly.slice(0,12)) + (weekly.length>12 ? '<details><summary>Seluruh pekan</summary>'+recordGrid(weekly.slice(12))+'</details>' : ''))}
    ${panel('Juara bulanan',recordGrid(monthly) + '<p class="av-note">Urutan berdasarkan gelar pekanan terbanyak dalam sebulan, lalu hasil turnamen terbaik.</p>')}
    ${panel('Legenda',recordGrid(players.filter(p=>p.wins).slice(0,12).map(p=>recordRow(p.row,'Gelar turnamen',fmt(p.wins)+'×'))))}`);
  return {
    clear:()=>persist(ctx,'hall',hallDefaults),
    archive:fields=>persist(ctx,'hall',fields),
    champion:id=>{
      const p=grouping.get(id);
      if (!p) return;
      showPlayer(el,p.row,`<p>${p.wins ? 'Juara turnamen' : 'Peserta turnamen'} · ${fmt(p.wins)} gelar · Akurasi tertinggi ${pct(p.bestAccuracy)}</p>
        ${p.titles.length ? `<p>Musim juara · ${p.titles.map(escape).join(' · ')}</p>` : ''}
        <h4>Skor terbaik · ${escape(p.row.season)}</h4>`);
    }
  };
}

const pages = { board, hall, profile, social, rewards, inbox };
function boardBoxes(root) {
  return new Map([...root.querySelectorAll('button.av-line, .av-pod')].map(b => [b.dataset.id, b.getBoundingClientRect().top]));
}
function animateReorder(el,before) {
  if (!before.size || !el.animate || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  for(const b of el.querySelectorAll('button.av-line, .av-pod')) {
    const distance = before.get(b.dataset.id) - b.getBoundingClientRect().top;
    if (!Number.isFinite(distance) || Math.abs(distance) < 2) continue;
    b.animate([{transform:'translateY('+Math.max(-96,Math.min(96,distance))+'px)',opacity:.6},{transform:'translateY(0)',opacity:1}],
      {duration:320,easing:'ease-out'});
  }
}
const last = new Map();
const runId = new WeakMap();
export async function renderView(ctx) {
  const {root, page, state} = ctx;
  const token = Symbol();
  runId.set(root,token);
  const el = document.createElement('div');
  el.className = 'av-view av-'+page;
  const handlers = (await pages[page](ctx,el,root.querySelector('.av-advanced')?.open)) || {};
  if (runId.get(root) !== token) return;
  let busy = false;
  const perform = async (op,id='',fields={}) => {
    if (busy || !el.isConnected) return;
    busy=true;
    el.setAttribute('aria-busy','true');
    try {
      if (['social','board'].includes(op)) { ctx.go(op); return; }
      if (['player','champion','roster'].includes(op)) {handlers[op]?.(id);return;}
      if (['filters','archive','clear','prev','next','refresh'].includes(op)) {
        handlers[op]?.(fields);
        await renderView(ctx);
        if (op === 'prev' || op === 'next') root.querySelector('.av-board-form')?.scrollIntoView({block:'start'});
        return;
      }
      if (op === 'profile') {
        const name = fields.name.normalize('NFKC').trim();
        if (!/^[\p{L}\p{N}_]{3,16}$/u.test(name)) throw Error('Gunakan 3–16 huruf, angka, atau garis bawah.');
        await ctx.mutate('profile',{name,avatar:fields.avatar || [...name].slice(0,2).join('').toLocaleUpperCase('id-ID')});
      } else if (op === 'claim') await ctx.mutate('claim',{id});
      else if (op === 'read') await ctx.mutate('read',{});
      else if (op === 'prefs') await ctx.mutate('prefs',{enabled:state.prefs?.enabled === false});
      else if (['friend','accept','remove','create','join','leave'].includes(op)) {
        if (['remove','leave'].includes(op) && !confirm(op === 'leave' ? 'Keluar dari grup ini?' : 'Hapus hubungan atau permintaan pertemanan ini?')) return;
        const payload = {op};
        if(id) payload.id=id;
        for(const [k,v] of Object.entries(fields)) payload[k]=v.normalize('NFKC').trim();
        await ctx.mutate('social',payload);
      }
    } catch(err) {ctx.toast(err.message || 'Tindakan belum berhasil. Silakan coba lagi.');}
    finally {busy=false;el.removeAttribute('aria-busy');}
  };
  el.addEventListener('click',event=>{
    const button = event.target.closest('button[data-av-do]');
    if(button) void perform(button.dataset.avDo,button.dataset.id);
  });
  el.addEventListener('submit',event=>{
    const form=event.target;
    if(!form.dataset.avForm) return;
    event.preventDefault();
    void perform(form.dataset.avForm,'',Object.fromEntries(new FormData(form)));
  });
  el.addEventListener('change',event=>{
    if(event.target.matches('.av-board-form select,.av-hall-filters select')) event.target.form.requestSubmit();
  });
  el.addEventListener('search',event=>{
    if(event.target.matches('.av-board-form input[type=search]') && !event.target.value) event.target.form.requestSubmit();
  },true);
  const oldFocus = root.contains(document.activeElement) ? document.activeElement : null;
  const name = oldFocus?.name;
  const prev = storageKey(ctx,page);
  const open = [...root.querySelectorAll('.av-view details[open]')].map(d=>d.querySelector('summary')?.textContent);
  root.replaceChildren(el);
  if (page === 'board') {
    animateReorder(el,last.get(prev) || new Map());
    last.clear();
    last.set(prev,boardBoxes(root));
  }
  for(const d of el.querySelectorAll('details')) if(open.includes(d.querySelector('summary')?.textContent)) d.open=true;
  if(name) [...el.querySelectorAll('[name]')].find(input=>input.name===name)?.focus({preventScroll:true});
}
