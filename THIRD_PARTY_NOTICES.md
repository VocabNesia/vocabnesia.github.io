# Third-Party Notices

Copyright and permissions for VocabNesia's original software and materials are
described in the root `LICENSE`. These notices identify third-party material
used or referenced by the vocabulary data and enrichment pipeline. They do not
transfer ownership of that material or grant rights beyond each upstream
license. Keep the listed notices with any redistribution of the corresponding
material.

## Open English WordNet (OEWN)

- **Version recorded by the project:** 2025.
- **License:** Creative Commons Attribution 4.0 International (CC BY 4.0).
- **Attribution:** Open English WordNet and Princeton University WordNet.
- **Source:** [Open English WordNet](https://github.com/globalwordnet/english-wordnet); [license text](https://creativecommons.org/licenses/by/4.0/).
- The legacy lexical enrichment and the Science collection use OEWN-derived
  synset relations or glosses, where recorded in per-entry provenance. Science
  glosses are selected from OEWN senses and may need contextual correction.
  Preserve attribution and identify VocabNesia's selection/adaptation. Preserve attribution and indicate that VocabNesia's
  selection or adaptation may differ from the upstream resource.

## CMU Pronouncing Dictionary (CMUdict)

- **Source:** [CMUSphinx CMUdict](https://github.com/cmusphinx/cmudict).
- **Project metadata:** `tools/enrich_v35.py` records the captured source as
  BSD-3-Clause and describes the pronunciation output as a deterministic
  conversion from CMU ARPAbet to IPA.
- **License verification note:** the referenced snapshot and the expected
  `sources/cmudict/LICENSE` notice were not present at the inspected main
  revision when this file was prepared. The upstream license can vary by
  version; verify the exact captured blob and include its matching notice
  before redistributing the source dictionary or relying on a specific BSD
  variant. Do not treat the converted IPA as wholly original VocabNesia data.

## Lingevo word partners derived from OANC

- **Source and terms:** [Lingevo English word lists](https://lingevo.com/resources/).
  Lingevo states that the word lists are derived from the [Open American
  National Corpus (OANC)](https://anc.org/data/oanc/) and may be redistributed,
  including commercially, with attribution.
- **Attribution:** “Word lists by Lingevo (lingevo.com). Contains data derived
  from the Open American National Corpus (OANC).”
- VocabNesia records the partner patterns as automatically tagged corpus
  statistics; they have not all received editorial review.
- The Science CEFR reassessment also uses the written-frequency snapshot
  `sources/lingevo/oanc_wordfreq_written.csv` from the same resource page. It
  contains lemma/POS counts and academic-subcorpus counts. Retain Lingevo and
  OANC attribution when redistributing it. The corpus is small and its academic
  subset omits biomedical journals; estimates are not official CEFR ratings.

## CEFR vocabulary profiles

- **CEFR-J Wordlist v1.5.** Source snapshot: `sources/cefr/cefrj-vocabulary-profile-1.5.csv`, distributed through [Open Language Profiles](https://github.com/openlanguageprofiles/olp-en-cefrj). Compiled by Yukio Tono, Tokyo University of Foreign Studies. Retain this attribution and the [CEFR-J usage terms](https://www.cefr-j.org/download.html), which permit research and commercial use with proper acknowledgment. VocabNesia normalizes spelling and part-of-speech labels and records matched levels in `data/cefr-classification.csv`.
- **Octanove Vocabulary Profile C1/C2 v1.0.** Source snapshot: `sources/cefr/octanove-vocabulary-profile-c1c2-1.0.csv`, redistributed through [Open Language Profiles](https://github.com/openlanguageprofiles/olp-en-cefrj). Licensed [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Attribute Octanove Vocabulary Profile and Open Language Profiles; adaptations of this profile remain under CC BY-SA 4.0.
- CEFR source matches and VocabNesia estimates are marked per record as `source:` or `estimate:`. The classification manifest is a derived selection/adaptation; see `docs/CEFR_CLASSIFICATION.md`. These notices do not imply that the other app files are relicensed.

## OPUS-MT English-to-Indonesian machine translation drafts

- **Runtime data:** `data/subject-translation-drafts-v1.js` contains machine-generated Indonesian translations of Open English WordNet 2025 definitions for the six 3,000-word subject collections. It was generated locally with Argos Translate package `translate-en_id-1_9` (Argos package/model version 1.9; Argos Translate runtime 1.11.0).
- **Model attribution:** the package README identifies OPUS-MT English–Indonesian v1.0, by Jörg Tiedemann and Santhosh Thottingal, and states that the model is licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The package is listed in the [official Argos Translate package index](https://github.com/argosopentech/argospm-index/blob/main/index.json); model download: <https://argos-net.com/v1/translate-en_id-1_9.argosmodel>.
- **Citation:** Jörg Tiedemann and Santhosh Thottingal (2020), [“OPUS-MT — Building open translation services for the World”](https://aclanthology.org/2020.eamt-1/), Proceedings of EAMT 2020.
- The translated glosses adapt the OEWN definitions above. Preserve both OEWN and OPUS-MT attribution and indicate that VocabNesia generated machine translation drafts. Translation output has not been human-reviewed and may be inaccurate or awkward; the app marks it “Draf mesin · perlu ditinjau.”

## Existing vocabulary records and other dependencies

The repository also contains legacy vocabulary, definitions, translations,
examples, and software dependencies with their own provenance. Their rights
and license terms may differ by source. Check the record-level provenance,
source documentation, and upstream license before redistributing those parts.
The root `LICENSE` does not claim exclusive ownership of these third-party
materials, short words or phrases, or facts.

## Maintenance

When adding a dataset, library, font, icon, image, or other external material,
record its exact version or source, license, required attribution, and any
modifications here. Keep full upstream license texts where their terms require
redistribution of the notice.

### CEFR-J Wordlist Version 1.6

The Social Sciences CEFR reassessment uses CEFR-J Wordlist Version 1.6 (updated 2020-03-24), compiled by Yukio Tono, Tokyo University of Foreign Studies. Retrieved from https://www.cefr-j.org/download.html on 2026-12-02. Original archive: sources/cefr/CEFRJ_wordlist_ver1.6.zip; SHA-256 c837d2c00ab8954ed8db48e79afd8ef37099570295fec36950dbf9322303a37a. The workbook contained in the archive has SHA-256 e41033a12f92983012a0a6b201d4f1f860b7ba3de700c2c3b89660ea21a390e1.

The official CEFR-J page permits research and commercial use with proper acknowledgment. It says that commercial use involving supervision by the source team should be discussed separately and may incur a fee. Cite: “The CEFR-J Wordlist Version 1.6. Compiled by Yukio Tono, Tokyo University of Foreign Studies. Retrieved from https://www.cefr-j.org/download.html on 02/12/2026.” Social Sciences classifications are derived exact headword+part-of-speech selections; they do not make the source's general word-level labels specialist sense ratings.
