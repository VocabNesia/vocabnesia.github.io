'use strict';

const fs = require('node:fs');
const path = require('node:path');
const quality = require('../game-question-quality.js');

const ROOT = path.join(__dirname, '..');

function loadIeltsRows() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const match = html.match(/<script id="seed" type="application\/json">([\s\S]*?)<\/script>/);
  if (!match) throw new Error('Embedded vocabulary seed was not found');
  return JSON.parse(match[1]).filter(row => row.category_id === 'ielts');
}

function audit(rows = loadIeltsRows()) {
  const answerLeaks = rows.filter(row => quality.meaningLeaksAnswer(row, row.meaning_id));
  const definitionLeaks = rows.filter(row => quality.definitionLeaksAnswer(row, row.definition_en));
  const ready = rows.filter(quality.practiceQuestionEligible);
  const matchRows = quality.uniqueMeaningRows(ready);
  const crosswordCandidates = quality.uniqueMeaningRows(ready.filter(quality.crosswordEligible));
  const crossword = quality.generateCrossword(ready, source => [...source].reverse());
  const matchIds = new Set(matchRows.map(row => row.id));
  const distractors = new Map();
  const distractorAudit = { meaning: { three: 0, crossCategory: 0, crossCefr: 0 }, word: { three: 0, crossCategory: 0, crossCefr: 0 } };
  const readyById = new Map(ready.map(row => [row.id, row]));
  const perRow = new Map();
  for (const target of ready) {
    const fields = {};
    for (const field of ['meaning_id', 'word']) {
      const options = quality.selectDistractors(target, ready, field, 3, {
        category: 'all', cefr: target.cefr || 'all', offset: Number(String(target.id).slice(-4)) * 7919
      });
      fields[field] = options.map(row => row.id);
      const type = field === 'word' ? 'word' : 'meaning';
      if (options.length === 3) distractorAudit[type].three++;
      if (options.some(row => row.category_id !== target.category_id)) distractorAudit[type].crossCategory++;
      if (options.some(row => row.cefr !== target.cefr)) distractorAudit[type].crossCefr++;
    }
    perRow.set(target.id, fields);
    distractors.set(target.id, fields.meaning_id.length);
  }

  const modeCounts = {
    flashcards: rows.length,
    meaningChoices: distractorAudit.meaning.three,
    wordChoices: distractorAudit.word.three,
    typing: ready.length,
    matching: matchRows.length,
    scramble: ready.filter(row => /^[a-z]+$/i.test(String(row.word || '')) && row.word.length >= 3 && new Set(row.word.toLowerCase()).size > 1).length,
    crosswordUniqueCandidates: crosswordCandidates.length,
    dailyChallengeEligible: ready.length
  };
  const topicCounts = new Map();
  const cefrCounts = new Map();
  const sourceStatusCounts = new Map();
  for (const row of rows) {
    for (const tag of row.category_tags || []) topicCounts.set(tag, (topicCounts.get(tag) || 0) + 1);
    const level = row.cefr || '(kosong)';
    cefrCounts.set(level, (cefrCounts.get(level) || 0) + 1);
    const status = row.source_status || '(kosong)';
    sourceStatusCounts.set(status, (sourceStatusCounts.get(status) || 0) + 1);
  }
  return {
    rows, ready, answerLeaks, definitionLeaks, matchRows, crosswordCandidates, crossword, perRow,
    metrics: {
      total: rows.length,
      translated: rows.filter(row => String(row.meaning_id || '').trim()).length,
      answerLeaks: answerLeaks.length,
      definitionLeaks: definitionLeaks.length,
      questionReady: ready.length,
      uniqueMatchRows: matchRows.length,
      duplicateMeaningRowsExcludedFromMatch: ready.length - matchRows.length,
      crosswordWordLengthCandidates: ready.filter(quality.crosswordEligible).length,
      uniqueCrosswordCandidates: crosswordCandidates.length,
      crosswordGeneratedEntries: crossword?.entries.length || 0,
      crosswordHasRealIntersections: Boolean(crossword && Object.values(crossword.cells).some(cell => cell.entries.length > 1)),
      targetsWithThreeSafeMeaningDistractors: distractorAudit.meaning.three,
      targetsWithThreeSafeWordDistractors: distractorAudit.word.three,
      crossCategoryDistractorTargets: distractorAudit.meaning.crossCategory + distractorAudit.word.crossCategory,
      crossCefrDistractorTargets: distractorAudit.meaning.crossCefr + distractorAudit.word.crossCefr,
      sourceStatusCounts: Object.fromEntries([...sourceStatusCounts].sort()),
      modeCounts,
      cefrCounts: Object.fromEntries([...cefrCounts].sort()),
      topicCounts: Object.fromEntries([...topicCounts].sort((a, b) => a[0].localeCompare(b[0], 'id'))),
      answerLeakIds: answerLeaks.map(row => row.id),
      definitionLeakIds: definitionLeaks.map(row => row.id),
      rowsExcludedFromMatch: ready.filter(row => !matchIds.has(row.id)).map(row => row.id),
      rowsWithFewerThanThreeDistractors: [...distractors].filter(([, count]) => count < 3).map(([id]) => id)
    }
  };
}

