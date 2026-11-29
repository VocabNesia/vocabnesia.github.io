#!/usr/bin/env python3
"""Build separate, review-pending 3,000-term subject vocabulary drafts from OEWN."""
from __future__ import annotations

import csv
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

from build_science_vocab import norm, parse_oewn, read_seed_words

ROOT = Path(__file__).resolve().parents[1]
SCIENCE_JSON = ROOT / "data/science/science-vocab-3000-draft.json"
OUT = ROOT / "data/category_drafts"

# These subject headings follow OECD Frascati/UNESCO ISCED-F and specialist
# taxonomies. Lemma-to-field assignment below is only a candidate-generation filter.
SUBJECTS = {
    "technology": {
        "id": "technology", "prefix": "TEC", "en": "Technology", "idn": "Teknologi",
        "topics": [
            ("Software dan komputasi", r"\b(?:comput\w*|software|program\w*|algorithm\w*|code|compiler|database|file system|byte|binary|browser|debug\w*|firmware|hardware|processor|application software|cache|virtualiz\w*|cloud computing|data structure|internet|web server|protocol|interface|operating system|machine learning|artificial intelligence)\b", r"computer|computing|software|program|digital|data|information|machine|device|processor|code|internet|network|system|electronic|algorithm|database|virtual"),
            ("Jaringan dan internet", r"\b(?:network\w*|internet|intranet|router|wireless|ethernet|packet|bandwidth|firewall|online|connectivity|modem|domain name|server|client|telecommunicat\w*|web|hypertext|protocol|fiber optic|broadband|cellular|antenna|transceiver)\b", r"computer|network|internet|communication|digital|data|signal|electronic|telecommunication|transmission|device|information"),
            ("Perangkat dan komponen digital", r"\b(?:electronic\w*|circuit\w*|microchip|chip|semiconductor|transistor|sensor|display|storage device|processor|computer memory|peripheral|keyboard|monitor|screen|touchscreen|pixel|battery|connector|port|microprocessor|integrated circuit|input device|output device)\b", r"electronic|computer|device|circuit|digital|signal|semiconductor|processor|information|machine"),
            ("Data dan kecerdasan buatan", r"\b(?:data\w*|dataset|machine learning|artificial intelligence|neural network|algorithm\w*|analytics|data mining|predictive|pattern recognition|automated reasoning|deep learning|computer vision|natural language processing|expert system|robot\w*)\b", r"data|computer|information|algorithm|machine|artificial intelligence|statistic|digital|automated|program|network|model"),
            ("Keamanan dan privasi digital", r"\b(?:cyber\w*|malware|virus|phishing|encrypt\w*|authenticat\w*|password|firewall|vulnerabilit\w*|privacy|access control|cryptograph\w*|spyware|ransomware|intrusion|credential|cybersecurity|spam|hacker|hacking)\b", r"computer|digital|internet|network|data|security|secure|information|electronic|software|system|unauthorized"),
            ("Media digital dan antarmuka", r"\b(?:multimedia|graphic\w*|interface|user experience|virtual reality|augmented reality|pixel|animation|audio|video|display|screen|browser|interactive|hypertext|touchscreen|platform|social media|web design|image processing|digital media)\b", r"digital|computer|electronic|media|image|audio|video|display|screen|user|interface|information|communication|graphic"),
            ("Telekomunikasi dan otomasi", r"\b(?:telemetry|radio\w*|wireless|signal\w*|transmission|sensor|robot\w*|automation|control system|remote control|satellite communication|antenna|frequency|modem|cellular|mobile communication|transceiver|telecommunication|optical fiber|actuator|microcontroller)\b", r"electronic|signal|communication|control|machine|device|automation|computer|radio|transmission|network|digital"),
        ],
    },
    "engineering": {
        "id": "engineering", "prefix": "ENG", "en": "Engineering", "idn": "Rekayasa",
        "topics": [
            ("Rekayasa sipil dan struktur", r"\b(?:civil engineering|structur\w*|construction|bridge\w*|building\w*|roadway|highway|tunnel\w*|foundation|concrete|steelwork|beam|column|load bearing|stress|strain|reinforc\w*|masonry|weld\w*|plumb\w*|survey\w*|hydraulic\w*|pavement|sewer|dam|pipeline|retaining wall|geotechnical|earthwork|scaffold)\b", r"engineering|engineer|construction|structure|building|bridge|road|concrete|steel|load|stress|foundation|design|material|water|soil"),
            ("Rekayasa mesin dan manufaktur", r"\b(?:mechanic\w*|machine\w*|engine\w*|motor\w*|gear\w*|bearing|shaft|turbine|pump|valve|compressor|boiler|lathe|milling|machin\w*|manufactur\w*|forge\w*|casting|mold|thermodynamic\w*|torque|friction|lubric\w*|conveyor|piston|crankshaft|transmission|brake|automotive|robotic\w*)\b", r"machine|mechanical|engine|manufactur|mechanism|power|motion|force|metal|tool|motor|fluid|heat|industrial|design|engineering"),
            ("Rekayasa listrik dan elektronika", r"\b(?:electrical engineering|electronic engineering|electric\w*|circuit\w*|voltage|current|resistor|capacitor|inductor|transformer|generator|power system|semiconductor|transistor|sensor|signal|cable|wiring|switchgear|relay|circuit breaker|conductor|insulator|photovoltaic|battery|electromagnetic|antenna|alternator|rectifier|diode|microcontroller)\b", r"electric|electronic|voltage|current|circuit|power|energy|signal|semiconductor|engineering|generator|motor|device|conductor|magnetic"),
            ("Rekayasa kimia dan proses", r"\b(?:chemical engineering|process engineering|chemical process|reactor|catalyst|distillation|separation|filtration|refining|polymerization|heat exchanger|pressure vessel|chemical plant|pipeline|synthesis|stoichiometr\w*|process control|fermentation|corrosion|combustion|gasification|crystallization|petrochemical|electrochemical|wastewater treatment|mass transfer|fluidization)\b", r"chemical|process|engineering|reactor|reaction|plant|material|fluid|heat|pressure|separation|manufacturing|industrial|control"),
            ("Rekayasa material", r"\b(?:material\w*|metallurg\w*|alloy\w*|ceramic\w*|composite\w*|polymer\w*|semiconductor|nanomaterial|crystal\w*|corrosion|fatigue|hardness|ductility|elasticity|plasticity|tensile|fracture|fiber|coating|weld\w*|casting|forging|composites|biomaterial|nanotechnolog\w*)\b", r"material|metal|alloy|ceramic|polymer|engineering|structure|strength|manufactur|chemical|physical|composite|surface|resistance"),
            ("Rekayasa kedirgantaraan dan otomotif", r"\b(?:aerospace|aeronautic\w*|aircraft|airplane|rocket\w*|propulsion|jet engine|flight|avionic\w*|spacecraft|automotive|vehicle\w*|chassis|suspension|aerodynamic\w*|navigation|fuel injection|landing gear|runway|airfoil|cockpit|turbofan|rotorcraft|automobile|braking system)\b", r"aircraft|flight|vehicle|engine|aerospace|automotive|rocket|propulsion|motion|transport|design|engineering|fuel|aerodynamic"),
            ("Rekayasa sistem, lingkungan, dan biomedis", r"\b(?:systems engineering|control engineering|industrial engineering|reliabilit\w*|safety engineering|ergonomic\w*|logistic\w*|optimization|biomedical engineering|prosthe\w*|medical device|environmental engineering|wastewater|water treatment|renewable energy|instrumentation|supply chain|process control|quality control|maintenance engineering|automation|robotics|life support)\b", r"engineering|system|design|control|industrial|manufactur|medical|environment|machine|process|reliability|safety|device|resource|energy"),
        ],
    },
    "mathematics": {
        "id": "mathematics", "prefix": "MAT", "en": "Mathematics", "idn": "Matematika",
        "topics": [
            ("Aljabar dan teori bilangan", r"\b(?:algebra\w*|arithmetic|number theory|integer\w*|prime number|factor\w*|divisor|multiple|fraction\w*|decimal\w*|ratio|proportion|exponent\w*|logarithm\w*|polynomial\w*|equation\w*|inequalit\w*|variable|coefficient|matrix|determinant|vector|linear\w*|quadratic|function|group theory|ring theory|field theory|modular|congruence|sequence|series|rational number|irrational|complex number|imaginary number|remainder|root of|power of)\b", r"number|algebra|equation|integer|mathematical|quantity|variable|polynomial|matrix|function|divis|factor|sum|product|ratio|fraction|coefficient|theorem"),
            ("Geometri dan topologi", r"\b(?:geometr\w*|triangle|polygon|circle|angle|vertex|vertices|edge|surface|volume|area|perimeter|tangent|sine|cosine|trigonometric|topolog\w*|manifold|metric|curvature|dimension|coordinate|plane|parallel|perpendicular|conic|ellipse|parabola|hyperbola|polyhedron|differential geometry|fractal|locus|symmetry|congruence|similarity|transformation|solid geometry|geodesic)\b", r"geometr|mathemat|shape|surface|space|point|line|curve|angle|dimension|topolog|distance|area|volume|coordinate|figure|triangle|circle"),
            ("Kalkulus dan analisis", r"\b(?:calculus|differenti\w*|derivative|integral|limit|continuity|converg\w*|series|sequence|differential equation|partial derivative|gradient|divergence|curl|measure theory|real analysis|complex analysis|analytic\w*|harmonic|fourier|laplace transform|asymptotic|infinite series|optimization|maximum|minimum|extremum|slope|rate of change|antiderivative|integrand|infinitesimal)\b", r"function|calculus|derivative|integral|limit|mathemat|continuous|converg|infinite|differential|series|analysis|rate of change|variable"),
            ("Probabilitas dan statistika", r"\b(?:probabilit\w*|statistic\w*|random\w*|distribution|sample|population mean|mean|median|mode|variance|standard deviation|correlation|regression|likelihood|bayesian|hypothesis test|confidence interval|expectation|stochastic|normal distribution|binomial|poisson|anova|sampling|data analysis|quantile|percentile|p-value|chi-square|survival analysis|frequency distribution|margin of error)\b", r"probabil|statistic|sample|data|random|distribution|mean|median|variance|correlation|regression|chance|frequency|measure|estimate|population"),
            ("Logika dan fondasi matematika", r"\b(?:logic\w*|proof|theorem|axiom|lemma|conjecture|proposition|deduction|induction|inference|set theory|relation|mapping|predicate|quantifier|truth value|validity|consistency|paradox|computability|decidability|formal system|model theory|category theory|type theory|constructive|cardinal|ordinal|recursion|recurrence)\b", r"logic|mathemat|proof|theorem|axiom|set|proposition|inference|formal|valid|truth|deduction|induction|relation|function"),
            ("Matematika terapan dan komputasi", r"\b(?:numerical\w*|computational\w*|optimization|linear programming|game theory|operations research|simulation|mathematical modeling|applied mathematics|algorithm|graph theory|network flow|coding theory|cryptography|control theory|information theory|queueing|decision theory|risk analysis|econometrics|signal processing|differential equation|matrix method|finite element|finite difference|dynamic programming|linear algebra)\b", r"mathemat|numerical|equation|model|optimization|algorithm|computation|probabil|statistic|linear|matrix|system|decision|function|simulation"),
            ("Matematika diskret dan kombinatorika", r"\b(?:combinator\w*|graph theory|graph|tree|network|discrete|permutation|combination|enumeration|counting|partition|matching|coloring|planar|finite|lattice|boolean|binary|coding|algorithm|automata|formal language|complexity|recurrence|order theory|integer sequence|Eulerian|Hamiltonian|set system|design theory)\b", r"mathemat|graph|discrete|finite|combinator|permutation|count|set|network|algorithm|vertex|edge|sequence|partition"),
        ],
    },
    "humanities": {
        "id": "humanities", "prefix": "HUM", "en": "Humanities", "idn": "Humaniora",
        "topics": [
            ("Sejarah dan arkeologi", r"\b(?:histor\w*|archaeolog\w*|ancient|medieval|chronolog\w*|civilization|artifact|archive|dynast\w*|empire|revolution|monarch\w*|republic|inscription|manuscript|excavat\w*|relic|historiograph\w*|antiquit\w*|prehistory|paleograph\w*|epigraph\w*|numismat\w*|genealogy|colonialism|renaissance|historicism)\b", r"history|historical|past|ancient|archaeolog|artifact|civilization|record|archive|dynasty|empire|period|manuscript|excavation|historian|chronicle"),
            ("Bahasa dan linguistik", r"\b(?:linguistic\w*|language|grammar|syntax|morpholog\w*|semantics|phonolog\w*|dialect\w*|etymolog\w*|philolog\w*|translation|lexicon|lexicograph\w*|phonetic\w*|rhetoric|discourse|idiom\w*|word|vocabulary|literacy|bilingual\w*|multilingual\w*|accent|prosody|orthograph\w*|onomastic\w*|sociolinguistic\w*)\b", r"language|linguistic|word|speech|grammar|meaning|sound|dialect|translation|vocabulary|lexicon|writing|phonetic|morphology|syntax"),
            ("Sastra dan retorika", r"\b(?:literatur\w*|literary|poetry|poem|novel\w*|prose|verse|rhetoric|narrative|genre|motif|metaphor|allegor\w*|author|playwright|fiction|nonfiction|drama|epic|lyric|sonnet|tragedy|comedy|satire|fable|folklore|storytelling|narratolog\w*|literati|essay|biography|memoir|mytholog\w*)\b", r"literature|literary|writing|poem|poetry|novel|story|narrative|author|text|fiction|drama|verse|prose|rhetoric|genre"),
            ("Filsafat dan etika", r"\b(?:philosoph\w*|ethic\w*|moral\w*|virtue|epistemolog\w*|metaphysic\w*|ontology|aesthetics|aesthetic\w*|existential\w*|rational\w*|empiric\w*|logic|dialectic\w*|utilitarian\w*|deontolog\w*|stoic\w*|phenomenolog\w*|hermeneutic\w*|skeptic\w*|nihilism|idealism|materialism|determinism|free will|consciousness|philosopher)\b", r"philosoph|ethic|moral|virtue|belief|knowledge|reason|thought|principle|value|right|wrong|metaphysic|epistemolog|logic|human nature"),
            ("Agama dan mitologi", r"\b(?:religio\w*|theolog\w*|ritual\w*|doctrine|faith|deit\w*|myth\w*|scripture|sacred|worship|prayer|temple|church|mosque|monaster\w*|pilgrim\w*|prophe\w*|divin\w*|spiritual\w*|sect|clergy|canon|cosmolog\w*|creation myth|afterlife|pantheon|shaman\w*)\b", r"relig|theolog|god|deity|belief|faith|worship|sacred|ritual|myth|scripture|spiritual|church|temple|prayer|doctrine"),
            ("Kajian klasik dan budaya", r"\b(?:classical|classicist|greco|roman|hellen\w*|latin|greek|cultural stud\w*|culture|civilization|folklore|tradition|custom|heritage|symbol\w*|iconograph\w*|comparative literature|oral tradition|mythology|manuscript|inscription|antiquarian|renaissance|humanism|humanist|curation|museum|ethnograph\w*)\b", r"culture|cultural|classical|ancient|greek|roman|tradition|custom|heritage|symbol|history|literature|humanit|civilization|artifact|ritual"),
        ],
    },
    "arts": {
        "id": "arts", "prefix": "ART", "en": "Arts", "idn": "Seni",
        "topics": [
            ("Seni rupa dan sejarah seni", r"\b(?:art\b|artwork|artist\w*|artistic\w*|painting|painter|sculpt\w*|drawing|printmaking|color|composition|canvas|pigment|portrait|landscape painting|mural|ceramic\w*|textile art|craft\w*|gallery|exhibition|iconograph\w*|aesthetic\w*|visual art|watercolor|oil painting|woodcut|etching|collage|fresco|installation art|calligraphy)\b", r"\b(?:art\b|artist|painting|sculpture|drawing|visual|aesthetic|canvas|gallery|exhibition|image|design|craft|pigment|composition)\b"),
            ("Musik", r"\b(?:music\w*|melody|harmon\w*|rhythm|instrument\w*|orchestra|opera|musician|composer|song|sing\w*|symphon\w*|sonata|concerto|chord|tempo|timbre|pitch|notation|counterpoint|improvis\w*|musical|percussion|string instrument|wind instrument|choir|choral|libretto|refrain|lullaby|jazz|folk music|soprano|alto|tenor|bassoon|clarinet|cello|violin)\b", r"music|musical|sound|song|melody|instrument|orchestra|composer|performance|rhythm|pitch|tone|concert|opera|sing"),
            ("Teater dan tari", r"\b(?:theat\w*|theatrical|drama|stage|perform\w*|dance|ballet|choreograph\w*|actor|actress|playwright|costume|scenery|dramaturg\w*|tragedy|comedy|monologue|dialogue|pantomime|puppet\w*|theatre|playhouse|rehearsal|audience|opera|musical theatre|improvisational theatre|stagecraft|mime|ballroom|modern dance|folk dance)\b", r"theater|theatre|stage|perform|drama|actor|dance|ballet|audience|play|scenic|choreograph|costume|music"),
            ("Film dan fotografi", r"\b(?:film\w*|cinema\w*|photograph\w*|camera|image|animation|cinematograph\w*|screenplay|script|documentary|feature film|motion picture|movie|lens|exposure|shutter|aperture|filmography|montage|editing|cinematographer|director|studio|soundtrack|frame|close-up|portrait photography|darkroom|negative|projection)\b", r"film|cinema|photograph|camera|image|motion picture|movie|screen|cinematograph|visual|animation|frame|lens|director|editing"),
            ("Desain dan arsitektur", r"\b(?:design\w*|architect\w*|architecture|graphic design|typograph\w*|typeface|interior design|landscape architecture|urban design|fashion design|industrial design|product design|blueprint|plan|proportion|ornament|facade|style|decorative|craft|furniture|layout|pattern|motif|aesthetic|draftsmanship|modeling|illustration|lettering)\b", r"design|architect|building|visual|art|structure|plan|form|style|ornament|drawing|decorative|space|interior|construction"),
            ("Kerajinan dan praktik artistik", r"\b(?:craft\w*|handicraft|potter\w*|weav\w*|embroid\w*|jewelry|jeweller\w*|metalwork|woodwork|glasswork|mosaic|textile|fabric|sew\w*|stitch\w*|carving|engraving|papermaking|bookbinding|basketry|enamel\w*|ceramics|leatherwork|calligraphy|artisan|artistry|ornament\w*|decorative art|needlework)\b", r"craft|handmade|art|artist|material|design|fabric|textile|wood|metal|glass|pottery|ornament|decoration|workmanship"),
        ],
    },
    "social_sciences": {
        "id": "social_sciences", "prefix": "SOC", "en": "Social Sciences", "idn": "Ilmu Sosial",
        "topics": [
            ("Psikologi dan ilmu kognitif", r"\b(?:psycholog\w*|cognit\w*|behavior\w*|mental|emotion\w*|personality|perception|memory|motivation|intelligence|learning|therapy|psychoanalysis|developmental psychology|social psychology|neurosis|attitude|consciousness|habit|stress|trauma|well-being|cognitive science|decision making|attention|reasoning|bias|self-esteem)\b", r"psycholog|mental|behavior|cognition|emotion|personality|perception|memory|mind|individual|human|social|learning|thought|motivation"),
            ("Sosiologi dan antropologi", r"\b(?:sociolog\w*|anthropolog\w*|societ\w*|social|culture|norm\w*|institution\w*|stratification|demograph\w*|population|community|group|family|kinship|ethnic\w*|gender|class structure|ethnograph\w*|ethnolog\w*|tribe|custom|socialization|urbanization|inequality|caste|migration|identity|collective|cultural)\b", r"social|society|community|group|culture|population|human|family|institution|relationship|behavior|custom|ethnic|demographic|class|status|organization"),
            ("Ekonomi dan bisnis", r"\b(?:econom\w*|market\w*|price|monetar\w*|fiscal|capital|labor|wage|trade|industry|business|consumption|production|inflation|recession|macroeconom\w*|microeconom\w*|finance|banking|entrepreneur\w*|commerce|supply|demand|commodity|taxation|tariff|unemployment|productivity|investment|revenue|profit|budget|accounting)\b", r"economic|economy|market|price|money|trade|business|industry|finance|labor|production|consumption|capital|cost|goods|service|income|employment|investment"),
            ("Ilmu politik dan hukum", r"\b(?:politic\w*|government|statecraft|law|legal|polic\w*|election|democra\w*|parliament|legislature|judiciar\w*|constitution|regulation|diplomac\w*|sovereignt\w*|rights|treaty|campaign|ideology|public administration|bureaucrac\w*|legislation|citizenship|jurisprudence|court|justice|prosecution|governance|political science|foreign policy|civic)\b", r"politic|government|law|legal|state|court|public|citizen|constitution|election|policy|authority|rights|justice|administration|nation|regulation"),
            ("Geografi sosial dan perkotaan", r"\b(?:geograph\w*|urban|rural|migration|spatial|region|place|population|development|city|suburb|settlement|neighborhood|territor\w*|land use|demographic|regional planning|human geography|urbanization|metropolitan|municipal|border|frontier|locality|housing|transportation|geopolitic\w*)\b", r"geograph|urban|rural|region|place|population|city|settlement|human|land|spatial|territory|migration|community|environment|area"),
            ("Pendidikan dan pembelajaran", r"\b(?:education\w*|pedagog\w*|school|curriculum|teach\w*|learn\w*|classroom|student|teacher|instruction|didactic\w*|literacy|academic|tuition|degree|scholarship|assessment|examination|syllabus|educator|schooling|university|college|pedagogy|training|lesson|pedagogical|educational psychology)\b", r"education|school|teach|learn|student|teacher|instruction|curriculum|classroom|academic|study|knowledge|training|literacy|pedagog"),
            ("Media dan komunikasi", r"\b(?:communicat\w*|media|journal\w*|broadcast\w*|mass communication|public relations|advertis\w*|propaganda|press|newspaper|publication|radio|television|social media|interpersonal|rhetoric|discourse|information|messaging|telecommunication|reporting|editorial|news|audience|public opinion|communication theory)\b", r"communication|media|information|message|news|journal|press|public|audience|broadcast|speech|social|report|publication|advertis"),
        ],
    },
}

