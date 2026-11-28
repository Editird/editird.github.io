(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const playerCards = window.SDRB_CARDS;
  const opponentCards = window.DI01_CARDS ?? [];
  const cards = [...playerCards, ...opponentCards];
  const lessons = window.SDRB_LESSONS;
  const lessonCodes = { ...window.SDRB_LESSON_CODES, ...window.SDRB_OPPONENT_CODES };
  const catalog = new Map(cards.map((card) => [card.code, card]));
  const aliases = new Map(Object.entries(window.SDRB_LESSON_CODES).map(([key, code]) => [code, key]));
  const keyFor = (code) => aliases.get(code) ?? code;
  const cardFor = (key) => catalog.get(lessonCodes[key] ?? key);
  const OPEN = window.SDRB_OPENING;
  const coach = window.SDRB_COACH;

  const phases = [
    ["DP", "抽牌階段"], ["SP", "準備階段"], ["M1", "主階段一"],
    ["BP", "戰鬥階段"], ["M2", "主階段二"], ["EP", "結束階段"]
  ];
  const artTiles = {
    blue: 0, sage: 1, mausoleum: 2, maiden: 3, true: 4, spirit: 5, azure: 6, alex: 7,
    vigilance: 8, honest: 9, shrine: 10, cry: 11, protector: 12, controller: 13, burst: 14
  };
  const typeText = { monster: "怪獸", spell: "魔法", trap: "陷阱", synchro: "同步怪獸", fusion: "融合怪獸", link: "連結怪獸" };
  const extraTypes = new Set(["synchro", "fusion", "link"]);
  const poolText = { fixed: "固定", bonus: "強化", opponent: "對手" };
  const speciesText = {
    Dragon: "龍族", Spellcaster: "魔法使族", Warrior: "戰士族", Dinosaur: "恐龍族", Fairy: "天使族",
    Insect: "昆蟲族", Zombie: "不死族", Fiend: "惡魔族"
  };
  const subtypeText = { normal: "通常", "quick-play": "速攻", equip: "裝備", field: "場地", continuous: "永續", counter: "反擊" };
  const attributeText = { light: "光", dark: "闇", fire: "炎", water: "水", wind: "風", earth: "地", divine: "神" };
  const artGlyphs = { monster: "✦", synchro: "✧", fusion: "✧", link: "✧", spell: "◇", trap: "✷" };
  const zoneLabels = {
    field: "場地區", gy: "墓地", extra: "額外牌組", deck: "主牌組", hand: "手牌",
    oppGy: "對手墓地", oppDeck: "對手主牌組", oppExtra: "對手額外牌組", oppField: "對手場地區"
  };
  const tips = {
    normalSummon: "通常召喚（含覆蓋）每回合只有一次。4 星以下不用解放；5–6 星解放 1 隻；7 星以上解放 2 隻。",
    chain: "連鎖建立後，從最後發動的那一環往回處理。",
    synchro: "同步召喚：把場上表側的協調和非協調怪獸送墓，等級合計要剛好等於同步怪獸的等級。",
    trapSet: "陷阱要先覆蓋，通常從下一個回合起才能發動。",
    battle: "攻擊表示對攻擊表示時，攻擊力較低的怪獸被破壞，差值由它的控制者承受。",
    firstTurn: "先攻的第一回合不抽牌，也不能進入戰鬥階段。",
    secondDraw: "後攻的第一回合會先抽 1 張，所以你手上有 6 張。",
    handTrap: "灰流麗、增殖的 G 這類「手坑」能直接從手牌發動，在你展開時打斷你。",
    zoneDetail: "點墓地、牌組或額外牌組，可以在左側看到裡面有哪些卡。"
  };
  const storageKey = "sdrb-dojo-completions-v1";
  const narrow = window.matchMedia("(max-width: 860px), (orientation: portrait) and (max-width: 1024px)");

  let completed = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    if (Array.isArray(saved)) completed = new Set(saved.filter((id) => lessons.some((item) => item.id === id)));
  } catch { /* Lessons still run with storage disabled. */ }

  let mode = "opening";
  let lesson = lessons[0];
  let stepIndex = 0;
  const selected = new Set();
  let arriving = new Set();
  let state;
  let detailKey = null;
  let lastLp = { you: 8000, opp: 8000 };
  const opening = { stage: "call", call: null, coin: null, first: null, chooser: null, hand: [], draw: null, oppHand: [], peek: false, flipping: false, deals: 0, hits: 0 };

  // ---------- helpers ----------
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function button(className, text, onClick) {
    const node = el("button", className, text);
    node.type = "button";
    if (onClick) node.addEventListener("click", onClick);
    return node;
  }

  const currentStep = () => (mode === "lesson" ? lesson.steps[stepIndex] : null);
  const cardsIn = (zone) => [...state.positions].filter(([, location]) => location === zone).map(([key]) => key);
  const choice = (key) => document.querySelector(`[data-choice="${CSS.escape(key)}"]`);
  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- state ----------
  function emptyState() {
    const positions = new Map();
    for (const card of playerCards.filter((entry) => entry.pool === "fixed")) {
      positions.set(keyFor(card.code), card.type === "synchro" ? "extra" : "deck");
    }
    return {
      positions, turn: "", phase: "", lpOpp: 8000, lpYou: 8000, opponentHand: 0, oppHandCodes: null,
      oppPlaced: 0, defense: new Set(), stats: {}, history: []
    };
  }

  // Re-insert so a zone lists its cards in the order they arrived (Map keeps insertion order).
  function moveTo(target, key, zone) {
    target.positions.delete(key);
    target.positions.set(key, zone);
  }

  function lessonState() {
    const next = emptyState();
    for (const key of lesson.opening) moveTo(next, key, "hand");
    lesson.opponent.forEach((key, index) => { if (key) next.positions.set(key, `opp${index}`); });
    Object.assign(next, { turn: lesson.startTurn, phase: lesson.startPhase, opponentHand: lesson.opponentHand ?? 5 });
    next.history.push(`固定情境：${lesson.goingFirst ? "你先攻" : "你後攻"}，手牌已指定。`);
    for (const step of lesson.steps.slice(0, stepIndex)) {
      for (const [key, , destination] of step.changes) {
        next.positions.delete(key);
        next.positions.set(key, destination === "gone" ? "oppGy" : destination);
      }
      next.turn = step.turn ?? next.turn;
      next.phase = step.phase ?? next.phase;
      next.lpOpp = step.lpOpp ?? next.lpOpp;
      next.lpYou = step.lpYou ?? next.lpYou;
      next.stats = step.stats ?? next.stats;
      if (step.opponentDraw) next.opponentHand += 1;
      for (const key of step.defense ?? []) next.defense.add(key);
      if (step.note) next.history.push(step.note);
    }
    return next;
  }

  function openingState() {
    const next = emptyState();
    next.turn = "決鬥開始前";
    next.phase = "";
    if (opening.coin && !opening.flipping) next.history.push(`擲硬幣：你猜${opening.call}，結果是${opening.coin}。`);
    if (opening.first != null) next.history.push(opening.first ? "你先攻。" : "你後攻。");
    if (opening.stage === "dealt") {
      for (const code of opening.hand) moveTo(next, keyFor(code), "hand");
      if (opening.draw) moveTo(next, keyFor(opening.draw), "hand");
      next.opponentHand = 5;
      next.oppHandCodes = opening.peek ? opening.oppHand : null;
      next.turn = opening.first ? "你 · 回合 1" : "你 · 回合 2";
      next.phase = opening.first ? "主階段一" : "抽牌階段";
      next.history.push("雙方洗牌，各抽 5 張。");
      if (opening.draw) next.history.push(`後攻第一回合抽到「${cardFor(keyFor(opening.draw)).zh}」。`);
    }
    return next;
  }

  function rebuild() {
    state = mode === "lesson" ? lessonState() : openingState();
  }

  function oppCount(zone) {
    const onField = [...state.positions.values()].filter((where) => /^opp(Set)?\d$/.test(where) || where === "oppGy" || where === "oppField").length;
    if (zone === "oppDeck") return 40 - state.opponentHand - onField;
    if (zone === "oppExtra") return 10;
    return cardsIn(zone).length;
  }

  // ---------- card nodes ----------
  function artwork(card, key, extraClass = "") {
    const art = el("span", `card-art ${extraClass}`.trim());
    art.setAttribute("aria-hidden", "true");
    const tile = artTiles[key];
    if (tile != null) {
      art.classList.add("painted");
      if (tile > 7) art.classList.add("atlas-two");
      art.style.backgroundPosition = `${(tile % 4) * 100 / 3}% ${Math.floor((tile % 8) / 4) * 100}%`;
    } else if (card) {
      art.textContent = artGlyphs[card.type] ?? artGlyphs.monster;
      art.classList.add(`art-${card.type}`);
      if (card.pool === "opponent") art.classList.add("rival-art");
    }
    return art;
  }

  function footText(card) {
    if (card.lvl) return [`${card.lvl}★`, card.atk != null ? `${card.atk}` : ""];
    if (card.link) return [`LINK-${card.link}`, `${card.atk}`];
    return [`${subtypeText[card.subtype] ?? ""}${typeText[card.type]}`, ""];
  }

  function cardNode(key, { faceDown = false } = {}) {
    const card = cardFor(key);
    const defense = state.defense.has(key);
    const label = faceDown ? `覆蓋的${card.zh}` : defense ? `${card.zh}（守備表示）` : card.zh;
    const node = button(`playing-card ${card.type}${card.normal ? " normal" : ""}${card.pool === "opponent" ? " rival" : ""}${defense ? " defense" : ""}${faceDown ? " card-back" : ""}`);
    node.setAttribute("aria-label", label);
    node.title = label;
    if (!faceDown) {
      const [left, right] = footText(card);
      const foot = el("span", "card-foot");
      foot.append(el("span", "", left), el("span", "", right));
      node.append(el("span", "card-name", card.zh), artwork(card, key), foot);
    }
    bindChoice(node, key);
    return node;
  }

  function bindChoice(node, key) {
    const step = currentStep();
    node.dataset.choice = key;
    if (step?.targets.includes(key)) {
      node.classList.add("is-target");
      node.setAttribute("aria-pressed", String(selected.has(key)));
      node.classList.toggle("is-selected", selected.has(key));
    }
    node.addEventListener("click", () => choose(key));
    if (cardFor(key)) {
      node.addEventListener("mouseenter", () => showDetail(key));
      node.addEventListener("focus", () => showDetail(key));
    }
  }

  // ---------- table ----------
  function slot(zone, team) {
    const key = cardsIn(zone)[0];
    const node = el("div", `zone ${team}`);
    if (!key) {
      node.setAttribute("aria-hidden", "true");
      return node;
    }
    const cardEl = cardNode(key, { faceDown: /set\d$/i.test(zone) });
    if (arriving.has(key)) cardEl.classList.add("arrived");
    node.append(cardEl);
    if (/^(mon|opp)\d$/.test(zone)) {
      const card = cardFor(key);
      const defense = state.defense.has(key);
      const base = defense ? card.def : card.atk;
      const stat = defense ? (state.stats[key]?.def ?? base) : (state.stats[key]?.atk ?? base);
      node.append(el("span", `field-stat${stat !== base ? " boosted" : ""}`, `${defense ? "DEF" : "ATK"} ${stat}`));
    }
    return node;
  }

  function pile(zone, team) {
    const count = zone.startsWith("opp") ? oppCount(zone) : cardsIn(zone).length;
    if (zone === "field" && count) return slot("field", "player");
    const node = button(`pile ${team}${count && /deck|extra/i.test(zone) ? " stacked" : ""}`);
    node.setAttribute("aria-label", `${zoneLabels[zone]}，${count} 張`);
    node.title = `${zoneLabels[zone]} · ${count} 張`;
    const name = zoneLabels[zone].replace(/^對手/, "");
    node.append(el("span", "pile-name", name));
    if (!/field/i.test(zone)) node.append(el("b", "", count));
    bindChoice(node, zone);
    return node;
  }

  function place(node, row, column) {
    node.style.gridArea = `${row} / ${column}`;
    return node;
  }

  function renderField() {
    const field = $("field");
    field.replaceChildren();
    field.append(place(pile("oppDeck", "opponent"), 1, 1), place(pile("oppExtra", "opponent"), 1, 7),
      place(pile("oppGy", "opponent"), 2, 1), place(pile("oppField", "opponent"), 2, 7));
    for (let i = 0; i < 5; i += 1) {
      field.append(place(slot(`oppSet${i}`, "opponent"), 1, i + 2), place(slot(`opp${i}`, "opponent"), 2, i + 2),
        place(slot(`mon${i}`, "player"), 4, i + 2), place(slot(`set${i}`, "player"), 5, i + 2));
    }
    const line = place(el("div", "center-line"), 3, "1 / -1");
    line.setAttribute("aria-hidden", "true");
    field.append(line);
    for (const column of [3, 5]) {
      const emz = place(el("div", "zone emz"), 3, column);
      emz.append(el("span", "zone-tag", "額外怪獸區"));
      emz.setAttribute("aria-hidden", "true");
      field.append(emz);
    }
    field.append(place(pile("field", "player"), 4, 1), place(pile("gy", "player"), 4, 7),
      place(pile("extra", "player"), 5, 1), place(pile("deck", "player"), 5, 7));
    if (mode === "opening" && opening.stage !== "dealt") field.append(coinNode());
  }

  function coinNode() {
    const holder = el("div", "coin-slot");
    const coin = el("div", "coin");
    coin.id = "coin";
    coin.setAttribute("role", "img");
    coin.setAttribute("aria-label", opening.coin && !opening.flipping ? `硬幣：${opening.coin}` : "硬幣");
    const front = el("span", "coin-face", opening.coin ? "正" : "?");
    const back = el("span", "coin-face back", "反");
    coin.append(front, back);
    if (opening.coin === "反面") coin.classList.add("show-back");
    if (opening.flipping) coin.classList.add("flipping");
    holder.append(coin);
    return holder;
  }

  function renderHands() {
    const hand = cardsIn("hand");
    const drawnKey = mode === "opening" && opening.draw ? keyFor(opening.draw) : null;
    const nodes = hand.map((key, index) => {
      const node = cardNode(key);
      node.style.setProperty("--i", index);
      node.style.setProperty("--n", hand.length);
      if (arriving.has(key)) node.classList.add("arrived");
      if (key === drawnKey) node.classList.add("drawn");
      return node;
    });
    if (!nodes.length) nodes.push(el("p", "hand-empty", mode === "opening" ? "擲完硬幣、洗牌後，手牌會發到這裡" : ""));
    $("hand").replaceChildren(...nodes);

    const opp = $("opponent-hand");
    opp.classList.toggle("peek", Boolean(state.oppHandCodes));
    opp.replaceChildren(...Array.from({ length: state.opponentHand }, (_, index) => {
      const code = state.oppHandCodes?.[index];
      if (!code) {
        const back = el("span", "card-back");
        back.setAttribute("aria-hidden", "true");
        return back;
      }
      const node = cardNode(code);
      if (arriving.has(code)) node.classList.add("arrived");
      return node;
    }));
    opp.setAttribute("aria-label", state.oppHandCodes ? "對手手牌（教學用翻開）" : `對手手牌 ${state.opponentHand} 張`);
  }

  function renderLp() {
    for (const [id, value, side] of [["opponent-lp", state.lpOpp, "opp"], ["player-lp", state.lpYou, "you"]]) {
      const output = $(id);
      output.textContent = value;
      const plate = output.closest(".lp");
      if (value !== lastLp[side]) {
        plate.classList.remove("changed");
        void plate.offsetWidth;
        plate.classList.add("changed");
      }
      lastLp[side] = value;
    }
  }

  function renderRail() {
    $("turn").textContent = state.turn;
    $("phases").replaceChildren(...phases.map(([short, label]) => {
      const node = el("li", "");
      node.append(el("b", "", short), el("span", "", label));
      const active = state.phase === label || (short === "BP" && state.phase === "傷害步驟");
      if (active) {
        node.setAttribute("aria-current", "step");
        node.lastElementChild.textContent = state.phase;
      }
      return node;
    }));
    const primary = currentPrimary();
    const advance = $("advance");
    advance.hidden = !primary;
    if (primary) {
      advance.replaceChildren(document.createTextNode(primary.label), el("span", "", "→"));
      advance.lastElementChild.setAttribute("aria-hidden", "true");
      advance.disabled = Boolean(primary.disabled);
    }
  }

  function renderTopbar() {
    const label = mode === "lesson" ? `第 ${Number(lesson.id)} 課 · ${lesson.title}` : "開局模擬";
    $("mode-label").textContent = label;
    const scenario = $("scenario");
    scenario.hidden = mode !== "lesson";
    scenario.textContent = `固定情境 · ${lesson.goingFirst ? "你先攻" : "你後攻"} · 手牌已指定`;
    scenario.title = "實際對戰先擲硬幣決定先後攻，雙方洗牌，起手是隨機的。";
    $("open-opening").toggleAttribute("aria-current", mode === "opening");
    $("undo").disabled = mode !== "lesson" || stepIndex === 0;
    $("log").replaceChildren(...(state.history.length ? state.history : ["還沒有操作。"]).map((note) => el("li", "", note)));
  }

  function render({ focus = false, moves = [] } = {}) {
    arriving = new Set(moves);
    rebuild();
    renderField();
    renderHands();
    renderLp();
    renderTopbar();
    renderRail();
    layout();
    if (!detailKey) showDetail(null);
    renderCoach(focus);
  }

  // ---------- layout ----------
  function layout() {
    const table = $("table");
    const width = table.clientWidth;
    const height = table.clientHeight;
    if (!width || !height) return;
    const handH = Math.round(Math.min(Math.max(height * 0.17, 70), 136, width * (width < 700 ? 0.26 : 0.19)));
    const fieldH = height - handH * 1.0 - 12;
    // Cells can be taller than wide (cards are portrait), which uses the height of narrow screens.
    const cell = Math.floor(Math.max(28, Math.min(fieldH / 4.9, (width - 24) / 7.6)));
    const cellH = Math.floor(Math.max(cell, Math.min(fieldH / 4.9, cell * 1.45)));
    document.documentElement.style.setProperty("--cell", `${cell}px`);
    document.documentElement.style.setProperty("--cell-h", `${cellH}px`);
    document.documentElement.style.setProperty("--hand-h", `${handH}px`);
    coach.reposition();
  }

  // ---------- selection & lessons ----------
  function choose(key) {
    if (cardFor(key)) showDetail(key, { open: false });
    else if (zoneLabels[key]) showZone(key);
    const step = currentStep();
    if (!step) return;
    if (step.targets.includes(key)) {
      if (selected.has(key)) selected.delete(key);
      else selected.add(key);
      coach.clearFeedback();
      document.querySelectorAll("[data-choice]").forEach((node) => {
        const active = selected.has(node.dataset.choice);
        node.classList.toggle("is-selected", active);
        if (node.classList.contains("is-target")) node.setAttribute("aria-pressed", String(active));
      });
      renderRail();
      renderCoach(false);
    } else if (step.targets.length) {
      coach.shake("這一步請點金光標示的卡片或區域。");
    }
  }

  function startLesson(item) {
    mode = "lesson";
    lesson = item;
    stepIndex = 0;
    selected.clear();
    detailKey = null;
    render({ focus: true });
  }

  function advanceStep() {
    const step = currentStep();
    if (!step || step.targets.some((key) => !selected.has(key))) return;
    stepIndex += 1;
    selected.clear();
    if (!currentStep()) {
      completed.add(lesson.id);
      try { localStorage.setItem(storageKey, JSON.stringify([...completed])); } catch { /* Optional storage. */ }
      renderLessons();
    }
    render({ focus: true, moves: step.changes.map(([key]) => key) });
  }

  function anchorForStep(step) {
    const next = step.targets.find((key) => !selected.has(key));
    if (next) return () => choice(next);
    return () => $("advance");
  }

  function lessonCoach() {
    const step = currentStep();
    const total = lesson.steps.length;
    if (!step) {
      const nextLesson = lessons[lessons.indexOf(lesson) + 1];
      return {
        chip: `${lesson.title} · 完成`, title: "練習完成", body: lesson.finish, anchor: null,
        actions: [
          nextLesson ? { label: `第 ${Number(nextLesson.id)} 課：${nextLesson.title}`, primary: true, onClick: () => startLesson(nextLesson) }
            : { label: "到開局抽一手隨機牌", primary: true, onClick: startOpening },
          { label: "重玩本課", onClick: () => startLesson(lesson) },
          { label: "選擇課程", onClick: () => openDialog("lessons-dialog") }
        ]
      };
    }
    const ready = !step.targets.some((key) => !selected.has(key));
    const multi = step.targets.length > 1 ? `（已選 ${selected.size} / ${step.targets.length}）` : "";
    return {
      chip: `${lesson.title} · ${stepIndex + 1} / ${total}`,
      title: step.title, body: step.body, hint: step.targets.length ? `${step.hint}${multi}` : null,
      anchor: anchorForStep(step), prefer: step.targets.length ? ["top", "right", "left"] : ["left", "top"],
      actions: [{ label: step.action, primary: true, disabled: !ready, onClick: advanceStep }]
    };
  }

  // ---------- opening ----------
  function startOpening() {
    mode = "opening";
    Object.assign(opening, { stage: "call", call: null, coin: null, first: null, chooser: null, hand: [], draw: null, oppHand: [], peek: false, flipping: false });
    selected.clear();
    detailKey = null;
    render({ focus: true });
  }

  function callCoin(side) {
    opening.call = side;
    opening.coin = OPEN.randomInt(2) === 0 ? "正面" : "反面";
    opening.flipping = !reduced();
    if (opening.coin === side) {
      opening.chooser = "you";
      opening.stage = "choose";
    } else {
      opening.chooser = "opponent";
      opening.first = false; // A HERO deck wants to set up its board first.
      opening.stage = "ready";
    }
    render();
    if (opening.flipping) {
      setTimeout(() => { opening.flipping = false; render({ focus: true }); }, 1150);
    } else {
      render({ focus: true });
    }
  }

  function chooseTurn(first) {
    opening.first = first;
    opening.stage = "ready";
    render({ focus: true });
  }

  function deal() {
    const mine = OPEN.shuffle(OPEN.playerDeck);
    opening.hand = mine.slice(0, 5);
    opening.draw = opening.first ? null : mine[5];
    opening.oppHand = OPEN.shuffle(OPEN.opponentDeck).slice(0, 5);
    opening.peek = false;
    opening.deals += 1;
    if (OPEN.analyze([...opening.hand, opening.draw].filter(Boolean), opening.first).some((entry) => !entry.partial)) opening.hits += 1;
    opening.stage = "dealt";
    detailKey = null;
    render({ focus: true, moves: [...opening.hand, opening.draw].filter(Boolean).map(keyFor) });
    setTimeout(() => {
      if (mode !== "opening" || opening.stage !== "dealt") return;
      if (opening.first) coach.tip("firstTurn", tips.firstTurn, () => document.querySelector('[data-choice="deck"]'));
      else coach.tip("secondDraw", tips.secondDraw, () => document.querySelector(".hand .drawn"));
      coach.tip("zoneDetail", tips.zoneDetail, () => document.querySelector('[data-choice="gy"]'));
    }, 700);
  }

  function togglePeek() {
    opening.peek = !opening.peek;
    render({ moves: opening.peek ? opening.oppHand : [] });
    if (opening.peek) setTimeout(() => coach.tip("handTrap", tips.handTrap, $("opponent-hand"), ["bottom"]), 500);
  }

  function coinSummary() {
    const turn = opening.first ? "你先攻" : "你後攻";
    if (opening.chooser === "you") return `你猜${opening.call}，硬幣是${opening.coin}。你猜中了，由你決定：${turn}。`;
    return `你猜${opening.call}，硬幣是${opening.coin}。對手猜中，HERO 牌組擅長先佈場，所以對手選擇先攻：你後攻。`;
  }

  function openingCoach() {
    const coinAnchor = () => $("coin");
    if (opening.flipping) return { chip: "開局 · 1 / 3", title: "擲硬幣中…", body: "硬幣在空中翻轉。", anchor: coinAnchor, prefer: ["bottom", "top"] };
    if (opening.stage === "call") {
      return {
        chip: "開局 · 1 / 3", title: "先擲硬幣", anchor: coinAnchor, prefer: ["bottom", "top"],
        body: "實際對戰的第一步：猜硬幣正反面，猜中的一方決定自己要先攻還是後攻。",
        actions: [{ label: "猜正面", primary: true, onClick: () => callCoin("正面") }, { label: "猜反面", onClick: () => callCoin("反面") }]
      };
    }
    if (opening.stage === "choose") {
      return {
        chip: "開局 · 2 / 3", title: "你猜中了！選擇先攻或後攻", anchor: coinAnchor, prefer: ["bottom", "top"],
        body: `硬幣是${opening.coin}。先攻能先建立場面和覆蓋陷阱，但第一回合不抽牌、也不能攻擊。後攻第一回合多抽一張，可以先處理對手的場面再攻擊。`,
        actions: [{ label: "我要先攻", primary: true, onClick: () => chooseTurn(true) }, { label: "我要後攻", onClick: () => chooseTurn(false) }]
      };
    }
    if (opening.stage === "ready") {
      return {
        chip: "開局 · 3 / 3", title: "洗牌並抽起手", anchor: () => document.querySelector('[data-choice="deck"]'), prefer: ["left", "top"],
        body: `${coinSummary()} 雙方各自洗好主牌組，再各抽 5 張；後攻的一方在自己的第一回合會再抽 1 張。`,
        actions: [{ label: "洗牌並抽 5 張", primary: true, onClick: deal }]
      };
    }
    const found = OPEN.analyze([...opening.hand, opening.draw].filter(Boolean), opening.first);
    const full = found.some((entry) => !entry.partial);
    const items = [];
    if (found.length) {
      const list = el("ul", "coach-list");
      for (const { line, text, partial } of found) {
        const item = el("li", partial ? "partial" : "");
        item.append(el("strong", "", `${partial ? "△ " : "✓ "}${line.title}`), el("span", "", text));
        if (line.lesson) item.append(button("text-button", `練習第 ${Number(line.lesson)} 課 →`, () => startLesson(lessons.find((entry) => entry.id === line.lesson))));
        if (line.rules) item.append(button("text-button", "看基礎規則 →", () => openDialog("rules-dialog")));
        list.append(item);
      }
      items.push(list);
    }
    if (opening.peek) {
      const threats = OPEN.threats(opening.oppHand);
      const list = el("ul", "coach-list");
      for (const text of threats.length ? threats : ["這次對手起手沒有灰流麗、增殖的 G、無限泡影或墓穴的指名者。實戰中看不到對手手牌，要預留被干擾的可能。"]) {
        const item = el("li", "threat");
        item.append(el("span", "", text));
        list.append(item);
      }
      items.push(list);
    }
    items.push(el("p", "coach-note", `已洗牌 ${opening.deals} 次，其中 ${opening.hits} 次拿到教過的完整路線。`));
    return {
      chip: opening.first ? "你先攻 · 起手 5 張" : "你後攻 · 起手 5 張＋第一抽", wide: true,
      title: full ? "這手牌能走教過的路線" : found.length ? "有相關的卡，但這回合走不完" : "這手牌沒有教過的路線",
      body: found.length ? null : "實際對戰常常拿不到完整的組合。點手牌看看每張卡能做什麼；陷阱可以先覆蓋，留到對手回合。",
      items, more: OPEN.oddsText, anchor: () => $("hand"), prefer: ["top"],
      actions: [
        { label: "同樣先後攻，再洗一次", primary: true, onClick: deal },
        { label: opening.peek ? "蓋回對手手牌" : "偷看對手手牌（教學用）", onClick: togglePeek },
        { label: "重新擲硬幣", onClick: startOpening }
      ]
    };
  }

  function currentPrimary() {
    const content = mode === "lesson" ? lessonCoach() : openingCoach();
    return content.actions?.find((action) => action.primary) ?? null;
  }

  function renderCoach(focus) {
    const content = mode === "lesson" ? lessonCoach() : openingCoach();
    if (coach.minimized && !focus) return;
    coach.show(content, { focus });
    const step = currentStep();
    if (step?.tip && tips[step.tip]) {
      // Tips sit beside the rail so they never cover the hand or the step's targets.
      coach.tip(step.tip, tips[step.tip], () => $("advance"), ["left", "top", "bottom"]);
    }
  }

  // ---------- detail panel ----------
  function detailContent(card, key) {
    const nodes = [];
    nodes.push(artwork(card, key, "detail-art"));
    nodes.push(el("h2", "detail-name", card.zh));
    nodes.push(el("p", "detail-meta", [card.en, card.code, card.rarity].filter(Boolean).join(" · ")));
    const stats = key ? state.stats[key] : null;
    const meta = card.lvl ? [
      `${card.lvl} 星`, attributeText[card.attribute], speciesText[card.species], card.normal ? "通常怪獸" : typeText[card.type],
      card.tuner && "協調", `ATK ${stats?.atk ?? card.atk} / DEF ${stats?.def ?? card.def}`
    ] : card.link ? [
      `LINK-${card.link}`, attributeText[card.attribute], speciesText[card.species], typeText.link, `ATK ${card.atk}`, card.arrows && `箭頭：${card.arrows}`
    ] : [`${subtypeText[card.subtype] ?? ""}${typeText[card.type]}`];
    nodes.push(el("p", "detail-stats", meta.filter(Boolean).join(" · ")));
    if (card.materials) nodes.push(el("p", "detail-materials", `素材：${card.materials}`));
    nodes.push(el("p", "detail-effect", card.detail));
    if (card.qty) nodes.push(el("p", "detail-qty", `訓練對手 DI01-AE 收錄 ${card.qty} 張`));
    if (card.cid) {
      const link = el("a", "detail-link", "Konami 官方卡片資料 ↗");
      link.href = `https://www.db.yugioh-card.com/yugiohdb/card_search.action?ope=2&cid=${card.cid}&request_locale=ae`;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      nodes.push(link);
    }
    return nodes;
  }

  function emptyDetail() {
    const box = el("div", "detail-empty");
    box.append(el("h2", "", mode === "lesson" ? "跟著提示操作" : "開局模擬"),
      el("p", "", mode === "lesson"
        ? "金光標示的是這一步要點的卡或區域。把滑鼠移到任何一張卡上，這裡會顯示它的效果。"
        : "先擲硬幣決定先後攻，再洗牌抽起手。發牌後，把滑鼠移到手牌或點一下，這裡會顯示卡片效果。"));
    const legend = el("ul", "detail-legend");
    for (const [type, label] of [["normal", "通常怪獸"], ["monster", "效果怪獸"], ["spell", "魔法"], ["trap", "陷阱"], ["synchro", "同步"], ["fusion", "融合"], ["link", "連結"]]) {
      const item = el("li", "");
      const swatch = el("span", `swatch playing-card ${type}`);
      swatch.setAttribute("aria-hidden", "true");
      item.append(swatch, document.createTextNode(label));
      legend.append(item);
    }
    box.append(legend);
    return box;
  }

  function showDetail(key, { open = false } = {}) {
    const card = key ? cardFor(key) : null;
    detailKey = card ? key : null;
    $("detail-body").replaceChildren(...(card ? detailContent(card, key) : [emptyDetail()]));
    $("sheet-label").textContent = card ? `卡片說明：${card.zh}` : "卡片說明";
    if (open) setSheet(true);
  }

  function showZone(zone) {
    detailKey = null;
    const keys = zone.startsWith("opp") && zone !== "oppGy" ? [] : cardsIn(zone);
    const count = zone.startsWith("opp") ? oppCount(zone) : keys.length;
    const box = el("div", "zone-list");
    box.append(el("h2", "", `${zoneLabels[zone]} · ${count} 張`));
    if (zone === "deck" || zone === "oppDeck") box.append(el("p", "", "主牌組在決鬥中保持隱藏，順序是洗牌後的隨機順序。"));
    else if (zone === "oppExtra") box.append(el("p", "", "對手額外牌組有 7 隻融合怪獸和 3 隻連結怪獸，可在圖鑑查看。"));
    else if (!keys.length) box.append(el("p", "", "這個區域目前沒有卡片。"));
    else for (const key of keys) box.append(button("", cardFor(key).zh, () => showDetail(key)));
    $("detail-body").replaceChildren(box);
    $("sheet-label").textContent = zoneLabels[zone];
  }

  function setSheet(open) {
    $("detail").classList.toggle("open", open);
    $("sheet-toggle").setAttribute("aria-expanded", String(open));
    coach.reposition();
  }

  // ---------- dialogs ----------
  function openDialog(id) {
    document.querySelectorAll("dialog[open]").forEach((dialog) => { if (dialog.id !== id) dialog.close(); });
    const dialog = $(id);
    if (id === "lessons-dialog") renderLessons();
    if (id === "catalog-dialog") renderCatalog();
    if (!dialog.open) dialog.showModal();
  }

  function renderLessons() {
    $("completion-count").textContent = `已完成 ${completed.size} / ${lessons.length} 課`;
    $("lessons").replaceChildren(...lessons.map((item) => {
      const node = button("lesson-option");
      if (mode === "lesson" && lesson === item) node.setAttribute("aria-current", "true");
      node.append(el("span", "lesson-number", item.id), el("strong", "", item.title), el("small", "", `${item.concept} · ${item.level}`),
        el("span", "scenario", `${item.goingFirst ? "你先攻" : "你後攻"} · 手牌已指定`));
      if (completed.has(item.id)) {
        const done = el("span", "lesson-check", "✓");
        done.setAttribute("aria-label", "已完成");
        node.append(done);
      }
      node.addEventListener("click", () => {
        $("lessons-dialog").close();
        startLesson(item);
      });
      return node;
    }));
  }

  let catalogSelected = null;
  function renderCatalog() {
    const normalize = (value) => value.toLowerCase().normalize("NFKC").replace(/[\s\-’']/g, "");
    const search = normalize($("card-search").value);
    const pool = $("card-pool").value;
    const type = $("card-type").value;
    const matched = cards.filter((card) => {
      const searchable = [card.zh, card.en, card.code, ...(card.aka ?? [])].some((value) => normalize(value).includes(search));
      return searchable && (pool === "all" || card.pool === pool) && (type === "all" || (type === "extra" ? extraTypes.has(card.type) : card.type === type));
    });
    $("search-count").textContent = `顯示 ${matched.length} / ${cards.length} 張`;
    $("cards").replaceChildren(...matched.map((card) => {
      const node = button(`catalog-card${card.pool === "opponent" ? " rival" : ""}`);
      node.setAttribute("aria-pressed", String(catalogSelected === card.code));
      const badge = `${typeText[card.type]} · ${poolText[card.pool]}${card.qty > 1 ? ` ×${card.qty}` : ""}`;
      node.append(el("span", "", card.code), el("span", "type-tag", badge), el("strong", "", card.zh), el("small", "", card.en));
      node.addEventListener("click", () => {
        catalogSelected = card.code;
        document.querySelectorAll(".catalog-card").forEach((other) => other.setAttribute("aria-pressed", String(other === node)));
        $("catalog-detail").replaceChildren(...detailContent(card, keyFor(card.code)));
      });
      return node;
    }));
    if (!matched.length) $("cards").append(el("p", "empty-result", "沒有符合的卡片，請試試其他卡名、卡號或篩選。"));
  }

  // ---------- wiring ----------
  $("advance").addEventListener("click", () => currentPrimary()?.onClick());
  $("hint-toggle").addEventListener("click", () => (coach.minimized ? coach.restore() : renderCoach(true)));
  $("open-opening").addEventListener("click", startOpening);
  $("home").addEventListener("click", (event) => { event.preventDefault(); startOpening(); });
  $("undo").addEventListener("click", () => {
    if (mode !== "lesson" || stepIndex === 0) return;
    stepIndex -= 1;
    selected.clear();
    render({ focus: true });
  });
  $("restart").addEventListener("click", () => (mode === "lesson" ? startLesson(lesson) : startOpening()));
  $("sheet-toggle").addEventListener("click", () => setSheet(!$("detail").classList.contains("open")));
  $("reset-tips").addEventListener("click", () => { coach.resetTips(); $("reset-tips").textContent = "小提醒已重設"; });
  document.querySelectorAll("[data-dialog]").forEach((node) => node.addEventListener("click", () => {
    if (node.dataset.pool) {
      $("card-pool").value = node.dataset.pool;
      $("card-type").value = "all";
      $("card-search").value = "";
    }
    openDialog(node.dataset.dialog);
  }));
  for (const dialog of document.querySelectorAll("dialog")) {
    dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener("close", () => coach.reposition());
  }
  $("card-search").addEventListener("input", renderCatalog);
  $("card-pool").addEventListener("change", renderCatalog);
  $("card-type").addEventListener("change", renderCatalog);

  const rotateKey = "sdrb-dojo-rotate-dismissed";
  const portrait = window.matchMedia("(orientation: portrait) and (max-width: 760px)");
  function updateRotateHint() {
    let dismissed = false;
    try { dismissed = sessionStorage.getItem(rotateKey) === "1"; } catch { /* ignore */ }
    $("rotate-hint").hidden = !portrait.matches || dismissed;
  }
  $("rotate-dismiss").addEventListener("click", () => {
    try { sessionStorage.setItem(rotateKey, "1"); } catch { /* ignore */ }
    updateRotateHint();
  });
  portrait.addEventListener("change", updateRotateHint);
  updateRotateHint();

  new ResizeObserver(layout).observe($("table"));
  narrow.addEventListener("change", () => setSheet(false));
  startOpening();
})();
