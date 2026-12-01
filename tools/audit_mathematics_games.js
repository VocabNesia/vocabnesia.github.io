'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const quality = require('../game-question-quality.js');

function loadMathematicsRows() {
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const seedMatch = html.match(/<script id="seed" type="application\/json">([\s\S]*?)<\/script>/);
  if (!seedMatch) throw new Error('Embedded vocabulary seed was not found');
  const seed = JSON.parse(seedMatch[1]);
  const context = vm.createContext({ window: {} });
  vm.runInContext(fs.readFileSync(path.join(root, 'data/subject-translation-drafts-v1.js'), 'utf8'), context);
  const translations = context.window.VocabNesiaSubjectMeanings || {};
  return seed.filter(row => row.category_id === 'mathematics').map(row => {
    const translated = translations[row.id];
    return translated && translated[0] === row.word
      ? { ...row, meaning_id: translated[1] }
      : row;
  });
}

function audit(rows = loadMathematicsRows()) {
  const answerLeaks = rows.filter(row => quality.meaningLeaksAnswer(row, row.meaning_id));
  const definitionLeaks = rows.filter(row => quality.definitionLeaksAnswer(row, row.definition_en));
  const ready = rows.filter(quality.practiceQuestionEligible);
  const uniqueMatches = quality.uniqueMeaningRows(ready);
  const crosswordLengthRows = ready.filter(quality.crosswordEligible);
  const crossword = quality.uniqueMeaningRows(crosswordLengthRows);
  const groupKey = row => `${row.cefr || ''}\u0000${row.part_of_speech || ''}`;
  const levelKey = row => row.cefr || '';
  const groups = new Map();
  const levels = new Map();
  for (const row of ready) {
    const key = groupKey(row);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
    const level = levelKey(row);
    if (!levels.has(level)) levels.set(level, []);
    levels.get(level).push(row);
  }
  const uniqueByGroup = new Map([...groups].map(([key, group]) => [key, quality.uniqueMeaningRows(group)]));
  const uniqueByLevel = new Map([...levels].map(([key, group]) => [key, quality.uniqueMeaningRows(group)]));
  const distractorsById = new Map();
  const distractorIdsById = new Map();
  const rowById = new Map(ready.map(row => [row.id, row]));
  for (const target of ready) {
    // The shared selector's final same-category/same-CEFR stage is the complete Math level pool.
    // Count distinct safe answers there, after removing the target and its aliases.
    const options = (uniqueByLevel.get(target.cefr) || []).filter(row => !quality.sameAnswer(row, target));
    distractorsById.set(target.id, Math.min(3, options.length));
    distractorIdsById.set(target.id, options.slice(0, 3).map(row => row.id));
  }
  const categoryTags = new Map();
  for (const row of rows) {
    const topic = (row.category_tags || []).find(Boolean) || '(no topic tag)';
    categoryTags.set(topic, (categoryTags.get(topic) || 0) + 1);
  }
  return {
    rows, ready, answerLeaks, definitionLeaks, uniqueMatches, crosswordLengthRows, crossword,
    distractorsById, distractorIdsById,
    metrics: {
      total: rows.length,
      translated: rows.filter(row => String(row.meaning_id || '').trim()).length,
      answerLeaks: answerLeaks.length,
      questionReady: ready.length,
      scrambleTargets: ready.filter(row => /^[a-z]+$/i.test(String(row.word || '')) && row.word.length >= 3 && new Set(row.word.toLowerCase()).size > 1).length,
      hiddenDefinitionHints: definitionLeaks.length,
      uniqueMatchRows: uniqueMatches.length,
      crosswordLengthCandidates: crosswordLengthRows.length,
      uniqueCrosswordCandidates: crossword.length,
      levelPosGroupsMissingFourUniqueRows: [...uniqueByGroup.values()].filter(group => group.length < 4).length,
      cefrGroupsMissingFourUniqueRows: [...uniqueByLevel.values()].filter(group => group.length < 4).length,
      targetsWithThreeSameCefrPosDistractors: ready.filter(row =>
        (distractorsById.get(row.id) || 0) >= 3 && (uniqueByGroup.get(groupKey(row)) || []).length >= 4
      ).length,
      targetsWithThreeSafeDistractors: [...distractorsById.values()].filter(count => count >= 3).length,
      targetsNeedingCefrFallback: [...distractorIdsById].filter(([id, ids]) => {
        const target = rowById.get(id);
        return ids.length === 3 && ids.some(otherId => rowById.get(otherId)?.cefr !== target.cefr);
      }).length,
      pendingEditorialRows: rows.filter(row => /^subject_candidate_/.test(row.source_status || '')).length,
      topicCounts: Object.fromEntries([...categoryTags].sort((a, b) => a[0].localeCompare(b[0], 'id')))
    }
  };
}