SUBJECTS["humanities"]["topics"].append((
    "Kajian budaya dan kemanusiaan",
    r"\b(?:humanit\w*|human\w*|culture|cultural|tradition|custom|heritage|language|literacy|knowledge|wisdom|learning|thought|idea|concept|belief|value|symbol|meaning|text|writing|script|document|record|archive|chronicle|story|narrative|civilization|ethical|moral|historical|interpretation|education|memory|consciousness|reason|art|literature|philosophy|religion|ritual|myth|identity|expression|communication|intellectual|social memory|oral history|cultural heritage)\b",
    r"human|humanities|culture|cultural|tradition|custom|heritage|language|literature|philosoph|relig|art|histor|civilization|ethical|moral|belief|knowledge|learning|interpret|meaning|text|writing|symbol|myth|ritual|identity|intellectual|social memory"
))

LEXFILES = {
    "technology": {"noun.artifact","noun.communication","noun.cognition","noun.object","noun.act","noun.attribute","noun.quantity","verb.change","verb.creation","verb.communication","verb.contact","verb.competition"},
    "engineering": {"noun.artifact","noun.substance","noun.shape","noun.quantity","noun.act","noun.object","noun.event","noun.attribute","verb.change","verb.contact","verb.motion","verb.creation","verb.stative"},
    "mathematics": {"noun.quantity","noun.cognition","noun.relation","noun.attribute","noun.object","noun.act","noun.state","verb.stative","verb.change"},
    "humanities": {"noun.cognition","noun.communication","noun.group","noun.person","noun.act","noun.attribute","noun.state","noun.event","noun.time","noun.feeling","verb.communication","verb.cognition"},
    "arts": {"noun.artifact","noun.communication","noun.act","noun.person","noun.group","noun.event","noun.attribute","noun.shape","verb.creation","verb.communication","verb.motion"},
    "social_sciences": {"noun.person","noun.group","noun.cognition","noun.communication","noun.act","noun.state","noun.attribute","noun.location","noun.event","noun.quantity","noun.feeling","verb.social","verb.communication","verb.cognition"},
}


