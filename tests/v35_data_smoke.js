const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const seedMatch = html.match(/<script id="seed" type="application\/json">([\s\S]*?)<\/script>/);
assert(seedMatch, 'embedded seed exists');
const seed = JSON.parse(seedMatch[1]);
const sidecarText = fs.readFileSync(path.join(__dirname, '../data/subject-translation-drafts-v1.js'), 'utf8');
const sidecarContext = vm.createContext({ window: {} });
vm.runInContext(sidecarText, sidecarContext);
assert.equal(seed.length, 24064);
const executable = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));

function extract(name, next) {
  const start = executable.indexOf(name);
  const end = executable.indexOf(next, start);
  assert(start >= 0 && end > start, `extract ${name}`);
  return executable.slice(start, end).trim();
}

const constantsStart = executable.indexOf('const BI_FIELDS=');
const constantsEnd = executable.indexOf('\nconst BI_MAX', constantsStart);
assert(constantsStart >= 0 && constantsEnd > constantsStart);
const functions = [
  extract('function syncMaster(d)', 'function mergeSeed'),
  extract('function ixText(w)', 'function ixTokens'),
  extract('function validBackup(d)', 'function speak'),
  extract('function biKey(s)', 'function biParseDelimited'),
  extract('function biString(v)', 'function biParseDelimited'),
  extract('function biStructured(raw,kind)', 'function biParseDelimited'),
  extract('function biParseDelimited(s,delimiter)', 'function biStrip'),
  extract('function biStrip(s)', 'function biTable'),
  extract('function biTable(rows,header=true)', 'function biFromText'),
  extract('function biFromText(s,ext,hasHeader)', 'function biMapping'),
  extract('function biMapping(headers)', 'function biPos'),
  extract('function biPos(s)', 'function biValidate'),
  extract('function biValidate(rows,map,existing,opts={})', 'function biHistory'),
  extract('function biCSV(rows)', 'function biScreen'),
];

const context = vm.createContext({ seed, structuredClone, console, window: sidecarContext.window });
vm.runInContext(`
const MASTER_VERSION=9;
const norm=s=>String(s??'').normalize('NFKC').trim().toLowerCase().replace(/\\s+/g,' ');
const day=()=>'2026-11-28';
const posNames={noun:'Nomina',verb:'Verba',adjective:'Adjektiva',adverb:'Adverbia',other:'Lainnya'};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const BI_MAX=10000, BI_BYTES=20*1024*1024;
${executable.slice(constantsStart, constantsEnd)}
function normalizeLabels(d){return d}
${functions.join('\n')}
globalThis.api={syncMaster,ixText,validBackup,biString,biStructured,biFromText,biMapping,biValidate,biCSV,BI_FIELDS};
`, context);

const api = context.api;
const lexicalKeys = ['ipa_us','ipa_us_variants','ipa_uk','synonyms_wn','antonyms_wn','word_family','collocations','lexical_provenance','lexical_status'];
const oldWords = seed.map(w => {
  const copy = { ...w };
  for (const key of lexicalKeys) delete copy[key];
  return copy;
});
const personal = { ...oldWords[0], id: 'U-personal', word: 'my personal word', meaning_id: 'arti pribadi', favorite: true, added: '2026-11-27' };
const state = { seedVersion: 3, words: [...oldWords, personal] };
const before = JSON.stringify(state.words.map(w => ({ id:w.id, meaning_id:w.meaning_id, source:w.source, word:w.word, part_of_speech:w.part_of_speech })));
api.syncMaster(state);
assert.equal(state.seedVersion, 9);
assert.equal(state.words.length, 24065);
assert.equal(JSON.stringify(state.words.map(w => ({ id:w.id, meaning_id:w.meaning_id, source:w.source, word:w.word, part_of_speech:w.part_of_speech }))), before);
assert(state.words[0].ipa_us, 'master lexical fields migrate onto a matching V3.4 ID');
assert.equal(state.words.at(-1).ipa_us, undefined, 'personal ID and edited word do not receive master enrichment');

const word = seed.find(w => w.collocations?.length && w.lexical_provenance);
assert(word);
assert(api.ixText(word).includes(word.collocations[0].partner), 'collocation enters indexed search text');
assert(api.ixText(word).includes(word.ipa_us), 'converted IPA enters indexed search text');

const backup = { version:1, seedVersion:3, goal:10, words:[{ ...seed[0], added:'', favorite:false }], reviews:{}, activity:{} };
assert(api.validBackup(backup), 'V3.4 backup without optional lexical fields stays valid');
const enrichedBackup = { ...backup, words:[{ ...word, added:'', favorite:false }] };
assert(api.validBackup(enrichedBackup), 'V3.5 structured backup stays valid');

const rows = [api.BI_FIELDS, api.BI_FIELDS.map(k => k === 'category' ? 'Academic' : word[k] ?? '')];
const csv = api.biCSV(rows);
const parsed = api.biFromText(csv, 'csv', 'yes');
const mapping = api.biMapping(parsed.headers);
const roundTrip = api.biValidate(parsed.rows, mapping, [], {}).valid[0];
assert.deepEqual(JSON.parse(JSON.stringify(roundTrip.collocations)), JSON.parse(JSON.stringify(word.collocations)));
assert.deepEqual(JSON.parse(JSON.stringify(roundTrip.lexical_provenance)), JSON.parse(JSON.stringify(word.lexical_provenance)));
assert.equal(roundTrip.ipa_us, word.ipa_us);
console.log('PASS: 24,064-entry seed; V4.5 additive migration; personal data untouched; lexical search; old/new backup validation; structured CSV round-trip');
