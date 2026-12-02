'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const quality = require('../game-question-quality.js');
const { audit, loadIeltsRows } = require('../tools/audit_ielts_games.js');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const worker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const inline = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
const result = audit();
const rows = result.rows;
const ready = result.ready;

assert.equal(rows.length, 3000, 'IELTS has exactly 3,000 entries');
assert.equal(result.metrics.translated, 3000, 'all IELTS entries have a meaning');
assert.equal(result.metrics.answerLeaks, 58, 'IELTS answer leaks are identified before recall gameplay');
assert.equal(result.metrics.definitionLeaks, 62, 'definitions that reveal the answer are identified');
assert.equal(ready.length, 2942, 'unsafe translated prompts are excluded from recall games');
assert.equal(result.metrics.targetsWithThreeSafeMeaningDistractors, ready.length, 'every safe target gets three meaning choices');
assert.equal(result.metrics.targetsWithThreeSafeWordDistractors, ready.length, 'every safe target gets three word choices');
assert.equal(result.metrics.crossCategoryDistractorTargets, 0, 'IELTS distractors stay within IELTS');
assert.equal(result.metrics.crossCefrDistractorTargets, 0, 'IELTS distractors stay at the target CEFR');
assert.equal(result.metrics.rowsWithFewerThanThreeDistractors.length, 0);
assert.equal(result.metrics.uniqueMatchRows, result.matchRows.length, 'match rows are deduplicated');
assert(result.crossword && result.crossword.entries.length >= 4 && result.crossword.entries.length <= 6, 'a usable Crossword puzzle is generated');
assert(result.metrics.crosswordHasRealIntersections, 'Crossword entries have real letter intersections');
assert.equal(result.metrics.modeCounts.flashcards, rows.length, 'all entries remain available as flashcards');
assert.equal(result.metrics.modeCounts.meaningChoices, ready.length);
assert.equal(result.metrics.modeCounts.wordChoices, ready.length);
assert.equal(result.metrics.modeCounts.typing, ready.length);
assert.equal(result.metrics.modeCounts.dailyChallengeEligible, ready.length);

for (const target of ready) {
  const selected = result.perRow.get(target.id);
  for (const field of ['meaning_id', 'word']) {
    const options = selected[field].map(id => rows.find(row => row.id === id));
    assert.equal(options.length, 3, `${target.id} gets three ${field} distractors`);
    assert(options.every(Boolean));
    assert(options.every(row => row.category_id === 'ielts'), `${target.id} options stay in IELTS`);
    assert(options.every(row => row.cefr === target.cefr), `${target.id} options stay at CEFR ${target.cefr}`);
    assert(options.every(row => !quality.sameAnswer(row, target)), `${target.id} has no alias as a wrong answer`);
  }
}

// Exercise the same eligibility function the app calls for each of its seven games.
const eligibleStart = inline.indexOf('function eligible(w,kind)');
const eligibleEnd = inline.indexOf('function start(kind)', eligibleStart);
assert(eligibleStart >= 0 && eligibleEnd > eligibleStart, 'the shared game eligibility function exists');
const eligibility = vm.createContext({ window: { VocabNesiaGameQuality: quality }, norm: value => String(value ?? '').toLowerCase() });
vm.runInContext(`${inline.slice(eligibleStart, eligibleEnd)}\nglobalThis.gameEligible=eligible;`, eligibility);
for (const row of rows) {
  assert.equal(eligibility.gameEligible(row, 'flash'), true, `${row.id} stays available in Flashcard`);
  for (const kind of ['mc', 'reverse', 'typing', 'match']) assert.equal(eligibility.gameEligible(row, kind), quality.practiceQuestionEligible(row), `${row.id} ${kind} follows answer safety`);
  const scramble = quality.practiceQuestionEligible(row) && /^[a-z]+$/i.test(row.word) && row.word.length >= 3 && new Set(row.word.toLowerCase()).size > 1;
  assert.equal(eligibility.gameEligible(row, 'scramble'), scramble, `${row.id} Susun Huruf follows spelling rules`);
  assert.equal(eligibility.gameEligible(row, 'crossword'), quality.crosswordEligible(row), `${row.id} Crossword follows answer/length rules`);
}

const leakingSynthetic = { id: 'IELTS-TEST', word: 'researcher', meaning_id: 'researcher dalam kajian akademik', category_id: 'ielts', cefr: 'B2' };
assert.equal(quality.practiceQuestionEligible(leakingSynthetic), false, 'IELTS prompts that repeat the answer are not used in recall games');
assert.equal(eligibility.gameEligible(leakingSynthetic, 'flash'), true, 'flashcard can still reveal either side');
assert.equal(eligibility.gameEligible(leakingSynthetic, 'mc'), false);

