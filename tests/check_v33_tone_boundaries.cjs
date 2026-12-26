const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const context = { window: {} };
for (const file of ['web-ime-core.js', 'web-phonetic-output.js']) {
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../shared', file), 'utf8'), context);
}
const core = context.window.TangliengimImeCore;
const phonetic = context.window.TangliengimPhoneticOutput;
const entries = [
  { hanri: '가가’가', reading: '가1가1가1' },
  { hanri: '仔', reading: '아2' },
  { hanri: '个', reading: '에4' },
  { hanri: '甲', reading: '가1' },
  { hanri: '’ᄅᆤ', reading: '’ᄅᆤ2' },
  { hanri: '’뽀', reading: '’뽀4' },
  { hanri: '’나', reading: '’나5' }, // Explicit dictionary overrides follow desktop rules.
];
const apostropheEntries = [
  { hanri: '轉’래', reading: '등2’래' },
  { hanri: '有影’뽀', reading: '우1얄2’뽀4' },
];
const findHanriEntry = (text, index) => entries.find(e => e.hanri === text[index])
  || apostropheEntries.find(e => text.startsWith(e.hanri, index)) || null;
const findHangulOverrideAt = (text, index) => {
  const entry = entries.find(e => e.hanri.includes('’') && text.startsWith(e.hanri, index));
  return entry ? { entry, end: index + entry.hanri.length } : null;
};
const rawAudio = key => {
  const tone = key.at(-1), unit = key.slice(0, -1);
  return { segments: [{ unit, tone, file: unit + tone + '.wav' }] };
};
const renderer = phonetic.createRenderer({ imeCore: core, findHanriEntry,
  findHangulOverride: () => null, findHangulOverrideAt });
const planner = mode => phonetic.createAudioPlanner({ imeCore: core, findHanriEntry,
  findHangulOverrideAt, findRawHangulAudio: rawAudio, getSandhiMode: () => mode });
