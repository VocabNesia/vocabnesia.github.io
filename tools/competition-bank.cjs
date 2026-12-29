// Generate owner-only SQL from the same vetted candidates and distractor checks as the app.
// Usage: node tools/competition-bank.cjs > /private/tmp/vn-bank.sql
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const quality = require('../game-question-quality.js');
function load() {
  const read = name => fs.readFileSync(path.resolve(__dirname, '..', name), 'utf8');
  const source = read('index.html').match(/<script id="seed" type="application\/json">([\s\S]*?)<\/script>/);
  const meanings = JSON.parse(read('data/subject-translation-drafts-v1.js').split('window.VocabNesiaSubjectMeanings=')[1].trim().replace(/;$/, ''));
  const groups = new Map();
  for (const w of JSON.parse(source[1])) {
    const item = meanings[w.id];
    if (!w.meaning_id && item?.[0] === w.word) w.meaning_id = item[1];
    if (!quality.practiceQuestionEligible(w) || quality.meaningLeaksAnswer(w) ||
        !/^[ABC][12]$/.test(w.cefr) || w.meaning_id.length > 240 || w.word.length > 75) continue;
    if (!groups.has(w.category_id)) groups.set(w.category_id, []);
    groups.get(w.category_id).push(w);
  }
  return groups;
}
function * bank() {
  for (const [category, group] of load()) {
    const rows = group.sort((a,b) => a.cefr.localeCompare(b.cefr) || a.id.localeCompare(b.id));
    for (let i=0; i<rows.length; i++) {
      const w = rows[i];
      const pool = Array.from({length:Math.min(rows.length,84)}, (_,j)=>rows[(rows.length + i - 42 + j) % rows.length]);
      const candidates = quality.selectDistractors(w, pool, 'meaning_id', 6, {category, cefr:w.cefr, offset:i*7919});
      if (candidates.length<3) continue;
      const label = category === 'ielts' ? 'IELTS' : category.replace(/(^|_)([a-z])/g, (_,space,letter)=>(space?' ':'')+letter.toUpperCase());
      yield [w.id, label, w.cefr, w.word, w.meaning_id, JSON.stringify(candidates.map(x=>x.meaning_id))];
    }
  }
}
function sql(rows) {
  const quote = x => "'" + x.replace(/'/g,"''") + "'";
  return 'insert into vn.bank (id,category,level,word,meaning,distractors) values\n'+rows.map(row=>'('+row.map(quote).join(',')+')').join(',\n')+
    '\non conflict (id) do update set word=excluded.word, category=excluded.category, level=excluded.level, meaning=excluded.meaning, distractors=excluded.distractors;\n';
}
if(require.main===module){
  const rows = Array.from(bank());
  if(!rows.length) throw Error('No valid questions found');
  console.error(rows.length+' eligible question records');
  console.log("begin;\nset local standard_conforming_strings = on;");
  for(let i=0;i<rows.length;i+=100) process.stdout.write(sql(rows.slice(i,i+100)));
  console.log('commit;');
}
module.exports = {bank,sql};
