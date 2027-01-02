(() => {
  const requested = new URLSearchParams(location.search).get("lang");
  const language = location.pathname.startsWith("/zh-hant/") ? "zh-Hant"
    : location.pathname.startsWith("/zh-hans/") ? "zh-Hans"
    : ["zh-Hant", "zh-Hans"].includes(requested) ? requested : "en";
  const simplified = language === "zh-Hans";
  const messages = {
    "Follow lyrics": ["提詞", "提词"], "Follow along": ["導讀", "导读"],
    "Play": ["播放", "播放"], "Pause": ["暫停", "暂停"], "Play (space)": ["播放（空白鍵）", "播放（空格键）"],
    "Pause (space)": ["暫停（空白鍵）", "暂停（空格键）"],
    "Original version": ["原版", "原版"],
    "Fong Fei-fei version": ["鳳飛飛版", "凤飞飞版"],
    "Wu Bai version": ["伍佰版", "伍佰版"],
    "Dictionary": ["詞典", "词典"], "IME Pad": ["輸入法", "输入法"],
    "Download the Android keyboard (test build)": ["下載 Android 鍵盤（測試版）", "下载 Android 键盘（测试版）"],
    "Reset learned choices": ["重設選字記憶", "重置选字记忆"], "Learned choices reset": ["已重設選字記憶", "已重置选字记忆"],
    "Open IME": ["開啟輸入法", "打开输入法"], "Songs": ["歌曲", "歌曲"],
    "Hanri-Hangul mixed script": ["漢諺混寫", "汉谚混写"],
    "Skip to content": ["跳至內容", "跳至内容"], "Search": ["搜尋", "搜索"],
    "Hangul keyboard on": ["諺文鍵盤已開啟", "谚文键盘已开启"],
    "Hangul keyboard off": ["諺文鍵盤已關閉", "谚文键盘已关闭"],
    "Enable Hangul keyboard": ["啟用諺文鍵盤", "启用谚文键盘"],
    "Browse:": ["分類：", "分类："], "Food": ["飲食", "饮食"], "Place names": ["地名", "地名"], "Taiwan": ["台灣", "台湾"],
    "Password": ["密碼", "密码"],
    "Show password": ["顯示密碼", "显示密码"],
    "Remember password": ["記住密碼", "记住密码"],
    "Enter translator": ["進入翻譯器", "进入翻译器"], "Lock translator": ["鎖定翻譯器", "锁定翻译器"],
    "This translator is currently available to invited visitors.": ["本翻譯器目前僅供受邀訪客使用。", "本翻译器目前仅供受邀访客使用。"],
    "The translator could not be opened. Please try again.": ["無法開啟翻譯器，請重試。", "无法打开翻译器，请重试。"],
    "Unable to check the password. Please reload and try again.": ["無法驗證密碼，請重新載入後再試。", "无法验证密码，请重新加载后再试。"],
    "That password is not correct.": ["密碼不正確。", "密码不正确。"],
    "The dictionary could not be opened. Please try again.": ["無法開啟詞典，請重試。", "无法打开词典，请重试。"],
    "This website is still under construction. Entries, translations, and features are being actively refined.": ["本網站仍在建置中，詞條、翻譯與功能將持續完善。", "本网站仍在建设中，词条、翻译与功能将持续完善。"],
    "Search Hanri, Hangul, Lomari, or English": ["搜尋漢字、諺文、羅馬字或英文", "搜索汉字、谚文、罗马字或英文"],
    "Type 漢字, 한글, Lomari, or English": ["輸入漢字、諺文、羅馬字或英文", "输入汉字、谚文、罗马字或英文"],
    "Clear search": ["清除搜尋", "清除搜索"], "Clear text": ["清除文字", "清除文字"],
    "Hanri + Hangul": ["漢字＋諺文", "汉字＋谚文"], "Type here...": ["在此輸入…", "在此输入…"],
    "Sandhi:": ["變調：", "变调："], "Taipei": ["臺北", "台北"], "Singapore": ["新加坡", "新加坡"],
    "Keyboard guide": ["鍵盤初學", "键盘初学"], "Lomari mode": ["羅馬字提示", "罗马字提示"],
    "Lomari": ["羅馬字", "罗马字"], "English": ["英文", "英文"],
    "Listen": ["聆聽", "收听"], "Copy": ["複製", "复制"], "Stop": ["停止", "停止"],
    "Copy text": ["複製文字", "复制文字"], "Play audio": ["播放語音", "播放语音"], "Stop audio": ["停止語音", "停止语音"],
    "Loading dictionary...": ["正在載入詞典…", "正在加载词典…"], "Loading entries...": ["正在載入詞條…", "正在加载词条…"],
    "No matching entries yet": ["找不到相符詞條", "找不到匹配词条"],
    "This entry is not in the dictionary.": ["詞典中沒有這個詞條。", "词典中没有这个词条。"],
    "Try Hanri, Tangliengim Hangul, Lomari, or English meanings.": ["試試漢字、東寧音諺文、羅馬字或英文釋義。", "试试汉字、东宁音谚文、罗马字或英文释义。"],
    "Dictionary failed to load": ["詞典載入失敗", "词典加载失败"],
    "The dictionary could not load. Please refresh and try again.": ["無法載入詞典，請重新整理後再試。", "无法加载词典，请刷新后重试。"],
    "Reading copied": ["已複製讀音", "已复制读音"], "Text copied": ["已複製文字", "已复制文字"],
    "Could not copy reading": ["無法複製讀音", "无法复制读音"], "Could not play audio": ["無法播放語音", "无法播放语音"],
    "No audio for this reading": ["此讀音暫無語音", "此读音暂无语音"],
    "Copy link": ["複製連結", "复制链接"], "Link copied": ["已複製連結", "已复制链接"], "No text to share": ["沒有可分享的文字", "没有可分享的文字"],
    "This text is too long for a link": ["文字太長，無法放入連結", "文字太长，无法放入链接"],
    "Copied": ["已複製", "已复制"], "Could not copy": ["無法複製", "无法复制"],
    "No text to play": ["尚無可播放的文字", "尚无可播放的文字"],
    "Dictionary candidates unavailable; Hangul typing still works": ["無法載入詞典候選，仍可輸入諺文", "无法加载词典候选，仍可输入谚文"],
    "Listen to": ["聆聽", "收听"], "No audio for": ["暫無語音：", "暂无语音："],
    "Hanri": ["漢字", "汉字"], "Hangul": ["諺文", "谚文"], "Mixed": ["混寫", "混写"],
    // Dictionary results and entry pages (docs/dictionary-search-redesign-plan.md, "New labels").
    "First page": ["第一頁", "第一页"], "Previous page": ["上一頁", "上一页"], "Next page": ["下一頁", "下一页"],
    "Results per page": ["每頁結果數", "每页结果数"],
    "Try:": ["試試：", "试试："], "All": ["全部", "全部"],
    ", ": ["、", "、"],
    "Meaning": ["釋義", "释义"], "Meanings": ["釋義", "释义"], "Readings": ["讀音", "读音"], "Details": ["詳細資料", "详细资料"],
    "Individual characters": ["單字", "单字"],
    "Written forms": ["書寫形式", "书写形式"], "Traditional": ["繁體", "繁体"],
    "Hokkien": ["閩南語", "闽南语"], "Hokkien and Mandarin": ["閩南語與華語", "闽南语与华语"],
    "Mandarin": ["華語", "华语"], "Simplified": ["簡體", "简体"], "Formerly written": ["之前寫作", "之前写作"],
    "Categories": ["分類", "分类"], "Type": ["類型", "类型"], "Search the dictionary": ["搜尋詞典", "搜索词典"], "Search dictionary": ["搜尋詞典", "搜索词典"],
  };
  const text = value => {
    if (language === "en") return value;
    if (messages[value]) return messages[value][simplified ? 1 : 0];
    let match;
    if ((match = /^([\d,]+) entries, still growing$/.exec(value))) return `${match[1]} ${simplified ? "个词条，持续增加中" : "個詞條，持續增加中"}`;
    if ((match = /^([\d,]+) words?$/.exec(value))) return `${match[1]} ${simplified ? "个词" : "個詞"}`;
    if ((match = /^(\d+)–(\d+) of ([\d,]+) words$/.exec(value))) return simplified ? `第 ${match[1]}–${match[2]} 个词，共 ${match[3]} 个` : `第 ${match[1]}–${match[2]} 個詞，共 ${match[3]} 個`;
    // Why a group of dictionary results matches. The searched text may hold anything, so it is matched last.
    for (const [pattern, traditional, simple] of [
      [/^The word “(.*)”$/s, "詞條「$」", "词条“$”"],
      [/^Pronounced “(.*)”$/s, "讀音為「$」", "读音为“$”"],
      [/^Means “(.*)”$/s, "意思是「$」", "意思是“$”"],
      [/^“(.*)” in Mandarin$/s, "華語為「$」", "华语为“$”"],
      [/^“(.*)” in a longer word$/s, "較長的詞中有「$」", "较长的词中有“$”"],
      [/^“(.*)” in a longer Mandarin word$/s, "較長的華語詞中有「$」", "较长的华语词中有“$”"],
      [/^“(.*)” in a longer meaning$/s, "釋義中有「$」", "释义中有“$”"],
    ]) if ((match = pattern.exec(value))) return (simplified ? simple : traditional).replace("$", () => match[1]);
    if ((match = /^(\d+) items$/.exec(value))) return simplified ? `每页 ${match[1]} 项` : `每頁 ${match[1]} 項`;
    if ((match = /^Results for “(.*)”$/.exec(value))) return simplified ? `“${match[1]}”的搜索结果` : `「${match[1]}」的搜尋結果`;
    if ((match = /^Other entries for (.+)$/.exec(value))) return `${simplified ? "其他词条" : "其他詞條"}：${match[1]}`;
    if ((match = /^Words containing (.+)$/.exec(value))) return simplified ? `含“${match[1]}”的词条` : `含「${match[1]}」的詞條`;
    if ((match = /^No entries in (.*) match this search\.$/.exec(value))) return `${text(match[1])}：${simplified ? "找不到匹配词条" : "找不到相符詞條"}`;
    return value;
  };
  const href = value => {
    const url = new URL(value, location.href);
    if (url.origin !== location.origin || !/^\/(?:dictionary|ime|songs|read\/literature)\//.test(url.pathname)) return value;
    if (language === "en") url.searchParams.delete("lang");
    else url.searchParams.set("lang", language);
    return url.pathname + url.search + url.hash;
  };
  document.documentElement.lang = language;
  document.querySelectorAll('nav[aria-label="Main navigation"]').forEach(nav => {
    const variant = nav.querySelector(`template[data-navigation-language="${language}"]`);
    if (variant) nav.replaceChildren(variant.content.cloneNode(true));
    window.TliSandhiPreference?.syncControls?.(); // the language variant just replaced the buttons
    window.TliTheme?.mount?.(); // and the light/dark toggle, which is added to the header by script
    nav.querySelectorAll("[data-language-choice]").forEach(link => {
      const target = new URL(link.href);
      if (target.pathname === location.pathname) {
        for (const [key, value] of new URLSearchParams(location.search)) {
          if (key !== "lang") target.searchParams.set(key, value);
        }
        target.hash = location.hash;
        link.href = target.pathname + target.search + target.hash;
        link.addEventListener("click", () => {
          // The address as it is now (the Dictionary keeps its page of results there), and the text
          // typed so far. A dictionary entry page's box searches elsewhere, so its text stays behind.
          const destination = new URL(link.href);
          const choice = destination.searchParams.get("lang");
          destination.search = location.search;
          destination.searchParams.delete("lang");
          if (choice) destination.searchParams.set("lang", choice);
          destination.hash = location.hash;
          const input = location.pathname.startsWith("/dictionary/") && document.querySelector("#searchInput");
          if (input && !document.body.dataset.entryId) destination.searchParams.set("q", input.value);
          // The IME and the Translator keep their text for the tab. Without storage, the link carries it.
          const unsaved = window.TliTextLink?.unsavedHash() ?? null;
          if (unsaved !== null) {
            destination.searchParams.delete("text");
            destination.hash = unsaved;
          }
          link.href = destination.pathname + destination.search + destination.hash;
        });
      }
    });
  });
  const apply = (root = document) => {
    root.querySelectorAll("[data-singer-traditional]").forEach(node => {
      node.textContent = simplified ? node.dataset.singerSimplified : node.dataset.singerTraditional;
    });
    root.querySelectorAll("[data-site-text]").forEach(node => {
      node.textContent = text(node.dataset.siteText);
      // A narrow screen breaks "Hanri-Hangul mixed script" between its two halves, never inside one.
      if (node.matches(".song-script-heading")) {
        const halves = node.textContent.match(/^(\S+)\s+(.+)$/u);
        if (halves) {
          const [, first, rest] = halves;
          // One wrapper, because the heading is a flex row on narrow screens.
          const wrapper = document.createElement("span");
          wrapper.append(...[first, rest].flatMap((part, index) => {
            const half = document.createElement("span");
            half.className = "heading-half";
            half.textContent = part;
            return index ? [document.createTextNode(" "), half] : [half];
          }));
          node.replaceChildren(wrapper);
        }
      }
    });
    const labels = {
      ".site-app-header h1": location.pathname.startsWith("/dictionary/") ? "Dictionary" : "IME Pad",
      ".search-label": "Search", ".toggle-label": "Enable Hangul keyboard", ".category-title": "Browse:", ".start-title": "Try:",
      "label[for=passwordInput]": "Password",
      ".lock-note": "This translator is currently available to invited visitors.",
      ".construction-notice": "This website is still under construction. Entries, translations, and features are being actively refined.",
      ".pad-label": "Hanri + Hangul", ".sandhi-label": "Sandhi:", "#taipeiButton": "Taipei", "#singaporeButton": "Singapore",
      "#keyboardGuideButton > span:first-child": "Keyboard guide", "#keyboardGuideOptions > span:first-child": "Lomari mode",
      "#dataStatus": "Loading dictionary...", "#resultSummary": "Loading entries...",
    };
    for (const [selector, label] of Object.entries(labels)) root.querySelectorAll(selector).forEach(node => { node.textContent = text(label); });
    for (const [selector, attribute, label] of [
      ["#searchInput", "placeholder", "Type 漢字, 한글, Lomari, or English"],
      ["#imeText", "placeholder", "Type here..."], ["#clearButton", "aria-label", location.pathname.startsWith("/dictionary/") ? "Clear search" : "Clear text"],
      ["#copyButton", "title", "Copy text"], ["#copyButton", "aria-label", "Copy text"],
      ["#copyLinkButton[title]", "title", "Copy link"], ["#copyLinkButton[title]", "aria-label", "Copy link"],
      ["#audioButton", "title", "Listen"], ["#audioButton", "aria-label", "Play audio"],
    ]) root.querySelectorAll(selector).forEach(node => { node.setAttribute(attribute, text(label)); });
    root.querySelectorAll('a[href^="/"]').forEach(link => {
      if (!link.closest("nav") && !link.matches("[data-language-choice]")) link.setAttribute("href", href(link.getAttribute("href")));
    });
    const brand = root.querySelector(".site-brand");
    if (brand) brand.href = language === "en" ? "/" : language === "zh-Hant" ? "/zh-hant/" : "/zh-hans/";
  };
  window.TliSiteLanguage = {language, text, href, apply};
  apply();
  if (language !== "en") {
    let keyboardHint = null;
    let keyboardHintTimer;
    document.addEventListener("click", event => {
      const toggle = event.target.closest?.(".hangul-keyboard-toggle, .search-keyboard-toggle, #hangulKeyboardToggle");
      if (!toggle || toggle.closest(".site-header-search")) return;
      clearTimeout(keyboardHintTimer);
      keyboardHint?.remove();
      keyboardHint = document.createElement("div");
      keyboardHint.setAttribute("role", "status");
      keyboardHint.className = "hangul-keyboard-hint";
      keyboardHint.textContent = simplified ? "使用请关闭中文输入法" : "使用請關閉中文輸入法";
      keyboardHint.style.cssText = "position:fixed;z-index:1000;width:max-content;max-width:calc(100vw - 16px);padding:7px 10px;border:1px solid #ccdae0;border-radius:6px;background:#fff;color:#19272a;box-shadow:0 3px 12px #17252b26;font-size:13px;line-height:1.5;pointer-events:none;";
      document.body.append(keyboardHint);
      const button = toggle.getBoundingClientRect();
      const hint = keyboardHint.getBoundingClientRect();
      keyboardHint.style.left = `${Math.max(8, Math.min(button.left, innerWidth - hint.width - 8))}px`;
      keyboardHint.style.top = `${Math.max(8, button.bottom + hint.height + 14 <= innerHeight ? button.bottom + 6 : button.top - hint.height - 6)}px`;
      keyboardHintTimer = setTimeout(() => { keyboardHint?.remove(); keyboardHint = null; }, 3000);
    });
  }
})();