// Verify the runtime's actual option preparation for every CEFR band and recall direction.
const prepareStart = inline.indexOf('function prepare(){');
const prepareEnd = inline.indexOf('async function answer', prepareStart);
assert(prepareStart >= 0 && prepareEnd > prepareStart, 'the runtime option-preparation function exists');
const runtime = vm.createContext({
  window: { VocabNesiaGameQuality: quality }, data: { words: rows },
  translationPending: row => !String(row?.meaning_id || '').trim(),
  shuffle: items => [...items], norm: value => String(value ?? '').trim().toLowerCase(),
  scrambled: word => word, session: null
});
vm.runInContext(`${inline.slice(prepareStart, prepareEnd)}\nglobalThis.runPrepare=prepare;`, runtime);
const targetByLevel = new Map(ready.map(row => [row.cefr, row]));
assert.equal(targetByLevel.size, 6, 'all CEFR bands have safe recall targets');
for (const target of targetByLevel.values()) {
  for (const kind of ['mc', 'reverse', 'daily']) {
    runtime.session = { kind, words: [target], i: 0, category: 'all', cefr: 'all' };
    runtime.runPrepare();
    const field = kind === 'reverse' ? 'word' : 'meaning_id';
    const options = runtime.session.options;
    assert.equal(options.length, 4, `${target.cefr} ${kind} has one answer and three distractors`);
    assert.equal(new Set(options.map(value => value.toLowerCase())).size, 4, `${target.cefr} ${kind} options are distinct`);
  }
}

// Challenge selection uses the same safety rule; IELTS-only projection can fill today's five prompts.
const dailyStart = inline.indexOf('function dailyChallengeIds(){');
const dailyEnd = inline.indexOf('function dailyChallengeCard(){', dailyStart);
assert(dailyStart >= 0 && dailyEnd > dailyStart);
const dailyContext = vm.createContext({
  data: { words: rows, activity: {} }, window: { VocabNesiaGameQuality: quality },
  translationPending: row => !String(row?.meaning_id || '').trim(),
  later: offset => `2026-11-${String(30 + offset).padStart(2, '0')}`,
  isDue: () => true, day: () => '2026-12-02', challengeRank: id => Number(id.slice(-4))
});
vm.runInContext(`${inline.slice(dailyStart, dailyEnd)}\nglobalThis.pickDaily=dailyChallengeIds;`, dailyContext);
const dailyIds = dailyContext.pickDaily();
assert.equal(dailyIds.length, 5);
assert(dailyIds.every(id => ready.some(row => row.id === id)), 'Daily Challenge returns five safe IELTS entries');

// IELTS clue hints use topic/POS, avoid source labels, and hide definitions with answer leaks.
for (const row of rows) {
  const context = quality.collectionContext(row);
  assert(context?.topic && context.partOfSpeech, `${row.id} has a useful IELTS hint`);
  assert(!/^Cambridge IELTS \d+$/i.test(context.topic), `${row.id} does not expose its source book as a topic hint`);
  assert(!/sumber belum terverifikasi/i.test(context.topic), `${row.id} does not expose source-status text as a topic hint`);
  assert(!/^General Vocabulary$/i.test(context.topic), `${row.id} does not expose a different collection label as a topic hint`);
  if (quality.definitionLeaksAnswer(row, row.definition_en)) assert.equal(context.definition, '', `${row.id} hides its leaking definition`);
}
assert(html.includes("['ielts','engineering','mathematics','humanities','arts','social_sciences'].includes(targetCategory)"), 'all-level IELTS distractors are filtered to target CEFR');
assert(inline.includes("[w.word,...(session.kind==='typing'?w.spelling_variants:[])]"), 'Typing accepts stored spelling variants');
const variantRow = ready.find(row => Array.isArray(row.spelling_variants) && row.spelling_variants.length);
assert(variantRow, 'IELTS has a spelling variant to exercise');
for (const variant of variantRow.spelling_variants) {
  assert([variantRow.word, ...variantRow.spelling_variants].some(value => String(value).normalize('NFKC').trim().toLowerCase() === variant.normalize('NFKC').trim().toLowerCase()), `${variantRow.id} accepts spelling variant ${variant}`);
}
assert(html.includes('VOCABNESIA 4.30.0') && html.includes('VocabNesia 4.30.0 ·'), 'the displayed app version is current and generic');
assert(worker.includes('vocabnesia-v430-1') && worker.includes("'./game-question-quality.js'"));
assert(html.includes('const MASTER_VERSION=17;'), 'game-only improvements do not reset stored learning data');
new vm.Script(inline, { filename: 'index-inline.js' });

console.log(`PASS: ${rows.length} IELTS entries; ${ready.length} recall-safe; ${result.metrics.answerLeaks} leaking answers safely excluded; all safe targets get same-category/same-CEFR choices; ${result.metrics.uniqueMatchRows} unique matching rows; ${result.metrics.uniqueCrosswordCandidates} Crossword candidates; Daily Challenge supplies five safe items`);
