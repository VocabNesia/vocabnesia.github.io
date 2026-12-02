'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const quality = require('../game-question-quality.js');
const { audit, loadMathematicsRows } = require('../tools/audit_mathematics_games.js');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const worker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const inline = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
const seed = JSON.parse(html.match(/<script id="seed" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const result = audit();
const mathematics = result.rows;
const safe = result.ready;
const leaks = result.answerLeaks;

assert.equal(mathematics.length, 3000, 'Mathematics has exactly 3,000 active seed rows');
assert.equal(result.metrics.translated, 3000, 'all 3,000 Mathematics rows have an ID+lemma translation draft');
assert.equal(result.metrics.pendingEditorialRows, 3000, 'the active Mathematics collection retains its draft-review status');
assert.deepEqual(leaks.map(row => row.id), [
  'MAT-0302', 'MAT-0658', 'MAT-0848', 'MAT-1809', 'MAT-1815',
  'MAT-1853', 'MAT-2495', 'MAT-2642', 'MAT-2643', 'MAT-2695'
]);
assert.equal(safe.length, 2990, 'answer-leaking prompts are excluded from recall-based games');
assert.equal(result.metrics.hiddenDefinitionHints, 71, 'definition hints containing the answer are withheld');
assert.equal(result.metrics.cefrGroupsMissingFourUniqueRows, 0, 'every CEFR level has enough distinct Mathematics choices');
assert.equal(result.metrics.targetsWithThreeSafeDistractors, safe.length, 'every safe target gets three distinct in-category alternatives');
assert.equal(result.metrics.uniqueMatchRows, quality.uniqueMeaningRows(safe).length);
assert.equal(result.metrics.uniqueCrosswordCandidates, result.crossword.length);

// Exercise the selector on sparse CEFR/POS groups to verify its fallback stays inside Math and the target CEFR.
// The audit's full 2,990-row pass above confirms that the same-level pool has three options for every target.
const rowsByLevel = new Map();
for (const row of safe) {
  if (!rowsByLevel.has(row.cefr)) rowsByLevel.set(row.cefr, []);
  rowsByLevel.get(row.cefr).push(row);
}
const rowsByLevelPos = new Map();
for (const row of safe) {
  const key = `${row.cefr}\u0000${row.part_of_speech}`;
  if (!rowsByLevelPos.has(key)) rowsByLevelPos.set(key, []);
  rowsByLevelPos.get(key).push(row);
}
const sparseTargets = [...rowsByLevelPos.values()].filter(rows => quality.uniqueMeaningRows(rows).length < 4).map(rows => rows[0]);
assert.equal(sparseTargets.length, result.metrics.levelPosGroupsMissingFourUniqueRows);
for (const target of [...new Map(safe.map(row => [row.cefr, row])).values(), ...sparseTargets]) {
  const options = quality.selectDistractors(target, rowsByLevel.get(target.cefr), 'meaning_id', 3, {
    category: 'all', cefr: target.cefr, fallbackCandidates: rowsByLevel.get(target.cefr)
  });
  assert.equal(options.length, 3, `${target.id} gets three meaning alternatives`);
  assert(options.every(row => row.category_id === 'mathematics'), `${target.id} choices stay in Mathematics`);
  assert(options.every(row => row.cefr === target.cefr), `${target.id} choices match its CEFR level`);
  assert(options.every(row => quality.practiceQuestionEligible(row)), `${target.id} choices have answer-safe prompts`);
  assert(options.every(row => !quality.sameAnswer(row, target)), `${target.id} has no equivalent wrong answer`);
  assert(options.every((row, i) => options.slice(0, i).every(other => !quality.sameAnswer(row, other))), `${target.id} choices are mutually distinct`);
}
for (const target of [...new Map(safe.map(row => [row.cefr, row])).values(), ...sparseTargets]) {
  const options = quality.selectDistractors(target, rowsByLevel.get(target.cefr), 'word', 3, {
    category: 'mathematics', cefr: target.cefr, restrictCategory: true
  });
  assert.equal(options.length, 3, `${target.id} gets three English word alternatives`);
  assert(options.every(row => !quality.sameAnswer(row, target)), `${target.id} English alternatives are not synonyms or variants`);
}

// Leaking English prompts remain available in reversible flashcards and are excluded from every recall mode.
const eligibleStart = inline.indexOf('function eligible(w,kind)');
const eligibleEnd = inline.indexOf('function start(kind)', eligibleStart);
assert(eligibleStart >= 0 && eligibleEnd > eligibleStart, 'shared runtime game eligibility exists');
const eligibility = vm.createContext({
  window: { VocabNesiaGameQuality: quality },
  norm: value => String(value).toLowerCase()
});
vm.runInContext(inline.slice(eligibleStart, eligibleEnd) + '\nglobalThis.checkEligible=eligible;', eligibility);
for (const row of leaks) {
  assert.equal(eligibility.checkEligible(row, 'flash'), true, `${row.id} stays in flashcards`);
  for (const kind of ['mc', 'reverse', 'typing', 'match', 'scramble', 'crossword']) {
    assert.equal(eligibility.checkEligible(row, kind), false, `${row.id} is excluded from ${kind}`);
  }
}
for (const row of safe) {
  for (const kind of ['mc', 'reverse', 'typing', 'match']) assert.equal(eligibility.checkEligible(row, kind), true);
  assert.equal(eligibility.checkEligible(row, 'crossword'), quality.crosswordEligible(row));
  assert.equal(eligibility.checkEligible(row, 'scramble'), /^[a-z]+$/i.test(row.word) && row.word.length >= 3 && new Set(row.word.toLowerCase()).size > 1);
}

// Exercise real answer preparation for MC, reverse, and daily questions, including an all-level Mathematics session.
const translationsContext = vm.createContext({ window: {} });
vm.runInContext(fs.readFileSync(path.join(root, 'data/subject-translation-drafts-v1.js'), 'utf8'), translationsContext);
const translations = translationsContext.window.VocabNesiaSubjectMeanings;
const runtimeRows = seed.map(row => {
  const translated = translations[row.id];
  return translated && translated[0] === row.word ? { ...row, meaning_id: translated[1] } : row;
});
assert(runtimeRows.some(row => row.category_id !== 'mathematics' && row.meaning_id), 'runtime fallback pool includes other translated categories');
const prepareStart = inline.indexOf('function prepare(){');
const prepareEnd = inline.indexOf('async function answer', prepareStart);
assert(prepareStart >= 0 && prepareEnd > prepareStart, 'shared question preparation exists');
const runtime = vm.createContext({
  window: { VocabNesiaGameQuality: quality }, data: { words: runtimeRows },
  translationPending: row => !String(row?.meaning_id || '').trim(),
  shuffle: rows => [...rows], norm: value => String(value ?? '').trim().toLowerCase(),
  scrambled: value => value, session: null
});
vm.runInContext(inline.slice(prepareStart, prepareEnd) + '\nglobalThis.runPrepare=prepare;', runtime);
const representatives = [...new Map(safe.map(row => [row.cefr, row])).values()];
for (const target of [...representatives, safe[1200], safe[2600]]) {
  for (const kind of ['mc', 'reverse', 'daily']) {
    runtime.session = { kind, words: [target], i: 0, category: 'all', cefr: 'all' };
    runtime.runPrepare();
    assert.equal(runtime.session.options.length, 4, `${kind} renders one answer and three choices`);
    const field = kind === 'reverse' ? 'word' : 'meaning_id';
    const options = runtime.session.options;
    const correct = target[field];
    assert.equal(options.filter(value => value === correct).length, 1, `${target.id} ${kind} contains the correct answer once`);
    assert.equal(new Set(options.map(value => value.toLowerCase())).size, 4, `${target.id} ${kind} options are textually distinct`);
    for (const value of options.filter(option => option !== correct)) {
      const matches = safe.filter(row => row[field] === value && row.cefr === target.cefr);
      assert(matches.length > 0, `${target.id} ${kind} choice is a same-level Mathematics entry`);
      assert(matches.every(row => row.category_id === 'mathematics'), `${target.id} ${kind} choices do not cross categories`);
      assert(matches.every(row => !quality.sameAnswer(row, target)), `${target.id} ${kind} choices do not duplicate the correct answer`);
    }
  }
}

// Daily challenge uses the same eligibility rules; only answer-safe Mathematics rows are returned here.
const dailyStart = inline.indexOf('function dailyChallengeIds(){');
const dailyEnd = inline.indexOf('function dailyChallengeCard(){', dailyStart);
const daily = vm.createContext({
  data: { words: mathematics, activity: {} }, window: { VocabNesiaGameQuality: quality },
  translationPending: row => !String(row?.meaning_id || '').trim(),
  later: offset => `2026-11-${String(30 + offset).padStart(2, '0')}`,
  isDue: () => true, day: () => '2026-12-02', challengeRank: id => id.charCodeAt(id.length - 1)
});
vm.runInContext(inline.slice(dailyStart, dailyEnd) + '\nglobalThis.pickDaily=dailyChallengeIds;', daily);
const dailyIds = daily.pickDaily();
assert.equal(dailyIds.length, 5);
assert(dailyIds.every(id => safe.some(row => row.id === id)), 'daily challenge excludes answer leaks');

for (const row of mathematics) {
  const context = quality.collectionContext(row);
  assert(context && context.topic && context.partOfSpeech, `${row.id} gets topic and part-of-speech context`);
  if (quality.definitionLeaksAnswer(row, row.definition_en)) assert.equal(context.definition, '', `${row.id} cannot leak its answer through an English hint`);
}
const ieltsContext = quality.collectionContext(seed.find(row => row.category_id === 'ielts'));
assert(ieltsContext?.topic && !/^IELTS$/i.test(ieltsContext.topic), 'IELTS hint stays generic and collection-specific');
const crossword = quality.generateCrossword(safe, rows => [...rows].reverse());
assert(crossword && crossword.entries.length >= 4 && crossword.entries.length <= 6);
assert(crossword.entries.every(entry => entry.record.category_id === 'mathematics'));
assert(crossword.entries.every(entry => quality.practiceQuestionEligible(entry.record)));
assert(Object.values(crossword.cells).some(cell => cell.entries.length > 1), 'Mathematics Crossword entries really intersect');

assert(html.includes('VocabNesia 4.30.0 ·') && html.includes('VOCABNESIA 4.30.0'));
assert(html.includes("['ielts','engineering','mathematics','humanities','arts','social_sciences'].includes(targetCategory)&&(!s.cefr||s.cefr==='all')?w.cefr"), 'all-level Math questions prefer target-level distractors');
assert(worker.includes("vocabnesia-v430-1") && worker.includes("'./game-question-quality.js'"));
assert(html.includes('const MASTER_VERSION=17;'), 'game-only audit does not introduce a vocabulary migration');
new vm.Script(inline, { filename: 'index-inline.js' });

console.log(`PASS: ${mathematics.length} Mathematics rows; ${safe.length} safe recall targets; ${leaks.length} answer leaks excluded; ${result.metrics.hiddenDefinitionHints} hints withheld; ${result.metrics.uniqueMatchRows} unique matching rows; ${result.metrics.uniqueCrosswordCandidates} Crossword candidates; all safe targets receive 3 category-safe choices; 5 safe Daily Challenge questions`);
