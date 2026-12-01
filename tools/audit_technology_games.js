'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const quality = require('../game-question-quality.js');

function loadTechnologyRows() {
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const seedMatch = html.match(/<script id="seed" type="application\/json">([\s\S]*?)<\/script>/);
  if (!seedMatch) throw new Error('Embedded vocabulary seed was not found');
  const seed = JSON.parse(seedMatch[1]);
  const context = vm.createContext({ window: {} });
  vm.runInContext(fs.readFileSync(path.join(root, 'data/subject-translation-drafts-v1.js'), 'utf8'), context);
  const translations = context.window.VocabNesiaSubjectMeanings || {};
  return seed.filter(row => row.category_id === 'technology').map(row => {
    const translated = translations[row.id];
    return translated && translated[0] === row.word
      ? { ...row, meaning_id: translated[1] }
      : row;
  });
}

function audit() {
  const rows = loadTechnologyRows();
  const answerLeaks = rows.filter(row => quality.meaningLeaksAnswer(row, row.meaning_id));
  const definitionLeaks = rows.filter(row => quality.definitionLeaksAnswer(row, row.definition_en));
  const quizReady = rows.filter(quality.practiceQuestionEligible);
  const matchRows = quality.uniqueMeaningRows(quizReady);
  const crosswordRows = quizReady.filter(quality.crosswordEligible);
  return {
    rows,
    metrics: {
      total: rows.length,
      translated: rows.filter(row => String(row.meaning_id || '').trim()).length,
      quizReady: quizReady.length,
      answerLeaks: answerLeaks.length,
      definitionLeaks: definitionLeaks.length,
      uniqueMatchRows: matchRows.length,
      crosswordLengthCandidates: crosswordRows.length,
      uniqueCrosswordCandidates: quality.uniqueMeaningRows(crosswordRows).length,
      editorialDrafts: rows.filter(row => /^subject_candidate_/.test(row.source_status || '')).length
    },
    answerLeaks,
    definitionLeaks
  };
}

function csvCell(value) {
  const text = String(value ?? '');
  return `"${text.replace(/"/g, '""')}"`;
}

if (require.main === module) {
  const result = audit();
  const root = path.join(__dirname, '..');
  const output = path.join(root, 'data/category_drafts/technology/technology-games-review.csv');
  const header = ['id', 'word', 'part_of_speech', 'cefr', 'topic', 'meaning_id', 'meaning_leaks_answer', 'definition_leaks_answer', 'quiz_action'];
  const lines = [header.map(csvCell).join(',')];
  const flagged = new Map([...result.answerLeaks, ...result.definitionLeaks].map(row => [row.id, row]));
  for (const row of flagged.values()) {
    const meaningLeaks = quality.meaningLeaksAnswer(row, row.meaning_id);
    const definitionLeaks = quality.definitionLeaksAnswer(row, row.definition_en);
    lines.push([
      row.id, row.word, row.part_of_speech, row.cefr,
      (row.category_tags || []).join('; '), row.meaning_id, meaningLeaks, definitionLeaks,
      meaningLeaks ? 'Exclude from question-based games; retain as flashcard' : 'Hide English definition hint; retain question target'
    ].map(csvCell).join(','));
  }
  fs.writeFileSync(output, `${lines.join('\n')}\n`);
  process.stdout.write(`${JSON.stringify({ ...result.metrics, flaggedCsv: path.relative(root, output) }, null, 2)}\n`);
}

module.exports = { audit, loadTechnologyRows };
