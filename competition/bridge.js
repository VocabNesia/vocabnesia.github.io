// The only module aware of the original, classic-script VocabNesia game state.
const key = 'vn-practice-local-v1';
const label = id => id === 'ielts' ? 'IELTS' : id.replace(/(^|_)([a-z])/g, (_,space,c)=>(space?' ':'')+c.toUpperCase());
const canonical = new Set(seed.map(w=>w.category_id).filter(Boolean));
export const filters = {categories:[...canonical].map(label).sort(),levels:['A1','A2','B1','B2','C1','C2']};
export function questionBank() {
  const q = window.VocabNesiaGameQuality;
  const words = [];
  for (const raw of seed) {
    const item = window.VocabNesiaSubjectMeanings?.[raw.id];
    const word = !raw.meaning_id && item?.[0] === raw.word ? {...raw,meaning_id:item[1]} : raw;
    if (filters.levels.includes(word.cefr) && word.meaning_id && word.meaning_id.length <= 240 &&
        word.word.length <= 75 && q.practiceQuestionEligible(word) && !q.meaningLeaksAnswer(word)) {
      words.push({id:word.id,word:word.word,meaning:word.meaning_id,category:label(word.category_id),level:word.cefr});
    }
  }
  return words;
}
function summary() {
  try { return JSON.parse(localStorage.getItem(key) || 'null') || {sessions:0}; }
  catch { return {sessions:0}; }
}
export function learning() {
  const activity = Object.entries(data.activity || {}).sort(([a],[b])=>a.localeCompare(b))
    .map(([date,d])=>({date,count:d.attempts||0,correct:d.correct||0}));
  const total = activity.reduce((n,a)=>n+a.count,0);
  const right = activity.reduce((n,a)=>n+a.correct,0);
  const m = statsMastery();
  return {words:m.total-m.newCount,mastered:m.mastered,review:m.inProgress,accuracy:total?Math.round(100*right/total):0,
    streak:streakDays(),sessions:summary().sessions,activity,xp:xp(),level:userLevelInfo(m.mastered).name,
    byCategory:statsGroupRows(w=>w.category_id||'none',k=>k==='none'?'Tanpa kategori':categoryName(k))
      .map(r=>({name:r.label,total:r.total,mastered:r.mastered})),
    weak:statsHardWords().map(({w})=>({word:w.word,category:canonical.has(w.category_id)?label(w.category_id):'all',level:w.cefr}))};
}
export const notifyUser = message=>notify(String(message));
export function leaveGame() {
  if (screen==='play') go('games');
  return screen!=='play';
}
export function navigateApp(target) { go(target); }
export const isBusy = ()=>!!document.getElementById('splash');
export const appScreen = ()=>screen;
export const icon = '<svg aria-hidden="true" class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h10v7a5 5 0 0 1-10 0V3Zm0 2H3v2a5 5 0 0 0 4.5 5M17 5h4v2a5 5 0 0 1-4.5 5M12 15v5m-4 1h8"/></svg>';
export function bridge(onRender, onGame) {
  const tracked = new WeakMap();
  const nav = document.getElementById('nav');
  function reconcile() {
    if (!nav.querySelector('[data-vn-open]')) {
      const btn = document.createElement('button');
      btn.dataset.vnOpen = 'home';
      btn.innerHTML = icon+'<span>Kompetisi</span>';
      nav.querySelector('[data-go="games"]')?.after(btn);
    }
    if (screen==='games' && !main.querySelector('.vn-entry')) {
      main.querySelector('.panel')?.insertAdjacentHTML('beforebegin',
        '<button class="vn-entry" data-vn-open="home">'+icon+'<span><strong>Weekend Vocabulary Tournament</strong><small>Latihan, klasemen & hadiah</small></span><b aria-hidden="true">→</b></button>');
    }
    if (screen==='home' && !main.querySelector('[data-vn-open]')) {
      main.querySelector('.herobuttons')?.insertAdjacentHTML('beforeend','<button data-vn-open="home" class="secondary">'+icon+' Kompetisi</button>');
    }
    if (screen==='play' && session) {
      let record = tracked.get(session);
      if (!record) {
        record = {id:crypto.randomUUID(),started:performance.now(),sent:false};
        tracked.set(session,record);
      }
      if (session.done && !record.sent) {
        record.sent = true;
        const total = session.timeExpired ? Math.min(session.words.length,session.i+
          (session.kind==='match'?session.matched.length:Number(session.answered))) : session.words.length;
        if (total>0) {
          const count = summary();
          try {localStorage.setItem(key,JSON.stringify({sessions:Number(count.sessions||0)+1}));} catch { /* original results are already saved */ }
          const categories = new Set(session.words.map(w=>w.category_id));
          const levels = new Set(session.words.map(w=>w.cefr));
          const category = session.words[0].category_id;
          onGame({id:record.id,score:session.correct*100,correct:session.correct,total,
            ms:Math.max(1,Math.round(performance.now()-record.started)),
            category:categories.size===1 && canonical.has(category)?label(category):'all',
            level:levels.size===1?session.words[0].cefr:'all',mastered:statsMastery().mastered,xp:xp()});
        }
      }
    }
    onRender();
  }
  new MutationObserver(reconcile).observe(nav,{childList:true});
  reconcile();
}
