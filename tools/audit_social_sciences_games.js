'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const quality = require('../game-question-quality.js');

const ROOT = path.join(__dirname, '..');

function loadSocialSciencesRows() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const match = html.match(/<script id="seed" type="application\/json">([\s\S]*?)<\/script>/);
  if (!match) throw new Error('Embedded vocabulary seed was not found');
  const seed = JSON.parse(match[1]);
  const context = vm.createContext({ window: {} });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'data/subject-translation-drafts-v1.js'), 'utf8'), context);
  const meanings = context.window.VocabNesiaSubjectMeanings || {};
  return seed.filter(row => row.category_id === 'social_sciences').map(row => {
    const translated = meanings[row.id];
    return translated && translated[0] === row.word ? { ...row, meaning_id: translated[1] } : row;
  });
}

function audit(rows = loadSocialSciencesRows()) {
  const answerLeaks = rows.filter(row => quality.meaningLeaksAnswer(row, row.meaning_id));
  const definitionLeaks = rows.filter(row => quality.definitionLeaksAnswer(row, row.definition_en));
  const ready = rows.filter(quality.practiceQuestionEligible);
  const uniqueMatches = quality.uniqueMeaningRows(ready);
  const crosswordLengthCandidates = ready.filter(quality.crosswordEligible);
  const uniqueCrosswordCandidates = quality.uniqueMeaningRows(crosswordLengthCandidates);
  const topicCounts = new Map();
  const meaningGroups = new Map();
  const cefrGroups = new Map();
  const cefrPosGroups = new Map();
  const distractorsById = new Map();
  const distractorIdsById = new Map();
  const rowById = new Map(ready.map(row => [row.id, row]));
  const groupKey = row => `${row.cefr || ''}\u0000${row.part_of_speech || ''}`;

  for (const row of rows) {
    for (const topic of row.category_tags || []) topicCounts.set(topic, (topicCounts.get(topic) || 0) + 1);
    const meaning = String(row.meaning_id || '').trim().toLocaleLowerCase('id');
    if (meaning) {
      if (!meaningGroups.has(meaning)) meaningGroups.set(meaning, []);
      meaningGroups.get(meaning).push(row);
    }
  }
  for (const row of ready) {
    const cefr = row.cefr || '';
    if (!cefrGroups.has(cefr)) cefrGroups.set(cefr, []);
    cefrGroups.get(cefr).push(row);
    const key = groupKey(row);
    if (!cefrPosGroups.has(key)) cefrPosGroups.set(key, []);
    cefrPosGroups.get(key).push(row);

    // Social Sciences distractors must remain in this collection and at the target CEFR level.
    const options = quality.selectDistractors(row, ready, 'meaning_id', 3, {
      category: 'all', cefr, offset: Number(String(row.id).slice(-4)) * 7919
    });
    distractorsById.set(row.id, options.length);
    distractorIdsById.set(row.id, options.map(item => item.id));
  }

  const crossCategoryDistractors = [];
  const crossCefrDistractors = [];
  const targetsUsingPosFallback = [];
  const targetsWithFewerThanThreeDistractors = [];
  for (const [id, ids] of distractorIdsById) {
    const target = rowById.get(id);
    const options = ids.map(otherId => rowById.get(otherId)).filter(Boolean);
    if (ids.length < 3) targetsWithFewerThanThreeDistractors.push(id);
    if (options.some(item => item.category_id !== target.category_id)) crossCategoryDistractors.push(id);
    if (options.some(item => item.cefr !== target.cefr)) crossCefrDistractors.push(id);
    if (options.some(item => item.part_of_speech !== target.part_of_speech)) targetsUsingPosFallback.push(id);
  }

  const uniqueByCefr = new Map([...cefrGroups].map(([key, group]) => [key, quality.uniqueMeaningRows(group)]));
  const uniqueByCefrPos = new Map([...cefrPosGroups].map(([key, group]) => [key, quality.uniqueMeaningRows(group)]));
  const duplicateMeanings = [...meaningGroups].filter(([, group]) => group.length > 1);
  const crosswords = quality.generateCrossword(ready, source => [...source].reverse());
  const metrics = {
    total: rows.length,
    translated: rows.filter(row => String(row.meaning_id || '').trim()).length,
    answerLeaks: answerLeaks.length,
    definitionLeaks: definitionLeaks.length,
    questionReady: ready.length,
    uniqueMatchRows: uniqueMatches.length,
    duplicateMeaningGroups: duplicateMeanings.length,
    duplicateMeaningRowsExcluded: ready.length - uniqueMatches.length,
    crosswordLengthCandidates: crosswordLengthCandidates.length,
    uniqueCrosswordCandidates: uniqueCrosswordCandidates.length,
    crosswordGeneratedEntries: crosswords?.entries.length || 0,
    crosswordHasRealIntersections: Boolean(crosswords && Object.values(crosswords.cells).some(cell => cell.entries.length > 1)),
    dailyChallengeReady: ready.length,
    dailyChallengeSize: Math.min(5, ready.length),
    targetsWithThreeSafeDistractors: [...distractorsById.values()].filter(count => count === 3).length,
    targetsWithFewerThanThreeDistractors: targetsWithFewerThanThreeDistractors.length,
    crossCategoryDistractorTargets: crossCategoryDistractors.length,
    crossCefrDistractorTargets: crossCefrDistractors.length,
    targetsUsingPosFallback: targetsUsingPosFallback.length,
    cefrLevelsWithFewerThanFourUniqueAnswers: [...uniqueByCefr.values()].filter(group => group.length < 4).length,
    cefrPosGroupsWithFewerThanFourUniqueAnswers: [...uniqueByCefrPos.values()].filter(group => group.length < 4).length,
    rowsPendingEditorialReview: rows.filter(row => /^subject_candidate_/.test(row.source_status || '')).length,
    topicCounts: Object.fromEntries([...topicCounts].sort((a, b) => a[0].localeCompare(b[0], 'id'))),
    cefrCounts: Object.fromEntries([...rows.reduce((counts, row) => counts.set(row.cefr || '(kosong)', (counts.get(row.cefr || '(kosong)') || 0) + 1), new Map())].sort()),
    answerLeakIds: answerLeaks.map(row => row.id),
    definitionLeakIds: definitionLeaks.map(row => row.id),
    targetsWithFewerThanThreeDistractors,
    crossCategoryDistractors,
    crossCefrDistractors,
    targetsUsingPosFallback,
    duplicateMeaningExamples: duplicateMeanings
      .sort((a, b) => b[1].length - a[1].length)
      .slice(0, 20)
      .map(([meaning, group]) => ({ meaning, count: group.length, words: group.map(row => row.word).slice(0, 12) }))
  };

  return { rows, ready, answerLeaks, definitionLeaks, uniqueMatches, crosswordLengthCandidates, uniqueCrosswordCandidates, crosswords, distractorsById, distractorIdsById, metrics };
}

