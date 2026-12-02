'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const quality = require('../game-question-quality.js');
const { audit } = require('../tools/audit_technology_games.js');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const worker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const inline = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
const seed = JSON.parse(html.match(/<script id="seed" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const result = audit();
const tech = result.rows;
const safe = tech.filter(quality.practiceQuestionEligible);
const unsafe = tech.filter(row => !quality.practiceQuestionEligible(row));

assert.equal(tech.length, 3000, 'Technology contains exactly 3,000 seed rows');
assert.equal(result.metrics.translated, 3000, 'the existing sidecar supplies all Technology prompts');
assert.equal(result.metrics.editorialDrafts, 3000, 'Technology records retain their draft review status');
assert.equal(unsafe.length, 10, 'only 10 prompts contain their own English answer');
assert.equal(safe.length, 2990, '2,990 Technology terms are safe for question-based games');
assert.equal(result.metrics.uniqueMatchRows, 2103, 'ambiguous answer/meaning aliases are removed from matching');
assert.equal(result.metrics.crosswordLengthCandidates, 1228, 'crossword uses safe single-word entries of supported length');
assert.equal(result.metrics.uniqueCrosswordCandidates, 983, 'crossword further removes answer/meaning aliases');
assert.equal(result.metrics.definitionLeaks, 36, 'answer-revealing English definitions are withheld as hints');
assert.deepEqual(unsafe.map(row => row.id), [
  'TEC-0290', 'TEC-0300', 'TEC-0351', 'TEC-0590', 'TEC-1983',
  'TEC-2130', 'TEC-2198', 'TEC-2473', 'TEC-2579', 'TEC-2590'
]);

// Every safe Technology target has three unique, in-category options in both MC directions.
let posFallbacks = 0;
let topicFallbacks = 0;
for (const target of safe) {
  const meaningOptions = quality.selectDistractors(target, tech, 'meaning_id', 3, {
    category: 'all', cefr: target.cefr
  });
  const wordOptions = quality.selectDistractors(target, tech, 'word', 3, {
    category: 'all', cefr: target.cefr
  });
  for (const [field, options] of [['meaning_id', meaningOptions], ['word', wordOptions]]) {
    assert.equal(options.length, 3, `${target.id} receives three ${field} distractors`);
    assert(options.every(row => row.category_id === 'technology'), `${target.id} distractors stay in Technology`);
    assert(options.every(quality.practiceQuestionEligible), `${target.id} distractors have safe prompts`);
    assert(options.every(row => !quality.sameAnswer(row, target)), `${target.id} has no equivalent distractor`);
    assert(options.every((row, index) => options.slice(0, index).every(other => !quality.sameAnswer(row, other))), `${target.id} options are pairwise distinct`);
    assert.equal(new Set(options.map(row => row[field].trim().toLowerCase())).size, 3);
    assert(options.every(row => row.cefr === target.cefr), `${target.id} options use the target CEFR level`);
  }
  if (meaningOptions.some(row => row.part_of_speech !== target.part_of_speech)) posFallbacks++;
  const tags = new Set((target.category_tags || []).map(tag => tag.trim().toLowerCase()));
  if (tags.size && meaningOptions.some(row => !(row.category_tags || []).some(tag => tags.has(tag.trim().toLowerCase())))) topicFallbacks++;
}
assert.equal(posFallbacks, 8, 'POS fallback occurs only where same-level, same-POS distractors are insufficient');
assert.equal(topicFallbacks, 48, 'topic fallback is needed only where a same-topic trio is unavailable');

// The helper used by all game cards keeps leaked prompts out of recall-based games but not flashcards.
const eligibleStart = inline.indexOf('function eligible(w,kind)');
const eligibleEnd = inline.indexOf('function start(kind)', eligibleStart);
assert(eligibleStart >= 0 && eligibleEnd > eligibleStart, 'runtime game eligibility is present');
const eligibility = vm.createContext({ window: { VocabNesiaGameQuality: quality }, norm: value => String(value).toLowerCase() });
vm.runInContext(inline.slice(eligibleStart, eligibleEnd) + '\nglobalThis.checkEligible=eligible;', eligibility);
for (const row of unsafe) {
  assert.equal(eligibility.checkEligible(row, 'flash'), true, `${row.id} remains usable as a flashcard`);
  for (const kind of ['mc', 'reverse', 'typing', 'match', 'scramble', 'crossword']) {
    assert.equal(eligibility.checkEligible(row, kind), false, `${row.id} is excluded from ${kind}`);
  }
}
for (const row of safe) {
  for (const kind of ['mc', 'reverse', 'typing', 'match']) assert.equal(eligibility.checkEligible(row, kind), true);
  assert.equal(eligibility.checkEligible(row, 'crossword'), quality.crosswordEligible(row));
  assert.equal(eligibility.checkEligible(row, 'scramble'), /^[a-z]+$/i.test(row.word) && row.word.length >= 3 && new Set(row.word.toLowerCase()).size > 1);
}

// The actual runtime option builder is exercised with all available subject collections.
const sidecarContext = vm.createContext({ window: {} });
vm.runInContext(fs.readFileSync(path.join(root, 'data/subject-translation-drafts-v1.js'), 'utf8'), sidecarContext);
const translations = sidecarContext.window.VocabNesiaSubjectMeanings;
const runtimeRows = seed.map(row => {
  const translated = translations[row.id];
  return translated && translated[0] === row.word ? { ...row, meaning_id: translated[1] } : row;
});
const prepareStart = inline.indexOf('function prepare(){');
const prepareEnd = inline.indexOf('async function answer', prepareStart);
assert(prepareStart >= 0 && prepareEnd > prepareStart, 'runtime question builder is present');
const runtime = vm.createContext({
  window: { VocabNesiaGameQuality: quality }, data: { words: runtimeRows },
  translationPending: row => !String(row?.meaning_id || '').trim(),
  shuffle: rows => [...rows], norm: value => String(value ?? '').trim().toLowerCase(),
  scrambled: value => value, session: null
});
vm.runInContext(inline.slice(prepareStart, prepareEnd) + '\nglobalThis.runPrepare=prepare;', runtime);
for (const target of [safe[0], safe[620], safe[1800], safe[2989]]) {
  for (const kind of ['mc', 'reverse', 'daily']) {
    runtime.session = { kind, words: [target], i: 0, category: 'all', cefr: target.cefr };
    runtime.runPrepare();
    const field = kind === 'reverse' ? 'word' : 'meaning_id';
    assert.equal(runtime.session.options.length, 4, `${kind} renders one answer and three distractors`);
    const rows = runtime.session.options.map(value => safe.find(row => row[field] === value));
    assert(rows.every(Boolean), `${kind} runtime options all point to safe Technology rows`);
    assert(rows.every((row, index) => rows.slice(0, index).every(other => !quality.sameAnswer(row, other))), `${kind} runtime options are distinct`);
  }
}

// Newly generated daily challenges cannot select the 10 leaking prompts.
const dailyStart = inline.indexOf('function dailyChallengeIds(){');
const dailyEnd = inline.indexOf('function dailyChallengeCard(){', dailyStart);
assert(dailyStart >= 0 && dailyEnd > dailyStart, 'daily challenge selector is present');
const daily = vm.createContext({
  data: { words: tech, activity: {} },
  window: { VocabNesiaGameQuality: quality },
  translationPending: row => !String(row?.meaning_id || '').trim(),
  later: offset => `2026-11-${String(30 + offset).padStart(2, '0')}`,
  isDue: () => true, day: () => '2026-12-01', challengeRank: id => id.charCodeAt(id.length - 1)
});
vm.runInContext(inline.slice(dailyStart, dailyEnd) + '\nglobalThis.pickDaily=dailyChallengeIds;', daily);
const dailyIds = daily.pickDaily();
assert.equal(dailyIds.length, 5);
assert.equal(new Set(dailyIds).size, 5);
assert(dailyIds.every(id => safe.some(row => row.id === id)), 'new daily challenges use safe prompts');

// Crossword grid, clue context, and grid answers are tested against Technology rows.
const crossword = quality.generateCrossword(safe, rows => [...rows].reverse());
assert(crossword && crossword.entries.length >= 4 && crossword.entries.length <= 6);
assert(crossword.entries.every(entry => entry.record.category_id === 'technology'));
assert(crossword.entries.every(entry => quality.practiceQuestionEligible(entry.record)));
for (let i = 0; i < crossword.entries.length; i++) for (let j = i + 1; j < crossword.entries.length; j++) {
  assert(!quality.sameAnswer(crossword.entries[i].record, crossword.entries[j].record));
}
assert(Object.values(crossword.cells).some(cell => cell.entries.length > 1), 'Technology crossword has real intersections');
let leakingDefinitions = 0;
for (const row of tech) {
  const context = quality.collectionContext(row);
  assert(context && context.topic && context.partOfSpeech, `${row.id} has usable collection context`);
  if (quality.definitionLeaksAnswer(row, row.definition_en)) {
    leakingDefinitions++;
    assert.equal(context.definition, '', `${row.id} cannot reveal its English answer through its definition`);
  }
}
assert.equal(leakingDefinitions, 36);
assert(quality.collectionContext(seed.find(row => row.category_id === 'science')).topic, 'Science keeps its existing collection hint');
const ieltsContext = quality.collectionContext(seed.find(row => row.category_id === 'ielts'));
assert(ieltsContext?.topic && !/^IELTS$/i.test(ieltsContext.topic), 'IELTS hint stays generic and collection-specific');

// Application release and offline-cache wiring.
assert(html.includes('topicHint(w)') && html.includes('topicHintInline(x)'), 'collection context is rendered in game modes');
assert(!html.includes('scienceHint('), 'the renamed hint function has no stale calls');
assert(html.includes('VOCABNESIA 4.30.0') && html.includes('VocabNesia 4.30.0 ·'));
assert(worker.includes("vocabnesia-v430-1") && worker.includes("'./game-question-quality.js'"));
new vm.Script(inline, { filename: 'index-inline.js' });

console.log(`PASS: ${tech.length} Technology rows; ${safe.length} safe quiz targets; ${unsafe.length} answer-leaking prompts excluded; 3× unique in-category options per safe target in both MC directions; ${result.metrics.uniqueMatchRows} unique matching targets; ${result.metrics.uniqueCrosswordCandidates} unique crossword entries; ${crossword.entries.length}-word intersecting puzzle; 5 safe daily questions; 8 POS and 48 topic fallbacks documented`);
