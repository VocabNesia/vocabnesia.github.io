'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const quality = require('../game-question-quality.js');
const { audit, loadSocialSciencesRows } = require('../tools/audit_social_sciences_games.js');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const worker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const inline = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
const result = audit();
const rows = result.rows;
const safe = result.ready;

assert.equal(rows.length, 3000, 'Social Sciences has exactly 3,000 seed IDs');
assert.equal(result.metrics.translated, 3000, 'every Social Sciences seed ID joins one sidecar meaning by exact ID+lemma');
assert.equal(result.metrics.questionReady, 3000, 'every corrected target is safe for recall questions');
assert.equal(result.metrics.answerLeaks, 0, 'no meaning leaks its English target');
assert.equal(result.metrics.definitionLeaks, 33, 'answer-revealing English definitions are identified for hint suppression');
assert.equal(result.metrics.targetsWithThreeSafeDistractors, 3000, 'every target has three safe distractors');
assert.equal(result.metrics.targetsWithFewerThanThreeDistractors.length, 0);
assert.equal(result.metrics.crossCategoryDistractorTargets, 0, 'distractors stay within Social Sciences when all categories are selected');
assert.equal(result.metrics.crossCefrDistractorTargets, 0, 'all-level games still use the target CEFR for Social Sciences');
assert.equal(result.metrics.uniqueMatchRows, 2123, 'matching removes duplicate translated answers');
assert.equal(result.metrics.uniqueCrosswordCandidates, 1047, 'Crossword removes duplicate answers and short/non-single-word entries');
assert(result.crosswords && result.crosswords.entries.length >= 4 && result.crosswords.entries.length <= 6);
assert(result.metrics.crosswordHasRealIntersections, 'the generated Crossword grid contains real intersections');
assert.equal(result.metrics.dailyChallengeSize, 5, 'five safe daily questions are available');
assert.equal(result.metrics.rowsPendingEditorialReview, 3000, 'draft translation review status remains visible and unchanged');

// Four visible translation problems were corrected; the seven-row synonym group now has the right polarity.
const byId = new Map(rows.map(row => [row.id, row]));
assert.match(byId.get('SOC-0005').meaning_id, /penganut behaviorisme/i);
for (const id of ['SOC-0010', 'SOC-0137', 'SOC-0141', 'SOC-0149', 'SOC-0159']) {
  assert.match(byId.get(id).meaning_id, /ketiadaan emosi/i, `${id} now describes absence of emotion`);
}
assert.match(byId.get('SOC-0143').meaning_id, /tidak peduli/i, 'indifference has its own meaning instead of the broad synset gloss');
assert.match(byId.get('SOC-0171').meaning_id, /ketenangan/i, 'phlegm is described as calmness, not emotional presence');
assert(!byId.get('SOC-0440').meaning_id.toLowerCase().includes('skinhead'));
assert(!byId.get('SOC-2623').meaning_id.toLowerCase().includes('guru'));

// Every selected wrong answer is distinct and remains in the target category and CEFR.
const safeById = new Map(safe.map(row => [row.id, row]));
for (const target of safe) {
  const options = (result.distractorIdsById.get(target.id) || []).map(id => safeById.get(id));
  assert.equal(options.length, 3, `${target.id} receives three distractors`);
  assert(options.every(Boolean), `${target.id} distractors resolve to actual seed rows`);
  assert(options.every(row => row.category_id === 'social_sciences'), `${target.id} distractors stay in category`);
  assert(options.every(row => row.cefr === target.cefr), `${target.id} distractors stay at the same CEFR level`);
  assert(options.every(row => !quality.sameAnswer(row, target)), `${target.id} has no synonym as a wrong answer`);
  assert.equal(new Set([target.meaning_id, ...options.map(row => row.meaning_id)]).size, 4, `${target.id} choices have unique meanings`);
}
assert.equal(quality.uniqueMeaningRows(result.uniqueMatches).length, result.uniqueMatches.length, 'matching contains no duplicate or overlapping answer');

// Exercise the actual app eligibility and option-preparation functions, not only the helper API.
const eligibleStart = inline.indexOf('function eligible(w,kind)');
const eligibleEnd = inline.indexOf('function start(kind)', eligibleStart);
assert(eligibleStart >= 0 && eligibleEnd > eligibleStart, 'the shared runtime eligibility function exists');
const eligibility = vm.createContext({ window: { VocabNesiaGameQuality: quality }, norm: value => String(value ?? '').toLowerCase() });
vm.runInContext(inline.slice(eligibleStart, eligibleEnd) + '\nglobalThis.gameEligible=eligible;', eligibility);
for (const row of rows) {
  assert.equal(eligibility.gameEligible(row, 'flash'), true, `${row.id} remains available as a reversible flashcard`);
  for (const kind of ['mc', 'reverse', 'typing', 'match', 'scramble']) {
    const expected = kind !== 'scramble' || (/^[a-z]+$/i.test(row.word) && row.word.length >= 3 && new Set(row.word.toLowerCase()).size > 1);
    assert.equal(eligibility.gameEligible(row, kind), expected, `${row.id} ${kind} eligibility follows the correct game rules`);
  }
  assert.equal(eligibility.gameEligible(row, 'crossword'), quality.crosswordEligible(row), `${row.id} Crossword eligibility uses safe length rules`);
}
const leakingSynthetic = { id: 'SOC-TEST', word: 'researcher', meaning_id: 'researcher dalam bidang sosial', category_id: 'social_sciences' };
assert.equal(quality.practiceQuestionEligible(leakingSynthetic), false, 'Social Sciences answer leaks are excluded from recall games');
assert.equal(eligibility.gameEligible(leakingSynthetic, 'flash'), true, 'flashcard remains a reversible two-sided view');
assert.equal(eligibility.gameEligible(leakingSynthetic, 'mc'), false);

