/* The same visual-source and reading-row contract used by the story form. */
const assert = require('node:assert/strict');
global.window = global;
require('../shared/web-hangul-ime.js');
require('../shared/web-ime-core.js');
const core = global.TangliengimImeCore;
const field = require('../desktop/website_editor_ui/story-tli-field.js');
const source='[卵능5] 릐2호 [𡚸뽀3]';
const parsed=field.sourcePresentation(source,core);
assert.equal(parsed.text,'卵 릐호 𡚸');
assert.equal(field.serializeSource(parsed.text,parsed.annotations),source);
const shown=field.readingPresentation(parsed.text,parsed.annotations);
assert.equal(shown.value,'능ˉ 릐ˋ호 뽀');
const edited=field.changedReading(shown,shown.value.replace('능ˉ','능ˊ'));
assert.equal(edited.span.base,'卵');
assert.equal(edited.reading,'능ˊ');
assert.equal(field.changedReading(shown,'replace the entire row'),null);
assert.equal(field.sourcePresentation('[^1] 릐호',core).text,'[^1] 릐호');
assert.deepEqual(field.applyToneToReading('능ˉ',1,'2',core),{value:'능ˋ',caret:2});
assert.deepEqual(field.applyToneToReading('능ˉ',2,'3',core),{value:'능',caret:1});
assert.deepEqual(field.applyToneToReading('릐 호',3,'4',core),{value:'릐 호ˊ',caret:4});
// Whether an applied word already has a dictionary entry (the Story Editor's "Add to dictionary" prompt).
const words=[
  {hanri:'過身',reading:'궤2신1',entryType:'lexical',active:true},
  {hanri:'過身',reading:'궤2신5',entryType:'lexical',active:true,autoSandhi:true,citationReading:'궤2신1'},
  {hanri:'𡚸',reading:'뽀3',entryType:'lexical',active:true},
  {hanri:'舊詞',reading:'구5수1',entryType:'lexical',active:false},
  {hanri:'舊詞',reading:'구5수2',entryType:'lexical',defunct:true},
  {hanri:'改身',reading:'궤2신4',entryType:'lexical',active:true},
];
assert.equal(field.dictionaryHasReading(words,'過身','궤2신1'),true,'citation reading');
assert.equal(field.dictionaryHasReading(words,'過身','궤2신5'),true,'listed sandhi form');
assert.equal(field.dictionaryHasReading(words,'過身','궤ˋ신ˉ'),true,'tone marks against digits');
assert.equal(field.dictionaryHasReading(words,'𡚸','뽀'),true,'plain tone 3 without a digit');
assert.equal(field.dictionaryHasReading(words,'𡚸','뽀ˋ'),false,'a different tone');
assert.equal(field.dictionaryHasReading(words,'舊詞','구ˉ수ˆ'),false,'an inactive entry is ignored');
assert.equal(field.dictionaryHasReading(words,'舊詞','구ˉ수ˋ'),false,'a defunct entry is ignored');
assert.equal(field.dictionaryHasReading(words,'過身','궤ˋ신ˊ'),false,'another headword with this reading does not count');
assert.equal(field.dictionaryHasReading(words,'릐호','릐ˋ호','hangul'),true,'a Hangul-only word is never offered');
// A word's listed sandhi form is not one of its citation readings.
assert.equal(field.dictionaryHasReading(words,'過身','궤2신5','hanri','citation'),false,'a sandhi form is not a citation reading');
assert.equal(field.dictionaryHasReading(words,'過身','궤ˋ신ˆ','hanri','citation'),true,'the citation reading');
assert.equal(field.dictionaryHasReading(words,'過身','궤ˋ신ˉ','hanri','sandhi'),true,'the listed sandhi form, heard before another word');
assert.equal(field.dictionaryHasReading(words,'過身','궤ˋ신ˆ','hanri','sandhi'),false,'a citation reading is not a sandhi form');
assert.deepEqual(field.dictionaryReadings(words,'過身'),['궤2신1']);
// Sandhi position follows the site renderer: a directly following syllable, Hanri or hyphen.
assert.equal(field.inSandhiPosition('過身人',2),true);
assert.equal(field.inSandhiPosition('過身릐',2),true);
assert.equal(field.inSandhiPosition('過身-릐',2),true);
assert.equal(field.inSandhiPosition('過身 릐',2),false);
assert.equal(field.inSandhiPosition('過身,',2),false);
assert.equal(field.inSandhiPosition('親愛’에',2),false);
assert.equal(field.inSandhiPosition('過身',2),false);
// Reading the last syllable's sandhi backwards agrees with shared/tli-sandhi.json.
const spec=require('../shared/tli-sandhi.json').sandhiToCitation;
for(const [kind,unit] of [['open','신'],['checked','식']]) for(const [sandhi,citation] of Object.entries(spec[kind])) {
  const mark=sandhi==='3'?'':sandhi;
  assert.equal(field.citationReadingFromStory('궤2'+unit+mark,core).reading,'궤2'+unit+(citation==='3'?'':citation),`${kind} sandhi ${sandhi}`);
}
assert.deepEqual(field.citationReadingFromStory('궤ˋ신ˉ',core),{reading:'궤2신1',changed:true,ambiguous:false});
assert.deepEqual(field.citationReadingFromStory('궤ˋ신',core),{reading:'궤2신5',changed:true,ambiguous:true});
assert.equal(field.citationReadingFromStory('궤ˋ신ˊ',core).changed,false,'open tone 4 is never a sandhi tone');
// The Story and Song Editors share these helpers (desktop/website_editor_ui/dictionary-word-prompt.js).
const prompt=require('../desktop/website_editor_ui/dictionary-word-prompt.js');
assert.equal(field.citationReadingFromStory,prompt.citationReadingFromContext);
assert.equal(field.dictionaryHasReading,prompt.dictionaryHasReading);
assert.deepEqual(prompt.citationReadingFromContext('폑ˆ',core),{reading:'폑',changed:true,ambiguous:false},'checked final: sandhi 1 is citation 3');
assert.deepEqual(prompt.sandhiToCitationTone('식','1',core),{tone:'3',ambiguous:false});
console.log('OK: story TLI fields round-trip source and edit readings without showing markup.');
