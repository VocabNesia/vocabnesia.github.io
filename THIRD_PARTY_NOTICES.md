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
- VocabNesia's enrichment pipeline records OEWN-derived synset relations and
  related lexical links. Preserve attribution and indicate that VocabNesia's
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