function csvCell(value) {
  const text = String(value ?? '');
  return `"${text.replace(/"/g, '""')}"`;
}

function writeReview(result) {
  const root = path.join(__dirname, '..');
  const output = path.join(root, 'data/category_drafts/mathematics/mathematics-games-review.csv');
  const matchIds = new Set(result.uniqueMatches.map(item => item.id));
  const crosswordIds = new Set(result.crossword.map(item => item.id));
  const groupKey = row => `${row.cefr || ''}\u0000${row.part_of_speech || ''}`;
  const groupRows = new Map();
  for (const item of result.ready) {
    const key = groupKey(item);
    if (!groupRows.has(key)) groupRows.set(key, []);
    groupRows.get(key).push(item);
  }
  const uniqueByGroup = new Map([...groupRows].map(([key, rows]) => [key, quality.uniqueMeaningRows(rows)]));
  const header = [
    'id', 'word', 'part_of_speech', 'cefr', 'topic', 'meaning_id', 'definition_en',
    'source_synset_id', 'candidate_match', 'candidate_confidence',
    'meaning_leaks_answer', 'definition_leaks_answer', 'flashcard_ready', 'question_ready',
    'mc_ready', 'reverse_ready', 'typing_ready', 'match_ready', 'scramble_ready',
    'daily_challenge_ready', 'crossword_candidate', 'crossword_ready',
    'same_cefr_pos_unique_distractors', 'selected_safe_distractors', 'review_note'
  ];
  const lines = [header.map(csvCell).join(',')];
  for (const row of result.rows) {
    const meaningLeak = quality.meaningLeaksAnswer(row, row.meaning_id);
    const definitionLeak = quality.definitionLeaksAnswer(row, row.definition_en);
    const ready = quality.practiceQuestionEligible(row);
    const uniqueGroup = uniqueByGroup.get(groupKey(row)) || [];
    const note = [
      meaningLeak && 'terjemahan Indonesia mengandung lema/alias Inggris; dikecualikan dari latihan berbasis soal',
      definitionLeak && 'definisi Inggris mengandung lema/alias; disembunyikan sebagai petunjuk',
      !String(row.meaning_id || '').trim() && 'terjemahan belum tersedia; tidak siap untuk latihan yang memerlukan arti',
      row.source_status?.startsWith('subject_candidate_') && 'kandidat dan terjemahan masih memerlukan telaah editorial bidang'
    ].filter(Boolean).join('; ');
    lines.push([
      row.id, row.word, row.part_of_speech, row.cefr, (row.category_tags || []).join('; '), row.meaning_id,
      row.definition_en, row.source_synset_id, row.candidate_match, row.candidate_confidence,
      meaningLeak, definitionLeak, Boolean(String(row.meaning_id || '').trim()), ready, ready, ready, ready,
      ready && matchIds.has(row.id), ready && /^[a-z]+$/i.test(String(row.word || '')) && row.word.length >= 3 && new Set(row.word.toLowerCase()).size > 1,
      ready, ready && quality.crosswordEligible(row), ready && crosswordIds.has(row.id),
      Math.max(0, uniqueGroup.length - 1), result.distractorsById.get(row.id) || 0, note
    ].map(csvCell).join(','));
  }
  fs.writeFileSync(output, `${lines.join('\n')}\n`);
  return path.relative(root, output);
}

if (require.main === module) {
  const result = audit();
  const reviewCsv = writeReview(result);
  process.stdout.write(`${JSON.stringify({
    ...result.metrics,
    answerLeakIds: result.answerLeaks.map(row => row.id),
    definitionLeakIds: result.definitionLeaks.map(row => row.id),
    reviewCsv
  }, null, 2)}\n`);
}

module.exports = { audit, loadMathematicsRows, writeReview };
