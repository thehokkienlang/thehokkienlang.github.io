// Decides where the Translator puts spaces between Hokkien words.
//
// A space closes a tone-sandhi group (Learn, Lesson 7), so it must follow the Hokkien words and
// never the English spacing. A noun usually closes its group; other words usually join the next
// one. The same character can be either (生活 is both "life" and "to live"), so the choice comes
// from the role the word plays in the English sentence, not from the character.
//
// DRAFT: the rules are waiting for Haru's review in docs/translator-spacing-review.md.
window.TliSandhiSpacing = (() => {
  "use strict";

  // N noun, O pronoun, T time word, V verb, A adjective, R adverb, D determiner, P preposition,
  // M helping verb, B "be", C word that starts a clause, S adverb that starts a new tone group.
  const FUNCTION_WORDS = {
    O: "i you he she it we they me him us them myself yourself himself herself itself ourselves themselves someone somebody something everyone everybody everything anyone anybody anything nobody nothing who mine yours ours theirs",
    T: "now today tonight tomorrow yesterday nowadays sometimes afterwards",
    D: "a an the my your his her our their its this that these those some any no every each both many much few several other another which whose more most one two three four five six seven eight nine ten hundred thousand half whole second",
    P: "of in on at by for with from into onto about between through during without within against among toward towards under over behind near beside inside outside around across until since up down out off like as than past",
    M: "can could will would shall should may might must do does did don't doesn't didn't can't cannot won't to let's please",
    B: "am is are was were be been being i'm you're he's she's it's we're they're isn't aren't",
    V: "have has had go goes went gone get got let come came",
    R: "not very too so quite really never always often ever there here away together how where why well enough back else",
    C: "and but or because if when although though while unless whether till",
    S: "also then just already still only",
  };
  const SUBJECTS = new Set("i he she we they".split(" "));
  // Verbs that can take a whole clause: "I know he ..." stays joined, "you come, I ..." does not.
  const CLAUSE_VERBS = new Set("know think hope say believe see hear fear wish feel want remember forget guess".split(" "));
  // Yes-or-no states, which 真 ("very") does not suit: "the door is open" is only 門 開.
  const STATES = new Set("dead alive open closed shut married single same finished true real correct wrong".split(" "));
  // The states that can end or change, which take 無 for "is not": 門 無開 (Haru). "Not correct" keeps 毋是.
  const CHANGING_STATES = new Set("dead alive open closed shut married finished".split(" "));
  // Words that behave the same way in any role. Haru's own answers.
  const FIXED = { "哪": true, "攏總": true, "總": false, "已經": true };

  // Past and other forms that do not follow the rules, with their plain verb.
  const IRREGULAR_VERBS = Object.fromEntries(`went:go gone:go came:come took:take taken:take gave:give given:give saw:see seen:see said:say told:tell
    knew:know known:know thought:think felt:feel found:find got:get left:leave made:make did:do done:do
    ate:eat eaten:eat drank:drink slept:sleep bought:buy sold:sell brought:bring kept:keep held:hold
    heard:hear ran:run sat:sit stood:stand wrote:write written:write spoke:speak spent:spend sent:send
    paid:pay lost:lose met:meet wore:wear grew:grow fell:fall flew:fly sang:sing swam:swim broke:break
    chose:choose forgot:forget won:win caught:catch taught:teach built:build began:begin became:become
    been:be being:be having:have`
    .split(/\s+/u).map(pair => pair.split(":")));

  const roles = new Map();
  for (const table of [window.TliEnglishWordRoles || {}, FUNCTION_WORDS]) {
    for (const [role, words] of Object.entries(table)) for (const word of words.split(" ")) roles.set(word, role);
  }

  /** The roles an English word can have, likeliest first. */
  function possibleRoles(word) {
    const known = roles.get(word);
    if (known) return known;
    if (IRREGULAR_VERBS[word]) return "V";
    if (/^\d+$/u.test(word)) return "D"; // 2 dogs
    if (/'s$/u.test(word)) return "D"; // mother's
    // "eats", "cats": the same as the word without its ending.
    const stem = word.replace(/(?:es|s)$/u, "");
    if (stem !== word) return (roles.get(stem) || (/es$/u.test(word) && roles.get(`${stem}e`)) || "N").replace(/[AR]/gu, "");
    if (/ly$/u.test(word)) return "R";
    if (/(?:ing|ed)$/u.test(word)) return "V";
    if (/(?:ful|less|ous|ive|able|ible)$/u.test(word)) return "A";
    return "N";
  }

  /** Choose between a noun and another role from the neighbouring words. */
  function chooseRole(word, before, after, previousWord) {
    const possible = possibleRoles(word);
    if (word === "her" || word === "that" || word === "this") {
      return /^[NAV]/u.test(after) && !(word === "that" && before === "N") ? "D" : "O";
    }
    if (word === "all" || word === "both") return /^[NAD]/u.test(after) ? "D" : "S";
    if (possible.length === 1 || !possible.includes("N")) return possible[0];
    const other = possible.replace("N", "");
    const nounFollows = /^N/u.test(after);
    if (other === "A" || other === "R") return nounFollows ? other : /^[DAP]$/u.test(before) ? "N" : /^[BR]$/u.test(before) ? other : possible[0];
    if (/^[DAP]$/u.test(before)) return "N"; // the love, big love, in love
    if (before === "O") return SUBJECTS.has(previousWord) || previousWord === "you" ? "V" : possible[0]; // I love, give him work
    if (/^[MRS]$/u.test(before)) return "V"; // to love, also love
    if (before === "N") return /^[ODNAP]/u.test(after) ? "V" : possible[0]; // dogs love meat
    if (before === "V" || before === "B") return "N"; // drink water
    if (/^[BM]/u.test(after)) return "N"; // love is, hope can
    return /^[OD]/u.test(after) || (possible[0] === "V" && nounFollows) ? "V" : possible[0]; // love me
  }

  /** The role of each word in one unpunctuated stretch of English. */
  function wordRoles(words) {
    const lower = words.map(word => word.toLowerCase().replace(/’/gu, "'"));
    const chosen = [];
    lower.forEach((word, index) => {
      const after = index + 1 < lower.length ? possibleRoles(lower[index + 1]) : "";
      chosen.push(chooseRole(word, chosen[index - 1] || "", after, lower[index - 1]));
    });
    return chosen;
  }

  /**
   * How "is", "am" or "are" at this place is said when it links a subject to a quality, by Haru's
   * rules: "the table is tall" is 桌 真懸, "is not tall" is 桌 𣍐懸, "the door is open" is
   * 門 開 and "the door is not open" is 門 無開.
   * Gives { text, words }: the Hokkien, which can be empty, and how many English words it stands for
   * ("is very" is one 真, "is too" is only 太, "is not very" is only 𣍐).
   * Gives null when 是 is right: "he is a teacher", "this is red paper", "is he tall".
   */
  function linkToQuality(words, index) {
    const lower = words.map(word => word.toLowerCase());
    if (!/^(?:is|am|are|was|were)$/u.test(lower[index]) || !index) return null;
    const chosen = wordRoles(words);
    if (!/[NOTD]/u.test(chosen[index - 1]) || /^(?:what|which|whose)$/u.test(lower[index - 1])) return null;
    const degree = /^(?:very|really|so|quite|too|not)$/u.test(lower[index + 1] || "") ? lower[index + 1] : "";
    const notVery = degree === "not" && /^(?:very|really|so|quite)$/u.test(lower[index + 2] || "");
    const quality = index + (notVery ? 3 : degree ? 2 : 1);
    const state = STATES.has(lower[quality]);
    if ((chosen[quality] !== "A" && !state && lower[quality] !== "far") || (state && degree && !(degree === "not" && CHANGING_STATES.has(lower[quality])))) return null;
    if (/^[A-Z]/u.test(words[quality])) return null; // she is Chinese
    let next = quality + 1;
    while (chosen[next] === "A") next += 1;
    if (chosen[next] === "N") return null; // this is red paper
    if (state) return { text: degree ? "無" : "", words: quality - index };
    return { text: { too: "太", not: "𣍐" }[degree] || "真", words: quality - index };
  }

  /**
   * Join translated pieces in order. A piece is { text } for text carried over from the source, or
   * { text, word: true, source, categories } for the Hokkien of the English in source. A piece with
   * placed: true already has its firstRole, role, firstWord and lastWord. Only spaces
   * between two Hokkien words are decided here; line breaks, punctuation and untranslated words
   * are left alone, but untranslated words still help to tell the roles of their neighbours.
   */
  function joinPieces(pieces) {
    let run = [];
    const finishRun = () => {
      const chosen = wordRoles(run.map(item => item.english));
      run.forEach((item, index) => {
        const { piece } = item;
        piece.firstRole ||= chosen[index];
        piece.firstWord ||= item.english.toLowerCase();
        piece.role = chosen[index];
        piece.lastWord = item.english.toLowerCase();
      });
      run = [];
    };
    const marked = pieces.map(piece => ({ ...piece }));
    for (const piece of marked) {
      if (piece.placed) { finishRun(); continue; }
      const english = (piece.word ? piece.source : piece.text).match(/[A-Za-z]+(?:[’'][A-Za-z]+)*/gu) || [];
      if (!english.length && /\S|[\r\n]/u.test(piece.text)) finishRun();
      for (const word of english) run.push({ piece, english: word });
    }
    finishRun();
    return marked.map((piece, index) => {
      const before = marked[index - 1], after = marked[index + 1];
      if (piece.word || !before?.word || !after?.word || !/^[^\S\r\n]+$/u.test(piece.text)) return piece.text;
      if (/^[’']/u.test(after.text)) return "";
      return closesGroup(before, after) ? " " : "";
    }).join("");
  }

  /** Whether a Hokkien word closes its tone group, given the word that follows it. */
  function closesGroup(word, next) {
    // Syllables after an apostrophe are neutral until the next space.
    if (/[’']/u.test(word.text)) return true;
    if (Object.hasOwn(FIXED, word.text)) return FIXED[word.text];
    if (word.categories?.includes("place-names") || /[OT]/u.test(word.role)) return true;
    if (word.role === "N") return next.firstRole !== "N"; // coffee shop stays together
    if (/[DPMBCS]/u.test(word.role)) return false;
    // "tall and big", "eat then sleep", "you come I cook": the next word starts a new group.
    return /[CS]/u.test(next.firstRole) || (/[AV]/u.test(word.role) && SUBJECTS.has(next.firstWord) && !CLAUSE_VERBS.has(word.lastWord));
  }

  return { STATES, CHANGING_STATES, SUBJECTS, IRREGULAR_VERBS, possibleRoles, joinPieces, linkToQuality, wordRoles };
})();