const tones = (text, mode = 'taipei') => Array.from(planner(mode).plan(text).segments, s => s.tone);
const rendered = text => renderer.render(text).normalize('NFC');
for (const [text, unit] of [['[田蛤仔찬갑1아2]', '바'], ['갑1仔', '바'], ['갑1아2', '바'],
  ['[菝仔받아2]', '따'], ['칟1仔', '따'], ['칟1아2', '따'],
  ['갑1 仔', '아'], ['갑1,仔', '아'], ['[蛤啞갑1아2]', '아'], ['탕5仔', 'ᅌᅡ']]) {
  assert.equal(planner('taipei').plan(text).segments.at(-1).unit, unit, text);
}
for (const [text, expected] of [
  ['갑1’에', '갑1베3'], ["갑1'에", '갑1베3'], ['짇1’에', '짇1떼3'],
  ['함5’에', '함5메3'], ['가1’에', '가1에3'], ['갑1 ’에', '갑1에3'],
  ['갑1个', '갑1베4'], ['탕5’에', '탕5에3'], ['탕5个', '탕5ᅌᅦ4'], ['갑1에4', '갑1베4'], ['갑1에5', '갑1에5'],
  ['[兩个능에4]', '능3ᅌᅦ4'], ['[兩个人능에랑4]', '능3ᅌᅦ3랑4'],
  ['[三个살5에4]', '살5에4'], ['살5仔', '살5아2'], ['살5’에', '살5에3'], ['[一個짇고]', '짇3고3'],
  // Only 仔, 个 and ’에 take over the final.
  ['[捷運졛운5]', '졛3운5'], ['짇1이5', '짇1이5'], ['짇1에5', '짇1에5'], ['짇1에4', '짇1떼4'],
]) {
  for (const mode of ['taipei', 'singapore']) {
    const audio = planner(mode).plan(text);
    assert.equal(audio.segments.map(s => s.unit + s.tone).join(''), expected, text);
  }
}
// 읗ˆ plays as 으ˋ before a directly connected syllable. Tone 3 and a final -읗 keep their ㅎ.
for (const [text, taipei, singapore = taipei] of [
  ['둏3', '둏3'], ['둏3뻬5', '둏3뻬5'], ['[著迷둏뻬4]', '둏3뻬4'], ['뻬5둏3', '뻬5둏3'],
  ['둏3 뻬5', '둏3뻬5'], ['둏3,뻬5', '둏3뻬5'], ['둏3’뽀', '둏3뽀4'], ['둏3’에', '둏3에3'], ['둏3个', '둏3에4'], ['둏3에4', '둏3에4'], ['둏1个', '됴2에4'], ['둏3-', '둏3'],
  ['둏1-', '됴2'], ['둏1-뻬5', '됴2뻬5'], ['갛1가1', '가1s가1'], ['둏1둏3', '됴2둏3'], ['가1둏1', '가1둏1'],
  ['읗3', '읗3'], ['읗3가1', '읗3가1'], ['읗1가1', '가1'], ['가1읗3', '가1읗3'],
  ['뀋3뉴4', '뀋3뉴4'], ['뀋1뉴4', '뀋1뉴4'], ['갛1仔', '가2아2'], ['둏3아2', '둏3아2'], ['앓1仔', '앓1아2'], ['않1네1', '않1네1'],
  // Grammar words play a short, flat tone 1; ordinary words with the same syllable don't.
  ['돟1위5', '도1s위5'], ['돟1뎽2', '도2뎽2'], ['싷1밓1', '시1s밓1'], ['갛1이1', '가1s이1'], ['갛1이3', '가2이3'], ['갛1쟣3', '가2쟣3'],
  ['시3쟣1호2', '시3쟈1s호2'], ['시2쟣1가2', '시2쟈2가2'],
  // The silent ㅎ still counts as checked for Singapore's tone 1.
  ['[甲가1]둏3가1', '가1둏3가1'],
]) {
  const recorded = key => (key.startsWith('꿰') ? null : rawAudio(key));
  for (const [mode, expected] of [['taipei', taipei], ['singapore', singapore]]) {
    const audio = phonetic.createAudioPlanner({ imeCore: core, findHanriEntry, findHangulOverrideAt,
      findRawHangulAudio: recorded, getSandhiMode: () => mode }).plan(text);
    assert.equal(audio.segments.map(s => s.unit + s.tone).join(''), expected, `${text} ${mode}`);
    assert.ok(audio.segments.every(s => s.file === `/${s.unit}${s.tone}.wav`), text);
    assert.equal(audio.missing.length, 0, text);
  }
}
// Dictionary entries written with their own apostrophe stay whole.
assert.deepEqual(tones('轉’래'), ['2', '3']);
assert.deepEqual(tones('轉’래가2'), ['2', '3', '3']);
assert.deepEqual(tones('轉’래 가2'), ['2', '3', '2']);
assert.deepEqual(tones('有影’뽀'), ['1', '2', '4']);
assert.ok(!planner('taipei').plan('轉’래').missing.length, 'apostrophe entry has audio');
assert.equal(rendered('轉’래'), 'tǹg’lai'.normalize('NFC'));
assert.equal(rendered('轉’래 가2'), 'tǹg’lai kà'.normalize('NFC'));
assert.equal(rendered('有影’뽀'), 'û-yà̰’bó'.normalize('NFC'));
for (const mark of ['-', '—', '…']) {
  assert.equal(rendered('甲' + mark), ('kā' + mark).normalize('NFC'), mark);
  assert.deepEqual(tones('甲' + mark), ['5'], mark);
  assert.equal(rendered('[甲가]' + mark), 'kà' + mark, 'untoned annotation ' + mark);
  assert.deepEqual(tones('[甲가]' + mark), ['2'], 'untoned annotation ' + mark);
}
for (const mark of ['——', '……', '———', '………']) {
  assert.equal(rendered('甲' + mark), 'kâ' + mark, mark);
  assert.deepEqual(tones('甲' + mark), ['1'], mark);
}
for (const apostrophe of ["'", '’']) {
  const text = '가1' + apostrophe + '가2가4';
  assert.equal(rendered(text), 'kâ’ka-ka');
  assert.deepEqual(tones(text), ['1', '3', '3']);
  assert.deepEqual(tones(text, 'singapore'), ['1', '3', '3']);
}
for (const boundary of [' ', ',', '，', '.', '/', '(', '‘', '—', '——', '…', '……']) {
  const text = '가1’가2' + boundary + '가2';
  assert.deepEqual(tones(text), ['1', '3', '2'], boundary);
  assert.equal(rendered(text), 'kâ’ka' + boundary + 'kà', boundary);
}
for (const [unit, tone] of [['ᄅᆤ', '2'], ['뽀', '4'], ['나', '5']]) {
  assert.deepEqual(tones('가1’' + unit + '가2'), ['1', tone, '3']);
  assert.equal(rendered('가1’' + unit + '가2'),
    ('kâ’' + phonetic.applyTone(phonetic.romanizeUnit(unit), tone) + '-ka').normalize('NFC'));
}
for (const mark of ['—', '——']) {
  const segments = planner('taipei').plan('가1' + mark + '가2').segments;
  assert.deepEqual(Array.from(segments, s => [!!s.trimStart, !!s.trimEnd]), [[false, false], [false, false]]);
}
for (const mark of ['…', '……']) {
  const segments = planner('taipei').plan('가1' + mark + '가2').segments;
  assert.deepEqual(Array.from(segments, s => [!!s.trimStart, !!s.trimEnd]), [[false, true], [true, false]]);
}
assert.deepEqual(Array.from(renderer.resolvedHangulToneSpans('가1’가2,가2'), s => s.reading), ['가1', '가3', '가2']);
assert.deepEqual(Array.from(renderer.resolvedHangulToneSpans('가1’뽀가2'), s => s.reading), ['가1', '뽀4', '가3']);
assert.deepEqual(tones('가가’가'), ['3', '3', '3']);
assert.equal(rendered('가가’가'), 'ka-ka’ka');
assert.deepEqual(tones('가1‘가2'), ['1', '2']);
assert.equal(rendered('가1‘가2'), 'kâ‘kà');
assert.deepEqual(tones('가1‘뽀'), ['1', '3']);
assert.deepEqual(tones('가1’가2’가4'), ['1', '3', '3']);
console.log('PASS: v3.3 browser punctuation, neutral domains, exceptions and opening quotes.');
