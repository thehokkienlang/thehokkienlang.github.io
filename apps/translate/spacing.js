// Decides where the Translator puts spaces between Hokkien words.
//
// A space closes a tone-sandhi group (Learn, Lesson 7), so it must follow the Hokkien words
// and never the English spacing. The rule of thumb taught there: look at the last character of
// the word. An N ending (noun-like) usually closes the group and takes a space; any other (X)
// ending joins the next word.
//
// DRAFT: these endings are waiting for Haru's review in docs/translator-spacing-review.md.
// An ending that is not listed counts as X. An ending may be longer than one character.
window.TliSandhiSpacing = (() => {
  "use strict";

  const N_ENDINGS = {
    // The worked examples in Lesson 7.
    lesson: "꽈 릐 이 人 飯 水 冊 粿 麵 桌 影 物件",
    // Endings followed by a space in most of the songs' own spacing.
    songs: `情 心 란 時 生 頭 工 風 物 天 日 路 內 花 雨 哪 陣 聲 總 間 後 己 家 暝 앟 酒 樣 界 事 夜
      活 車 單 果 切 名 早 魂 份 쟈 光 子 歌 站 友 夢 囝 𡚸 漢 今 手 春 娘 力 母 金 門 神 錢 馬 爸
      恨 境 喜 款 位 軀 誌 世 아 跤 勢 運 滴 話 誓 옿 頂 明 戀 샹 色 鄉 兵 䆀 君`,
    // Endings the songs space both ways, proposed as N because they are nouns or pronouns.
    mixed: "꾼 仔 底 命 滓 緣 中 面 前 氣 肝 年 月 身 地 福 步 冬 角",
    // Endings with little or no evidence in the songs, proposed from their dictionary meaning.
    meaning: `兒 孫 爺 父 媽 婆 翁 舅 妗 囡 夫 婦 妹 伯 弟 姨 叔 姊 姐 兄 婿 嬰 員 客 王 后 帝 皇 師 士 者 民
      郎 女 仙 鬼 魔 妖
      毛 胛 脊 眼 喉 牙 舌 膽 骨 口 腦 瀾 肚 腿 脣 血 淚 腹 目 喙 頷 腰 趺 指 鼻 耳 膚 皮 胸 胎 汗 屎
      蟻 狗 猴 雞 龜 鵝 牛 貓 鼠 鹿 螺 狼 龍 驢 鱉 豬 蝨 獅 鳥 鴉 鴨 蟳 蝦 蚵 蚶 蟲 蛇 象 羊 兔 蜂 虎 魚
      江 港 灣 墘 溝 火 山 海 嶼 島 岸 池 河 溪 川 湖 泉 星 霧 露 霜 雪 塗 石 沙 灘 雲 林 樹 草 葉 蕊 竹
      田 園 木 洋 波 浪 湧 電 坑 颱 煙 烌
      刀 劍 鼓 鏡 枷 機 旗 紙 巾 銀 銃 船 鼎 鐘 燈 袋 褲 衫 布 網 櫥 椅 床 灶 窗 傘 鎖 鞋 衣 碼 票 筆 書
      輪 匙 絲 線 鬃 珠 釧 寶 晶 貨 品
      菜 奶 啡 茶 湯 卵 肉 餅 粽 糜 米 粉 糖 鹽 薑 蒜 瓜 桃 豆 腐 芋 蔬 醋 油 藥
      國 市 縣 城 村 街 巷 橋 井 厝 樓 房 室 廳 店 館 堂 宮 廟 窯 獄 府 州 社 區 域 裡 外 邊 爿 兜
      語 文 字 詩 音 義 代 格 劇 局 景 卦 壇 樂 業 藝 術 諺 途 節 題 歲 宙 宇 職 薪 志 性 味 數 貌 態 病 災
      禍 罪 債 戰 政 法 功 德 理 道 章 課 形 技 群 部 晝 晡 秋 夏 朝 期 紀 禮 趣 仇 壽 恩 姓 號 誼`,
  };
  const endings = new Set(Object.values(N_ENDINGS).flatMap(list => list.trim().split(/\s+/u)));
  const longestEnding = Math.max(...[...endings].map(ending => [...ending].length));

  /** Whether a word closes its tone group, so that a space follows it. */
  function closesGroup(word, categories = []) {
    // Syllables after an apostrophe are neutral until the next space.
    if (/[’']/u.test(word)) return true;
    if (categories.includes("place-names")) return true;
    const characters = [...word];
    for (let length = Math.min(longestEnding, characters.length); length > 0; length -= 1) {
      if (endings.has(characters.slice(-length).join(""))) return true;
    }
    return false;
  }

  /**
   * Join translated pieces in order. A piece is { text } for text carried over from the source,
   * or { text, word: true, categories } for a Hokkien word. Only spaces between two Hokkien
   * words are decided here; line breaks, punctuation and untranslated words are left alone.
   */
  function joinPieces(pieces) {
    return pieces.map((piece, index) => {
      const before = pieces[index - 1], after = pieces[index + 1];
      if (piece.word || !before?.word || !after?.word || !/^[^\S\r\n]+$/u.test(piece.text)) return piece.text;
      if (/^[’']/u.test(after.text)) return "";
      return closesGroup(before.text, before.categories) ? " " : "";
    }).join("");
  }

  return { closesGroup, joinPieces, N_ENDINGS };
})();
