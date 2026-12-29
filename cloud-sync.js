/* VocabNesia V4.0: optional, user-configured Supabase account and local-first sync. */
(() => {
  'use strict';
  const CONFIG_KEY = 'vocabnesia-cloud-config-v1';
  const BASELINE_KEY = 'vocabnesia-cloud-baselines-v1';
  const SDK_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
  const MAX_STATE_BYTES = 20 * 1024 * 1024;
  let client = null;
  let config = readConfig();
  let user = null;
  let status = 'Sinkronisasi cloud belum dikonfigurasi.';
  let busy = false;
  let sdkPromise = null;
  let pendingChoice = null;
  let recoveryMode = false;
  let timer = null;
  let lastError = '';

  function esc(value) { return window.VocabNesiaApp?.escape?.(String(value ?? '')) || String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function readConfig() {
    try { const x = JSON.parse(localStorage.getItem(CONFIG_KEY) || 'null'); return x && typeof x.url === 'string' && typeof x.key === 'string' ? x : null; }
    catch { return null; }
  }
  function readBaselines() { try { const value = JSON.parse(localStorage.getItem(BASELINE_KEY) || '{}'); return value && typeof value === 'object' ? value : {}; } catch { return {}; } }
  function writeBaseline(revision, hash) {
    if (!user) return;
    const all = readBaselines(); all[user.id] = { remoteRevision: Number(revision), localHash: hash, savedAt: new Date().toISOString() };
    localStorage.setItem(BASELINE_KEY, JSON.stringify(all));
  }
  async function hashState(state) {
    const order = value => Array.isArray(value) ? value.map(order) : value && typeof value === 'object' ? Object.keys(value).sort().reduce((out, key) => { out[key] = order(value[key]); return out; }, {}) : value;
    const bytes = new TextEncoder().encode(JSON.stringify(order(state)));
    if (bytes.byteLength > MAX_STATE_BYTES) throw new Error('Data lebih dari 20 MB dan belum dapat disinkronkan. Ekspor cadangan untuk mengamankan data.');
    if (!window.crypto?.subtle) throw new Error('Browser ini tidak menyediakan hash aman. Buka VocabNesia melalui HTTPS untuk sinkronisasi.');
    const digest = await window.crypto.subtle.digest('SHA-256', bytes);
    return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, '0')).join('');
  }
  function rejectSecretKey(key) {
    if (/^(sb_secret_|service_role)/i.test(key)) return true;
    const parts = key.split('.');
    if (parts.length === 3) {
      try { const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'))); return payload.role === 'service_role'; } catch { /* opaque or invalid key */ }
    }
    return false;
  }
  function validUrl(value) {
    try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash; }
    catch { return false; }
  }
  function loadSdk() {
    if (window.supabase?.createClient) return Promise.resolve(window.supabase);
    if (sdkPromise) return sdkPromise;
    sdkPromise = new Promise((resolve, reject) => {
      const tag = document.createElement('script'); tag.src = SDK_URL; tag.async = true;
      tag.onload = () => window.supabase?.createClient ? resolve(window.supabase) : reject(new Error('Pustaka Supabase tidak dapat dimuat. Periksa koneksi jaringan.'));
      tag.onerror = () => { sdkPromise = null; tag.remove(); reject(new Error('Pustaka Supabase tidak dapat dimuat. Periksa koneksi jaringan.')); };
      document.head.appendChild(tag);
    });
    return sdkPromise;
  }
  async function ensureClient() {
    if (!config) throw new Error('Simpan URL proyek dan publishable key terlebih dahulu.');
    if (client) return client;
    const sdk = await loadSdk();
    client = sdk.createClient(config.url, config.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    client.auth.onAuthStateChange((event, session) => {
      const previousUser = user?.id;
      user = session?.user || null;
      if (previousUser !== user?.id) window.dispatchEvent(new Event('vn:account'));
      recoveryMode = event === 'PASSWORD_RECOVERY' || recoveryMode && !!session;
      if (!user) pendingChoice = null;
      status = user ? 'Masuk sebagai ' + user.email + '.' : 'Belum masuk.';
      refresh();
      if (event === 'SIGNED_IN') queueMicrotask(() => syncNow().catch(showError));
    });
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    user = data.session?.user || null;
    status = user ? 'Masuk sebagai ' + user.email + '.' : 'Belum masuk.';
    return client;
  }
  function refresh() { if (window.VocabNesiaApp?.isSettings?.()) window.VocabNesiaApp.render(); }
  function showError(error) {
    const message = String(error?.message || error || 'Terjadi masalah saat menghubungkan akun.');
    lastError = message.includes('SYNC_CONFLICT') || error?.code === '40001'
      ? 'Data cloud berubah saat proses berlangsung. Periksa konflik lagi sebelum memilih.'
      : message.includes('vocabnesia_sync_state') || message.includes('schema cache')
        ? 'Skema cloud belum dipasang. Ikuti langkah supabase/schema.sql pada panduan.'
        : message;
    status = 'Belum tersinkron. ' + lastError;
    refresh();
  }
  async function saveConfig(form) {
    const url = String(new FormData(form).get('url') || '').trim().replace(/\/$/, '');
    const key = String(new FormData(form).get('key') || '').trim();
    if (!validUrl(url)) throw new Error('Masukkan URL proyek Supabase HTTPS yang valid.');
    if (!key || rejectSecretKey(key)) throw new Error('Gunakan publishable key (sb_publishable_…) atau anon key lama. Jangan masukkan secret/service_role key.');
    config = { url, key };
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
    client = null; user = null; pendingChoice = null; lastError = '';
    status = 'Konfigurasi tersimpan di browser ini. Menghubungkan…';
    await ensureClient();
    status = user ? 'Masuk sebagai ' + user.email + '.' : 'Konfigurasi tersimpan. Silakan masuk atau buat akun.';
    refresh();
  }
  async function submitAuth(form, submitter) {
    const button = submitter || form.querySelector('[data-cloud-auth]:focus') || document.activeElement;
    const action = button?.dataset?.cloudAuth || 'signin';
    const email = String(new FormData(form).get('email') || '').trim();
    const password = String(new FormData(form).get('password') || '');
    if (!email) throw new Error('Masukkan alamat email.');
    if (action !== 'reset' && password.length < 8) throw new Error('Kata sandi minimal 8 karakter.');
    const c = await ensureClient();
    status = 'Menghubungkan akun…'; refresh();
    if (action === 'signup') {
      const { data, error } = await c.auth.signUp({ email, password, options: { emailRedirectTo: location.href.split('#')[0] } });
      if (error) throw error;
      if (data.session) { user = data.session.user; status = 'Akun dibuat dan masuk.'; await syncNow(); }
      else status = 'Akun dibuat. Buka email konfirmasi, lalu masuk di sini.';
    } else if (action === 'reset') {
      const { error } = await c.auth.resetPasswordForEmail(email, { redirectTo: location.href.split('#')[0] });
      if (error) throw error;
      status = 'Jika email terdaftar, tautan pemulihan sudah dikirim.';
    } else {
      const { data, error } = await c.auth.signInWithPassword({ email, password });
      if (error) throw error;
      user = data.user; status = 'Berhasil masuk.'; await syncNow();
    }
    refresh();
  }
  async function signInWithGoogle() {
    const c = await ensureClient();
    const redirect = new URL(location.href);
    redirect.search = '';
    redirect.hash = '';
    status = 'Membuka Google Sign-In…'; refresh();
    const { error } = await c.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: redirect.href, queryParams: { prompt: 'select_account' } }
    });
    if (error) throw error;
  }
  async function updatePassword(form) {
    const password = String(new FormData(form).get('newPassword') || '');
    if (password.length < 8) throw new Error('Kata sandi minimal 8 karakter.');
    const c = await ensureClient(); const { error } = await c.auth.updateUser({ password });
    if (error) throw error;
    recoveryMode = false; status = 'Kata sandi berhasil diperbarui.'; refresh();
  }
  async function readRemote(c) {
    const { data, error } = await c.from('vocabnesia_user_state').select('revision,payload,updated_at').eq('user_id', user.id).maybeSingle();
    if (error) throw error;
    return data;
  }
  async function pushState(c, payload, expectedRevision, localHash) {
    const { data, error } = await c.rpc('vocabnesia_sync_state', { p_payload: payload, p_expected_revision: expectedRevision });
    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    if (!row || !Number.isInteger(Number(row.revision))) throw new Error('Respons sinkronisasi tidak valid.');
    writeBaseline(row.revision, localHash);
    pendingChoice = null; status = 'Tersinkron. Revisi cloud ' + row.revision + '.'; lastError = '';
  }
  function requireChoice(local, localHash, remote, baseline) {
    pendingChoice = { local, localHash, remote: remote?.payload || null, remoteRevision: Number(remote?.revision || 0), remoteUpdatedAt: remote?.updated_at || null, baselineRevision: Number(baseline?.remoteRevision || 0) };
    status = 'Perubahan lokal dan cloud perlu pilihan Anda. Data belum ditimpa.';
    refresh();
  }
  async function syncNow() {
    if (busy) return;
    if (!user) { status = config ? 'Masuk terlebih dahulu untuk menyinkronkan.' : 'Atur proyek cloud terlebih dahulu.'; refresh(); return; }
    if (!window.VocabNesiaApp?.isReady?.()) { status = 'Database lokal belum siap untuk disinkronkan.'; refresh(); return; }
    busy = true; status = 'Memeriksa revisi lokal dan cloud…'; refresh();
    try {
      const c = await ensureClient();
      const local = window.VocabNesiaApp.getData();
      const localHash = await hashState(local);
      const baseline = readBaselines()[user.id] || null;
      const remote = await readRemote(c);
      if (!remote) {
        if (baseline?.remoteRevision) { requireChoice(local, localHash, null, baseline); return; }
        await pushState(c, local, 0, localHash); return;
      }
      const remoteRevision = Number(remote.revision);
      const remoteHash = await hashState(remote.payload);
      if (!baseline) {
        if (localHash === remoteHash) { writeBaseline(remoteRevision, localHash); status = 'Salinan lokal dan cloud sudah sama.'; return; }
        requireChoice(local, localHash, remote, null); return;
      }
      const localChanged = localHash !== baseline.localHash;
      const remoteChanged = remoteRevision !== Number(baseline.remoteRevision);
      if (!localChanged && !remoteChanged) { status = 'Semua perubahan sudah tersinkron.'; return; }
      if (localHash === remoteHash) { writeBaseline(remoteRevision, localHash); status = 'Salinan lokal dan cloud sudah sama.'; return; }
      if (remoteChanged && !localChanged) {
        const ok = await window.VocabNesiaApp.replaceData(remote.payload);
        if (!ok) throw new Error('Data cloud berhasil dibaca, tetapi tidak dapat disimpan ke database lokal. Salinan cloud tidak diubah.');
        const updatedHash = await hashState(window.VocabNesiaApp.getData());
        writeBaseline(remoteRevision, updatedHash); status = 'Data cloud terbaru dimuat ke perangkat ini.'; return;
      }
      if (!remoteChanged && localChanged) { await pushState(c, local, remoteRevision, localHash); return; }
      requireChoice(local, localHash, remote, baseline);
    } finally { busy = false; refresh(); }
  }
  async function resolveChoice(choice) {
    if (busy || !pendingChoice || !user) return;
    busy = true;
    const selected = pendingChoice;
    status = 'Memeriksa kembali revisi sebelum menerapkan pilihan…'; refresh();
    try {
      const c = await ensureClient(); const remote = await readRemote(c);
      const revision = Number(remote?.revision || 0);
      if (revision !== selected.remoteRevision) { pendingChoice = null; status = 'Versi cloud bergerak lagi; memeriksa ulang tanpa menimpa.'; busy = false; await syncNow(); return; }
      if (choice === 'cloud') {
        if (!remote?.payload) throw new Error('Tidak ada data cloud untuk dipulihkan.');
        const ok = await window.VocabNesiaApp.replaceData(remote.payload);
        if (!ok) throw new Error('Data lokal tidak berubah karena penyimpanan gagal. Cadangan sebelum pemulihan telah diunduh.');
        const localHash = await hashState(window.VocabNesiaApp.getData());
        writeBaseline(remote.revision, localHash); pendingChoice = null; status = 'Cloud dimuat. Cadangan lokal lama sudah diunduh.';
      } else {
        const currentLocal = window.VocabNesiaApp.getData(); const currentHash = await hashState(currentLocal);
        if (currentHash !== selected.localHash) { pendingChoice = null; status = 'Data lokal berubah lagi. Memeriksa ulang sebelum mengunggah.'; busy = false; await syncNow(); return; }
        await pushState(c, currentLocal, revision, currentHash);
      }
    } finally { busy = false; refresh(); }
  }
  async function handleAction(action) {
    try {
      lastError = '';
      if (action === 'sync') return await syncNow();
      if (action === 'restore-cloud') {
        window.VocabNesiaApp.exportBackup('vocabnesia-before-cloud-restore.json');
        return await resolveChoice('cloud');
      }
      if (action === 'use-local') {
        if (!confirm('Unggah salinan perangkat ini sebagai versi terbaru cloud? Jika ada data cloud, salinannya akan diunduh dahulu.')) return;
        if (pendingChoice?.remote) window.VocabNesiaApp.exportBackup('vocabnesia-cloud-before-local-choice-rev-' + pendingChoice.remoteRevision + '.json', pendingChoice.remote);
        return await resolveChoice('local');
      }
      if (action === 'google-signin') {
        await signInWithGoogle();
        return;
      }
      if (action === 'reset-password') {
        const email = document.querySelector('#cloudAuthForm [name="email"]')?.value.trim();
        if (!email) throw new Error('Masukkan email agar tautan pemulihan dapat dikirim.');
        const c = await ensureClient(); const { error } = await c.auth.resetPasswordForEmail(email, { redirectTo: location.href.split('#')[0] });
        if (error) throw error;
        status = 'Jika email terdaftar, tautan pemulihan sudah dikirim.'; refresh(); return;
      }
      if (action === 'signout') {
        const c = await ensureClient(); const { error } = await c.auth.signOut();
        if (error) throw error;
        user = null; pendingChoice = null; status = 'Keluar. Data lokal tetap tersimpan di perangkat ini.'; refresh(); return;
      }
    } catch (error) { showError(error); }
  }
  function panel() {
    const hasConfig = !!config;
    const account = user
      ? `<p>Akun: <b>${esc(user.email)}</b></p><div class="subnav"><button type="button" data-cloud-action="sync" ${busy ? 'disabled' : ''}>Sinkronkan sekarang</button><button type="button" class="secondary" data-cloud-action="signout">Keluar</button></div>`
      : `<div class="subnav"><button type="button" class="secondary" data-cloud-action="google-signin" ${busy ? 'disabled' : ''}>Masuk dengan Google</button></div><p class="help">atau masuk menggunakan email</p><form id="cloudAuthForm" class="cloud-form"><label>Email<input name="email" type="email" required autocomplete="email"></label><label>Kata sandi<input name="password" type="password" minlength="8" autocomplete="current-password" required></label><div class="subnav"><button name="action" value="signin" data-cloud-auth="signin">Masuk</button><button type="submit" name="action" value="signup" data-cloud-auth="signup" class="secondary">Buat akun</button><button type="button" class="ghost" data-cloud-action="reset-password">Lupa kata sandi?</button></div></form>`;
    const recovery = recoveryMode ? `<form id="cloudPasswordUpdateForm" class="cloud-form"><label>Kata sandi baru<input name="newPassword" type="password" minlength="8" autocomplete="new-password" required></label><button>Perbarui kata sandi</button></form>` : '';
    const choice = pendingChoice ? `<div class="cloud-conflict" role="alert"><h3>Pilih data yang akan dipakai</h3><p>Perangkat ini dan cloud sama-sama berubah sejak sinkronisasi terakhir. Keduanya belum ditimpa. Memulihkan cloud akan mengunduh cadangan lokal; memakai perangkat ini akan mengunduh salinan cloud terlebih dahulu.</p><div class="subnav"><button type="button" data-cloud-action="restore-cloud" ${busy ? 'disabled' : ''}>Pulihkan dari cloud</button><button type="button" class="secondary" data-cloud-action="use-local" ${busy ? 'disabled' : ''}>Pakai data perangkat ini</button></div></div>` : '';
    return `<div class="panel section cloud-panel"><div class="sectionhead"><h2>Akun & sinkronisasi cloud</h2><span class="tag">Opsional</span></div><p>Kosakata dan progres tetap tersimpan di perangkat ini. Login Google memverifikasi akun; jika sinkronisasi cloud aktif, salinan juga dikirim ke akun Anda. Saat ada konflik, aplikasi meminta pilihan Anda.</p>${hasConfig ? account : '<div class="subnav"><button type="button" class="secondary" disabled>Masuk dengan Google</button></div><p class="help">Untuk mengaktifkan Google Sign-In atau akun email, hubungkan proyek Supabase. Aktifkan provider Google di Supabase terlebih dahulu.</p>'}${recovery}<p class="cloud-status" role="status" aria-live="polite">${esc(lastError || status)}</p>${choice}<details class="cloud-config" ${hasConfig ? '' : 'open'}><summary>Pengaturan proyek cloud</summary><form id="cloudConfigForm" class="cloud-form"><label>URL proyek Supabase<input name="url" type="url" inputmode="url" placeholder="https://project-ref.supabase.co" value="${esc(config?.url || '')}" required></label><label>Publishable key<input name="key" type="password" autocomplete="new-password" value="${esc(config?.key || '')}" required></label><button type="submit">Simpan konfigurasi</button></form><p class="help">Gunakan publishable key (atau anon key lama), bukan secret/service_role. Kunci konfigurasi hanya disimpan di browser ini. Jalankan <code>supabase/schema.sql</code> di SQL Editor proyek dan ikuti <code>docs/CLOUD_SYNC.md</code>.</p></details><p class="help">Pengiriman data memakai koneksi HTTPS dan akses akun dibatasi oleh Row Level Security. Untuk perlindungan tambahan, ekspor cadangan secara berkala.</p></div>`;
  }
  function scheduleSync() {
    if (!user || !config || busy) return;
    clearTimeout(timer); timer = setTimeout(() => syncNow().catch(showError), 1600);
  }
  document.addEventListener('submit', event => {
    const form = event.target;
    if (!['cloudConfigForm','cloudAuthForm','cloudPasswordUpdateForm'].includes(form?.id)) return;
    event.preventDefault(); event.stopImmediatePropagation();
    const task = form.id === 'cloudConfigForm' ? saveConfig(form) : form.id === 'cloudAuthForm' ? submitAuth(form, event.submitter) : updatePassword(form);
    Promise.resolve(task).catch(showError);
  }, true);
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-cloud-auth]');
    if (button) { const form = button.closest('form'); if (form) { event.preventDefault(); form.requestSubmit(button); } }
    const action = event.target.closest('[data-cloud-action]')?.dataset.cloudAction;
    if (action) { event.preventDefault(); handleAction(action); }
  });
  window.addEventListener('online', () => scheduleSync());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && user) syncNow().catch(showError); });
  window.addEventListener('vocabnesia:storage-ready', () => { if (user) syncNow().catch(showError); });
  async function competition(action, payload = {}) {
    if (!config) throw new Error('Hubungkan Supabase di Data → Akun & sinkronisasi cloud terlebih dahulu.');
    const c = await ensureClient();
    const { data: auth, error: sessionError } = await c.auth.getSession();
    const uid = auth?.session?.user?.id;
    if (sessionError || !uid || auth.session.user.is_anonymous) throw new Error('Masuk dengan akun terverifikasi di menu Data.');
    const { data: result, error } = await c.rpc('vn_competition', { action, payload });
    if (c !== client || uid !== user?.id) throw new Error('Akun telah berubah. Buka kembali kompetisi.');
    if (error?.code === 'PGRST202') throw new Error('Kompetisi resmi belum diaktifkan pada proyek ini.');
    if (error || result?.error) throw new Error(error?.message || result.error);
    return result;
  }
  window.VocabNesiaCloud = { panel, scheduleSync, handleAction, competition, configured: () => !!config };
  if (config) ensureClient().then(() => { if (user) syncNow().catch(showError); }).catch(showError);
})();

// Loaded once after the existing application, including on upgraded installations.
if (typeof document !== 'undefined' && document.getElementById('nav')) {
  import('./competition/app.js').then(module => module.mount()).catch(error => {
    console.error('VocabNesia competition', error);
    const button = document.createElement('button');
    button.textContent = 'Muat ulang kompetisi';
    button.onclick = () => location.reload();
    document.getElementById('nav').append(button);
  });
}