function csvCell(value) {
  return `"${String(value ?? '').replace(/"/g, '""')}"`;
}

function writeReview(result) {
  const output = path.join(ROOT, 'data/category_drafts/social_sciences/social_sciences-games-review.csv');
  const matchIds = new Set(result.uniqueMatches.map(row => row.id));
  const crosswordIds = new Set(result.uniqueCrosswordCandidates.map(row => row.id));
  const header = [
    'id', 'word', 'meaning_id', 'definition_en', 'part_of_speech', 'cefr', 'topic',
    'meaning_answer_leak', 'definition_answer_leak', 'flashcard_ready', 'multiple_choice_ready',
    'reverse_word_ready', 'typing_ready', 'matching_ready', 'scramble_ready',
    'daily_challenge_ready', 'crossword_length_candidate', 'unique_match_row',
    'unique_crossword_candidate', 'safe_distractor_count', 'distractor_ids', 'review_note'
  ];
  const lines = [header.map(csvCell).join(',')];
  for (const row of result.rows) {
    const safe = quality.practiceQuestionEligible(row);
    const meaningLeak = quality.meaningLeaksAnswer(row, row.meaning_id);
    const definitionLeak = quality.definitionLeaksAnswer(row, row.definition_en);
    const notes = [
      meaningLeak && 'jawaban muncul dalam arti; dikecualikan dari soal recall',
      definitionLeak && 'definisi menyebut lema; petunjuk disembunyikan',
      !String(row.meaning_id || '').trim() && 'arti Indonesia belum tersedia',
      /^subject_candidate_/.test(row.source_status || '') && 'kandidat makna masih perlu verifikasi editor bidang',
      result.distractorsById.get(row.id) < 3 && 'belum tersedia tiga distraktor aman pada kategori/level yang sama'
    ].filter(Boolean).join('; ');
    const scrambleReady = safe && /^[a-z]+$/i.test(String(row.word || '')) && row.word.length >= 3 && new Set(row.word.toLowerCase()).size > 1;
    const crosswordCandidate = safe && quality.crosswordEligible(row);
    lines.push([
      row.id, row.word, row.meaning_id, row.definition_en, row.part_of_speech, row.cefr,
      (row.category_tags || []).join('; '), meaningLeak, definitionLeak, Boolean(row.meaning_id), safe,
      safe, safe, safe && matchIds.has(row.id), scrambleReady, safe, crosswordCandidate,
      matchIds.has(row.id), crosswordIds.has(row.id), result.distractorsById.get(row.id) || 0,
      (result.distractorIdsById.get(row.id) || []).join(';'), notes
    ].map(csvCell).join(','));
  }
  fs.writeFileSync(output, `${lines.join('\n')}\n`);
  return path.relative(ROOT, output);
}