SUBJECTS["technology"]["topics"].append((
    "Teknologi umum dan sistem teknis",
    r"\b(?:technolog\w*|technical|technique|machine\w*|device\w*|instrument\w*|equipment|apparatus|system\w*|information|computer\w*|digital|electronic\w*|engineering|control\w*|power|tool\w*|program\w*|data|communication|network\w*|automation|sensor|signal\w*|interface|process\w*|model\w*|operation\w*|component|transmission|connection|storage|memory|application|platform)\b",
    r"technolog|technical|computer|device|machine|equipment|electronic|digital|information|system|instrument|tool|program|hardware|software|network|communication|operation|signal|automation|data|engineering|process|control|power"
))
SUBJECTS["mathematics"]["topics"].append((
    "Kuantitas, ukuran, dan operasi matematika",
    r"\b(?:quantit\w*|magnitude|value|measure\w*|number\w*|count\w*|order|series|sum|difference|product|function|operation|formula|expression|relation|rate|proportion|variable|multiple|factor|term|ratio|scale|set|equivalent|equal|constant|degree|power|root|square|cube|calculation|computation|numeric\w*|mathemat\w*|average|mean|total|length|area|volume|dimension|size|weight|distance|interval|range|amount|quantity|percentage|fraction)\b",
    r"mathemat|number|quantity|value|measure|operation|function|equation|ratio|formula|calculation|numeric|count|set|average|mean|sum|product|variable|proportion|magnitude|dimension|integer|statistic|probabil"
))

