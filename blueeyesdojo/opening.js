// Opening logic (no DOM): coin toss, shuffle, and reading a random hand.
// app.js draws the result on the table.
(() => {
  "use strict";

  const C = {
    blue: "SDRB-AE001", alex: "SDRB-AE003", sage: "SDRB-AE007", kaibaman: "SDRB-AE013", dictator: "SDRB-AE014",
    honest: "SDRB-AE019", shrine: "SDRB-AE021", cry: "SDRB-AE022", burst: "SDRB-AE023", mausoleum: "SDRB-AE026",
    ash: "DI01-AE014", maxx: "DI01-AE013", impermanence: "DI01-AE026", called: "DI01-AE023"
  };

  const playerDeck = window.SDRB_CARDS.filter((card) => card.pool === "fixed" && card.type !== "synchro").map((card) => card.code);
  const opponentDeck = window.DI01_CARDS
    .filter((card) => ["monster", "spell", "trap"].includes(card.type))
    .flatMap((card) => Array.from({ length: card.qty }, () => card.code));

  // Lines this site teaches. `check` returns false when the cards are not in hand;
  // text starting with "△" means the cards are there but the line cannot finish this turn.
  const lines = [
    {
      title: "賢士 → 少女 → 青眼精靈龍", lesson: "01",
      check: (has) => has(C.sage) && (has(C.mausoleum)
        ? "賢士和光之靈堂都在手上，可以照第 1 課同步召喚青眼精靈龍。"
        : "△有賢士，但沒有光之靈堂。通常召喚賢士仍能檢索 1 星光屬性協調，只是沒有額外的通常召喚，第 1 課的同步路線接不上。")
    },
    {
      title: "龍之靈廟＋銀龍的轟咆", lesson: "02",
      check: (has) => has(C.shrine) && has(C.cry) && (has(C.blue)
        ? "青眼白龍在手上，靈廟送不了它。可改送亞歷山大龍等龍族通常怪獸，再用轟咆復活。"
        : "靈廟把牌組的青眼白龍送墓，再用轟咆復活，通常召喚還能留著，和第 2 課相同。")
    },
    {
      title: "龍之獨裁者＋毀滅的爆裂疾風彈", rules: true,
      check: (has) => has(C.dictator) && has(C.burst) && "送青眼白龍去墓地特召獨裁者，再捨棄疾風彈復活白龍，通常召喚還能留著。"
    },
    {
      title: "海馬人＋青眼白龍", rules: true,
      check: (has) => has(C.kaibaman) && has(C.blue) && "通常召喚海馬人，再解放它從手牌特召青眼白龍。"
    },
    {
      title: "亞歷山大龍＋歐尼斯特", lesson: "03",
      check: (has, first) => has(C.alex) && has(C.honest) && (first
        ? "△先攻第一回合不能進入戰鬥階段，這組要等之後的回合，在戰鬥時才用得到。"
        : "後攻時通常召喚亞歷山大龍去攻擊，傷害步驟用歐尼斯特加攻，和第 3 課相同。")
    }
  ];

  const threatText = {
    [C.ash]: "灰流麗：能無效「從牌組加入手牌／特召／送墓」的效果，例如賢士的檢索、龍之靈廟的送墓。",
    [C.maxx]: "增殖的 G：發動後你每特召一次，對手抽一張，展開越長對手手牌越多。",
    [C.impermanence]: "無限泡影：能讓你場上一隻表側怪獸的效果無效到回合結束；對手場上沒有卡時可直接從手牌發動。",
    [C.called]: "墓穴的指名者：能除外你墓地一隻怪獸，讓它與同名卡的效果暫時不能用。"
  };

  function randomInt(max) {
    const value = new Uint32Array(1);
    crypto.getRandomValues(value);
    return value[0] % max;
  }

  function shuffle(list) {
    const deck = [...list];
    for (let i = deck.length - 1; i > 0; i -= 1) {
      const j = randomInt(i + 1);
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  }

  function analyze(codes, first) {
    const cards = new Set(codes);
    const has = (code) => cards.has(code);
    return lines
      .map((line) => ({ line, text: line.check(has, first) }))
      .filter((entry) => entry.text)
      .map(({ line, text }) => ({ line, partial: text.startsWith("△"), text: text.replace(/^△/, "") }));
  }

  function threats(codes) {
    return [...new Set(codes)].filter((code) => threatText[code]).map((code) => threatText[code]);
  }

  window.SDRB_OPENING = {
    playerDeck, opponentDeck, randomInt, shuffle, analyze, threats,
    oddsText: "你的主牌組 40 張、每種各 1 張：指定的一張卡出現在 5 張起手的機率是 12.5%，後攻算上第一抽是 15%。指定的兩張卡同時在手上（例如靈廟＋轟咆）只有約 1.3%，後攻約 1.9%。"
  };
})();
