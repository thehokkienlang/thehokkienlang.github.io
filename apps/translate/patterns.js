// Puts an English sentence into Hokkien order before its words are translated.
//
// Haru reviewed the patterns and their examples (docs/translator-spacing-review.md). Each function
// below works on one clause: a list of { word, lower, role, at }, where at is the place in the English
// sentence. It gives back the same words in Hokkien order, with Hokkien words added as
// { hokkien: "hanri reading", role }. The roles are the ones in spacing.js.
window.TliSentencePatterns = (() => {
  "use strict";

  const { STATES, CHANGING_STATES, SUBJECTS, IRREGULAR_VERBS, possibleRoles, linkToQuality } = window.TliSandhiSpacing;
  const setOf = text => new Set(text.split(/\s+/u));

  const say = (hokkien, role) => ({ hokkien, role });
  const NOT = say("無 뽀4", "M"), NOT_KNOW = say("毋知 음재1", "V"), DO_NOT = say("毋通 음탕1", "M"), NOT_YET = say("猶未 얗1쀄5", "M");
  const DOING = say("咧 렣", "M"), DONE = say("’ᄅᆤ ’ᄅᆤ2", "R"), OF = say("’에 ’에", "P");
  const ASK = say("噉 감2", "M"), WILL = say("會 에5", "M"), HAVE = say("有 우5", "M"), BE = say("是 시5", "B"), IS_NOT = say("毋是 음시5", "B"), ABOUT_TO = say("欲 뼇", "M"), AT = say("佇 듸5", "P");
  const THAN = say("比 비2", "P"), MORE = say("較 캏", "R");
  const CANNOT = say("𣍐當 뾔당", "M"), CANNOT_SKILL = say("𣍐曉 뾔ᄒᆤ2", "M"), NOT_ALLOWED = say("𣍐使 뾔새2", "M"), WILL_NOT = say("𣍐 뾔5", "M");
  const TIME_OF = say("時陣 시준5", "T"), SMALL_CHILD = say("細漢 쇠2한", "A");
  const HOME = say("厝內 추2래5", "N"), EAT = say("食飯 쟣븡5", "V");
  // An action with nothing after it: "I cook" is 꽈 煮食.
  const ALONE = [[/^cook(?:s|ed|ing)?$/u, say("煮食 주1쟣1", "V")], [/^(?:sings?|sang|singing)$/u, say("唱歌 츌2과1", "V")]];
  const WEATHER = { rain: say("落雨 롷허5", "V"), snow: say("落雪 롷셓", "V") };
  const QUESTION_WORDS = {
    when: say("底時 디시4", "T"), where: say("底位 돟1위5", "N"), what: say("啥物 샬1밓1", "N"), who: say("啥人 샬1랑4", "N"),
    why: say("為啥物 위샬1밓1", "R"), how: say("按怎 않1좔2", "R"),
  };
  const OWNERS = { his: say("이 이5", "O"), her: say("이 이5", "O"), their: say("인 인5", "O") };
  const AFTER_THAN = { me: say("꽈 꽈2", "O"), him: say("이 이5", "O"), her: say("이 이5", "O"), them: say("인 인5", "O") };

  // Counting words. Only the kinds Haru has reviewed; other things keep the bare number.
  const COUNTERS = [
    [say("隻 쟣", "D"), setOf("dog cat bird chicken duck goose pig cow horse goat sheep monkey tiger lion elephant rabbit mouse rat ant bee animal")],
    [say("隻 쟣", "D"), setOf("boat ship")],
    [say("本 분2", "D"), setOf("book")],
    [say("台 대4", "D"), setOf("car train bicycle computer television tv phone")],
    [say("支 기1", "D"), setOf("umbrella pen knife key")],
    [say("條 ᄃᆤ4", "D"), setOf("song road river snake rope")],
    [say("尾 쀄2", "D"), setOf("fish")],
    [say("領 냐2", "D"), setOf("shirt coat trousers")],
    [say("粒 럅1", "D"), setOf("egg ball stone star apple orange")],
    [say("蕊 뤼2", "D"), setOf("flower")],
    [say("欉 장4", "D"), setOf("tree")],
    [say("間 곙1", "D"), setOf("house shop school room")], // Haru: 곙ˆ here, not 간ˆ
    [say("張 듈1", "D"), setOf("table chair bed photo ticket letter")],
    [say("座 조5", "D"), setOf("mountain")],
    [say("个 에4", "D"), setOf("person people man woman child boy girl friend teacher student brother sister son daughter guest doctor worker soldier adult")],
  ];
  const ONE = say("一 짇1", "D"), TWO = say("兩 능5", "D"), THIS = say("這 짇", "D"), THAT = say("彼 힏", "D");
  const PAIR = say("雙 샹1", "D"), CUP = say("杯 붸1", "D");
  const NUMBERS = setOf("one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million");
  const isNumber = item => NUMBERS.has(item?.lower) || /^\d+$/u.test(item?.lower || "");
  const PLURALS = { people: "people", men: "man", women: "woman", children: "child", mice: "mouse", geese: "goose", sheep: "sheep", knives: "knife", fishes: "fish", trousers: "trousers" };

  const DO = setOf("do does did"), IS = setOf("am is are was were"), MAY = setOf("can will would should could");
  const DAY_PARTS = setOf("morning afternoon evening night"), EVERY = setOf("day night morning evening week month year");
  // Verbs whose place follows them (蹛底位), or whose "in" is not a place.
  const PLACE_AFTER = setOf("live stay sit stand put go come arrive fall move return believe trust look join");
  // "Can't" is 𣍐曉 for something learnt.
  const SKILLS = setOf("swim read write sing cook drive speak");
  // "I know when he comes" asks a question inside the sentence.
  const ASKING = setOf("know ask wonder tell say remember forget");
  // Verbs that are not finished actions, so their past takes no ’ᄅᆤ.
  const NOT_ACTIONS = setOf("be have like love want need know think believe feel hope say tell ask see hear live seem mean become keep hold sit stand");

  /** The plain form of a verb, and whether the word is a past form of it. */
  function plainVerb(lower) {
    if (IRREGULAR_VERBS[lower]) return { verb: IRREGULAR_VERBS[lower], past: !/ing$/u.test(lower) };
    if (/[^e]ed$/u.test(lower)) return { verb: lower.replace(/ied$/u, "y").replace(/ed$/u, ""), past: true };
    return { verb: lower.replace(/([^aeiou])ies$/u, "$1y").replace(/([^su])s$/u, "$1"), past: false };
  }
  const isVerb = (item, verbs) => {
    const { verb } = plainVerb(item?.lower || ""), stem = verb.replace(/ing$/u, "");
    return [verb, `${verb}e`, item?.lower, stem, `${stem}e`, stem.replace(/(.)\1$/u, "$1")].some(form => verbs.has(form));
  };
  const isDoing = item => /..ing$/u.test(item?.lower || "") && !/^(?:thing|king|ring|spring|string|wing|during|nothing|something|anything|everything|morning|evening)$/u.test(item.lower) && /[VN]/u.test(item.role);

  /** Where the noun or pronoun phrase that starts here ends; the same place if there is none. */
  function phraseEnd(words, start) {
    if (words[start]?.role === "O") return start + 1;
    let end = start;
    for (let index = start; /[DAN]/u.test(words[index]?.role || ""); index += 1) {
      if (words[index].role === "D" && end > start) break;
      if (words[index].role === "N") end = index + 1;
    }
    return end;
  }

  /** Take the time and place off the end of a verb phrase: Hokkien says both before the action. */
  function splitVerbPhrase(words) {
    let core = [...words], time = [], place = [];
    for (let found = true; found && core.length > 1;) {
      found = false;
      const last = core.length - 1;
      if (core[last].role === "T") { time = [core[last], ...time]; core = core.slice(0, last); found = true; continue; }
      if (last > 1 && core[last - 1].lower === "every" && EVERY.has(core[last].lower)) {
        time = [core[last - 1], { ...core[last], role: "T" }, ...time]; core = core.slice(0, last - 1); found = true; continue;
      }
      if (!place.length && /^(?:here|there|inside|outside)$/u.test(core[last].lower) && !/^[PM]$/u.test(core[last - 1].role) && !isVerb(core[0], PLACE_AFTER)) {
        place = [AT, { ...core[last], role: "N" }]; core = core.slice(0, last); found = true; continue;
      }
      const at = core.map(item => item.lower).findLastIndex(lower => lower === "at" || lower === "in");
      if (at < 1 || place.length || phraseEnd(core, at + 1) !== core.length) continue;
      if (DAY_PARTS.has(core[last].lower)) { time = [{ ...core[last], role: "T" }, ...time]; core = core.slice(0, at); found = true; continue; }
      if (isVerb(core[0], PLACE_AFTER)) continue;
      place = [AT, ...(core[last].lower === "home" && at === last - 1 ? [HOME] : core.slice(at + 1))];
      core = core.slice(0, at); found = true;
    }
    const before = [...time, ...place];
    if (before.length && core.length === 1 && /^eats?$/u.test(core[0].lower)) core = [EAT]; // eat a meal
    return { before, core };
  }

  /** "tall" in "taller" or "more tall", with the number of words, or null. */
  function comparison(words, index) {
    const item = words[index], next = words[index + 1];
    if (item?.lower === "more" && next) return { quality: { ...next, role: "A" }, length: 2 };
    if (item?.lower === "better" || item?.lower === "worse") {
      const plain = item.lower === "better" ? "good" : "bad";
      return { quality: { ...item, word: plain, lower: plain, role: "A" }, length: 1 };
    }
    if (!/...er$/u.test(item?.lower || "") || /^(?:number|matter|other|after|over|under)$/u.test(item.lower)) return null;
    const stem = item.lower.slice(0, -2);
    const plain = [stem.replace(/i$/u, "y"), stem.replace(/([bdgmnpt])\1$/u, "$1"), `${stem}e`].find(word => possibleRoles(word).includes("A"));
    return plain ? { quality: { ...item, word: plain, lower: plain, role: "A" }, length: 1 } : null;
  }

  /** What follows "is": doing something, a comparison, a quality or a place. Null leaves 是 in place. */
  function afterIs(clause, index, all) {
    const denied = clause[index + 1]?.lower === "not", next = index + (denied ? 2 : 1);
    const no = denied ? [NOT] : [];
    if (clause[next]?.lower === "going" && clause[next + 1]?.lower === "to" && /V|N/u.test(clause[next + 2]?.role || "") && !/^(?:the|my)$/u.test(clause[next + 2].lower) && possibleRoles(clause[next + 2].lower).includes("V")) {
      const { before, core } = splitVerbPhrase(clause.slice(next + 2));
      return { before, core: [...no, ABOUT_TO, ...core] };
    }
    if (isDoing(clause[next]) && !(clause[next].lower === "going" && clause[next + 1]?.lower === "to")) {
      const { before, core } = splitVerbPhrase(clause.slice(next));
      const weather = WEATHER[core[0].lower?.replace(/ing$/u, "")];
      return { before, core: [...no, DOING, ...(weather ? [weather, ...core.slice(1)] : core)], weather: Boolean(weather) };
    }
    const more = comparison(clause, next);
    if (more) {
      const compared = comparedWith(clause, next), after = clause[next + more.length];
      if (compared) return { before: [], core: [...no, ...compared] };
      if (after && after.role !== "T") return null; // these are better books
      return { before: splitVerbPhrase(clause.slice(next + more.length - 1)).before, core: [...no, MORE, more.quality] };
    }
    const link = linkToQuality(all.map(item => item.word), clause[index].at);
    if (link) {
      const { before, core } = splitVerbPhrase(clause.slice(index + link.words));
      const [quality, ...others] = core;
      return { before, core: [...(link.text ? [say(link.text, "B")] : []), { ...quality, role: "A" }, ...others] };
    }
    if (/^(?:at|in)$/u.test(clause[next]?.lower || "") && phraseEnd(clause, next + 1) === clause.length && clause.length > next + 1) {
      const place = clause.slice(next + 1);
      return { before: [], core: [...no, AT, ...(place.length === 1 && place[0].lower === "home" ? [HOME] : place)] };
    }
    if (/^(?:here|there)$/u.test(clause[next]?.lower || "") && clause.length === next + 1) return { before: [], core: [...no, AT, clause[next]] };
    return denied ? { before: [], core: [IS_NOT, ...clause.slice(next)] } : null;
  }

  /** 比 … 較 …, from "taller than me". Null without "than". */
  function comparedWith(clause, index) {
    const more = comparison(clause, index), than = index + (more?.length || 0);
    const end = phraseEnd(clause, than + 1);
    if (!more || clause[than]?.lower !== "than" || end === than + 1) return null;
    const other = clause.slice(than + 1, end).map(item => AFTER_THAN[item.lower] && end === than + 2 ? AFTER_THAN[item.lower] : item);
    return [THAN, ...other, MORE, more.quality, ...clause.slice(end)];
  }

  /** "Can't": 𣍐曉 for a skill, 𣍐使 for "you can't …", which is usually not allowed, or 𣍐當. */
  const cannot = (subject, core) => isVerb(core[0], SKILLS) ? CANNOT_SKILL
    : subject.at(-1)?.lower === "you" ? NOT_ALLOWED : CANNOT;

  /** "Do you …", "is the …", "when do you …". Null if the clause is not a question of these kinds. */
  function question(clause) {
    const asked = Object.hasOwn(QUESTION_WORDS, clause[0].lower) ? clause[0].lower : "";
    const answer = asked && QUESTION_WORDS[asked], start = asked ? 1 : 0, helper = clause[start];
    const kind = DO.has(helper?.lower) ? "do" : IS.has(helper?.lower) ? "is" : MAY.has(helper?.lower) ? "may" : /^(?:have|has)$/u.test(helper?.lower || "") ? "have" : "";
    if (!kind) return null;
    const refused = clause[start + 1]?.lower === "not" && /^(?:can|will|do|does|did)$/u.test(helper.lower) && phraseEnd(clause, start + 2) > start + 2;
    if (refused && !asked) { // can't you swim
      const end = phraseEnd(clause, start + 2), { before, core } = splitVerbPhrase(clause.slice(end)), subject = clause.slice(start + 2, end);
      if (!core.length) return null;
      return [...subject, ...before, ASK, helper.lower === "can" ? cannot(subject, core) : helper.lower === "will" ? WILL_NOT : NOT, ...core];
    }
    const named = clause[start + 1];
    if (named?.role === "V" && clause[start + 2] && possibleRoles(named.lower).includes("N")) { // do dogs eat
      clause = clause.map(item => item === named ? { ...item, role: "N" } : item);
    }
    let end = phraseEnd(clause, start + 1);
    if (end === start + 1) return null;
    // "Do dogs sleep", "is the door open": the last word is not part of the subject.
    if (end === clause.length && end > start + 2 && !(kind === "is" && asked)) end -= 1;
    const subject = clause.slice(start + 1, end), rest = clause.slice(end);

    if (kind === "is") {
      if (!rest.length) {
        if (asked === "where") return [...subject, AT, answer];
        return /^(?:what|who|when)$/u.test(asked) ? [...subject, BE, answer] : null;
      }
      const compared = !asked && comparedWith(rest, 0);
      if (compared) return [...subject, ASK, ...compared];
      if (isDoing(rest[0])) {
        const { before, core } = splitVerbPhrase(rest);
        const weather = WEATHER[core[0].lower?.replace(/ing$/u, "")];
        const action = weather ? [weather, ...core.slice(1)] : core, who = weather ? [] : subject;
        return asked ? askAbout(asked, answer, who, before, [DOING], action) : [...who, ...before, ASK, HAVE, DOING, ...action];
      }
      if (asked) return null;
      const { before, core } = splitVerbPhrase(rest), quality = core.at(-1);
      if (core.length === 1 && STATES.has(quality.lower)) return [...subject, ...before, ASK, ...(CHANGING_STATES.has(quality.lower) ? [HAVE] : []), quality];
      if (core.every(item => /[AR]/u.test(item.role)) && !/^(?:here|there)$/u.test(quality.lower)) return [...subject, ...before, ASK, WILL, ...core];
      if (/^(?:at|in|here|there)$/u.test(rest[0].lower)) {
        const place = /^(?:at|in)$/u.test(rest[0].lower) ? rest.slice(1) : rest;
        return [...subject, ASK, AT, ...(place.length === 1 && place[0].lower === "home" ? [HOME] : place)];
      }
      return [...subject, ASK, BE, ...rest];
    }
    if (!rest.length) return null;
    const { before, core } = splitVerbPhrase(rest);
    if (kind === "have") { // have you eaten
      if (asked || !plainVerb(core[0].lower || "").past) return null;
      return [...subject, ...before, ASK, core[0], DONE, ...core.slice(1)];
    }
    const helping = kind === "may" ? [helper] : [];
    if (asked) return askAbout(asked, answer, subject, before, helping, core);
    const did = helper.lower === "did" && !isVerb(core[0], NOT_ACTIONS) ? [HAVE] : []; // 噉有食
    return [...subject, ...before, ASK, ...helping, ...did, ...core];
  }

  /** The question word goes where its answer would be. */
  function askAbout(asked, answer, subject, before, helping, core) {
    if (asked === "what" || asked === "who") return [...subject, ...before, ...helping, ...core, answer];
    if (asked !== "where") return [...subject, answer, ...before, ...helping, ...core];
    return isVerb(core[0], PLACE_AFTER) ? [...subject, ...before, ...helping, ...core, answer] : [...subject, ...before, AT, answer, ...helping, ...core];
  }

  /** ’ᄅᆤ after the object of a past action: 꽈 買冊’ᄅᆤ. */
  function withPast(core) {
    if (core[0].lower && plainVerb(core[0].lower).past && !isVerb(core[0], NOT_ACTIONS)) {
      const wentHome = core.length === 2 && core[1].lower === "home";
      if (wentHome || (core.length > 1 && core[1].role !== "O" && phraseEnd(core, 1) === core.length)) return [...core, DONE];
    }
    return core;
  }

  function statement(clause, all) {
    // "It rains", "it rained yesterday": there is no word for "it".
    const weather = clause[0].lower === "it" && WEATHER[plainVerb(clause[1]?.lower || "").verb];
    if (weather) {
      const { before, core } = splitVerbPhrase(clause.slice(1));
      return [...before, weather, ...core.slice(1)];
    }
    const verbAt = clause.findIndex((item, index) => /[VMB]/u.test(item.role) || (item.lower === "like" && index > 0));
    if (verbAt < 0) return clause;
    const nounEnd = Math.min(phraseEnd(clause, 0), verbAt);
    const subject = clause.slice(0, nounEnd), adverbs = clause.slice(nounEnd, verbAt);
    const verb = clause[verbAt], next = clause[verbAt + 1], rest = clause.slice(verbAt + 1);
    const isIt = subject.length === 1 && subject[0].lower === "it";
    const arrange = ({ before, core }, hidden) => [...(hidden ? [] : subject), ...before, ...adverbs, ...core];

    if (IS.has(verb.lower)) {
      if (clause[0].lower === "there" && rest.length) return /^(?:no|not)$/u.test(next.lower) ? [NOT, ...rest.slice(1)] : [HAVE, ...rest];
      const said = afterIs(clause, verbAt, all);
      return said ? arrange(said, isIt && said.weather) : clause;
    }
    if (/^(?:have|has|had)$/u.test(verb.lower)) {
      if (next?.lower === "no" && rest.length > 1) {
        const { before, core } = splitVerbPhrase(rest);
        return arrange({ before, core: [NOT, ...core.slice(1)] });
      }
      const middle = /^(?:not|already|just)$/u.test(next?.lower || "") ? 1 : 0, action = rest[middle];
      if (action && plainVerb(action.lower).past && action.role !== "N") {
        const { before, core } = splitVerbPhrase(rest.slice(middle).filter((item, index, list) => !(item.lower === "yet" && index === list.length - 1)));
        if (next.lower === "not") return arrange({ before, core: [NOT_YET, ...core] });
        const action = core[1]?.lower === "home" ? 2 : 1; // gone home
        return arrange({ before, core: [...rest.slice(0, middle), ...core.slice(0, action), DONE, ...core.slice(action)] });
      }
    }
    if (DO.has(verb.lower) && next?.lower === "not" && rest.length > 1) {
      const { before, core } = splitVerbPhrase(rest.slice(1));
      if (core[0].lower === "know") return arrange({ before, core: [NOT_KNOW, ...core.slice(1)] });
      if (core[0].lower === "have") return arrange({ before, core: [NOT, ...core.slice(core[1]?.lower === "any" ? 2 : 1)] });
      return arrange({ before, core: [NOT, ...core] });
    }
    if (/^(?:can|will)$/u.test(verb.lower) && rest.length > 0) {
      const denied = next.lower === "not", { before, core } = splitVerbPhrase(rest.slice(denied ? 1 : 0));
      const rain = isIt && WEATHER[core[0]?.lower];
      if (rain) return [...before, denied ? WILL_NOT : verb, rain, ...core.slice(1)];
      if (core[0]?.lower === "be" && core.length > 1 && core.slice(1).every(item => /[AR]/u.test(item.role))) { // will be cold
        return arrange({ before, core: [denied ? WILL_NOT : verb, ...core.slice(1)] });
      }
      if (denied && core.length) return arrange({ before, core: [verb.lower === "will" ? WILL_NOT : cannot(subject, core), ...core] });
    }
    if (verb.role === "M" && rest.length > 0 && next.lower !== "not") {
      const { before, core } = splitVerbPhrase(rest);
      return arrange({ before, core: [verb, ...core] });
    }
    const { before, core } = splitVerbPhrase(clause.slice(verbAt));
    return arrange({ before, core: withPast(core) });
  }

  function arrangeClause(clause, all) {
    const time = whenClause(clause, all);
    if (time) return time;
    const said = orderClause(clause, all), last = said.at(-1);
    const alone = last?.role === "V" && !/[DA]/u.test(said.at(-2)?.role || "") && ALONE.find(([word]) => word.test(last.lower || ""));
    return alone ? [...said.slice(0, -1), alone[1]] : said;
  }

  /** "When I eat" is 꽈 食飯’에 時陣. Null for a question, or while it is still being typed. */
  function whenClause(clause, all) {
    if (clause[0].lower !== "when" || clause[0].asked || question(clause)) return null;
    let said = clause.slice(1);
    if (!said.length || DO.has(said[0].lower) || IS.has(said[0].lower) || MAY.has(said[0].lower) || !said.some((item, index) => index && (/[VBM]/u.test(item.role) || WEATHER[plainVerb(item.lower).verb]))) return null;
    said = arrangeClause(said, all);
    if (said.at(-1) === DONE) said.pop(); // 이 轉厝’에 時陣
    // 꽈 歡喜’에 時陣, without the 真 that links a quality in a full sentence.
    said = said.filter(item => !item.hokkien?.startsWith("真")).map((item, index, list) =>
      index === list.length - 1 && item.role === "A" && /^(?:small|little|young)$/u.test(item.lower || "") ? SMALL_CHILD : item);
    if (/^eats?$|^ate$/u.test(said.at(-1).lower || "")) said[said.length - 1] = EAT;
    return [...said, OF, TIME_OF];
  }

  function orderClause(clause, all) {
    let start = 0;
    while (clause[start] && (clause[start].role === "T" || clause[start].lower === "please" || (/[CS]/u.test(clause[start].role) && !question(clause.slice(start))))) start += 1;
    const lead = clause.slice(0, start);
    let rest = clause.slice(start);
    const part = rest[1]?.lower === "the" ? 2 : 1; // in the morning, at night
    if (/^(?:in|at)$/u.test(rest[0]?.lower || "") && DAY_PARTS.has(rest[part]?.lower)) {
      lead.push({ ...rest[part], role: "T" }); rest = rest.slice(part + 1);
    }
    if (!rest.length) return lead;
    if (rest[0].lower === "do" && rest[1]?.lower === "not" && rest[2] && rest[2].lower !== "be" && rest[2].role !== "O") {
      const { before, core } = splitVerbPhrase(rest.slice(2));
      return [...lead, ...before, DO_NOT, ...core];
    }
    return [...lead, ...(question(rest) || statement(rest, all))];
  }

  /** Split at "and", "because" and similar, and at a new subject: "you come | I cook". */
  function splitClauses(words) {
    const clauses = [[]];
    let verbSeen = false, inWhen = false;
    words.forEach((item, index) => {
      const previous = words[index - 1], rest = words.slice(index + 1);
      const starts = item.role === "C" ? rest.some(other => /[VMB]/u.test(other.role) || (rest[0].lower === "it" && WEATHER[plainVerb(other.lower).verb])) && !(item.lower === "when" && index === 0)
        : verbSeen && (SUBJECTS.has(item.lower) || item.empty || (inWhen && /^(?:you|it)$/u.test(item.lower))) && rest.length > 0 && !/[CPBM]/u.test(previous.role);
      if (starts && index) { clauses.push([]); verbSeen = false; }
      clauses.at(-1).push(item);
      inWhen = clauses.at(-1)[0].lower === "when";
      verbSeen ||= (item.role === "V" || (inWhen && item.role === "B" && clauses.at(-1).length > 2)) && index > 0;
    });
    // Hokkien says the time first: "I am happy when you come" starts with "when you come".
    for (let index = 1; index < clauses.length; index += 1) {
      const earlier = clauses[index - 1], last = earlier.at(-1);
      if (clauses[index][0].lower !== "when") continue;
      if (isVerb(last, ASKING) || (last.role === "O" && isVerb(earlier.at(-2), ASKING))) clauses[index][0] = { ...clauses[index][0], asked: true };
      if (!whenClause(clauses[index], words)) continue;
      const lead = earlier[0].role === "C" ? [earlier.shift()] : [];
      clauses.splice(index - 1, 2, ...(lead.length ? [lead] : []), clauses[index], earlier);
    }
    return clauses;
  }

  /** A number before its counting word: "2 dogs" is 兩隻狗, the same as "two dogs". Above ten, digits stay. */
  function counted(item) {
    const word = /^(?:[1-9]|10)$/u.test(item.lower) ? [...NUMBERS][item.lower - 1] : item.lower;
    return { one: ONE, two: TWO }[word] || { ...item, word: word === item.lower ? item.word : word, lower: word };
  }

  /** "Two cups of tea" is 兩杯茶, and "a pair of shoes" is 一雙鞋. */
  function countedIn(items) {
    const said = [...items];
    for (let index = 0; index + 3 < said.length; index += 1) {
      const [number, measure, of, thing] = said.slice(index, index + 4), noun = (thing.lower || "").replace(/s$/u, "");
      if (of.lower !== "of" || !(isNumber(number) || /^an?$/u.test(number.lower || ""))) continue;
      const word = /^cups?$/u.test(measure.lower || "") && /^(?:tea|coffee|water|beer|wine)$/u.test(thing.lower || "") ? CUP
        : /^pairs?$/u.test(measure.lower || "") && /^(?:shoe|sock|chopstick)$/u.test(noun) ? PAIR
          : /^pairs?$/u.test(measure.lower || "") && noun === "trouser" ? COUNTERS.find(([, nouns]) => nouns.has("trousers"))[0] : null;
      if (word) said.splice(index, 3, /^an?$/u.test(number.lower) ? ONE : { ...counted(number), at: -2 }, word);
    }
    return said;
  }

  /** "taller man" is 較懸男人, "his name" is 이’에 名, "two dogs" is 兩隻狗. */
  function arrangeWords(words) {
    const items = countedIn(words);
    return items.flatMap((item, index) => {
      if (items[index + 1]?.role === "N" && /er$/u.test(item.lower || "")) {
        const more = comparison(items, index);
        if (more) return [MORE, more.quality];
      }
      if (item.role === "D" && OWNERS[item.lower]) return [OWNERS[item.lower], OF];
      const owner = /^(.+)['’]s$/u.exec(item.word || "");
      if (owner) return [{ ...item, word: owner[1], lower: owner[1].toLowerCase(), role: "N" }, OF];
      const pointing = item.role === "D" && { this: THIS, that: THAT }[item.lower];
      if ((pointing || isNumber(item)) && !isNumber(items[index + 1])) {
        const end = phraseEnd(items, index), noun = end > index + 1 && items[end - 1].lower;
        const plain = noun && (PLURALS[noun] || noun.replace(/s$/u, ""));
        const counter = COUNTERS.find(([, nouns]) => nouns.has(plain));
        if (counter) return [pointing || counted(item), counter[0]];
      }
      return [item];
    });
  }

  // What "it" says nothing about: the weather, the time or how far it is.
  const SURROUNDINGS = setOf("cold hot warm cool dark bright windy sunny cloudy rainy snowy foggy wet dry humid noisy quiet late early far time noon midnight o'clock monday tuesday wednesday thursday friday saturday sunday");

  /** Whether this "it" stands for nothing, as in "it is raining", so Hokkien leaves it out (Haru). */
  function isEmptyIt(words, index) {
    if (words[index].lower !== "it") return false;
    const asked = IS.has(words[index - 1]?.lower) && !/[NO]/u.test(words[index - 2]?.role || "");
    let next = index + 1;
    if (!asked) {
      if (WEATHER[plainVerb(words[next]?.lower || "").verb] || /^seem(?:s|ed)?$/u.test(words[next]?.lower || "")) return true;
      if (!MAY.has(words[next]?.lower) && !IS.has(words[next]?.lower)) return false;
      next += 1;
    }
    while (/^(?:not|be|very|so|too|really|quite|already|still|almost)$/u.test(words[next]?.lower || "")) next += 1;
    const said = words[next], after = words[next + 1];
    if (!said) return false;
    if (WEATHER[said.lower.replace(/ing$/u, "")] || DAY_PARTS.has(said.lower)) return true;
    if (after?.lower === "o'clock" || (SURROUNDINGS.has(said.lower) && after?.role !== "N")) return true;
    return said.role === "A" && /^(?:to|that)$/u.test(after?.lower || ""); // it is good to eat
  }

  /** The words of one unpunctuated stretch of English, as { word, lower, role, at }, in Hokkien order. */
  function arrange(words) {
    const marked = words.map((item, index) => isEmptyIt(words, index) ? { ...item, empty: true } : item);
    marked.forEach((item, index) => { // "it is important that you come": no word for "that" either
      const that = item.empty ? marked.findIndex((other, at) => at > index && other.lower === "that" && marked[at - 1].role === "A") : -1;
      if (that > 0) marked[that] = { ...marked[that], empty: true };
    });
    const said = splitClauses(marked).flatMap(clause => arrangeClause(clause, marked));
    return arrangeWords(said.filter(item => !item.empty));
  }

  // "don't" as two words.
  function expand(word, next = "") {
    const plain = word.replace(/’/gu, "'");
    const parts = /^(do|does|did|is|are|was|were|has|have|had)n't$/iu.exec(plain);
    if (parts) return [parts[1], "not"];
    if (/^(?:can't|cannot)$/iu.test(plain)) return ["can", "not"];
    if (/^won't$/iu.test(plain)) return ["will", "not"];
    const joined = /^(i|you|he|she|it|we|they|that|there|what|where|who)'(m|re|s|ve)$/iu.exec(plain);
    if (joined && joined[2] === "s" && (/^already$/iu.test(next) || (IRREGULAR_VERBS[next.toLowerCase()] && !/ing$/iu.test(next)))) return [joined[1], "has"];
    if (joined) return [joined[1], { m: "am", re: "are", s: "is", ve: "have" }[joined[2].toLowerCase()]];
    return [word];
  }

  return { arrange, expand };
})();
