window.SDRB_LESSON_CODES = {
  blue: "SDRB-AE001",
  alex: "SDRB-AE003",
  guard: "SDRB-AE004",
  maiden: "SDRB-AE005",
  protector: "SDRB-AE006",
  sage: "SDRB-AE007",
  dictator: "SDRB-AE014",
  honest: "SDRB-AE019",
  shrine: "SDRB-AE021",
  cry: "SDRB-AE022",
  burst: "SDRB-AE023",
  mausoleum: "SDRB-AE026",
  controller: "SDRB-AE035",
  true: "SDRB-AE036",
  vigilance: "SDRB-AE040",
  azure: "SDRB-AE041",
  spirit: "SDRB-AE042"
};

// Training opponent: DUEL-IGNITION DECK HERO (DI01-AE), data in hero-deck-data.js.
window.SDRB_OPPONENT_CODES = {
  neos: "DI01-AE001",
  stratos: "DI01-AE002"
};

window.SDRB_LESSONS = [
  {
    id: "01",
    title: "青眼的覺醒",
    concept: "先攻展開・連鎖與同步",
    level: "入門",
    goingFirst: true,
    opening: ["sage", "mausoleum", "true", "vigilance", "honest"],
    opponent: [],
    startPhase: "主階段一",
    startTurn: "你 · 回合 1",
    steps: [
      {
        title: "通常召喚青色眼睛的賢士",
        body: "這課假設擲硬幣後你選了先攻，起手五張剛好是下方這些（實際對戰起手隨機）。先攻第一回合略過抽牌與戰鬥階段。通常召喚賢士，並用它的效果從牌組把 1 星光屬性協調怪獸「青色眼睛的少女」加入手牌。",
        hint: "賢士在你下方的手牌。",
        targets: ["sage"],
        action: "通常召喚賢士",
        tip: "normalSummon",
        changes: [["sage", "hand", "mon1"], ["maiden", "deck", "hand"]],
        note: "通常召喚賢士，從主牌組將少女加入手牌。"
      },
      {
        title: "發動場地魔法",
        body: "光之靈堂提供一次額外通常召喚，對象限於 1 星光屬性協調。你已經用掉這一回合原本的通常召喚，剛拿到的少女正好符合額外召喚的條件。",
        hint: "選擇手牌的光之靈堂。",
        targets: ["mausoleum"],
        action: "發動光之靈堂",
        changes: [["mausoleum", "hand", "field"]],
        note: "在場地區發動光之靈堂。"
      },
      {
        title: "召喚青色眼睛的少女",
        body: "使用光之靈堂提供的額外通常召喚，讓少女進入怪獸區。她在場上被效果指定時，可以接續發動自己的效果。",
        hint: "選擇剛加入手牌的少女。",
        targets: ["maiden"],
        action: "額外通常召喚",
        changes: [["maiden", "hand", "mon2"]],
        note: "利用光之靈堂額外通常召喚少女。"
      },
      {
        title: "指定少女，讓青眼白龍登場",
        body: "以光之靈堂的效果指定少女（連鎖 1），接著發動少女的效果（連鎖 2）。連鎖倒序處理，先從牌組特殊召喚青眼白龍，再由靈堂送墓亞歷山大龍，讓少女這回合的攻守各增加 400。",
        hint: "點場上的少女，選她作為光之靈堂指定的對象。",
        targets: ["maiden"],
        action: "指定少女並處理連鎖",
        tip: "chain",
        changes: [["blue", "deck", "mon3"], ["alex", "deck", "gy"]],
        stats: { maiden: { atk: 400, def: 400 } },
        note: "連鎖 2 特殊召喚青眼白龍 → 連鎖 1 送墓亞歷山大龍。"
      },
      {
        title: "同步召喚青眼精靈龍",
        body: "把 1 星協調賢士和 8 星非協調青眼白龍當作同步素材送墓。選擇額外牌組的 9 星青眼精靈龍，讓少女留在場上。",
        hint: "點場上的賢士與青眼白龍，再點額外牌組。",
        targets: ["sage", "blue", "extra"],
        action: "同步召喚青眼精靈龍",
        tip: "synchro",
        changes: [["sage", "mon1", "gy"], ["blue", "mon3", "gy"], ["spirit", "extra", "mon1"]],
        note: "賢士（1 星）＋青眼白龍（8 星）→ 青眼精靈龍（9 星）。"
      },
      {
        title: "覆蓋真正之光",
        body: "在空的魔法與陷阱區蓋下真正之光。陷阱通常要等覆蓋的回合結束後才能發動，這張留作之後從手牌或墓地特殊召喚青眼白龍的備用方案。",
        hint: "選擇手牌的真正之光。",
        targets: ["true"],
        action: "覆蓋真正之光",
        tip: "trapSet",
        changes: [["true", "hand", "set2"]],
        note: "覆蓋真正之光，等待下一回合。"
      },
      {
        title: "把回合交給對手",
        body: "有卡片在墓地發動效果時，精靈龍每回合可以無效一次該發動。這次對手抽牌後直接進入結束階段，我們用精靈龍示範另一個效果。",
        hint: "用下方按鈕結束你的回合。",
        targets: [],
        action: "結束回合",
        changes: [],
        turn: "對手 · 回合 2",
        phase: "結束階段",
        stats: {},
        opponentDraw: true,
        note: "對手抽牌並進入結束階段。"
      },
      {
        title: "用精靈龍換出蒼眼銀龍",
        body: "在對手的結束階段解放已同步召喚的精靈龍，從額外牌組以守備表示特殊召喚蒼眼銀龍。銀龍的保護效果成功處理後，能保住它自己，避免被精靈龍的結束階段效果破壞。",
        hint: "點你場上的青眼精靈龍。",
        targets: ["spirit"],
        action: "解放精靈龍，特殊召喚銀龍",
        changes: [["spirit", "mon1", "gy"], ["azure", "extra", "mon1"]],
        defense: ["azure"],
        note: "蒼眼銀龍以守備表示登場，保護效果生效。"
      },
      {
        title: "進入你的下一個準備階段",
        body: "蒼眼銀龍留在場上。輪到你，先完成這回合的抽牌，再進入準備階段。抽到哪張是隨機的，這裡假設抽到青色眼睛的護人。",
        hint: "用下方按鈕進入自己的準備階段。",
        targets: [],
        action: "抽牌並進入準備階段",
        changes: [["protector", "deck", "hand"]],
        turn: "你 · 回合 3",
        phase: "準備階段",
        note: "抽到青色眼睛的護人，進入準備階段。"
      },
      {
        title: "從墓地復活青眼白龍",
        body: "在你的準備階段，蒼眼銀龍可以指定墓地一隻通常怪獸並特殊召喚。選擇先前當過同步素材的青眼白龍，以攻擊表示讓它回到場上。",
        hint: "點場上的蒼眼銀龍，發動它在準備階段的效果。",
        targets: ["azure"],
        action: "發動銀龍效果，復活青眼白龍",
        changes: [["blue", "gy", "mon3"]],
        note: "蒼眼銀龍把青眼白龍從墓地特殊召喚。"
      }
    ],
    finish: "你用兩張起手牌建立了青眼精靈龍，並把它換成蒼眼銀龍與復活的青眼白龍。由精靈龍叫出的這隻銀龍未經正式同步召喚，往後送墓時無法用一般復活效果特殊召喚回來。"
  },
  {
    id: "02",
    title: "墓地中的白龍",
    concept: "送墓・復活・戰鬥",
    level: "入門",
    goingFirst: false,
    opening: ["shrine", "cry", "honest", "true", "sage", "controller"],
    opponent: [null, null, "stratos"],
    opponentHand: 4,
    startPhase: "主階段一",
    startTurn: "你 · 回合 2",
    steps: [
      {
        title: "用龍之靈廟建立墓地",
        body: "這課假設你後攻，起手五張加上第一回合抽到的一張，共六張剛好是下方這些。先發動龍之靈廟，把牌組的青眼白龍送墓。因為先送的是龍族通常怪獸，還可以再送一隻龍族，這次選亞歷山大龍。",
        hint: "點手牌中的龍之靈廟。",
        targets: ["shrine"],
        action: "發動龍之靈廟",
        changes: [["blue", "deck", "gy"], ["alex", "deck", "gy"], ["shrine", "hand", "gy"]],
        note: "龍之靈廟將青眼白龍與亞歷山大龍送入墓地。"
      },
      {
        title: "發動銀龍的轟咆",
        body: "銀龍的轟咆能指定墓地的龍族通常怪獸。選青眼白龍，以攻擊表示特殊召喚。到目前為止，你還保留這回合的通常召喚。",
        hint: "點手牌中的銀龍的轟咆。",
        targets: ["cry"],
        action: "發動轟咆，復活青眼白龍",
        changes: [["blue", "gy", "mon2"], ["cry", "hand", "gy"]],
        note: "銀龍的轟咆從墓地特殊召喚青眼白龍。"
      },
      {
        title: "進入戰鬥階段",
        body: "青眼白龍的攻擊力是 3000，對手 HERO 牌組的元素英雄 天空俠以攻擊表示站在場上，攻擊力是 1800。進入戰鬥階段後，你就可以宣告攻擊。",
        hint: "用下方按鈕切換階段。",
        targets: [],
        action: "進入戰鬥階段",
        changes: [],
        phase: "戰鬥階段",
        note: "從主階段一進入戰鬥階段。"
      },
      {
        title: "攻擊天空俠",
        body: "用青眼白龍攻擊天空俠。兩隻都是攻擊表示，攻擊力較低的怪獸被戰鬥破壞，雙方攻擊力相差的 1200 點由對手承受。",
        hint: "點對手場上的天空俠。",
        targets: ["stratos"],
        action: "以青眼白龍攻擊",
        tip: "battle",
        changes: [["stratos", "opp2", "gone"]],
        lpOpp: 6800,
        note: "天空俠被戰鬥破壞，對手受到 1200 點戰鬥傷害。"
      }
    ],
    finish: "龍之靈廟把需要的卡送進墓地，銀龍的轟咆把它帶回場上。青眼白龍成功攻擊後，你仍可以在主階段二使用這回合保留的通常召喚。"
  },
  {
    id: "03",
    title: "傷害步驟的反擊",
    concept: "光屬性・手牌效果・傷害計算",
    level: "進階",
    goingFirst: false,
    opening: ["alex", "honest", "mausoleum", "true", "burst", "controller"],
    opponent: [null, null, "neos"],
    opponentHand: 3,
    startPhase: "主階段一",
    startTurn: "你 · 回合 2",
    steps: [
      {
        title: "召喚光屬性怪獸",
        body: "這課假設你後攻，手上是下方六張。對手先攻後留下攻擊力 2500 的元素英雄 新宇俠。用本回合的通常召喚讓 4 星光屬性的亞歷山大龍上場，並把歐尼斯特留在手牌。",
        hint: "點手牌中的亞歷山大龍。",
        targets: ["alex"],
        action: "通常召喚亞歷山大龍",
        changes: [["alex", "hand", "mon2"]],
        note: "以攻擊表示通常召喚亞歷山大龍。"
      },
      {
        title: "前往戰鬥階段",
        body: "歐尼斯特可以在你的光屬性怪獸戰鬥時，於傷害步驟從手牌送墓並提升那隻怪獸的攻擊力。",
        hint: "用下方按鈕切換階段。",
        targets: [],
        action: "進入戰鬥階段",
        changes: [],
        phase: "戰鬥階段",
        note: "亞歷山大龍準備攻擊，歐尼斯特留在手上。"
      },
      {
        title: "選擇攻擊對象",
        body: "讓亞歷山大龍攻擊新宇俠。等攻擊宣告後進入傷害步驟，就有合法時機發動歐尼斯特。",
        hint: "點對手場上的新宇俠。",
        targets: ["neos"],
        action: "宣告攻擊並進入傷害步驟",
        tip: "battle",
        changes: [],
        phase: "傷害步驟",
        note: "亞歷山大龍（2000）攻擊新宇俠（2500）。"
      },
      {
        title: "用歐尼斯特提升攻擊力",
        body: "在傷害計算前將歐尼斯特從手牌送墓。亞歷山大龍增加對手怪獸的 2500 攻擊力，這回合變成 4500。新宇俠被戰鬥破壞，對手受到 2000 點戰鬥傷害。",
        hint: "點手牌中的歐尼斯特。",
        targets: ["honest"],
        action: "發動歐尼斯特並計算傷害",
        changes: [["honest", "hand", "gy"], ["neos", "opp2", "gone"]],
        lpOpp: 6000,
        phase: "戰鬥階段",
        stats: { alex: { atk: 4500 } },
        note: "4500 − 2500＝2000。對手 LP 降至 6000。"
      }
    ],
    finish: "歐尼斯特可在你的光屬性怪獸攻擊或被攻擊時發動。這次兩隻怪獸都是攻擊表示，所以對手承受攻擊力的差額。"
  }
];