TARGET = 3000
# Planned subtopic ceilings; any shortage is redistributed to other subtopics in the same category.
PLANNED = {
    "technology": [400, 350, 350, 400, 250, 300, 350, 600],
    "engineering": [500, 500, 450, 350, 350, 350, 500],
    "mathematics": [400, 350, 400, 450, 250, 350, 350, 450],
    "humanities": [500, 500, 500, 400, 350, 350, 400],
    "arts": [650, 500, 400, 400, 600, 450],
    "social_sciences": [500, 450, 500, 500, 350, 350, 350],
}
REJECT = re.compile(r"trade name|trademark|annual award|fictional character|United States Air Force|commercial organization|named after|proper noun", re.I)
SENSITIVE_REJECT = re.compile(
    r"\b(?:racial slur|ethnic slur|racist epithet|derogatory term|offensive term|"
    r"homophobic slur|sexist slur|obscene term|vulgar term|blackface)\b", re.I
)
CATEGORY_REJECT = {
    "technology": re.compile(r"\b(?:playing card|card game|bridge game|musical instrument|pharmacolog\w*|surgical procedure)\b", re.I),
    "engineering": re.compile(r"\b(?:linguistic\w*|discourse|playing card|card game|bridge game|tranquilli[sz]er|skin irritation|animal butcher\w*)\b", re.I),
    "mathematics": re.compile(r"\b(?:malnourish\w*|hypoadrenalism|vasovasostomy|detoxification|unhealthiness|musical chairs|aircraft maneuver|playing card|card game|building at the factory)\b", re.I),
    "humanities": re.compile(r"\b(?:paleobiolog\w*|paleoecolog\w*|palaeoecolog\w*|sociobiolog\w*|mammal\w*|ecology of|branch of ecology|biological determinants)\b", re.I),
    "arts": re.compile(r"\b(?:pharmacolog\w*|drug\w*|endarterectomy|artillery|serviceman|servicem(an|en)|retroflexion|articulatory gesture|medical procedure|surgical removal)\b", re.I),
    "social_sciences": re.compile(r"\b(?:male animal|animal that defines|animal behavior|animals? (?:including|with regard)|biological determinants of (?:animal|social) behavior)\b", re.I),
}
LEMMAPAT = re.compile(r"^[a-z][a-z -]*$")
POS_NAME = {"n": "noun", "v": "verb", "a": "adjective", "s": "adjective"}


