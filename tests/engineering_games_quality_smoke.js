'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const quality = require('../game-question-quality.js');
const { audit, loadEngineeringRows } = require('../tools/audit_engineering_games.js');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const worker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const inline = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
const seed = JSON.parse(html.match(/<script id="seed" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const result = audit();
const engineering = result.rows;
const safe = result.ready;
const leaks = result.answerLeaks;

assert.equal(engineering.length, 3000, 'Engineering has exactly 3,000 active seed rows');
assert.equal(result.metrics.translated, 3000, 'the existing sidecar supplies all Engineering meanings');
assert.equal(result.metrics.subjectDrafts, 3000, 'Engineering rows retain their pending editorial status');
assert.equal(leaks.length, 10, '10 meaning prompts reveal the English answer');
assert.equal(safe.length, 2990, '2,990 Engineering terms are eligible for question-based games');
assert.equal(result.metrics.hiddenDefinitionHints, 42, '42 English definitions reveal the term and are hidden as hints');
assert.equal(result.metrics.uniqueMatchRows, 1989, 'ambiguous answer/meaning aliases are removed from matching');
assert.equal(result.metrics.crosswordLengthCandidates, 1565, 'safe single-word Engineering terms meet the supported length');
assert.equal(result.metrics.uniqueCrosswordCandidates, 1212, 'crossword candidates further remove aliases and duplicate meanings');
assert.equal(result.metrics.levelPosGroupsMissingFourUniqueRows, 4, 'four CEFR/POS groups need a part-of-speech fallback');
assert.equal(result.metrics.targetsWithThreeSameLevelPosDistractors, 2984, '2,984 targets have three same-level, same-POS alternatives');
assert.deepEqual(leaks.map(row => row.id), [
  'ENG-0493', 'ENG-1112', 'ENG-1161', 'ENG-1210', 'ENG-1331',
  'ENG-1381', 'ENG-1725', 'ENG-2112', 'ENG-2444', 'ENG-2488'
]);

// The audited groups guarantee three answer choices for every target at its CEFR level.
const groupKey = row => `${row.cefr}\u0000${row.part_of_speech}`;
const groups = new Map();
for (const row of safe) {
  const key = groupKey(row);
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(row);
}
const uniqueGroups = new Map([...groups].map(([key, rows]) => [key, quality.uniqueMeaningRows(rows)]));
for (const row of safe) {
  assert((uniqueGroups.get(groupKey(row)) || []).length >= 4 || (engineering.filter(item => item.cefr === row.cefr && quality.practiceQuestionEligible(item)).length >= 4), `${row.id} has at least three safe alternatives at its CEFR level`);
}

// Exercise the actual selector for every level/POS group, including all six targets that need another POS.
const allContext = vm.createContext({ window: {} });
vm.runInContext(fs.readFileSync(path.join(root, 'data/subject-translation-drafts-v1.js'), 'utf8'), allContext);
const translations = allContext.window.VocabNesiaSubjectMeanings;
const runtimeRows = seed.map(row => {
  const translated = translations[row.id];
  return translated && translated[0] === row.word ? { ...row, meaning_id: translated[1] } : row;
});
const fallbackTargets = safe.filter(row => (uniqueGroups.get(groupKey(row)) || []).length < 4);
assert.deepEqual(fallbackTargets.map(row => row.id), ['ENG-0189', 'ENG-0966', 'ENG-1109', 'ENG-1729', 'ENG-1913', 'ENG-2319']);
const selectorTargets = [...new Map([...uniqueGroups].map(([key, rows]) => [key, rows[0]])).values(), ...fallbackTargets];
for (const target of selectorTargets) {
  for (const field of ['meaning_id', 'word']) {
    const options = quality.selectDistractors(target, engineering, field, 3, {
      category: 'all', cefr: target.cefr, fallbackCandidates: runtimeRows
    });
    assert.equal(options.length, 3, `${target.id} gets three ${field} distractors`);
    assert(options.every(row => row.category_id === 'engineering'), `${target.id} options stay in Engineering even when all categories are selected`);
    assert(options.every(row => row.cefr === target.cefr), `${target.id} options match the target CEFR`);
    assert(options.every(quality.practiceQuestionEligible), `${target.id} options have answer-safe prompts`);
    assert(options.every(row => !quality.sameAnswer(row, target)), `${target.id} has no equivalent wrong answer`);
    assert(options.every((row, index) => options.slice(0, index).every(other => !quality.sameAnswer(row, other))), `${target.id} choices are mutually distinct`);
    assert(options.every(row => row.part_of_speech === target.part_of_speech) || fallbackTargets.some(item => item.id === target.id), `${target.id} only falls back from POS when its group is too small`);
  }
}

// Shared game eligibility protects every recall-based mode while keeping the reversible flashcard available.
const eligibleStart = inline.indexOf('function eligible(w,kind)');
const eligibleEnd = inline.indexOf('function start(kind)', eligibleStart);
assert(eligibleStart >= 0 && eligibleEnd > eligibleStart, 'runtime game eligibility is present');
const eligibility = vm.createContext({ window: { VocabNesiaGameQuality: quality }, norm: value => String(value).toLowerCase() });
vm.runInContext(inline.slice(eligibleStart, eligibleEnd) + '\nglobalThis.checkEligible=eligible;', eligibility);
for (const row of leaks) {
  assert.equal(eligibility.checkEligible(row, 'flash'), true, `${row.id} stays in flashcards`);
  for (const kind of ['mc', 'reverse', 'typing', 'match', 'scramble', 'crossword']) {
    assert.equal(eligibility.checkEligible(row, kind), false, `${row.id} cannot be used in ${kind}`);
  }
}
for (const row of safe) {
  for (const kind of ['mc', 'reverse', 'typing', 'match']) assert.equal(eligibility.checkEligible(row, kind), true);
  assert.equal(eligibility.checkEligible(row, 'crossword'), quality.crosswordEligible(row));
  assert.equal(eligibility.checkEligible(row, 'scramble'), /^[a-z]+$/i.test(row.word) && row.word.length >= 3 && new Set(row.word.toLowerCase()).size > 1);
}

// Runtime options, Engineering hints, daily challenges, and a real intersecting Crossword all use the audit rules.
const prepareStart = inline.indexOf('function prepare(){');
const prepareEnd = inline.indexOf('async function answer', prepareStart);
assert(prepareStart >= 0 && prepareEnd > prepareStart);
const runtime = vm.createContext({
  window: { VocabNesiaGameQuality: quality }, data: { words: runtimeRows },
  translationPending: row => !String(row?.meaning_id || '').trim(),
  shuffle: rows => [...rows], norm: value => String(value ?? '').trim().toLowerCase(),
  scrambled: value => value, session: null
});
vm.runInContext(inline.slice(prepareStart, prepareEnd) + '\nglobalThis.runPrepare=prepare;', runtime);
for (const target of [safe[0], safe[620], safe[1800], ...fallbackTargets]) {
  for (const kind of ['mc', 'reverse', 'daily']) {
    runtime.session = { kind, words: [target], i: 0, category: 'all', cefr: 'all' };
    runtime.runPrepare();
    const field = kind === 'reverse' ? 'word' : 'meaning_id';
    assert.equal(runtime.session.options.length, 4, `${kind} has one answer and three distractors`);
    const options = runtime.session.options.map(value => safe.find(row => row[field] === value && row.category_id === 'engineering' && row.cefr === target.cefr));
    assert(options.every(Boolean));
    assert(options.every(row => row.category_id === 'engineering' && row.cefr === target.cefr));
    assert(options.every((row, index) => options.slice(0, index).every(other => !quality.sameAnswer(row, other))));
  }
}

const dailyStart = inline.indexOf('function dailyChallengeIds(){');
const dailyEnd = inline.indexOf('function dailyChallengeCard(){', dailyStart);
const daily = vm.createContext({
  data: { words: engineering, activity: {} }, window: { VocabNesiaGameQuality: quality },
  translationPending: row => !String(row?.meaning_id || '').trim(),
  later: offset => `2026-11-${String(30 + offset).padStart(2, '0')}`,
  isDue: () => true, day: () => '2026-12-01', challengeRank: id => id.charCodeAt(id.length - 1)
});
vm.runInContext(inline.slice(dailyStart, dailyEnd) + '\nglobalThis.pickDaily=dailyChallengeIds;', daily);
const dailyIds = daily.pickDaily();
assert.equal(dailyIds.length, 5);
assert(dailyIds.every(id => safe.some(row => row.id === id)), 'daily challenge excludes all answer leaks');

for (const row of engineering) {
  const context = quality.collectionContext(row);
  assert(context && context.topic && context.partOfSpeech, `${row.id} gets a useful topic/POS context`);
  if (quality.definitionLeaksAnswer(row, row.definition_en)) assert.equal(context.definition, '', `${row.id} cannot reveal itself in the hint`);
}
const ieltsContext = quality.collectionContext(seed.find(row => row.category_id === 'ielts'));
assert(ieltsContext?.topic && !/^IELTS$/i.test(ieltsContext.topic), 'IELTS hint stays generic and collection-specific');
const crossword = quality.generateCrossword(safe, rows => [...rows].reverse());
assert(crossword && crossword.entries.length >= 4 && crossword.entries.length <= 6);
assert(crossword.entries.every(entry => entry.record.category_id === 'engineering'));
assert(crossword.entries.every(entry => quality.practiceQuestionEligible(entry.record)));
assert(Object.values(crossword.cells).some(cell => cell.entries.length > 1), 'Engineering crossword answers really intersect');

assert(html.includes('VOCABNESIA 4.29.0') && html.includes('VocabNesia 4.29.0 ·'));
assert(html.includes("['ielts','engineering','mathematics','humanities','arts','social_sciences'].includes(targetCategory)&&(!s.cefr||s.cefr==='all')?w.cefr"), 'all-level Engineering sessions use target-level distractors');
assert(worker.includes("vocabnesia-v429-1") && worker.includes("'./game-question-quality.js'"));
assert(html.includes('const MASTER_VERSION=17;'), 'the current Mathematics metadata migration is present');
new vm.Script(inline, { filename: 'index-inline.js' });

console.log(`PASS: ${engineering.length} Engineering rows; ${safe.length} safe recall targets; ${leaks.length} answer-leaking meanings excluded; ${result.metrics.hiddenDefinitionHints} hints withheld; ${result.metrics.uniqueMatchRows} unique matches; ${result.metrics.uniqueCrosswordCandidates} crossword entries; six POS fallbacks remain within target CEFR; 5 daily questions safe`);