const prepareStart = inline.indexOf('function prepare(){');
const prepareEnd = inline.indexOf('async function answer', prepareStart);
assert(prepareStart >= 0 && prepareEnd > prepareStart, 'the runtime answer preparation function exists');
const runtime = vm.createContext({
  window: { VocabNesiaGameQuality: quality }, data: { words: rows },
  translationPending: row => !String(row?.meaning_id || '').trim(),
  shuffle: items => [...items], norm: value => String(value ?? '').trim().toLowerCase(),
  scrambled: word => word, session: null
});
vm.runInContext(inline.slice(prepareStart, prepareEnd) + '\nglobalThis.runPrepare=prepare;', runtime);
const targetsByLevel = [...new Map(safe.map(row => [row.cefr, row])).values()];
for (const target of targetsByLevel) {
  for (const kind of ['mc', 'reverse', 'daily']) {
    runtime.session = { kind, words: [target], i: 0, category: 'all', cefr: 'all' };
    runtime.runPrepare();
    const field = kind === 'reverse' ? 'word' : 'meaning_id';
    const options = runtime.session.options;
    assert.equal(options.length, 4, `${target.cefr} ${kind} includes one answer and three distractors`);
    assert.equal(options.filter(value => value === target[field]).length, 1, `${target.cefr} has exactly one correct choice`);
    assert.equal(new Set(options.map(value => value.toLowerCase())).size, 4, `${target.cefr} options are distinct`);
  }
}

// The daily selector returns five answer-safe Social Sciences entries.
const dailyStart = inline.indexOf('function dailyChallengeIds(){');
const dailyEnd = inline.indexOf('function dailyChallengeCard(){', dailyStart);
assert(dailyStart >= 0 && dailyEnd > dailyStart);
const dailyContext = vm.createContext({
  data: { words: rows, activity: {} }, window: { VocabNesiaGameQuality: quality },
  translationPending: row => !String(row?.meaning_id || '').trim(),
  later: offset => `2026-11-${String(30 + offset).padStart(2, '0')}`,
  isDue: () => true, day: () => '2026-12-02', challengeRank: id => Number(id.slice(-4))
});
vm.runInContext(inline.slice(dailyStart, dailyEnd) + '\nglobalThis.pickDaily=dailyChallengeIds;', dailyContext);
const dailyIds = dailyContext.pickDaily();
assert.equal(dailyIds.length, 5);
for (const id of dailyIds) assert(safe.some(row => row.id === id), `${id} is an eligible Social Sciences challenge target`);

// Category/POS hints are useful, and none of the 33 answer-revealing definitions are rendered.
for (const row of rows) {
  const context = quality.collectionContext(row);
  assert(context && context.topic && context.partOfSpeech, `${row.id} has a subject and POS hint`);
  if (quality.definitionLeaksAnswer(row, row.definition_en)) assert.equal(context.definition, '', `${row.id} hides an answer-revealing definition`);
}
const ieltsContext = quality.collectionContext({ category_id: 'ielts' });
assert(ieltsContext?.topic && !/^IELTS$/i.test(ieltsContext.topic), 'IELTS hints use a generic learning topic');
assert(html.includes('VOCABNESIA 4.30.0') && html.includes('VocabNesia 4.30.0 ·'));
assert(html.includes("['ielts','engineering','mathematics','humanities','arts','social_sciences'].includes(targetCategory)"));
assert(worker.includes('vocabnesia-v430-1') && worker.includes("'./game-question-quality.js'"));
assert(html.includes('const MASTER_VERSION=17;'), 'game safety fixes do not change stored learning data');
new vm.Script(inline, { filename: 'index-inline.js' });

console.log(`PASS: ${rows.length} Social Sciences entries; ${safe.length} safe recall targets; 0 answer leaks; ${result.metrics.uniqueMatchRows} unique match rows; ${result.metrics.uniqueCrosswordCandidates} Crossword candidates; all targets get 3 same-category/same-CEFR distractors; 5 safe Daily Challenge items`);
