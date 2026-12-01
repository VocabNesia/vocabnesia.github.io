'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const quality = require('../game-question-quality.js');
const html = fs.readFileSync(require('node:path').join(__dirname, '..', 'index.html'), 'utf8');
const seedMatch = html.match(/<script id="seed" type="application\/json">([\s\S]*?)<\/script>/);
assert(seedMatch, 'embedded seed exists');
const seed = JSON.parse(seedMatch[1]);
const science = seed.filter(word => word.category_id === 'science');
assert.equal(science.length, 3000, 'Science pool has 3,000 entries');
assert(science.every(word => word.meaning_id && word.definition_en && word.part_of_speech), 'Science prompts have an Indonesian meaning, English definition, and POS');

const aliases = values => values.flatMap(word => quality.aliases(word.meaning_id));
function hasAliasOverlap(a, b) { return quality.sameMeaning(a.meaning_id, b.meaning_id); }
function reverseOrder(rows) { return [...rows].reverse(); }

// Every Science term gets three unique, same-category, same-POS multiple-choice distractors.
for (const target of science) {
  const options = quality.selectDistractors(target, science, 'meaning_id', 3, {category:'science', restrictCategory:true});
  assert.equal(options.length, 3, `${target.id} has three meaning distractors`);
  assert(options.every(row => row.category_id === 'science'), `${target.id} distractors remain in Science`);
  assert(options.every(row => row.part_of_speech === target.part_of_speech), `${target.id} distractors match its part of speech`);
  assert(options.every(row => !quality.sameAnswer(row, target)), `${target.id} has no synonym/translation distractor`);
  assert(options.every((row, index) => options.slice(0,index).every(other => !hasAliasOverlap(row, other))), `${target.id} choices are semantically distinct`);
}

// Reverse questions use unique English terms, and Science items never get cross-category decoys.
for (const target of science) {
  const options = quality.selectDistractors(target, seed, 'word', 3, {category:'all'});
  assert.equal(options.length, 3, `${target.id} has three reverse distractors`);
  assert(options.every(row => row.category_id === 'science'), `${target.id} reverse distractors stay in Science`);
  assert(options.every(row => row.part_of_speech === target.part_of_speech), `${target.id} reverse distractors match its part of speech`);
  assert(options.every(row => !quality.sameAnswer(row, target)), `${target.id} has no equivalent English answer`);
}

// A selected CEFR level is preferred whenever that level has enough unique candidates.
for (const target of science.filter(word => word.cefr)) {
  const sameLevel = science.filter(word => word.cefr === target.cefr);
  if (sameLevel.length < 4) continue;
  const options = quality.selectDistractors(target, science, 'meaning_id', 3, {category:'science', cefr:target.cefr, restrictCategory:true});
  assert.equal(options.length, 3);
  assert(options.every(row => row.cefr === target.cefr), `${target.id} honors the selected CEFR when enough unique decoys exist`);
}

// Match and crossword omit duplicate translations, aliases, and spelling-equivalent answers.
const uniqueMeanings = quality.uniqueMeaningRows(science);
assert.equal(uniqueMeanings.length, 2749, 'ambiguous translation/alias records are removed from matching and crossword');
const seenUniqueMeanings = new Set();
const seenUniqueAnswers = new Set();
for (const row of uniqueMeanings) {
  for (const meaning of quality.aliases(row.meaning_id)) {
    assert(!seenUniqueMeanings.has(meaning), `meaning alias ${meaning} occurs only once`);
    seenUniqueMeanings.add(meaning);
  }
  for (const answer of quality.wordAliases(row)) {
    assert(!seenUniqueAnswers.has(answer), `answer alias ${answer} occurs only once`);
    seenUniqueAnswers.add(answer);
  }
}
const crosswordCandidates = science.filter(quality.crosswordEligible);
assert.equal(crosswordCandidates.length, 511, 'only eligible single-word entries enter the crossword generator');
const puzzle = quality.generateCrossword(science, reverseOrder);
assert(puzzle, 'Science crossword can be generated');
assert(puzzle.entries.length >= 4 && puzzle.entries.length <= 6);
assert(puzzle.entries.every(entry => entry.record.category_id === 'science'));
for (let i = 0; i < puzzle.entries.length; i++) for (let j = i + 1; j < puzzle.entries.length; j++) {
  assert(!quality.sameAnswer(puzzle.entries[i].record, puzzle.entries[j].record), 'crossword clues and answers are unique');
}
assert(Object.values(puzzle.cells).filter(cell => cell.entries.length > 1).length >= 3, 'crossword answers truly intersect');