def clean_word(word: str, gloss: str, parent: str | None = None) -> bool:
    if any(char.isupper() for char in word):
        return False
    if not LEMMAPAT.fullmatch(word) or len(word) < 4 or word.count(" ") > 3:
        return False
    if REJECT.search(word) or REJECT.search(gloss) or SENSITIVE_REJECT.search(word) or SENSITIVE_REJECT.search(gloss):
        return False
    if parent and CATEGORY_REJECT[parent].search(gloss):
        return False
    return True


def load_excluded() -> set[str]:
    excluded = read_seed_words()
    if SCIENCE_JSON.exists():
        for row in json.loads(SCIENCE_JSON.read_text(encoding="utf-8")):
            excluded.add(norm(row.get("word", "")))
    return excluded


def load_cefr() -> dict[tuple[str, str], tuple[str, str]]:
    result: dict[tuple[str, str], tuple[str, str]] = {}
    for path in [
        ROOT / "sources/cefr/cefrj-vocabulary-profile-1.5.csv",
        ROOT / "sources/cefr/octanove-vocabulary-profile-c1c2-1.0.csv",
    ]:
        with path.open(encoding="utf-8-sig", newline="") as source:
            for row in csv.DictReader(source):
                key = (norm(row.get("headword", "")), row.get("pos", "").casefold())
                result.setdefault(key, (row.get("CEFR", ""), path.name))
    return result


