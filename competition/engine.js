// Pure rules for the simulator. The official mode never accepts a client score.
export const LEVELS = ['A1','A2','B1','B2','C1','C2'];
export const DIFFICULTY = [10,11,12,14,16,20];
export const DAY = 86400000;
export const ZONE = 'Asia/Kuala_Lumpur';
const zones = new Map();
export function localTime(ms, zone = ZONE) {
  if (!zones.has(zone)) {
    zones.set(zone, new Intl.DateTimeFormat('en-GB', { timeZone: zone, year: 'numeric',
      month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }));
  }
  const t = Object.fromEntries(zones.get(zone).formatToParts(ms).map(v => [v.type, Number(v.value)]));
  return Date.UTC(t.year, t.month-1, t.day, t.hour, t.minute, t.second);
}
export function atLocal(wall, zone = ZONE) {
  let guess = wall;
  for (let i=0; i<4; i++) {
    const diff = wall - localTime(guess, zone);
    if (!diff) break;
    guess += diff;
  }
  return guess;
}
export function weekAt(now, zone = ZONE, offset = 0) {
  const wall = localTime(now, zone);
  const monday = Math.floor(wall / DAY)*DAY - (new Date(wall).getUTCDay()+6)%7*DAY + 7*offset*DAY;
  const year = new Date(monday+3*DAY).getUTCFullYear();
  const week = 1 + Math.floor((monday+3*DAY-Date.UTC(year,0,1))/(7*DAY));
  const instant = (d,h=0) => atLocal(monday + d*DAY + h*3600000, zone);
  return { id: 'WVT-'+year+'-W'+String(week).padStart(2,'0'), zone,
    published: instant(0), registration: instant(1), start: instant(4,18), end: instant(7) };
}
export const streakRate = n => n>=16 ? 15 : n>=11 ? 14 : n>=8 ? 13 : n>=5 ? 12 : n>=3 ? 11 : 10;
export function questionPoints(ok, level, streak, elapsed, limit, base=100, bonus=50) {
  if (!ok || elapsed < 0 || elapsed >= limit || !LEVELS.includes(level)) return 0;
  const numerator = ((base+bonus)*limit-bonus*elapsed)*DIFFICULTY[LEVELS.indexOf(level)]*streakRate(streak);
  return Math.floor((numerator + limit*50)/(limit*100));
}
export function compare(a,b) {
  return b.score - a.score ||
    b.correct * Math.max(1,a.total) - a.correct * Math.max(1,b.total) ||
    a.ms - b.ms || a.at - b.at || (a.id<b.id ? -1 : a.id>b.id ? 1 : 0);
}
export const accuracy = (n,d) => d ? Math.round(10000*n/d)/100 : 0;
export function shuffled(array, random = Math.random) {
  const result = array.slice();
  for (let i=result.length-1; i>0; i--) {
    const j = Math.floor(random()*(i+1));
    [result[i],result[j]] = [result[j],result[i]];
  }
  return result;
}
export function username(value) {
  const name = String(value??'').normalize('NFKC').trim();
  if (!/^[\p{L}\p{N}_]{3,16}$/u.test(name) || /anjing|bangsat|kontol|memek|ngentot|fuck|shit|admin|moderator/iu.test(name))
    throw Error('Gunakan 3–16 huruf, angka, atau garis bawah dan pilih nama yang sopan.');
  return name;
}
export const LEAGUES = ['Bronze','Silver','Gold','Platinum','Diamond','Master','Grandmaster','Legend'];
export const THRESHOLDS = [0,1000,3000,7000,15000,30000,60000,100000];
export function league(points, thresholds=THRESHOLDS) {
  const i = thresholds.reduce((last,n,j)=>points>=n ? j:last,0);
  return LEAGUES[i];
}
export function gift(rank, entrants) {
  if (rank===1) return {badge:'Weekly Word Master', coins:1000, frame:'Gold',xp:0};
  if (rank===2) return {badge:'Silver Champion',coins:500,xp:0};
  if (rank===3) return {badge:'Bronze Champion',coins:250,xp:0};
  if (rank<=Math.ceil(entrants/10)) return {badge:'Weekend Finalist',coins:0,xp:500};
  if (rank<=Math.ceil(entrants/4)) return {badge:'Rising Star',coins:0,xp:250};
  return {badge:'',coins:0,xp:50};
}