// Definitions that contain the answer are withheld so hints cannot reveal it.
let hiddenDefinitions = 0;
for (const word of science) {
  const context = quality.scienceContext(word);
  assert(context && context.topic && context.partOfSpeech);
  if (quality.definitionLeaksAnswer(word, word.definition_en)) {
    hiddenDefinitions++;
    assert.equal(context.definition, '', `${word.id} does not expose its answer in the clue`);
  } else assert.equal(context.definition, word.definition_en);
}
assert.equal(hiddenDefinitions, 35, 'answer-revealing definitions are hidden');
assert.equal(quality.scienceContext(seed.find(word => word.category_id !== 'science')), null, 'Science-specific context is not shown for other categories');

// The browser loads the quality rules before the embedded app and offline cache includes them.
assert(html.indexOf('<script src="./game-question-quality.js"></script>') < html.indexOf('<script id="seed"'), 'quality rules load before app startup');
assert(html.includes('selectDistractors') && html.includes('generateCrossword') && html.includes('topicHint(w)'), 'all game UI paths use the collection-quality helpers');
assert(html.includes('topicHint(w,s.reveal)') && html.includes('topicHintInline(x)'), 'collection hints appear in flashcard and match modes');
assert(html.includes('Isi kata bahasa Inggris dari arti Indonesia.'), 'crossword instructions stay category-neutral');
assert(html.includes('VOCABNESIA 4.18.0') && html.includes('VocabNesia 4.18.0 ·'), 'app version labels match');
const worker = fs.readFileSync(require('node:path').join(__dirname, '..', 'sw.js'), 'utf8');
assert(worker.includes("'./game-question-quality.js'"));
assert(worker.includes("vocabnesia-v418-1"));
const inline = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
new vm.Script(inline, {filename:'index-inline.js'});
const prepareStart = inline.indexOf('function prepare(){');
const prepareEnd = inline.indexOf('async function answer', prepareStart);
assert(prepareStart >= 0 && prepareEnd > prepareStart, 'game question preparation function exists');
const app = vm.createContext({
  window:{VocabNesiaGameQuality:quality}, data:{words:seed},
  translationPending:word=>/^subject_candidate_(?:pending|translation_pending)$/.test(word?.source_status||'')&&!String(word?.meaning_id||'').trim(),
  shuffle:rows=>[...rows], scrambled:word=>word, session:null
});
vm.runInContext(inline.slice(prepareStart, prepareEnd) + '\nglobalThis.runPrepare=prepare;', app);
for (const kind of ['mc','reverse','daily']) {
  const target = science[100];
  app.session={kind,words:[target],i:0,category:'all',cefr:'all'};
  app.runPrepare();
  const field = kind==='reverse'?'word':'meaning_id';
  assert.equal(app.session.options.length, 4, `${kind} runtime prepares four unique options for Science`);
  const rows = app.session.options.map(value=>science.find(word=>word[field]===value));
  assert(rows.every(Boolean), `${kind} runtime uses only Science answer options`);
  assert(rows.every((row,index)=>!rows.slice(0,index).some(other=>quality.sameAnswer(row,other))), `${kind} runtime options do not alias`);
}

console.log(`PASS: 3,000 Science prompts; 3,000×3 unique same-category distractors in both directions; ${uniqueMeanings.length} unambiguous match entries; ${crosswordCandidates.length} crossword candidates; ${puzzle.entries.length}-word intersecting crossword; ${hiddenDefinitions} answer-leaking definitions hidden; app and offline wiring valid`);