def candidate_score(row: dict) -> tuple:
    word = row["word"]
    return (
        row["match_rank"],
        row["direct"],
        row["pos"] == "n",
        " " not in word,
        len(word) <= 14,
        len(word),
        word,
    )


def main() -> None:
    excluded = load_excluded()
    entries, synsets = parse_oewn()
    words_by_synset: dict[str, list[tuple[str, str]]] = defaultdict(list)
    for word, pos, sense_ids in entries:
        for sid in sense_ids:
            words_by_synset[sid].append((word, pos))

    patterns = {
        parent: [(name, re.compile(root, re.I), re.compile(guard, re.I)) for name, root, guard in cfg["topics"]]
        for parent, cfg in SUBJECTS.items()
    }
    pools: dict[str, dict[str, dict[str, dict]]] = {
        parent: {name: {} for name, _, _ in patterns[parent]} for parent in SUBJECTS
    }
    anchors: dict[str, list[dict]] = defaultdict(list)
    best_topic_by_parent = {parent: {} for parent in SUBJECTS}

    def add(parent: str, topic: str, word: str, pos: str, sid: str, gloss: str, lexfile: str, anchor: str, match_mode: str) -> None:
        key = norm(word)
        if key in excluded or not clean_word(word, gloss, parent):
            return
        rank = {"lemma_match": 3, "synset_synonym": 2, "definition_match": 1}[match_mode]
        row = {"word": word, "pos": pos, "synset": sid, "gloss": gloss, "lexfile": lexfile,
               "anchor": anchor, "direct": match_mode == "lemma_match", "match_rank": rank,
               "match_mode": match_mode}
        old_topic = best_topic_by_parent[parent].get(key)
        if old_topic is not None:
            old = pools[parent][old_topic][key]
            if candidate_score(row) <= candidate_score(old):
                return
            pools[parent][old_topic].pop(key, None)
        pools[parent][topic][key] = row
        best_topic_by_parent[parent][key] = topic

    for word, pos, sense_ids in entries:
        if not clean_word(word, ""):
            continue
        for sid in sense_ids:
            gloss, lexfile = synsets.get(sid, ("", ""))
            if not gloss:
                continue
            for parent in SUBJECTS:
                for topic, root, guard in patterns[parent]:
                    if guard.search(gloss) and root.search(word):
                        add(parent, topic, word, pos, sid, gloss, lexfile, word, "lemma_match")
                        anchors[parent].append({"topic": topic, "word": word, "pos": pos, "sid": sid, "gloss": gloss, "lexfile": lexfile})
                    elif guard.search(gloss) and lexfile in LEXFILES[parent] and root.search(gloss):
                        # Retain broad context-only matches to reach the requested
                        # candidate volume, but rank them below lemma/synset matches.
                        add(parent, topic, word, pos, sid, gloss, lexfile, word, "definition_match")
                        break

    # Expand only within a candidate's own WordNet synset: related lemmas inherit a
    # subject tag only when the source sense definition passes that subtopic guard.
    for parent, records in anchors.items():
        for anchor in records:
            guard = next(g for n, _, g in patterns[parent] if n == anchor["topic"])
            if not guard.search(anchor["gloss"]):
                continue
            for word, pos in words_by_synset.get(anchor["sid"], []):
                add(parent, anchor["topic"], word, pos, anchor["sid"], anchor["gloss"], anchor["lexfile"], anchor["word"], "synset_synonym")

    capacities = {p: sum(len(bucket) for bucket in pools[p].values()) for p in SUBJECTS}
    print("CAPACITIES", json.dumps(capacities, ensure_ascii=False))
    print("SUBTOPIC_CAPACITIES", json.dumps({p:{name:len(bucket) for name,bucket in pools[p].items()} for p in SUBJECTS}, ensure_ascii=False))
    if "--report-only" in sys.argv:
        return

    used = set(excluded)
    selected: dict[str, list[tuple[str, dict, str]]] = {}
    pending = set(SUBJECTS)
    while pending:
        available = {
            parent: sum(1 for bucket in pools[parent].values() for key in bucket if key not in used)
            for parent in pending
        }
        parent = min(pending, key=lambda p: available[p])
        if available[parent] < TARGET:
            raise RuntimeError(f"{SUBJECTS[parent]['en']} hanya memiliki {available[parent]} lema unik setelah deduplikasi; perlu {TARGET}.")
        quotas = {}
        for (topic, _, _), target in zip(patterns[parent], PLANNED[parent]):
            quotas[topic] = min(target, sum(1 for key in pools[parent][topic] if key not in used))
        deficit = TARGET - sum(quotas.values())
        while deficit:
            options = [
                (sum(1 for key in pools[parent][topic] if key not in used) - quotas[topic], topic)
                for topic in quotas
            ]
            spare, topic = max(options)
            if spare <= 0:
                raise RuntimeError(f"Subtopik {SUBJECTS[parent]['en']} tidak punya cukup lema unik; deficit={deficit}.")
            add_count = min(deficit, spare)
            quotas[topic] += add_count
            deficit -= add_count
        rows = []
        for topic in quotas:
            candidates = [(key, row) for key, row in pools[parent][topic].items() if key not in used]
            candidates.sort(key=lambda item: candidate_score(item[1]), reverse=True)
            for key, row in candidates[:quotas[topic]]:
                used.add(key)
                rows.append((key, row, topic))
        if len(rows) != TARGET:
            raise RuntimeError(f"{SUBJECTS[parent]['en']} menghasilkan {len(rows)} lema, bukan {TARGET}.")
        selected[parent] = rows
        pending.remove(parent)
        print("SELECTED", SUBJECTS[parent]["en"], len(rows), "remaining", json.dumps({k:v for k,v in available.items() if k!=parent}, ensure_ascii=False))

    cefr = load_cefr()
    OUT.mkdir(parents=True, exist_ok=True)
    manifest = {
        "generated_from": "Open English WordNet 2025",
        "generated_on": "2026-11-30",
        "target_per_category": TARGET,
        "seed_words_excluded": len(read_seed_words()),
        "science_draft_words_excluded": len(json.loads(SCIENCE_JSON.read_text(encoding="utf-8"))) if SCIENCE_JSON.exists() else 0,
        "total_new_words": sum(len(v) for v in selected.values()),
        "unique_across_new_categories": len({key for rows in selected.values() for key, _, _ in rows}),
        "translation": "pending; Indonesian meaning is intentionally blank until translated and reviewed",
        "status": "review-only candidate drafts; not integrated into the app seed",
        "source_license": "CC BY 4.0; retain attribution and upstream license notices",
        "categories": {},
    }
    for parent, rows in selected.items():
        cfg = SUBJECTS[parent]
        output = []
        for i, (key, row, topic) in enumerate(rows, start=1):
            pos = POS_NAME.get(row["pos"], row["pos"])
            known = cefr.get((norm(row["word"]), pos))
            if known:
                level, method = known[0], f"source:{known[1]} exact word+POS"
            else:
                level = "C2" if len(row["word"]) >= 15 or " " in row["word"] else "C1"
                method = "estimate: specialized field vocabulary; editorial review required"
            sid = f"oewn-{row['synset']}"
            output.append({
                "id": f"{cfg['prefix']}-{i:04d}",
                "word": row["word"],
                "meaning_id": "",
                "part_of_speech": pos,
                "category_id": cfg["id"],
                "category_en": cfg["en"],
                "category_idn": cfg["idn"],
                "category_tags": json.dumps([topic], ensure_ascii=False),
                "subtopic": topic,
                "definition_en": row["gloss"],
                "usage_en": "",
                "example_en": "",
                "example_id": "",
                "cefr": level,
                "cefr_method": method,
                "source": f"Open English WordNet 2025, {sid}; CC BY 4.0. Subject assignment is an automated candidate; editorial review required.",
                "source_status": "subject_candidate_translation_pending",
                "candidate_confidence": "lemma/synset signal; still unverified" if row["match_rank"] >= 2 else "definition-context candidate; manual verification required",
                "candidate_match": row["match_mode"],
                "source_synset_id": sid,
                "source_lexfile": row["lexfile"],
                "source_anchor": row["anchor"],
                "translation_method": "pending; do not import until Indonesian meaning and subject sense are reviewed",
            })
        folder = OUT / parent
        folder.mkdir(parents=True, exist_ok=True)
        json_path = folder / f"{parent}-3000-draft.json"
        csv_path = folder / f"{parent}-3000-draft.csv"
        json_path.write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        with csv_path.open("w", encoding="utf-8-sig", newline="") as dest:
            writer = csv.DictWriter(dest, fieldnames=list(output[0]))
            writer.writeheader()
            writer.writerows(output)
        counts = {topic: sum(x["subtopic"] == topic for x in output) for topic, _, _ in patterns[parent]}
        match_counts = {mode: sum(x["candidate_match"] == mode for x in output)
                        for mode in ("lemma_match", "synset_synonym", "definition_match")}
        manifest["categories"][parent] = {
            "category_en": cfg["en"], "category_idn": cfg["idn"], "count": len(output),
            "unique_words": len({norm(x["word"]) for x in output}),
            "subtopics": counts, "candidate_match_counts": match_counts,
            "json": str(json_path.relative_to(ROOT)), "csv": str(csv_path.relative_to(ROOT)),
            "meaning_translated": sum(bool(x["meaning_id"]) for x in output),
            "examples_filled": sum(bool(x["example_en"]) for x in output),
        }
    (OUT / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("MANIFEST", json.dumps(manifest, ensure_ascii=False))
    

if __name__ == "__main__":
    main()
