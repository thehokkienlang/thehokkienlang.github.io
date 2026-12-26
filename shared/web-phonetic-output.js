const TangliengimPhoneticOutput = (() => {
  const INITIALS = [
    "\u1100", "\u1101", "\u1102", "\u1103", "\u1104", "\u1105", "\u1106",
    "\u1107", "\u1108", "\u1109", "\u110a", "\u110b", "\u110c", "\u110d",
    "\u110e", "\u110f", "\u1110", "\u1111", "\u1112",
  ];
  const MEDIALS = [
    "\u1161", "\u1162", "\u1163", "\u1164", "\u1165", "\u1166", "\u1167",
    "\u1168", "\u1169", "\u116a", "\u116b", "\u116c", "\u116d", "\u116e",
    "\u116f", "\u1170", "\u1171", "\u1172", "\u1173", "\u1174", "\u1175",
  ];
  const FINALS = [
    "", "\u11a8", "\u11a9", "\u11aa", "\u11ab", "\u11ac", "\u11ad", "\u11ae",
    "\u11af", "\u11b0", "\u11b1", "\u11b2", "\u11b3", "\u11b4", "\u11b5",
    "\u11b6", "\u11b7", "\u11b8", "\u11b9", "\u11ba", "\u11bb", "\u11bc",
    "\u11bd", "\u11be", "\u11bf", "\u11c0", "\u11c1", "\u11c2",
  ];
  const INITIAL_ROMAN = {
    "\u110b": "", "\u1100": "k", "\u1101": "g", "\u1102": "n", "\u1103": "t",
    "\u1104": "r", "\u1105": "l", "\u1106": "m", "\u1107": "p", "\u1108": "b",
    "\u1109": "s", "\u110c": "j", "\u110d": "z", "\u110e": "ch", "\u110f": "kh",
    "\u1110": "th", "\u1111": "ph", "\u1112": "h", "\u114c": "ng",
  };
  const MEDIAL_ROMAN = {
    "\u1161": "a", "\u1162": "ai", "\u1163": "ia", "\u1165": "or", "\u1166": "e",
    "\u1167": "ior", "\u1168": "ie", "\u1169": "o", "\u116a": "oa", "\u116b": "oai",
    "\u116c": "oe", "\u116d": "io", "\u116e": "u", "\u1170": "ue", "\u1171": "ui",
    "\u1172": "iu", "\u1173": "", "\u1174": "i", "\u1175": "i", "\u1177": "au",
    "\u11a4": "iau", "\ud7fb": "er",
  };
  const FINAL_ROMAN = {
    "": "", "\u11a8": "k", "\u11ab": "n", "\u11ad": "nh", "\u11ae": "t", "\u11af": "l",
    "\u11b7": "m", "\u11b8": "p", "\u11bc": "ng", "\u11c2": "h",
  };
  const L_CLUSTER_FINALS = {
    "\u11b6": "h", "\u11b0": "k", "\u11cd": "n", "\u11ce": "t",
    "\u11b1": "m", "\u11b2": "p", "\u11b4": "t",
  };
  const COMPAT_INITIAL = {
    "\u3131": "\u1100", "\u3132": "\u1101", "\u3134": "\u1102", "\u3137": "\u1103",
    "\u3138": "\u1104", "\u3139": "\u1105", "\u3141": "\u1106", "\u3142": "\u1107",
    "\u3143": "\u1108", "\u3145": "\u1109", "\u3147": "\u110b", "\u3148": "\u110c",
    "\u3149": "\u110d", "\u314a": "\u110e", "\u314b": "\u110f", "\u314c": "\u1110",
    "\u314d": "\u1111", "\u314e": "\u1112", "\u3181": "\u114c",
  };
  const COMPAT_MEDIAL = {
    "\u314f": "\u1161", "\u3150": "\u1162", "\u3151": "\u1163", "\u3153": "\u1165",
    "\u3154": "\u1166", "\u3155": "\u1167", "\u3156": "\u1168", "\u3157": "\u1169",
    "\u3158": "\u116a", "\u3159": "\u116b", "\u315a": "\u116c", "\u315b": "\u116d",
    "\u315c": "\u116e", "\u315e": "\u1170", "\u315f": "\u1171", "\u3160": "\u1172",
    "\u3161": "\u1173", "\u3162": "\u1174", "\u3163": "\u1175",
  };
  const TONE_DIGITS = {
    "1": "1", "\u02c6": "1", "\ua788": "1",
    "2": "2", "\u02cb": "2", "`": "2", "\u02ce": "2",
    "3": "3",
    "4": "4", "\u02ca": "4", "\u02cf": "4",
    "5": "5", "\u02c9": "5", "\u02cd": "5",
  };
  const TONE_MARKS = { 1: "\u0302", 2: "\u0300", 3: "", 4: "\u0301", 5: "\u0304" };
  const TONE_PRIORITY = ["a", "e", "o", "u", "i", "n", "m"];
  // Tone-sandhi tables come from the core engine (web-ime-core.js, loaded first),
  // so the browser keeps one copy of shared/tli-sandhi.json.
  const sandhiTables = () => TangliengimImeCore.TAIPEI_SANDHI;
  const PUNCTUATION = /[\p{Punctuation}\p{Symbol}]/u;
  const HANRI_CHAR = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\u{20000}-\u{3134F}]/u;
  const HANGUL_READING_CHAR = /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7A3]/u;
  const ANNOTATION_TONE_CHAR = /[12345ˆˋ`ˊˉꞈˎˏˍ]/u;
  const AUDIO_PHRASE_BOUNDARIES = new Set([
    ",", "，", ".", "。", "!", "?", "！", "？", ":", "：", ";", "；",
    "-", "－", "—", "\n", "\r",
  ]);

  function punctuationTokenAt(text, index) {
    const char = text[index];
    let end = index + 1;
    if (char === "—" || char === "…") {
      while (text[end] === char) end += 1;
    }
    const continuation = char === "-" || ((char === "—" || char === "…") && end === index + 1);
    return { type: continuation ? "hyphen" : "separator", text: text.slice(index, end) };
  }

  function isExplicitApostropheToneOverride(key, reading) {
    return /^[’']/u.test(key) && [...key + reading].some((char) => toneDigit(char));
  }

  // A dictionary entry may span an apostrophe only when its reading has one too.
  function entrySpansUnwrittenApostrophe(matchedText, entry) {
    return /[’']/u.test(matchedText) && !/[’']/u.test(entry.reading || "");
  }

  function entryOpensNeutralDomain(matchedText) {
    return /[’']/u.test(matchedText);
  }

  function markNeutralDomainEntry(tokens, matchedText, syllablesBeforeApostrophe) {
    if (!entryOpensNeutralDomain(matchedText)) return tokens;
    const marked = tokens.map((token, index) => index >= syllablesBeforeApostrophe
      ? { ...token, externalSandhi: false, apostropheToneOverride: true }
      : token);
    marked.splice(syllablesBeforeApostrophe, 0, { type: "separator", text: "’" });
    return marked;
  }

  function attachedToneOverrideAt(text, index, imeCore, findOverrideAt) {
    const match = findOverrideAt(text, index);
    if (match?.entry && isExplicitApostropheToneOverride(text.slice(index, match.end), match.entry.reading || "")) return match;
    // The two standard exceptions also retain explicitly typed tones.
    const unit = readingUnitAt(text, index + 1, imeCore);
    if (unit && ["ᄅᆤ", "뽀"].includes(unit.text) && toneDigit(text[unit.end])) {
      return { entry: { reading: text.slice(index + 1, unit.end + 1) }, end: unit.end + 1 };
    }
    return null;
  }

  function toneDigit(char) {
    return TONE_DIGITS[char] || "";
  }

  function markTargetIndex(body) {
    const lower = body.toLowerCase();
    for (const letter of TONE_PRIORITY) {
      const indexes = [];
      for (let index = 0; index < lower.length; index += 1) {
        if (lower[index] === letter && !/\p{Mark}/u.test(lower[index])) indexes.push(index);
      }
      if (indexes.length) return letter === "n" || letter === "m" ? indexes[Math.min(1, indexes.length - 1)] : indexes[0];
    }
    return [...body].findIndex((char) => /[A-Za-z]/.test(char));
  }

  function addCombiningMark(body, mark) {
    if (!mark) return body;
    const normalized = String(body || "").normalize("NFD");
    const index = markTargetIndex(normalized);
    if (index < 0) return normalized;
    let end = index + 1;
    while (end < normalized.length && /\p{Mark}/u.test(normalized[end])) {
      if (normalized[end] === mark) return normalized;
      end += 1;
    }
    return `${normalized.slice(0, end)}${mark}${normalized.slice(end)}`;
  }

  function nasalize(rime) {
    return addCombiningMark(rime, "\u0330");
  }

  function applyTone(body, tone) {
    return addCombiningMark(body, TONE_MARKS[String(tone || "3")] || "");
  }

  function stripToneMarks(body) {
    return String(body || "").normalize("NFD").replace(/[\u0300\u0301\u0302\u0304]/g, "");
  }

  function decomposeSyllable(char) {
    const code = char?.codePointAt(0);
    if (code === undefined || code < 0xac00 || code > 0xd7a3) return null;
    const offset = code - 0xac00;
    return [
      INITIALS[Math.floor(offset / 588)],
      MEDIALS[Math.floor((offset % 588) / 28)],
      FINALS[offset % 28],
    ];
  }

  function glideNullInitial(initial, medial, rime) {
    if (initial !== "\u110b" || ["\u1175", "\u116e", "\u1174"].includes(medial)) return rime;
    if (rime.startsWith("i")) return `y${rime.slice(1)}`;
    if (rime.startsWith("u")) return `w${rime.slice(1)}`;
    return rime;
  }

  function specialOrRime(medial, final) {
    if (medial !== "\u1165" && medial !== "\u1167") return null;
    const base = medial === "\u1165" ? "or" : "ior";
    if (final === "\u11af") return nasalize(base);
    if (final === "\u11b6") return `${nasalize(base)}h`;
    if (!final) return base;
    if (final === "\u11c2") return `${base}h`;
    if (final === "\u11bc") return `${base.slice(0, -1)}ng`;
    return `${base}${FINAL_ROMAN[final] || ""}`;
  }

  function clusterToRoman(initial, medial, final = "") {
    const onset = INITIAL_ROMAN[initial] ?? "";
    if (medial === "\u1173" && final === "\u11ab") return `${onset}n`;

    const special = specialOrRime(medial, final);
    if (special !== null) return `${onset}${glideNullInitial(initial, medial, special)}`;

    const vowel = MEDIAL_ROMAN[medial] ?? "";
    let rime = vowel;
    if (final === "\u11af") rime = nasalize(vowel);
    else if (final in L_CLUSTER_FINALS) rime = `${nasalize(vowel)}${L_CLUSTER_FINALS[final]}`;
    else rime = `${vowel}${FINAL_ROMAN[final] || ""}`;
    return `${onset}${glideNullInitial(initial, medial, rime)}`;
  }

  function unitParts(unit) {
    const text = String(unit || "");
    const decomposed = text.length === 1 ? decomposeSyllable(text) : null;
    if (decomposed) return decomposed;
    if (text[0] === "\u115f" && text[1] in MEDIAL_ROMAN) return ["\u110b", text[1], ""];
    if ((text[0] in INITIAL_ROMAN) && (text[1] in MEDIAL_ROMAN)) {
      return [text[0], text[1], text[2] || ""];
    }
    return null;
  }

  function composeAudioUnit(initial, medial, final = "") {
    const initialIndex = INITIALS.indexOf(initial);
    const medialIndex = MEDIALS.indexOf(medial);
    const finalIndex = FINALS.indexOf(final);
    if (initialIndex >= 0 && medialIndex >= 0 && finalIndex >= 0) {
      return String.fromCodePoint(0xac00 + (initialIndex * 21 + medialIndex) * 28 + finalIndex);
    }
    return `${initial}${medial}${final}`;
  }

  function canonicalizeAudioUnit(unit) {
    const text = String(unit || "");
    const parts = unitParts(text);
    if (!parts || parts[2] !== "\u11bc") return text;
    const equivalentMedial = {
      "\u1169": "\u1165",
      "\u116d": "\u1167",
    }[parts[1]];
    return equivalentMedial
      ? composeAudioUnit(parts[0], equivalentMedial, parts[2])
      : text;
  }

  function romanizeUnit(unit) {
    const text = String(unit || "").replaceAll("\u1159", "\u114c").replaceAll("\u3186", "\u3181");
    const parts = unitParts(text);
    if (parts) return clusterToRoman(parts[0], parts[1], parts[2]);
    if (text in COMPAT_INITIAL) return INITIAL_ROMAN[COMPAT_INITIAL[text]] ?? text;
    if (text in COMPAT_MEDIAL) return MEDIAL_ROMAN[COMPAT_MEDIAL[text]] ?? text;
    if (text === "\u3140") return "\u207fh";
    if (text in MEDIAL_ROMAN) return MEDIAL_ROMAN[text];
    return text;
  }

  function keyboardGuideRomanisation(unit) {
    const text = String(unit || "");
    if (text === "\u3147") return "-ng";
    if (text === "\u3181") return "ng-";
    if (text === "\u3161") return "\u2205";
    if (text in COMPAT_INITIAL || text in COMPAT_MEDIAL) return romanizeUnit(text);
    return "";
  }

  function readingUnitAt(text, index, imeCore) {
    if (text[index] === "\u115f" && text[index + 1] in MEDIAL_ROMAN) {
      return { text: text.slice(index, index + 2), end: index + 2, canCarryTone: true };
    }
    return imeCore.readingUnitAt(text, index);
  }

  function readingSegments(reading, imeCore) {
    const segments = [];
    const text = String(reading || "");
    let index = 0;
    while (index < text.length) {
      const unit = readingUnitAt(text, index, imeCore);
      if (!unit?.canCarryTone) {
        index += String.fromCodePoint(text.codePointAt(index)).length;
        continue;
      }
      const marker = text[unit.end];
      segments.push({ unit: unit.text, tone: toneDigit(marker) || "3" });
      index = unit.end + (toneDigit(marker) ? 1 : 0);
    }
    return segments;
  }

  function entrySegments(entry, imeCore) {
    const written = readingSegments(entry?.reading || entry?.raw?.reading || "", imeCore);
    const audio = entry?.audio;
    const lomariParts = String(entry?.lomari || "").split("-");
    if (written.length && lomariParts.length === written.length) {
      const selectedTones = audio?.segments?.length === written.length
        ? audio.segments.map((segment) => String(segment.tone || "3"))
        : written.map((segment) => segment.tone);
      return written.map((segment, index) => ({
        unit: segment.unit,
        tone: selectedTones[index],
        roman: stripToneMarks(lomariParts[index]),
      }));
    }
    if (audio?.segments?.length) {
      if (written.length === audio.segments.length) {
        return written.map((segment, index) => ({
          unit: segment.unit,
          tone: String(audio.segments[index].tone || segment.tone || "3"),
          roman: "",
        }));
      }
      return audio.segments.map((segment) => ({
        unit: segment.unit,
        tone: String(segment.tone || "3"),
        roman: "",
      }));
    }
    return written;
  }

  function checkedUnit(unit) {
    const parts = unitParts(unit);
    return Boolean(parts && sandhiTables().checkedFinals.has(parts[2]));
  }

  function sandhiTone(unit, tone) {
    const value = String(tone || "3");
    if (checkedUnit(unit)) return sandhiTables().checked[value] || value;
    return sandhiTables().open[value] || value;
  }

  function latinEnd(text, index) {
    let end = index;
    while (end < text.length && /[A-Za-z0-9]/.test(text[end])) end += 1;
    return end;
  }

  function parseHanriHangulAnnotationAt(text, index) {
    if (text[index] !== "[") return null;
    const close = text.indexOf("]", index + 1);
    if (close < 0) return null;

    const inner = text.slice(index + 1, close).trim();
    let split = 0;
    while (split < inner.length) {
      const char = String.fromCodePoint(inner.codePointAt(split));
      if (!HANRI_CHAR.test(char)) break;
      split += char.length;
    }
    if (split === 0 || split >= inner.length) return null;

    const hanri = inner.slice(0, split).trim();
    const reading = inner.slice(split).trim();
    let hasHangul = false;
    for (const char of reading) {
      if (HANGUL_READING_CHAR.test(char)) {
        hasHangul = true;
        continue;
      }
      if (ANNOTATION_TONE_CHAR.test(char) || /[\s’‘'\-–—]/u.test(char)) continue;
      return null;
    }
    if (!hanri || !reading || !hasHangul) return null;
    const readingStart = text.indexOf(reading, index + 1 + split);
    return { hanri, reading, readingStart, end: close + 1 };
  }

  function annotationReadingWithRememberedTones(text, annotation, imeCore, findRememberedHangulEntryAt) {
    const { reading, readingStart } = annotation;
    const rememberedTones = new Map();
    let result = "";
    for (let index = 0; index < reading.length;) {
      const unit = readingUnitAt(reading, index, imeCore);
      if (unit?.canCarryTone) {
        const visibleTone = toneDigit(reading[unit.end]);
        const remembered = findRememberedHangulEntryAt(text, readingStart + index);
        if (remembered && remembered.end <= readingStart + reading.length) {
          // A candidate selection can remember several syllables as one span.
          let offset = index;
          const selectedTones = [];
          for (const segment of readingSegments(remembered.entry?.reading, imeCore)) {
            const selectedUnit = readingUnitAt(reading, offset, imeCore);
            if (selectedUnit?.text !== segment.unit) break;
            selectedTones.push([offset, segment.tone]);
            offset = selectedUnit.end;
          }
          if (offset === remembered.end - readingStart) {
            for (const [position, tone] of selectedTones) rememberedTones.set(position, tone);
          }
        }
        result += unit.text + (visibleTone ? reading[unit.end] : rememberedTones.get(index) || "");
        index = unit.end + (visibleTone ? 1 : 0);
      } else {
        const char = String.fromCodePoint(reading.codePointAt(index));
        result += char;
        index += char.length;
      }
    }
    return result;
  }

  function createRenderer({
    imeCore,
    findHanriEntry,
    findHangulOverride,
    findHangulOverrideAt = () => null,
    findRememberedHangulEntryAt = () => null,
    findUnitRoman = () => "",
    findJamoLomari = () => "",
    getSandhiMode = () => "taipei",
  }) {
    function syllablesForEntry(entry, protectFinal) {
      const segments = entrySegments(entry, imeCore);
      return segments.map((segment, index) => ({
        type: "syllable",
        unit: segment.unit,
        tone: segment.tone,
        roman: segment.roman || "",
        externalSandhi: !protectFinal && !entry.autoSandhi && index === segments.length - 1,
        fromTsv: true,
        // A word's own last syllable carries its citation tone, not a sandhi tone.
        citationFinal: index === segments.length - 1,
      }));
    }

    function attachSourcePositions(tokens, text, start, end) {
      let sourceIndex = start;
      return tokens.map((token) => {
        if (token.type !== "syllable") return token;
        const sourceUnit = readingUnitAt(text, sourceIndex, imeCore);
        if (!sourceUnit?.canCarryTone || sourceUnit.text !== token.unit || sourceUnit.end > end) return token;
        const positioned = { ...token, sourceStart: sourceIndex, sourceEnd: sourceUnit.end };
        sourceIndex = sourceUnit.end + (toneDigit(text[sourceUnit.end]) ? 1 : 0);
        return positioned;
      });
    }

    function syllablesBeforeApostrophe(entry) {
      const before = String(entry.reading || "").split(/[’']/u)[0];
      return tokensForExplicitReading(before).filter((token) => token.type === "syllable").length;
    }

    function tokensForExplicitReading(reading) {
      const tokens = [];
      let index = 0;
      while (index < reading.length) {
        const unit = readingUnitAt(reading, index, imeCore);
        if (unit?.canCarryTone) {
          const marker = reading[unit.end];
          const explicitTone = toneDigit(marker);
          tokens.push({
            type: "syllable",
            unit: unit.text,
            tone: explicitTone || "3",
            externalSandhi: false,
            fromTsv: true,
          });
          index = unit.end + (explicitTone ? 1 : 0);
          continue;
        }

        const char = String.fromCodePoint(reading.codePointAt(index));
        const jamoLomari = findJamoLomari(char);
        if (jamoLomari) tokens.push({ type: "word", text: jamoLomari });
        else if (PUNCTUATION.test(char)) {
          const token = punctuationTokenAt(reading, index);
          tokens.push(token);
          index += token.text.length;
          continue;
        } else if (/\s/u.test(char)) tokens.push({ type: "separator", text: char });
        else tokens.push({ type: "literal", text: char });
        index += char.length;
      }
      // As written, the reading's last syllable has its citation tone (see applySingaporeDisplay).
      const last = tokens.findLastIndex((token) => token.type === "syllable");
      if (last >= 0) tokens[last] = { ...tokens[last], citationFinal: true };
      return tokens;
    }

    function tokenize(text) {
      const tokens = [];
      let index = 0;
      while (index < text.length) {
        const code = text.codePointAt(index);
        if (code === undefined) break;
        const char = String.fromCodePoint(code);

        const annotation = parseHanriHangulAnnotationAt(text, index);
        if (annotation) {
          const reading = annotationReadingWithRememberedTones(text, annotation, imeCore, findRememberedHangulEntryAt);
          const annotationTokens = tokensForExplicitReading(reading);
          if (
            punctuationTokenAt(text, annotation.end).type === "hyphen"
            && ![...reading].some((item) => ANNOTATION_TONE_CHAR.test(item))
          ) {
            let finalSyllable = annotationTokens.length - 1;
            while (finalSyllable >= 0 && annotationTokens[finalSyllable].type !== "syllable") finalSyllable -= 1;
            if (finalSyllable >= 0) {
              const token = annotationTokens[finalSyllable];
              annotationTokens[finalSyllable] = { ...token, tone: sandhiTone(token.unit, token.tone), citationFinal: false };
            }
          }
          tokens.push(...annotationTokens);
          index = annotation.end;
          continue;
        }

        if (char === "’" || char === "'") {
          tokens.push({ type: "separator", text: char });
          const attached = attachedToneOverrideAt(text, index, imeCore, findHangulOverrideAt);
          if (attached) {
            const attachedTokens = tokensForExplicitReading(attached.entry.reading)
              .filter((token) => token.text !== "’" && token.text !== "'")
              .map((token) => ({ ...token, apostropheToneOverride: true }));
            tokens.push(...attachSourcePositions(attachedTokens, text, index + 1, attached.end));
            index = attached.end;
          } else {
            index += char.length;
          }
          continue;
        }

        const hanriEntry = findHanriEntry(text, index);
        const hanriMatch = hanriEntry ? text.slice(index, index + hanriEntry.hanri.length) : "";
        if (hanriEntry && !entrySpansUnwrittenApostrophe(hanriMatch, hanriEntry)) {
          tokens.push(...markNeutralDomainEntry(syllablesForEntry(hanriEntry, false), hanriMatch, syllablesBeforeApostrophe(hanriEntry)));
          index += hanriEntry.hanri.length;
          continue;
        }

        const unit = readingUnitAt(text, index, imeCore);
        if (unit?.canCarryTone) {
          const marker = text[unit.end];
          const explicitTone = toneDigit(marker);
          if (explicitTone) {
            tokens.push({
              type: "syllable",
              unit: unit.text,
              tone: explicitTone,
              externalSandhi: false,
              fromTsv: false,
              sourceStart: index,
              sourceEnd: unit.end,
            });
            index = unit.end + 1;
            continue;
          }

          const overrideMatch = findHangulOverrideAt(text, index);
          if (overrideMatch?.entry && !entrySpansUnwrittenApostrophe(text.slice(index, overrideMatch.end), overrideMatch.entry)) {
            tokens.push(...attachSourcePositions(
              markNeutralDomainEntry(syllablesForEntry(overrideMatch.entry, overrideMatch.preserveTones), text.slice(index, overrideMatch.end), syllablesBeforeApostrophe(overrideMatch.entry)),
              text,
              index,
              overrideMatch.end
            ));
            index = overrideMatch.end;
            continue;
          }

          const override = findHangulOverride(unit.text);
          if (override) {
            tokens.push(...attachSourcePositions(syllablesForEntry(override, false), text, index, unit.end));
          } else {
            tokens.push({
              type: "syllable",
              unit: unit.text,
              tone: "3",
              externalSandhi: false,
              fromTsv: false,
              sourceStart: index,
              sourceEnd: unit.end,
            });
          }
          index = unit.end;
          continue;
        }

        const jamoLomari = findJamoLomari(char);
        if (jamoLomari) {
          tokens.push({ type: "word", text: jamoLomari });
          index += char.length;
          continue;
        }

        if (/[A-Za-z0-9]/.test(char)) {
          const end = latinEnd(text, index);
          tokens.push({ type: "word", text: text.slice(index, end) });
          index = end;
          continue;
        }

        if (PUNCTUATION.test(char)) {
          const token = punctuationTokenAt(text, index);
          tokens.push(token);
          index += token.text.length;
          continue;
        } else if (/\s/u.test(char)) tokens.push({ type: "separator", text: char });
        else tokens.push({ type: "literal", text: char });
        index += char.length;
      }
      let postApostrophe = false;
      return tokens.map((token) => {
        if (token.text === "’" || token.text === "'") postApostrophe = true;
        else if (["separator", "hyphen"].includes(token.type)) postApostrophe = false;
        if (postApostrophe && token.type === "syllable") {
          return { ...token, tone: token.apostropheToneOverride ? token.tone : "3", externalSandhi: false };
        }
        return token;
      });
    }

    function applyExternalSandhi(tokens) {
      return tokens.map((token, index) => {
        if (!token.externalSandhi) return token;
        const next = tokens[index + 1];
        if (!next || !["syllable", "word", "hyphen"].includes(next.type)) return token;
        return { ...token, tone: sandhiTone(token.unit, token.tone), citationFinal: false };
      });
    }

    // Singapore sandhi, shown when the reader picks it (shared/web-sandhi-preference.js): 1 -> 5 ->
    // 3 -> 2 -> 4 -> 3 differs from Taipei only in open 2 -> 4, so an open syllable showing sandhi
    // tone 1 and joined to what follows shows 4. A word's own final citation tone 1 (真) stays 1,
    // and checked syllables keep 1 <-> 3. Mirrors visible_text_to_audio_segments() in
    // desktop/tangliengim_engine.py; what is typed and stored is never changed.
    // Such a syllable is marked varies in both modes, so its tone can be coloured
    // (.tli-sandhi-varies) as one that differs by variety.
    function applySingaporeDisplay(tokens) {
      const singapore = getSandhiMode() === "singapore";
      return tokens.map((token, index) => {
        if (token.type !== "syllable" || String(token.tone) !== "1" || token.citationFinal) return token;
        if (imeCore.isCheckedFinalUnit(token.unit)) return token;
        const next = tokens[index + 1];
        if (!next || !["syllable", "word", "hyphen"].includes(next.type)) return token;
        return { ...token, tone: singapore ? "4" : token.tone, varies: true };
      });
    }

    const shownTokens = (normalizedText) => applySingaporeDisplay(applyExternalSandhi(tokenize(normalizedText)));

    // The Lomari as parts: [{text, varies}], varies marking a syllable whose tone differs by
    // sandhi variety. render() joins them.
    function renderParts(text) {
      const normalizedText = imeCore.normalizeApostrophes(text);
      const tokens = shownTokens(normalizedText);
      const output = [];
      const varying = new Set();
      let previousWasWord = false;
      const appendPronunciation = (value) => {
        const rendered = String(value || "");
        if (output.at(-1) === "’" && rendered.startsWith("’")) {
          output.push(rendered.slice(1));
        } else {
          output.push(rendered);
        }
      };
      for (const token of tokens) {
        if (token.type === "syllable") {
          if (previousWasWord) output.push("-");
          appendPronunciation(
            applyTone(token.roman || findUnitRoman(token.unit) || romanizeUnit(token.unit), token.tone)
          );
          if (token.varies) varying.add(output.length - 1);
          previousWasWord = true;
        } else if (token.type === "word") {
          if (previousWasWord) output.push("-");
          appendPronunciation(token.text);
          previousWasWord = true;
        } else if (token.type === "hyphen") {
          output.push(token.text);
          previousWasWord = false;
        } else {
          output.push(token.text);
          previousWasWord = false;
        }
      }
      return output.map((part, index) => ({ text: part, varies: varying.has(index) }));
    }

    function render(text) {
      return renderParts(text).map((part) => part.text).join("");
    }

    function resolvedHangulToneSpans(text) {
      const normalizedText = imeCore.normalizeApostrophes(text);
      return shownTokens(normalizedText)
        .filter((token) => token.type === "syllable" && Number.isInteger(token.sourceStart))
        .map((token) => ({
          start: token.sourceStart,
          end: token.sourceEnd,
          hangul: token.unit,
          reading: `${token.unit}${token.tone}`,
          varies: Boolean(token.varies),
        }));
    }

    // The Lomari preview as DOM: in a varying syllable, the vowel carrying its tone (with any
    // marks on it) is in the accent colour, as on the site's pages.
    function renderPreview(target, text) {
      const nodes = [];
      for (const part of renderParts(text)) {
        // applyTone() writes the tone as a combining mark, so the text keeps its own form here.
        const syllable = part.text;
        const mark = part.varies ? syllable.search(/[̂́]/u) : -1;
        if (mark < 0) {
          if (!part.varies) { nodes.push(syllable); continue; }
          const whole = document.createElement("span");
          whole.className = "tli-sandhi-varies";
          whole.textContent = syllable;
          nodes.push(whole);
          continue;
        }
        let start = mark;
        while (start > 0 && /[̀-ͯ]/u.test(syllable[start])) start -= 1;
        let end = mark + 1;
        while (end < syllable.length && /[̀-ͯ]/u.test(syllable[end])) end += 1;
        // The vowel's real text (with any nasal tilde) is kept for selecting and copying but drawn
        // invisibly; CSS draws it again cut in two, the letter in the normal colour and the
        // accent in the accent colour (.tli-lomari-tone in shared/web-site-navigation.css).
        const vowel = syllable.slice(start, end);
        const letter = String.fromCodePoint(vowel.codePointAt(0));
        const tone = document.createElement("span");
        tone.className = "tli-lomari-tone";
        tone.textContent = vowel;
        tone.dataset.toneText = vowel;
        if (letter !== letter.toLowerCase()) tone.dataset.toneUpper = "";
        nodes.push(syllable.slice(0, start), tone, syllable.slice(end));
      }
      target.replaceChildren(...nodes);
    }

    return { render, renderParts, renderPreview, resolvedHangulToneSpans };
  }

  // The clips to play for a sandhi preference: an entry's Singapore clips when the preference is
  // Singapore and the entry has them, otherwise its own (Taipei) clips.
  function audioForSandhiMode(audio, mode) {
    if (mode === "singapore" && audio?.singapore) return audio.singapore;
    return audio;
  }

  // Match desktop AUDIO_SUFFIX_INITIALS, including the pronounced ng onset, which carries
  // over to 仔 and 个 but not to ’에. Final ㄹ, ㅎ and ㅀ never carry over.
  const suffixInitials = {
    "ᆨ": "ᄀ", "ᆫ": "ᄂ", "ᆮ": "ᄄ", "ᆷ": "ᄆ",
    "ᆸ": "ᄇ", "ᆼ": "ᅌ",
  };

  // Grammar words (什 底 佮/徦 遮/才 遐 咧 閣 欲 較 猶) keep a short, flat tone 1 when they lose
  // their ㅎ. Matches is_grammar_final_h() and its lists in the desktop engine.
  const GRAMMAR_FINAL_H = new Set("싷돟갛쟣햫렣곻뼇캏얗");
  const GRAMMAR_FINAL_H_BEFORE = { 싷: ["밓"], 돟: ["위", "롷"] };
  const CLASSIFIER_BEFORE = new Set([
    "짇3", "짇1", "능3", "살5", "시2", "꺼3", "락3", "칟1", "뵣1", "ᄀᅷ1", "잡3", "밯1",
    "귀1", "힏1", "뮈1", "돠3",
  ]);

  function isGrammarFinalH(segments, index, joined) {
    const { unit } = segments[index];
    if (!GRAMMAR_FINAL_H.has(unit)) return false;
    const next = segments[index + 1];
    const nextTone = String(next?.tone);
    if (GRAMMAR_FINAL_H_BEFORE[unit]) return GRAMMAR_FINAL_H_BEFORE[unit].includes(next?.unit);
    if (unit === "갛") {
      return !(next?.unit === "아"
        || (next?.unit === "이" && (nextTone === "2" || nextTone === "3"))
        || (next?.unit === "쟣" && nextTone === "3" && !joined.has(index + 1)));
    }
    if (unit === "쟣" && joined.has(index - 1)) {
      const previous = segments[index - 1];
      return !CLASSIFIER_BEFORE.has(`${previous.unit}${String(previous.tone) === "4" ? "1" : previous.tone}`);
    }
    return true;
  }

  function createAudioPlanner({
    imeCore,
    getSandhiMode = () => "taipei",
    findHanriEntry = () => null,
    findReadingEntry = () => null,
    findHangulOverrideAt = () => null,
    findRememberedHangulEntryAt = () => null,
    findJamoAudio = () => null,
    findRawHangulAudio = () => null,
    normalizeReadingToneKey = (value) => String(value || ""),
  }) {
    function normalizeAudioSegments(audio) {
      if (audio?.segments?.length) return audio.segments;
      return (audio?.files || []).map((file) => ({
        file,
        trimStart: false,
        trimEnd: false,
        speed: 1,
        shortOverlapFinal: false,
        englishClusterHelper: false,
      }));
    }

    function audioForCurrentSandhiMode(audio) {
      return audioForSandhiMode(audio, getSandhiMode());
    }

    function dictionaryAudioPath(file) {
      const value = String(file || "");
      if (!value || /^https?:\/\//i.test(value) || value.startsWith("/")) return value;
      return `/${value}`;
    }

    function rawAudioForUnitTone(unit, tone) {
      const originalUnit = String(unit || "");
      const canonicalUnit = canonicalizeAudioUnit(originalUnit);
      const toneDigit = String(tone || "3");
      return findRawHangulAudio(`${canonicalUnit}${toneDigit}`)
        || (canonicalUnit !== originalUnit ? findRawHangulAudio(`${originalUnit}${toneDigit}`) : null);
    }

    function appendAudioMetadata(audioMetadata, segments, missing) {
      const audio = audioForCurrentSandhiMode(audioMetadata);
      const audioSegments = normalizeAudioSegments(audio).map((segment) => ({
        ...segment,
        file: dictionaryAudioPath(segment.file),
      }));
      const start = segments.length;
      if (audioSegments.length) segments.push(...audioSegments);
      for (const item of audio?.missing || []) {
        if (!missing.includes(item)) missing.push(item);
      }
      return { start, end: segments.length };
    }

    function appendEntryAudio(entry, segments, missing) {
      const directAudio = audioForCurrentSandhiMode(entry?.audio);
      if (normalizeAudioSegments(directAudio).length || directAudio?.missing?.length) {
        return appendAudioMetadata(entry.audio, segments, missing);
      }

      const start = segments.length;
      const reading = String(entry?.reading || "");
      for (let index = 0; index < reading.length;) {
        const unit = imeCore.readingUnitAt(reading, index);
        if (!unit?.canCarryTone) {
          index += String.fromCodePoint(reading.codePointAt(index)).length;
          continue;
        }
        const end = imeCore.readingUnitToneEnd(reading, unit);
        const normalized = normalizeReadingToneKey(reading.slice(index, end));
        const tone = /[12345]$/u.test(normalized) ? normalized.at(-1) : "3";
        const audio = rawAudioForUnitTone(unit.text, tone);
        if (audio) appendAudioMetadata(audio, segments, missing);
        else if (!missing.includes(reading.slice(index, end))) missing.push(reading.slice(index, end));
        index = end;
      }
      return { start, end: segments.length };
    }

    function withAudioTone(segment, tone, unit = segment.unit) {
      const audio = audioForCurrentSandhiMode(rawAudioForUnitTone(unit, tone));
      const replacement = normalizeAudioSegments(audio)[0];
      if (!replacement) return { ...segment, tone: String(tone) };
      return {
        ...replacement,
        // Tone recordings are standalone; keep this occurrence's phrase timing.
        ...segment,
        unit,
        tone: String(tone),
        file: dictionaryAudioPath(replacement.file),
      };
    }

    function applyPendingSandhi(chunk, segments) {
      if (!chunk || chunk.end <= chunk.start) return;
      const finalIndex = chunk.end - 1;
      const finalSegment = segments[finalIndex];
      if (!finalSegment?.unit || !finalSegment?.tone) return;
      const sandhiTone = imeCore.citationToTaipeiSandhiTone(finalSegment.unit, finalSegment.tone);
      segments[finalIndex] = withAudioTone(finalSegment, sandhiTone);
    }

    function connectAudioChunk(previous, next, segments, connections) {
      if (!previous?.canSandhi || next.end <= next.start) return;
      applyPendingSandhi(previous, segments);
      connections.push({ previous, next });
    }

    function connectAudioTiming(previous, next, segments) {
      if (!previous || previous.end <= previous.start || next.end <= next.start) return;
      const previousIndex = previous.end - 1;
      segments[previousIndex] = { ...segments[previousIndex], trimEnd: true };
      segments[next.start] = { ...segments[next.start], trimStart: true };
    }

    // 읗ˆ plays as 으ˋ before a directly connected syllable (桌頂 is 도2 + 뎽2), or as a short 으ˆ
    // (tone "1s") in a grammar word (底位 is 도1s + 위5). Only tone 1, the
    // sandhi form of citation tone 3, loses its ㅎ: tone 3 keeps it, and so does a final -읗.
    // Runs after sandhi, because the ㅎ still decides the tone class. An open syllable with no
    // recording keeps the ㅎ one. Matches silence_connected_final_h() in the desktop engine.
    function silenceConnectedFinalH(segments, joined) {
      return segments.flatMap((segment, index) => {
        const parts = unitParts(segment.unit);
        if (!joined.has(index) || String(segment.tone) !== "1" || parts?.[2] !== "ᇂ") return [segment];
        const unit = composeAudioUnit(parts[0], parts[1]);
        if (unit === "으") return []; // 으 is silent.
        const tone = isGrammarFinalH(segments, index, joined) ? "1s" : "2";
        const audio = audioForCurrentSandhiMode(rawAudioForUnitTone(unit, tone));
        if (!normalizeAudioSegments(audio).length) return [segment];
        return [{ ...withAudioTone(segment, tone, unit), shortOverlapFinal: false }];
      });
    }

    function applySingaporeCrossChunkTones(connections, segments) {
      const linkedChunks = new Set(connections.map(({ previous }) => previous));
      for (let index = connections.length - 1; index >= 0; index -= 1) {
        const { previous, next } = connections[index];
        const segment = segments[previous.end - 1];
        const following = segments[next.start];
        if (!segment || !following || segment.tone !== "1" || imeCore.isCheckedFinalUnit(segment.unit)) continue;
        const tone = imeCore.singaporeTone1AudioReplacement(
          following.unit,
          following.tone,
          !linkedChunks.has(next)
        );
        segments[previous.end - 1] = withAudioTone(segment, tone);
      }
    }

    function plan(text) {
      text = imeCore.normalizeApostrophes(text);
      const segments = [];
      const missing = [];
      let index = 0;
      let pendingChunk = null;
      let phraseChunk = null;
      let postApostrophe = false;
      const connections = [];

      let connected = false;
      let emitted = false;
      // Indexes of segments whose next syllable follows directly.
      const joined = new Set();

      function applySuffixAudio(chunk, hanri) {
        const chars = [...hanri];
        if (chars.length && chars.length !== chunk.end - chunk.start) return;
        for (let i = chunk.start; i < chunk.end; i += 1) {
          const segment = segments[i];
          const char = chars[i - chunk.start];
          const isA = segment.unit === "아" && (chars.length ? char === "仔" : segment.tone === "2");
          const possessive = i === chunk.start && text.startsWith("’에", index);
          const isE = segment.unit === "에" && (possessive || (chars.length ? char === "个" : segment.tone === "4"));
          if (!isA && !isE) continue;
          if (i === chunk.start && !connected) continue;
          const initial = suffixInitials[unitParts(segments[i - 1]?.unit)?.[2]];
          if (possessive && initial === "ᅌ") continue;
          if (initial) segments[i] = withAudioTone(segment, segment.tone, composeAudioUnit(initial, isA ? "ᅡ" : "ᅦ"));
        }
      }

      function appendChunk(chunk, canSandhi, apostropheToneOverride = false, hanri = "") {
        if (chunk.end <= chunk.start) return;
        emitted = true;
        if (connected && !/[’']/u.test(text[index])) joined.add(chunk.start - 1);
        for (let i = chunk.start; i < chunk.end - 1; i += 1) joined.add(i);
        applySuffixAudio(chunk, hanri);
        if (postApostrophe) {
          if (!apostropheToneOverride) {
            for (let offset = chunk.start; offset < chunk.end; offset += 1) {
              segments[offset] = withAudioTone(segments[offset], "3");
            }
          }
          canSandhi = false;
        }
        connectAudioChunk(pendingChunk, chunk, segments, connections);
        connectAudioTiming(phraseChunk, chunk, segments);
        phraseChunk = chunk;
        pendingChunk = canSandhi ? { ...chunk, canSandhi: true } : null;
      }

      while (index < text.length) {
        // A separator or an unknown character breaks onset inheritance.
        connected = emitted;
        emitted = false;
        const code = text.codePointAt(index);
        if (code === undefined) break;
        const char = String.fromCodePoint(code);

        const annotation = parseHanriHangulAnnotationAt(text, index);
        if (annotation) {
          const reading = annotationReadingWithRememberedTones(text, annotation, imeCore, findRememberedHangulEntryAt);
          const chunk = appendEntryAudio({ reading }, segments, missing);
          if (
            punctuationTokenAt(text, annotation.end).type === "hyphen"
            && ![...reading].some((item) => ANNOTATION_TONE_CHAR.test(item))
          ) {
            applyPendingSandhi(chunk, segments);
          }
          appendChunk(chunk, false, false, annotation.hanri);
          index = annotation.end;
          continue;
        }

        if (char === "’" || char === "'") {
          pendingChunk = null;
          postApostrophe = true;
          const attached = attachedToneOverrideAt(text, index, imeCore, findHangulOverrideAt);
          if (attached) {
            appendChunk(appendEntryAudio(attached.entry, segments, missing), false, true);
            index = attached.end;
          } else if (text[index + 1] === "에") {
            // The possessive particle retains neutral tone and blocks sandhi.
            appendChunk(appendEntryAudio({ reading: "에3" }, segments, missing), false);
            index = imeCore.readingUnitToneEnd(text, imeCore.readingUnitAt(text, index + 1));
          } else {
            index += char.length;
          }
          continue;
        }
        if (PUNCTUATION.test(char) || /\s/u.test(char)) postApostrophe = false;
        if (punctuationTokenAt(text, index).type === "hyphen") {
          if (connected) joined.add(segments.length - 1);
          applyPendingSandhi(pendingChunk, segments);
          pendingChunk = null;
          if (AUDIO_PHRASE_BOUNDARIES.has(char)) phraseChunk = null;
          index += char.length;
          continue;
        }
        if (AUDIO_PHRASE_BOUNDARIES.has(char)) {
          pendingChunk = null;
          phraseChunk = null;
          index += punctuationTokenAt(text, index).text.length;
          continue;
        }
        if (/\s|\p{Punctuation}/u.test(char)) {
          pendingChunk = null;
          index += punctuationTokenAt(text, index).text.length;
          continue;
        }

        const unit = imeCore.readingUnitAt(text, index);
        const jamoAudio = unit?.canCarryTone ? null : findJamoAudio(char);
        if (jamoAudio) {
          appendChunk(appendAudioMetadata(jamoAudio, segments, missing), false);
          index += char.length;
          continue;
        }

        const hanriEntry = findHanriEntry(text, index);
        const hanriMatch = hanriEntry ? text.slice(index, index + hanriEntry.hanri.length) : "";
        if (hanriEntry && !entrySpansUnwrittenApostrophe(hanriMatch, hanriEntry)) {
          const opensNeutral = entryOpensNeutralDomain(hanriMatch);
          appendChunk(appendEntryAudio(hanriEntry, segments, missing), !hanriEntry.autoSandhi && !opensNeutral, false, hanriEntry.hanri);
          if (opensNeutral) postApostrophe = true;
          index += hanriEntry.hanri.length;
          continue;
        }

        if (unit?.canCarryTone) {
          const end = imeCore.readingUnitToneEnd(text, unit);
          const raw = text.slice(index, end);
          const hasExplicitTone = end > unit.end;
          if (!hasExplicitTone) {
            const overrideMatch = findHangulOverrideAt(text, index);
            if (overrideMatch?.entry && !entrySpansUnwrittenApostrophe(text.slice(index, overrideMatch.end), overrideMatch.entry)) {
              const opensNeutral = entryOpensNeutralDomain(text.slice(index, overrideMatch.end));
              appendChunk(appendEntryAudio(overrideMatch.entry, segments, missing), !overrideMatch.preserveTones && !opensNeutral);
              if (opensNeutral) postApostrophe = true;
              index = overrideMatch.end;
              continue;
            }
          }

          const entry = findReadingEntry(raw) || findReadingEntry(unit.text);
          if (entry) {
            appendChunk(appendAudioMetadata(entry.audio, segments, missing), !hasExplicitTone);
          } else {
            const normalizedRaw = normalizeReadingToneKey(raw);
            const audioKey = /[12345]$/u.test(normalizedRaw) ? normalizedRaw : `${unit.text}3`;
            const audioTone = /[12345]$/u.test(audioKey) ? audioKey.at(-1) : "3";
            const audioUnit = /[12345]$/u.test(audioKey) ? audioKey.slice(0, -1) : audioKey;
            const rawAudio = rawAudioForUnitTone(audioUnit, audioTone);
            if (rawAudio) appendChunk(appendAudioMetadata(rawAudio, segments, missing), false);
            else {
              if (!missing.includes(raw)) missing.push(raw);
              pendingChunk = null;
            }
          }
          index = end;
          continue;
        }

        if (/[A-Za-z0-9]/.test(char)) {
          let end = index + char.length;
          while (end < text.length) {
            const next = String.fromCodePoint(text.codePointAt(end));
            if (!/[A-Za-z0-9]/.test(next)) break;
            end += next.length;
          }
          const word = text.slice(index, end);
          if (!missing.includes(word)) missing.push(word);
          if (connected) joined.add(segments.length - 1);
          applyPendingSandhi(pendingChunk, segments);
          pendingChunk = null;
          index = end;
          continue;
        }

        if (!missing.includes(char)) missing.push(char);
        pendingChunk = null;
        index += char.length;
      }

      if (getSandhiMode() === "singapore") {
        applySingaporeCrossChunkTones(connections, segments);
      }
      return { segments: silenceConnectedFinalH(segments, joined), missing };
    }

    return { plan };
  }

  return { applyTone, audioForSandhiMode, canonicalizeAudioUnit, createAudioPlanner, createRenderer, keyboardGuideRomanisation, romanizeUnit };
})();

window.TangliengimPhoneticOutput = TangliengimPhoneticOutput;
