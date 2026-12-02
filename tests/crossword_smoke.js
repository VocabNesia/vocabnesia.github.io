const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const gameQuality = require('../game-question-quality.js');
const seed = JSON.parse(html.match(/<script id="seed" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const executable = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
function extract(startText, endText) {
  const start = executable.indexOf(startText);
  const end = executable.indexOf(endText, start);
  assert(start >= 0 && end > start, 'extract ' + startText);
  return executable.slice(start, end).trim();
}
const context = vm.createContext({ console, window:{VocabNesiaGameQuality:gameQuality} });
vm.runInContext(`
const norm=s=>String(s??'').normalize('NFKC').trim().toLowerCase().replace(/\\s+/g,' ');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shuffle=a=>a.slice();
let session=null,storageBusy=false,storageReadOnly=false,recordCalls=[],render=()=>{};
const record=async(w,ok)=>{recordCalls.push({id:w.id,ok});return true};
${extract('function crosswordGenerate(source)', 'function prepare()')}
${extract('async function answer(ok,submitted=', 'function next()')}
globalThis.api={crosswordGenerate,crosswordBoard,answer,setSession:s=>session=s,getSession:()=>session,getRecordCalls:()=>recordCalls};
`, context);
const api = context.api;
const fixture = [
  {id:'across-1',word:'planet',meaning_id:'benda langit yang mengorbit bintang',category_id:'ielts'},
  {id:'down-1',word:'spare',meaning_id:'cadangan'},
  {id:'down-2',word:'cabin',meaning_id:'kabin'},
  {id:'down-3',word:'lemon',meaning_id:'buah sitrus kuning yang rasanya asam'},
];
const puzzle = api.crosswordGenerate(fixture);
assert(puzzle, 'a valid crossword can be generated');
assert.equal(puzzle.entries.length, 4, 'puzzle has one across and three down entries');
assert.equal(puzzle.entries[0].direction, 'across');
assert(puzzle.entries.slice(1).every(e=>e.direction==='down'));
assert.equal(new Set(puzzle.entries.map(e=>e.record.id)).size, puzzle.entries.length, 'words are unique');
assert(Object.values(puzzle.cells).some(cell=>cell.entries.length>1), 'words share crossing cells');
for(const entry of puzzle.entries){
  entry.cells.forEach((pos,index)=>{
    const cell=puzzle.cells[pos.r+'-'+pos.c];
    assert.equal(cell.letter, entry.solution[index], 'every grid letter matches its word');
  });
}
const state={kind:'crossword',words:puzzle.entries.map(e=>e.record),i:0,answered:false,correct:0,wrongIds:[],crossword:{...puzzle,letters:{},solved:new Set()}};
api.setSession(state);
(async()=>{
  await api.answer(true, 'planet');
  assert.equal(state.answered,true);
  assert.equal(state.correct,1);
  assert(state.crossword.solved.has(0), 'answered entries are revealed in the puzzle');
  assert.equal(JSON.stringify(api.getRecordCalls()),JSON.stringify([{id:'across-1',ok:true}]), 'answers update the normal vocabulary review record');
  const html=api.crosswordBoard(state);
  assert(html.includes('cw-fixed'), 'solved letters remain visible in crossing cells');
  const realPuzzle=api.crosswordGenerate(seed);
  assert(realPuzzle && realPuzzle.entries.length>=4, 'the bundled vocabulary can produce a crossword');
  assert(html.includes('data-crossword-cell'), 'unsolved squares accept letter input');
  console.log('PASS: crossword generation, across/down intersections, unique words, answer scoring, revealed cells, editable squares, and bundled seed coverage');
})().catch(error=>{console.error(error);process.exitCode=1});