function writeReport(result) {
  const m = result.metrics;
  const output = path.join(ROOT, 'docs/SOCIAL_SCIENCES_GAMES_QA_2026-12-02.md');
  const topicRows = Object.entries(m.topicCounts).map(([topic, count]) => `| ${topic} | ${count.toLocaleString('id-ID')} |`).join('\n');
  const cefrRows = Object.entries(m.cefrCounts).map(([level, count]) => `| ${level} | ${count.toLocaleString('id-ID')} |`).join('\n');
  const text = `# Audit kualitas game — Social Sciences (2 Desember 2026)\n\n` +
    `## Cakupan\n\n` +
    `Pemeriksaan meliputi seluruh ${m.total.toLocaleString('id-ID')} ID seed Social Sciences, terjemahan yang dipasangkan dengan ID+lema, bocoran jawaban, duplikasi arti, pilihan pengalih, hint, mode cocokkan kata, Tantangan Harian, dan Crossword Puzzle. Audit tidak mengubah kata, ID, kategori, CEFR, progres, XP, favorit, atau riwayat belajar.\n\n` +
    `## Hasil setelah perbaikan\n\n` +
    `| Pemeriksaan | Hasil |\n|---|---:|\n` +
    `| Entri kategori | ${m.total.toLocaleString('id-ID')} |\n` +
    `| Entri dengan arti Indonesia | ${m.translated.toLocaleString('id-ID')} |\n` +
    `| Target aman untuk soal recall | ${m.questionReady.toLocaleString('id-ID')} |\n` +
    `| Terjemahan yang masih membocorkan target | ${m.answerLeaks} |\n` +
    `| Definisi yang disembunyikan karena menyebut target | ${m.definitionLeaks} |\n` +
    `| Baris unik yang bisa dipakai Cocokkan Kata | ${m.uniqueMatchRows.toLocaleString('id-ID')} |\n` +
    `| Kandidat kata unik untuk Crossword Puzzle | ${m.uniqueCrosswordCandidates.toLocaleString('id-ID')} |\n` +
    `| Entri dalam kisi Crossword hasil uji | ${m.crosswordGeneratedEntries} |\n` +
    `| Target dengan 3 distraktor aman | ${m.targetsWithThreeSafeDistractors.toLocaleString('id-ID')} / ${m.questionReady.toLocaleString('id-ID')} |\n` +
    `| Target dengan distraktor lintas kategori / CEFR | ${m.crossCategoryDistractorTargets} / ${m.crossCefrDistractorTargets} |\n` +
    `| Kandidat yang tetap menunggu verifikasi editorial | ${m.rowsPendingEditorialReview.toLocaleString('id-ID')} |\n\n` +
    `## Perubahan kualitas\n\n` +
    `- Social Sciences kini menggunakan pemeriksaan kebocoran jawaban pada soal recall; arti yang mengandung lema target tidak dijadikan pilihan soal. Flashcard tetap dapat menampilkan kartu dua sisi.\n` +
    `- Distraktor untuk sesi “Seluruh kamus” dipilih dari Social Sciences dan level CEFR target yang sama. Kata dengan kelas kata jarang boleh memakai kelas kata lain hanya jika masih dalam kategori dan level yang sama.\n` +
    `- Hint menampilkan subtopik, kelas kata, dan definisi Inggris bila aman; definisi yang memuat target tidak ditampilkan.\n` +
    `- Pilihan Cocokkan Kata dan Crossword menghapus arti/lema yang berulang agar tidak ada beberapa jawaban benar untuk satu soal.\n` +
    `- Empat kelompok arti diperbaiki pada sidecar: SOC-0005 (terjemahan melenceng), tujuh lema SOC-0010/SOC-0137/SOC-0141/SOC-0143/SOC-0149/SOC-0159/SOC-0171 (arti apati sebelumnya berbalik), SOC-0440 (target muncul di petunjuk), dan SOC-2623 (target “guru” muncul di petunjuk).\n\n` +
    `## Distribusi CEFR dan subtopik\n\n| CEFR | Entri |\n|---|---:|\n${cefrRows}\n\n| Subtopik | Entri |\n|---|---:|\n${topicRows}\n\n` +
    `## Batas audit\n\n` +
    `Terjemahan berasal dari sidecar kandidat yang status sumbernya masih meminta peninjauan editorial. Audit ini menguji keamanan mekanis soal, keunikan jawaban, pemilihan distraktor, dan meninjau beberapa kesalahan yang tampak jelas; ia bukan verifikasi penerjemah profesional atas semua 3.000 arti. Daftar per ID dan status setiap mode ada di data/category_drafts/social_sciences/social_sciences-games-review.csv.\n`;
  fs.writeFileSync(output, text);
  return path.relative(ROOT, output);
}

if (require.main === module) {
  const result = audit();
  const reviewCsv = writeReview(result);
  const report = writeReport(result);
  process.stdout.write(`${JSON.stringify({ ...result.metrics, reviewCsv, report }, null, 2)}\n`);
}

module.exports = { audit, loadSocialSciencesRows, writeReview, writeReport };