function csvCell(value) {
  const text = value == null ? '' : Array.isArray(value) ? value.join('|') : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function writeReview(result) {
  const pathName = path.join(ROOT, 'data/category_drafts/ielts/ielts-games-review.csv');
  fs.mkdirSync(path.dirname(pathName), { recursive: true });
  const headers = ['id', 'word', 'cefr', 'topic_hint', 'flashcard', 'meaning_leaks_answer', 'safe_for_recall', 'definition_hint_hidden', 'meaning_distractors', 'word_distractors', 'match_eligible', 'typing_eligible', 'scramble_eligible', 'crossword_eligible', 'spelling_variants'];
  const lines = [headers.join(',')];
  const matchIds = new Set(result.matchRows.map(row => row.id));
  for (const row of result.rows) {
    const context = quality.collectionContext(row);
    const fields = result.perRow.get(row.id) || { meaning_id: [], word: [] };
    const recall = quality.practiceQuestionEligible(row);
    const scramble = recall && /^[a-z]+$/i.test(String(row.word || '')) && row.word.length >= 3 && new Set(row.word.toLowerCase()).size > 1;
    const values = [row.id, row.word, row.cefr, context?.topic || '', 'yes', quality.meaningLeaksAnswer(row, row.meaning_id) ? 'yes' : 'no', recall ? 'yes' : 'no', quality.definitionLeaksAnswer(row, row.definition_en) ? 'yes' : 'no', fields.meaning_id.length, fields.word.length, matchIds.has(row.id) ? 'yes' : 'no', recall ? 'yes' : 'no', scramble ? 'yes' : 'no', quality.crosswordEligible(row) ? 'yes' : 'no', row.spelling_variants || []];
    lines.push(values.map(csvCell).join(','));
  }
  fs.writeFileSync(pathName, `${lines.join('\n')}\n`);
  return path.relative(ROOT, pathName);
}

function writeReport(result) {
  const { metrics: m } = result;
  const reportPath = path.join(ROOT, 'docs/IELTS_GAMES_QA_2026-12-02.md');
  const modeRows = Object.entries(m.modeCounts).map(([name, count]) => `| ${name} | ${count.toLocaleString('id-ID')} |`).join('\n');
  const levelRows = Object.entries(m.cefrCounts).map(([name, count]) => `| ${name} | ${count.toLocaleString('id-ID')} |`).join('\n');
  const text = `# Audit kualitas game dan latihan — IELTS (2 Desember 2026)\n\n` +
    `## Cakupan\n\n` +
    `Audit memeriksa seluruh ${m.total.toLocaleString('id-ID')} entri kategori IELTS: kelayakan tiap mode, arti yang memuat kembali jawaban, definisi petunjuk yang menyebut lema/varian, pilihan pengalih untuk soal arti dan soal kata, duplikasi jawaban untuk Cocokkan Kata, ejaan untuk Ketik Kata dan Susun Huruf, serta kandidat dan kisi Crossword. Audit juga menjalankan fungsi kesiapan game dan persiapan pilihan dari aplikasi.\n\n` +
    `## Hasil audit\n\n| Pemeriksaan | Hasil |\n|---|---:|\n` +
    `| Entri kategori IELTS | ${m.total.toLocaleString('id-ID')} |\n` +
    `| Entri dengan arti | ${m.translated.toLocaleString('id-ID')} |\n` +
    `| Arti yang menyebut kata/alias target dan tidak dipakai untuk soal recall | ${m.answerLeaks} |\n` +
    `| Definisi Inggris yang disembunyikan sebagai petunjuk karena menyebut target | ${m.definitionLeaks} |\n` +
    `| Target recall aman | ${m.questionReady.toLocaleString('id-ID')} |\n` +
    `| Target dengan tiga distraktor aman untuk pilihan arti / pilihan kata | ${m.targetsWithThreeSafeMeaningDistractors.toLocaleString('id-ID')} / ${m.targetsWithThreeSafeWordDistractors.toLocaleString('id-ID')} |\n` +
    `| Target yang menerima distraktor lintas kategori / CEFR | ${m.crossCategoryDistractorTargets} / ${m.crossCefrDistractorTargets} |\n` +
    `| Entri unik untuk Cocokkan Kata | ${m.uniqueMatchRows.toLocaleString('id-ID')} |\n` +
    `| Kandidat Crossword unik / entri pada kisi uji | ${m.uniqueCrosswordCandidates.toLocaleString('id-ID')} / ${m.crosswordGeneratedEntries} |\n` +
    `| Kisi Crossword memiliki perpotongan huruf yang sah | ${m.crosswordHasRealIntersections ? 'Ya' : 'Tidak'} |\n\n` +
    `## Kesiapan mode\n\n| Mode | Entri siap |\n|---|---:|\n${modeRows}\n\n` +
    `Flashcard tetap menampilkan semua entri. Mode yang meminta pengguna mengingat jawaban mengecualikan ${m.answerLeaks} arti yang membocorkan target, tanpa mengubah kata atau arti sumber. Pilihan jawaban untuk semua target recall tetap berada di IELTS dan CEFR yang sama; bila kelas kata yang sama terlalu sedikit, pemilihan dapat memakai kelas kata lain dalam CEFR yang sama. Cocokkan Kata menghilangkan arti/alias yang bertumpang tindih. Ketik Kata menerima varian ejaan yang disimpan pada entri; Susun Huruf dan Crossword dinilai terhadap ejaan yang ditampilkan/dikisi. Tantangan Harian memakai filter aman yang sama.\n\n` +
    `## CEFR bawaan yang ditemukan\n\n| Level | Entri |\n|---|---:|\n${levelRows}\n\n` +
    `## Perbaikan yang diterapkan\n\n` +
    `- IELTS ditambahkan ke filter kebocoran jawaban untuk pilihan ganda, tebak kata, ketik kata, cocokan kata, susun huruf, Crossword, dan Tantangan Harian. Flashcard tetap tersedia dua sisi.\n` +
    `- Soal IELTS pada pilihan “semua level” kini memilih tiga pengalih dari CEFR target yang sama. IELTS tetap koleksi latihan, bukan branding aplikasi.\n` +
    `- Petunjuk IELTS kini memakai tag topik yang bermakna atau kategori tematik lama, menyembunyikan label buku Cambridge dan penanda sumber yang belum diverifikasi, serta menyembunyikan definisi yang menyebut jawaban.\n` +
    `- Data kosakata, arti, ID, CEFR, favorit, progres, XP, dan riwayat tidak diubah.\n\n` +
    `## Batas audit\n\n` +
    `Pemeriksaan ini memastikan konsistensi mekanis, keamanan jawaban, dan fungsi game pada data yang ada; bukan penyuntingan atau verifikasi penerjemah profesional untuk seluruh arti/level CEFR. Status sumber bawaan tetap seperti semula. Pemeriksaan per entri tersedia di \`data/category_drafts/ielts/ielts-games-review.csv\`.\n`;
  fs.writeFileSync(reportPath, text);
  return path.relative(ROOT, reportPath);
}

if (require.main === module) {
  const result = audit();
  process.stdout.write(`${JSON.stringify({ ...result.metrics, reviewCsv: writeReview(result), report: writeReport(result) }, null, 2)}\n`);
}

module.exports = { audit, loadIeltsRows, writeReview, writeReport };
