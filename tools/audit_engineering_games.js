'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const quality = require('../game-question-quality.js');

function loadEngineeringRows() {
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const seedMatch = html.match(/<script id="seed" type="application\/json">([\s\S]*?)<\/script>/);
  if (!seedMatch) throw new Error('Embedded vocabulary seed was not found');
  const seed = JSON.parse(seedMatch[1]);
  const context = vm.createContext({ window: {} });
  vm.runInContext(fs.readFileSync(path.join(root, 'data/subject-translation-drafts-v1.js'), 'utf8'), context);
  const translations = context.window.VocabNesiaSubjectMeanings || {};
  return seed.filter(row => row.category_id === 'engineering').map(row => {
    const translated = translations[row.id];
    return translated && translated[0] === row.word
      ? { ...row, meaning_id: translated[1] }
      : row;
  });
}

function audit(rows = loadEngineeringRows()) {
  const answerLeaks = rows.filter(row => quality.meaningLeaksAnswer(row, row.meaning_id));
  const definitionLeaks = rows.filter(row => quality.definitionLeaksAnswer(row, row.definition_en));
  const ready = rows.filter(quality.practiceQuestionEligible);
  const uniqueMatches = quality.uniqueMeaningRows(ready);
  const crossword = quality.uniqueMeaningRows(ready.filter(quality.crosswordEligible));
  const groupKey = row => `${row.cefr || ''}\u0000${row.part_of_speech || ''}`;
  const groups = new Map();
  for (const row of ready) {
    const key = groupKey(row);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  const uniqueByGroup = new Map([...groups].map(([key, group]) => [key, quality.uniqueMeaningRows(group)]));
  const distractorsById = new Map(ready.map(row => [row.id, Math.max(0, (uniqueByGroup.get(groupKey(row)) || []).length - 1)]));
  const insufficientGroupCount = [...uniqueByGroup.values()].filter(group => group.length < 4).length;
  return {
    rows, ready, answerLeaks, definitionLeaks, uniqueMatches, crossword, distractorsById,
    metrics: {
      total: rows.length,
      translated: rows.filter(row => String(row.meaning_id || '').trim()).length,
      answerLeaks: answerLeaks.length,
      questionReady: ready.length,
      hiddenDefinitionHints: definitionLeaks.length,
      uniqueMatchRows: uniqueMatches.length,
      uniqueCrosswordCandidates: crossword.length,
      crosswordLengthCandidates: ready.filter(quality.crosswordEligible).length,
      levelPosGroupsMissingFourUniqueRows: insufficientGroupCount,
      targetsWithThreeSameLevelPosDistractors: [...distractorsById.values()].filter(count => count >= 3).length,
      subjectDrafts: rows.filter(row => /^subject_candidate_/.test(row.source_status || '')).length
    }
  };
}

function csvCell(value) {
  const text = String(value ?? '');
  return `"${text.replace(/"/g, '""')}"`;
}

function writeReview(result) {
  const root = path.join(__dirname, '..');
  const output = path.join(root, 'data/category_drafts/engineering/engineering-games-review.csv');
  const uniqueMatchIds = new Set(result.uniqueMatches.map(item => item.id));
  const header = [
    'id', 'word', 'part_of_speech', 'cefr', 'topic', 'meaning_id', 'definition_en',
    'meaning_leaks_answer', 'definition_leaks_answer', 'question_ready', 'match_ready',
    'crossword_ready', 'same_level_pos_unique_distractors', 'review_note'
  ];
  const lines = [header.map(csvCell).join(',')];
  for (const row of result.rows) {
    const leaksMeaning = quality.meaningLeaksAnswer(row, row.meaning_id);
    const leaksDefinition = quality.definitionLeaksAnswer(row, row.definition_en);
    const ready = quality.practiceQuestionEligible(row);
    const distinctOptions = result.distractorsById.get(row.id) || 0;
    const note = [
      leaksMeaning && 'arti memuat lema jawaban; keluarkan dari latihan berbasis soal',
      leaksDefinition && 'definisi Inggris memuat lema/alias; jangan tampilkan sebagai petunjuk',
      !ready && !leaksMeaning && 'tidak memiliki arti untuk soal'
    ].filter(Boolean).join('; ');
    lines.push([
      row.id, row.word, row.part_of_speech, row.cefr, (row.category_tags || []).join('; '),
      row.meaning_id, row.definition_en, leaksMeaning, leaksDefinition, ready,
      ready && uniqueMatchIds.has(row.id),
      ready && quality.crosswordEligible(row), distinctOptions, note
    ].map(csvCell).join(','));
  }
  fs.writeFileSync(output, `${lines.join('\n')}\n`);
  return path.relative(root, output);
}

if (require.main === module) {
  const result = audit();
  const reviewCsv = writeReview(result);
  process.stdout.write(`${JSON.stringify({ ...result.metrics, answerLeakIds: result.answerLeaks.map(row => row.id), definitionLeakIds: result.definitionLeaks.map(row => row.id), reviewCsv }, null, 2)}\n`);
}

module.exports = { audit, loadEngineeringRows, writeReview };
