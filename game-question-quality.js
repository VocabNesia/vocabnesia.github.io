(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.VocabNesiaGameQuality = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const normalize = value => String(value ?? '').normalize('NFKC').trim().toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ');
  const aliasCache = new Map();
  const wordAliasCache = new WeakMap();
  const definitionLeakCache = new WeakMap();
  const practiceEligibilityCache = new WeakMap();
  const answerLeakGuardedCategories = new Set(['ielts', 'technology', 'engineering', 'mathematics', 'humanities', 'arts', 'social_sciences']);
  const aliases = value => {
    const source = String(value ?? '');
    if (aliasCache.has(source)) return aliasCache.get(source);
    const result = [...new Set(source.split(/[;,/|]+/).map(normalize).filter(Boolean))];
    aliasCache.set(source, result);
    return result;
  };
  const wordAliasSignature = record => JSON.stringify([record?.word, record?.spelling_variants, Array.isArray(record?.synonyms_wn) ? record.synonyms_wn.map(item => typeof item === 'string' ? item : item?.word) : [], record?.synonyms]);
  const sameMeaning = (a, b) => {
    const right = new Set(aliases(b));
    return aliases(a).some(item => right.has(item));
  };
  function wordAliases(record) {
    const signature = wordAliasSignature(record);
    const cached = record && typeof record === 'object' ? wordAliasCache.get(record) : null;
    if (cached?.signature === signature) return cached.values;
    const values = [record?.word, ...(Array.isArray(record?.spelling_variants) ? record.spelling_variants : [])];
    for (const item of Array.isArray(record?.synonyms_wn) ? record.synonyms_wn : []) values.push(typeof item === 'string' ? item : item?.word);
    if (typeof record?.synonyms === 'string') values.push(...record.synonyms.split(/[;,/|]+/));
    const result = [...new Set(values.map(normalize).filter(Boolean))];
    if (record && typeof record === 'object') wordAliasCache.set(record, { signature, values: result });
    return result;
  }
  function sameWord(a, b) {
    const right = new Set(wordAliases(b));
    return wordAliases(a).some(item => right.has(item));
  }
  const sameAnswer = (a, b) => sameMeaning(a?.meaning_id, b?.meaning_id) || sameWord(a, b);
  const meaningLeaksAnswer = (record, meaning = record?.meaning_id) => definitionLeaksAnswer(record, meaning);
  function practiceQuestionEligible(record) {
    if (!record || !String(record.meaning_id || '').trim()) return false;
    const key = `${record.category_id || ''}\u0000${record.meaning_id}\u0000${wordAliasSignature(record)}`;
    const cached = practiceEligibilityCache.get(record);
    if (cached?.key === key) return cached.value;
    const value = !answerLeakGuardedCategories.has(record.category_id) || !meaningLeaksAnswer(record, record.meaning_id);
    practiceEligibilityCache.set(record, { key, value });
    return value;
  }

  function uniqueMeaningRows(rows) {
    const result = [];
    const seenIds = new Set();
    const seenMeanings = new Set();
    const seenWords = new Set();
    for (const row of rows || []) {
      if (!row || seenIds.has(row.id)) continue;
      const meanings = aliases(row.meaning_id);
      const words = wordAliases(row);
      if (meanings.some(item => seenMeanings.has(item)) || words.some(item => seenWords.has(item))) continue;
      result.push(row);
      if (row.id != null) seenIds.add(row.id);
      meanings.forEach(item => seenMeanings.add(item));
      words.forEach(item => seenWords.add(item));
    }
    return result;
  }

  function selectDistractors(target, candidates, field, count = 3, options = {}) {
    const source = [];
    const seenIds = new Set();
    for (const group of [candidates || [], options.fallbackCandidates || []]) {
      for (const row of group) {
        if (!row || row.id === target?.id || seenIds.has(row.id)) continue;
        if (!String(row[field] ?? '').trim()) continue;
        if (!practiceQuestionEligible(row)) continue;
        source.push(row);
        if (row.id != null) seenIds.add(row.id);
      }
    }

    const selectedCategory = options.category;
    const hasSelectedCategory = selectedCategory != null && selectedCategory !== 'all';
    const preferredCategory = hasSelectedCategory ? selectedCategory : target?.category_id;
    const strictCategory = Boolean(options.restrictCategory || answerLeakGuardedCategories.has(target?.category_id) || hasSelectedCategory);
    const selectedCefr = options.cefr && options.cefr !== 'all' ? options.cefr : '';
    const sameCategory = row => {
      if (preferredCategory === 'all') return true;
      if (preferredCategory === '' || preferredCategory == null) return !(row.category_id || '');
      return row.category_id === preferredCategory;
    };
    const sameLevel = row => !selectedCefr || row.cefr === selectedCefr;
    const samePos = row => !target?.part_of_speech || row.part_of_speech === target.part_of_speech;
    const categoryRows = source.filter(sameCategory);
    const targetTopics = new Set((Array.isArray(target?.category_tags) ? target.category_tags : []).map(normalize).filter(Boolean));
    const sameTopic = row => (Array.isArray(row?.category_tags) ? row.category_tags : []).some(tag => targetTopics.has(normalize(tag)));
    const topicRows = targetTopics.size ? categoryRows.filter(sameTopic) : categoryRows;
    const result = [];
    const accepted = [target];
    const valueSeen = new Set([normalize(target?.[field])]);

    const stages = [];
    if (selectedCefr) stages.push(topicRows.filter(row => sameLevel(row) && samePos(row)), categoryRows.filter(row => sameLevel(row) && samePos(row)), topicRows.filter(sameLevel), categoryRows.filter(sameLevel));
    stages.push(topicRows.filter(samePos), categoryRows.filter(samePos), topicRows, categoryRows);
    if (!strictCategory) {
      stages.push(source.filter(samePos), source);
    }

    for (const stage of stages) {
      const offset = stage.length ? ((Number(options.offset) || 0) % stage.length + stage.length) % stage.length : 0;
      for (let step = 0; step < stage.length; step++) {
        const row = stage[(offset + step) % stage.length];
        if (result.length >= count) return result;
        const value = normalize(row[field]);
        if (!value || valueSeen.has(value) || accepted.some(item => sameAnswer(row, item))) continue;
        result.push(row);
        accepted.push(row);
        valueSeen.add(value);
      }
    }
    return result;
  }

  function definitionLeaksAnswer(record, definition) {
    const text = normalize(definition);
    if (!text) return false;
    const signature = wordAliasSignature(record);
    const cache = record && typeof record === 'object' ? definitionLeakCache.get(record) : null;
    if (cache?.signature === signature && cache.values.has(text)) return cache.values.get(text);
    let leaks = false;
    for (const answer of wordAliases(record)) {
      if (answer.length < 3) continue;
      const escaped = answer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
      if (new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`, 'i').test(text)) { leaks = true; break; }
    }
    if (record && typeof record === 'object') {
      const values = cache?.signature === signature ? cache.values : new Map();
      values.set(text, leaks);
      definitionLeakCache.set(record, { signature, values });
    }
    return leaks;
  }

  const POS_LABELS = {
    adjective: 'kata sifat', adverb: 'kata keterangan', noun: 'kata benda',
    'noun phrase': 'frasa nomina', verb: 'kata kerja', 'verb phrase': 'frasa verba'
  };
  function scienceContext(record) {
    if (record?.category_id !== 'science') return null;
    const definition = String(record.definition_en || '').trim();
    return {
      topic: (Array.isArray(record.category_tags) ? record.category_tags.find(Boolean) : '') || 'Science',
      partOfSpeech: POS_LABELS[normalize(record.part_of_speech)] || String(record.part_of_speech || 'kata'),
      definition: definition && !definitionLeaksAnswer(record, definition) ? definition : ''
    };
  }

  function technologyContext(record) {
    if (record?.category_id !== 'technology') return null;
    const definition = String(record.definition_en || '').trim();
    return {
      topic: (Array.isArray(record.category_tags) ? record.category_tags.find(Boolean) : '') || 'Technology',
      partOfSpeech: POS_LABELS[normalize(record.part_of_speech)] || String(record.part_of_speech || 'kata'),
      definition: definition && !definitionLeaksAnswer(record, definition) ? definition : ''
    };
  }

  function engineeringContext(record) {
    if (record?.category_id !== 'engineering') return null;
    const definition = String(record.definition_en || '').trim();
    return {
      topic: (Array.isArray(record.category_tags) ? record.category_tags.find(Boolean) : '') || 'Engineering',
      partOfSpeech: POS_LABELS[normalize(record.part_of_speech)] || String(record.part_of_speech || 'kata'),
      definition: definition && !definitionLeaksAnswer(record, definition) ? definition : ''
    };
  }

  function mathematicsContext(record) {
    if (record?.category_id !== 'mathematics') return null;
    const definition = String(record.definition_en || '').trim();
    return {
      topic: (Array.isArray(record.category_tags) ? record.category_tags.find(Boolean) : '') || 'Mathematics',
      partOfSpeech: POS_LABELS[normalize(record.part_of_speech)] || String(record.part_of_speech || 'kata'),
      definition: definition && !definitionLeaksAnswer(record, definition) ? definition : ''
    };
  }

  function humanitiesContext(record) {
    if (record?.category_id !== 'humanities') return null;
    const definition = String(record.definition_en || '').trim();
    return {
      topic: (Array.isArray(record.category_tags) ? record.category_tags.find(Boolean) : '') || 'Humanities',
      partOfSpeech: POS_LABELS[normalize(record.part_of_speech)] || String(record.part_of_speech || 'kata'),
      definition: definition && !definitionLeaksAnswer(record, definition) ? definition : ''
    };
  }

  function artsContext(record) {
    if (record?.category_id !== 'arts') return null;
    const definition = String(record.definition_en || '').trim();
    return {
      topic: (Array.isArray(record.category_tags) ? record.category_tags.find(Boolean) : '') || 'Arts',
      partOfSpeech: POS_LABELS[normalize(record.part_of_speech)] || String(record.part_of_speech || 'kata'),
      definition: definition && !definitionLeaksAnswer(record, definition) ? definition : ''
    };
  }

  function socialSciencesContext(record) {
    if (record?.category_id !== 'social_sciences') return null;
    const definition = String(record.definition_en || '').trim();
    return {
      topic: (Array.isArray(record.category_tags) ? record.category_tags.find(Boolean) : '') || 'Social Sciences',
      partOfSpeech: POS_LABELS[normalize(record.part_of_speech)] || String(record.part_of_speech || 'kata'),
      definition: definition && !definitionLeaksAnswer(record, definition) ? definition : ''
    };
  }

  function ieltsContext(record) {
    if (record?.category_id !== 'ielts') return null;
    const isSourceLabel = value => /^(?:cambridge\s+ielts\s+\d+|sumber belum terverifikasi)$/i.test(String(value || '').trim());
    const tags = Array.isArray(record.category_tags) ? record.category_tags : [];
    const tag = tags.find(value => String(value || '').trim() && !isSourceLabel(value));
    const legacy = record.category_legacy && typeof record.category_legacy === 'object' ? record.category_legacy.en : '';
    const legacyTopic = String(legacy || '').trim();
    const topic = tag || (!isSourceLabel(legacyTopic) && legacyTopic) || 'Academic Vocabulary';
    const definition = String(record.definition_en || '').trim();
    return {
      topic,
      partOfSpeech: POS_LABELS[normalize(record.part_of_speech)] || String(record.part_of_speech || 'kata'),
      definition: definition && !definitionLeaksAnswer(record, definition) ? definition : ''
    };
  }

  function collectionContext(record) {
    return scienceContext(record) || technologyContext(record) || engineeringContext(record) || mathematicsContext(record) || humanitiesContext(record) || artsContext(record) || socialSciencesContext(record) || ieltsContext(record);
  }

  function crosswordEligible(record) {
    return /^[a-z]{5,11}$/i.test(String(record?.word || '')) && practiceQuestionEligible(record);
  }

  function generateCrossword(source, shuffle) {
    const randomOrder = typeof shuffle === 'function' ? shuffle : rows => [...rows];
    const candidates = uniqueMeaningRows(randomOrder((source || []).filter(crosswordEligible)));
    const size = 17, row = 8, startCol = 3;
    for (const base of candidates) {
      const word = base.word.toLowerCase();
      const entries = [{record:base,solution:word,direction:'across',number:1,cells:Array.from(word,(_,i)=>({r:row,c:startCol+i}))}];
      const columns = new Set();
      for (const item of randomOrder(candidates)) {
        if (entries.length >= 6) break;
        if (entries.some(entry => sameAnswer(item, entry.record)) || !/^[a-z]{3,10}$/i.test(String(item.word || ''))) continue;
        const down = item.word.toLowerCase(), matches = [];
        for (let i = 0; i < word.length; i++) for (let j = 1; j < down.length - 1; j++) {
          if (word[i] === down[j] && row - j >= 0 && row + (down.length - 1 - j) < size) matches.push({i,j});
        }
        for (const match of randomOrder(matches)) {
          const column = startCol + match.i;
          if ([...columns].some(existing => Math.abs(existing - column) < 2)) continue;
          const cells = Array.from(down,(_,k)=>({r:row-match.j+k,c:column}));
          entries.push({record:item,solution:down,direction:'down',number:entries.length+1,cells});
          columns.add(column);
          break;
        }
      }
      if (entries.length < 4) continue;
      const cells = {};
      let valid = true;
      for (let i = 0; i < entries.length; i++) for (const pos of entries[i].cells) {
        const key = pos.r + '-' + pos.c;
        const letter = entries[i].direction === 'across' ? entries[i].solution[pos.c - entries[i].cells[0].c] : entries[i].solution[pos.r - entries[i].cells[0].r];
        if (cells[key] && cells[key].letter !== letter) { valid = false; break; }
        cells[key] ??= {r:pos.r,c:pos.c,letter,entries:[]};
        cells[key].entries.push(i);
      }
      if (valid) return {size,entries,cells};
    }
    return null;
  }

  return { aliases, wordAliases, sameMeaning, sameWord, sameAnswer, uniqueMeaningRows, selectDistractors, definitionLeaksAnswer, meaningLeaksAnswer, practiceQuestionEligible, scienceContext, technologyContext, engineeringContext, mathematicsContext, humanitiesContext, artsContext, socialSciencesContext, ieltsContext, collectionContext, crosswordEligible, generateCrossword };
});
