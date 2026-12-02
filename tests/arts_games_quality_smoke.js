'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const quality = require('../game-question-quality.js');
const { audit, loadArtsRows } = require('../tools/audit_arts_games.js');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const worker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const inline = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
const seed = JSON.parse(html.match(/<script id="seed" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const result = audit();
const arts = result.rows;
const safe = result.ready;
const leaks = result.answerLeaks;

assert.equal(arts.length, 3000, 'Arts contains exactly 3,000 active seed rows');
assert.equal(result.metrics.translated, 3000, 'all 3,000 rows have an ID+lemma sidecar translation');
assert.equal(result.metrics.pendingEditorialRows, 3000, 'Arts candidate status is preserved');
assert.deepEqual(leaks.map(row => row.id), ['ART-0263', 'ART-0415', 'ART-0605', 'ART-0699', 'ART-0720', 'ART-0766', 'ART-0845', 'ART-0848', 'ART-0887', 'ART-0888', 'ART-0918', 'ART-0922', 'ART-0940', 'ART-0960', 'ART-0967', 'ART-0981', 'ART-0983', 'ART-0987', 'ART-0998', 'ART-1001', 'ART-1267', 'ART-1892', 'ART-2617', 'ART-2744', 'ART-2767', 'ART-2782', 'ART-2784', 'ART-2849', 'ART-2889', 'ART-2900', 'ART-2913']);
assert.equal(safe.length, 2969, 'answer-revealing prompts are excluded from recall games');
assert.equal(result.metrics.hiddenDefinitionHints, 58, 'definition hints that reveal the answer are withheld');
assert.equal(result.metrics.uniqueMatchRows, 2090, 'matching removes duplicate/overlapping meanings');
assert.equal(result.metrics.crosswordLengthCandidates, 1475, 'safe 5–11 letter entries are eligible for Crossword');
assert.equal(result.metrics.uniqueCrosswordCandidates, 1158, 'Crossword candidates remove meaning/synonym duplicates');
assert.equal(result.metrics.cefrGroupsMissingFourUniqueRows, 0, 'every CEFR level has at least four unique answers');
assert.equal(result.metrics.targetsWithThreeSafeDistractors, safe.length, 'all safe targets have three alternatives');
assert.equal(result.metrics.targetsNeedingCefrFallback, 0, 'all alternatives stay in the target CEFR level');
assert.equal(result.metrics.targetsUsingPosFallback, 6, 'eight sparse POS targets use another POS at the same CEFR');
assert.deepEqual([...result.posFallbackById].filter(([, value]) => value).map(([id]) => id), [
  'ART-0041', 'ART-0663', 'ART-0665', 'ART-2110', 'ART-2129', 'ART-2134'
]);

// Answer-revealing prompts remain reversible in flashcards but cannot enter recall games.
const eligibleStart = inline.indexOf('function eligible(w,kind)');
const eligibleEnd = inline.indexOf('function start(kind)', eligibleStart);
assert(eligibleStart >= 0 && eligibleEnd > eligibleStart, 'shared runtime game eligibility exists');
const eligibility = vm.createContext({ window: { VocabNesiaGameQuality: quality }, norm: value => String(value).toLowerCase() });
vm.runInContext(inline.slice(eligibleStart, eligibleEnd) + '\nglobalThis.checkEligible=eligible;', eligibility);
for (const row of leaks) {
  assert.equal(eligibility.checkEligible(row, 'flash'), true, `${row.id} remains available as a reversible flashcard`);
  for (const kind of ['mc', 'reverse', 'typing', 'match', 'scramble', 'crossword']) {
    assert.equal(eligibility.checkEligible(row, kind), false, `${row.id} is excluded from ${kind}`);
  }
}
for (const row of safe) {
  for (const kind of ['mc', 'reverse', 'typing', 'match']) assert.equal(eligibility.checkEligible(row, kind), true);
  assert.equal(eligibility.checkEligible(row, 'crossword'), quality.crosswordEligible(row));
  assert.equal(eligibility.checkEligible(row, 'scramble'), /^[a-z]+$/i.test(row.word) && row.word.length >= 3 && new Set(row.word.toLowerCase()).size > 1);
}

// Test live multiple-choice option preparation on every level and each sparse same-level/POS group.
const runtimeRows = loadArtsRows();
const byLevel = new Map();
for (const row of safe) {
  if (!byLevel.has(row.cefr)) byLevel.set(row.cefr, []);
  byLevel.get(row.cefr).push(row);
}
const prepareStart = inline.indexOf('function prepare(){');
const prepareEnd = inline.indexOf('async function answer', prepareStart);
assert(prepareStart >= 0 && prepareEnd > prepareStart, 'runtime answer preparation exists');
const runtime = vm.createContext({
  window: { VocabNesiaGameQuality: quality }, data: { words: runtimeRows },
  translationPending: row => !String(row?.meaning_id || '').trim(),
  shuffle: rows => [...rows], norm: value => String(value ?? '').trim().toLowerCase(),
  scrambled: value => value, session: null
});
vm.runInContext(inline.slice(prepareStart, prepareEnd) + '\nglobalThis.runPrepare=prepare;', runtime);
const targets = [...new Map(safe.map(row => [row.cefr, row])).values()];
for (const [id, fallback] of result.posFallbackById) if (fallback) targets.push(safe.find(row => row.id === id));
for (const target of targets) {
  for (const kind of ['mc', 'reverse', 'daily']) {
    runtime.session = { kind, words: [target], i: 0, category: 'all', cefr: 'all' };
    runtime.runPrepare();
    const field = kind === 'reverse' ? 'word' : 'meaning_id';
    const options = runtime.session.options;
    assert.equal(options.length, 4, `${target.id} ${kind} includes one answer and three distractors`);
    assert.equal(options.filter(value => value === target[field]).length, 1, `${target.id} has exactly one correct option`);
    assert.equal(new Set(options.map(value => value.toLowerCase())).size, 4, `${target.id} answer choices are distinct`);
    const expectedWrong = quality.selectDistractors(target, runtimeRows, field, 3, {
      category: 'all', cefr: target.cefr, offset: 0
    }).map(row => row[field]);
    assert.deepEqual(options, [target[field], ...expectedWrong], `${target.id} uses the quality selector's three alternatives`);
    const matches = quality.selectDistractors(target, runtimeRows, field, 3, {
      category: 'all', cefr: target.cefr, offset: 0
    });
    assert.equal(matches.length, 3, `${target.id} alternatives resolve to safe entries`);
    assert(matches.every(row => row.category_id === 'arts'), `${target.id} choices stay in Arts`);
    assert(matches.every(row => row.cefr === target.cefr), `${target.id} choices stay in the target CEFR level`);
    assert(matches.every(row => !quality.sameAnswer(row, target)), `${target.id} choices are not equivalent answers`);
  }
}

// Daily Challenge picks five safe targets, and Crossword produces real intersecting Arts entries.
const dailyStart = inline.indexOf('function dailyChallengeIds(){');
const dailyEnd = inline.indexOf('function dailyChallengeCard(){', dailyStart);
const daily = vm.createContext({
  data: { words: runtimeRows, activity: {} }, window: { VocabNesiaGameQuality: quality },
  translationPending: row => !String(row?.meaning_id || '').trim(), later: offset => `2026-11-${String(30 + offset).padStart(2, '0')}`,
  isDue: () => true, day: () => '2026-12-02', challengeRank: id => id.charCodeAt(id.length - 1)
});
vm.runInContext(inline.slice(dailyStart, dailyEnd) + '\nglobalThis.pickDaily=dailyChallengeIds;', daily);
const dailyIds = daily.pickDaily();
assert.equal(dailyIds.length, 5, 'Daily Challenge selects five targets');
assert(dailyIds.every(id => safe.some(row => row.id === id)), 'Daily Challenge excludes every answer leak');
for (const id of dailyIds) {
  const target = safe.find(row => row.id === id);
  runtime.session = { kind: 'daily', words: [target], i: 0, category: 'all', cefr: 'all' };
  runtime.runPrepare();
  assert.equal(runtime.session.options.length, 4, `${id} Daily Challenge renders four choices`);
  const selected = quality.selectDistractors(target, runtimeRows, 'meaning_id', 3, {
    category: 'all', cefr: target.cefr, offset: 0
  });
  assert.deepEqual(runtime.session.options, [target.meaning_id, ...selected.map(row => row.meaning_id)], `${id} Daily choices stay safe and same-level`);
}
const crossword = quality.generateCrossword(safe, rows => [...rows].reverse());
assert(crossword && crossword.entries.length >= 4 && crossword.entries.length <= 6);
assert(crossword.entries.every(entry => entry.record.category_id === 'arts'));
assert(crossword.entries.every(entry => quality.practiceQuestionEligible(entry.record)));
assert(Object.values(crossword.cells).some(cell => cell.entries.length > 1), 'Crossword answers genuinely intersect');

for (const row of arts) {
  const context = quality.collectionContext(row);
  assert(context && context.topic && context.partOfSpeech, `${row.id} shows a topic and part-of-speech hint`);
  if (quality.definitionLeaksAnswer(row, row.definition_en)) assert.equal(context.definition, '', `${row.id} cannot reveal its answer through a hint`);
}
const ieltsContext = quality.collectionContext(seed.find(row => row.category_id === 'ielts'));
assert(ieltsContext?.topic && !/^IELTS$/i.test(ieltsContext.topic), 'IELTS hint stays generic and collection-specific');
assert(html.includes('VOCABNESIA 4.29.0') && html.includes('VocabNesia 4.29.0 ·'));
assert(html.includes("['ielts','engineering','mathematics','humanities','arts','social_sciences'].includes(targetCategory)"), 'all-level Arts games prefer target-level distractors');
assert(worker.includes('vocabnesia-v429-1') && worker.includes("'./game-question-quality.js'"));
assert(html.includes('const MASTER_VERSION=17;'), 'game audit does not introduce vocabulary data migration');
new vm.Script(inline, { filename: 'index-inline.js' });

console.log(`PASS: ${arts.length} Arts rows; ${safe.length} safe recall targets; ${leaks.length} answer leaks excluded; ${result.metrics.hiddenDefinitionHints} hints withheld; ${result.metrics.uniqueMatchRows} unique match rows; ${result.metrics.uniqueCrosswordCandidates} Crossword candidates; all safe targets get 3 same-category/same-CEFR alternatives; 6 POS fallbacks; 5 safe Daily Challenge questions`);
