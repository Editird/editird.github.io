// Scores available decisions using only the acting player's hand and publicly visible field.
(() => {
  "use strict";
  const engine = () => window.SDRB_DUEL;
  const c = (s, uid) => engine().card(s, uid);
  const serial = (s, uid) => c(s, uid)?.code?.slice(-3);
  const has = (s, uids, n) => uids.some((id) => serial(s, id) === n);
  const system = (action) => ["phase", "pass"].includes(action.kind);
  const units = (s, p) => s.players[p].mon.filter(Boolean);
  const visible = (s, uid) => s.units[uid]?.position !== "set";
  const position = (s, uid) => s.units[uid]?.position;
  const power = (s, uid) => engine().helpers.atk(s, uid);
  const guard = (s, uid) => engine().helpers.def(s, uid);
  const blue = (s, uid) => serial(s, uid) === "001";
  const unitName = (s, uid) => c(s, uid)?.zh ?? "卡片";
  const nextPhase = (action) => action.data?.phase;
  const stoneReady = (s) => has(s, s.players[0].deck, "001") && s.players[0].gy.some((uid) =>
    serial(s, uid) === "012" && s.units[uid].ancientsSentTurn === s.turn);
  const oneStarSynchroSetup = (s, action) => action.kind === "normal" && c(s, action.source)?.tuner && c(s, action.source).lvl === 1 &&
    units(s, 0).some((uid) => blue(s, uid) && visible(s, uid)) && s.players[0].extra.some((uid) => ["041", "042"].includes(serial(s, uid)));
  const cutsOffStone = (s, action) => stoneReady(s) && /檢索|加入手牌/.test(action.label) &&
    action.targets?.some((uid) => blue(s, uid));
  const limitations = {
    "SDRB-AE027": "原盒的青眼怪獸種類不足以達成這張卡需要的三隻墓地怪獸。",
    "DI01-AE002": "電腦主要使用檢索效果。",
    "DI01-AE006": "電腦使用通常召喚的復活效果。",
    "DI01-AE027": "電腦使用檢索和全場加攻。",
    "DI01-AE031": "電腦使用降攻、復活。",
    "DI01-AE033": "電腦使用登場的減半效果。"
  };

  function actionGroup(action) {
    const groups = { normal: "召喚", set: "覆蓋", position: "表示形式", synchro: "同步召喚", attack: "戰鬥", phase: "階段", pass: "回應" };
    return groups[action.kind] ?? "卡片效果";
  }

  function attackValue(s, action) {
    const atk = power(s, action.source);
    if (action.data?.defenderChooses) return Math.min(...units(s, 1 - action.actor).map((target) =>
      attackValue(s, { ...action, targets: [target], data: null })));
    const target = action.targets?.[0];
    if (!target) return atk >= s.players[1 - action.actor].lp ? 95 : 12 + atk / 280;
    if (!visible(s, target)) return atk >= 1800 ? 8 + atk / 400 : atk >= 1400 ? 3 : -8;
    const defender = position(s, target) === "def";
    const enemy = defender ? guard(s, target) : power(s, target);
    if (atk > enemy) return 14 + enemy / 430 + (defender ? 0 : (atk - enemy) / 300);
    if (defender) return -6 - (enemy - atk) / 180;
    if (atk === enemy) return atk >= 2400 ? 8 : 1;
    return -18 - (enemy - atk) / 200;
  }

  function computer(s, actions, level = "hard") {
    const p = 1;
    function score(action) {
      const spell = c(s, action.source);
      if (action.kind === "attack") {
        let value = attackValue(s, action);
        const defender = action.targets?.[0];
        if (defender && visible(s, defender) && spell?.en.includes("HERO") && has(s, s.players[p].hand, "004") && s.players[p].flags.heroHonestNeos !== s.turn &&
            power(s, action.source) + 2500 > (position(s, defender) === "def" ? guard(s, defender) : power(s, defender))) value = Math.max(value, 16);
        return value;
      }
      if (action.kind === "phase") {
        if (nextPhase(action) === "battle") return units(s, p).some((uid) => visible(s, uid) && position(s, uid) === "atk" && power(s, uid) >= 1000) ? 6 : -5;
        return nextPhase(action) === "main2" ? 4 : 0;
      }
      if (action.kind === "pass") return 0;
      if (action.kind === "discard") return ["007", "003"].includes(serial(s, action.source)) ? 18 : (spell?.lvl ?? 0) >= 7 ? 9 : 2;
      if (action.kind === "set") {
        if (spell?.type !== "monster") return ["trap"].includes(spell?.type) ? 8 : spell?.subtype === "quick-play" ? 3 : -9;
        return !units(s, p).length ? 1 + (spell.def ?? 0) / 530 : -8;
      }
      if (action.kind === "normal") {
        const base = (spell?.atk ?? 0) / 255;
        const bonus = { "002": 10, "006": 4, "012": 8 }[serial(s, action.source)] ?? 0;
        const cost = action.targets?.length ?? 0;
        return base + bonus - cost * 7 + (!units(s, p).length ? 3 : 0);
      }
      if (action.kind === "position") {
        const src = action.source;
        if (position(s, src) !== "atk" && power(s, src) >= 1500 && (action.data?.position ?? action.data?.to) !== "def") return 5;
        return -5;
      }
      if (["026", "019"].includes(serial(s, action.source)) && s.pending?.type === "phase" && (action.score ?? 0) < 15) return -3;
      if (serial(s, action.source) === "020" && !s.players[1].normalUsed && units(s, 1).length === 0) return 14;
      return action.score ?? 10;
    }
    const ranked = actions.map((action) => ({ action, value: score(action) })).sort((a, b) => b.value - a.value);
    if (level === "hard") return ranked[0].action;
    // Lower levels: the CPU often lets your plays resolve unanswered and sometimes picks a weaker sensible move.
    const pass = ranked.find((entry) => entry.action.kind === "pass");
    if (s.active !== p && pass && Math.random() >= (level === "normal" ? 0.4 : 0)) return pass.action;
    const tune = level === "easy" ? { stop: 0.6, slip: 0.5 } : { stop: 0.35, slip: 0.45 };
    // Ends the main phase early: the CPU plays fewer cards per turn.
    const advance = ranked.find((entry) => entry.action.kind === "phase");
    if (s.active === p && s.phase.startsWith("main") && advance && ranked[0].action.kind !== "attack" && ranked[0].action.kind !== "phase" && Math.random() < tune.stop) return advance.action;
    if (Math.random() < tune.slip) {
      const options = ranked.filter((entry) => entry.value > 0 && entry.action.kind !== "pass");
      if (options.length > 1) return options[Math.floor(Math.random() * options.length)].action;
    }
    return ranked[0].action;
  }

  function evaluate(s) {
    if (s.winner === 0) return 200;
    if (s.winner === 1) return -200;
    const you = s.players[0];
    const other = s.players[1];
    const board = (p) => units(s, p).reduce((value, uid) => {
      if (p === 1 && !visible(s, uid)) return value + 4;
      const atk = power(s, uid);
      const def = guard(s, uid);
      return value + 2.7 + (position(s, uid) === "atk" ? atk : Math.max(atk * .73, def * .9)) / 340 +
        (serial(s, uid) === "042" ? 2.4 : 0);
    }, 0);
    const backrow = (p) => s.players[p].st.filter(Boolean).reduce((value, uid) => value +
      (p === 0 && c(s, uid).type === "trap" ? 2.15 : 1.15), 0) + (s.players[p].field ? 1.8 : 0);
    const recovery = you.gy.some((uid) => blue(s, uid)) && (has(s, you.hand, "022") || has(s, you.hand, "036") || has(s, you.st, "036") || has(s, you.mon, "014")) ? 3 : 0;
    const stone = stoneReady(s) ? 6.5 : 0;
    return board(0) - board(1) + backrow(0) - backrow(1) * .7 + (you.hand.length - other.hand.length * .65) * 1.4 +
      (you.lp - other.lp) / 750 + recovery + stone + (you.normalUsed ? 0 : 1.05);
  }

  function preference(s, action) {
    if (system(action)) return action.kind === "pass" ? -2 : -6;
    if (cutsOffStone(s, action)) return -20;
    if (action.kind === "attack") return attackValue(s, action) / 4;
    const number = serial(s, action.source);
    const targets = (action.targets ?? []).map((id) => serial(s, id));
    let value = action.kind === "normal" || action.kind === "position" ? 0 : Math.min(5, (action.score ?? 30) / 11);
    if (action.kind === "set") return c(s, action.source)?.type === "trap" ? 3.5 : c(s, action.source)?.type === "monster" ? 1 : -4.5;
    if (action.kind === "normal" && number === "007") value += 3;
    if (action.kind === "synchro") value += 3;
    if (number === "021" || number === "030" || number === "026") {
      if (targets.includes("012") && has(s, s.players[0].deck, "001") && !targets.includes("001")) value += 6.5;
      if (targets.includes("001") && has(s, s.players[0].hand, "022")) {
        const tunerAvailable = !s.players[0].normalUsed && s.players[0].hand.some((uid) => c(s, uid)?.tuner && c(s, uid).lvl === 1);
        value += tunerAvailable ? 15 : 9;
      } else if (targets.includes("001") && has(s, s.players[0].st, "036")) value += 5;
    }
    if (oneStarSynchroSetup(s, action)) value += 14;
    if (["032", "033"].includes(number)) value += 3;
    if (targets.includes("001") && /復活|特召|特殊召喚/.test(action.label)) value += 3.5;
    if (number === "012" && action.targets?.some((id) => blue(s, id))) value += 2;
    return value;
  }

  function knownLine(s, action) {
    const e = engine();
    const next = e.snapshot(s);
    e.perform(next, action);
    for (let i = 0; i < 8 && next.pending && next.winner == null; i += 1) {
      const decisions = e.actions(next);
      const options = decisions.filter((decision) => decision.kind !== "pass");
      if (next.pending.type === "choice" && next.pending.responder === 0 && options.length) break;
      const skip = decisions.find((decision) => decision.kind === "pass");
      if (!skip) break;
      e.perform(next, skip);
    }
    return next;
  }

  function discover(s, actions) {
    const baseline = evaluate(s);
    const candidates = new Map();
    for (const action of [...actions].sort((a, b) => preference(s, b) - preference(s, a))) {
      const key = `${action.source ?? "phase"}/${action.kind}`;
      const list = candidates.get(key) ?? [];
      if (list.length < 3) list.push(action);
      candidates.set(key, list);
    }
    return [...candidates.values()].flat().slice(0, 30).map((action) => {
      let score = preference(s, action);
      let follow = null;
      if (!system(action) && action.kind !== "attack" && !["032", "033"].includes(serial(s, action.source))) {
        const next = knownLine(s, action);
        score += evaluate(next) - baseline;
        if (next.active === 0 && next.winner == null && next.phase === s.phase) {
          const choices = engine().actions(next).filter((decision) => decision.actor === 0 && !system(decision) && decision.key !== action.key &&
            !cutsOffStone(next, decision) && !["032", "033"].includes(serial(next, decision.source)));
          const ranked = [...choices].sort((a, b) => preference(next, b) - preference(next, a));
          let best = 0;
          for (const second of ranked.slice(0, 5)) {
            const expected = knownLine(next, second);
            const gain = evaluate(expected) - evaluate(next) + preference(next, second) * .4;
            if (gain <= best) continue;
            best = gain;
            follow = second.label;
          }
          score += best * .55;
        }
      }
      return { action, score, follow };
    }).sort((a, b) => b.score - a.score);
  }

  function explain(s, action) {
    const identity = serial(s, action.source);
    const targetIds = action.targets ?? [];
    if (action.kind === "target") return "獨裁者讓你決定對手要攻擊哪隻怪獸。可以挑攻守較高的怪獸，或利用被攻擊時會發動的效果。";
    if (action.kind === "discard") return "結束回合前要把手牌調整到 6 張。可優先考慮在墓地仍有用途的卡。";
    if (action.kind === "attack") return "先比較場上的攻守，再決定這次戰鬥值不值得。對手覆蓋的怪獸尚未公開。";
    if (action.kind === "synchro") return "目前場上的等級與素材符合條件。同步可以建立干擾，也要衡量保留白龍的攻擊力是否更有利。";
    if (action.kind === "set") {
      const card = c(s, action.source);
      if (card?.type === "trap") return "先覆蓋陷阱，留到下個回合的合法時機回應。";
      if (card?.type === "spell") return "速攻魔法覆蓋後，要等到下一個回合才能發動。";
      return "用守備撐過這回合，讓下一張抽牌有接續的機會。";
    }
    if (oneStarSynchroSetup(s, action)) return "把 1 星協調表側召喚到場上，和 8 星青眼白龍合計正好 9 星，可以準備同步召喚。";
    if (action.kind === "normal") return identity === "007" ? "先找一張 1 星光屬性協調。留意這會用掉本回合原本的通常召喚。" : "把怪獸放上場建立攻守或準備同步素材。通常召喚一回合通常只有一次。";
    if (["021", "026", "030"].includes(identity) && targetIds.some((uid) => serial(s, uid) === "012") && !targetIds.some((uid) => blue(s, uid))) {
      return "讓太古的白石進墓，並把唯一一張青眼白龍留在牌組。結束階段若太古的白石仍在墓地，就有特召機會。";
    }
    if (["032", "033"].includes(identity)) return "用符合條件的手牌換兩張新牌。抽牌結果未知，先確認捨棄的卡在墓地還能否再利用。";
    if (identity === "014") return "獨裁者的特召和復活能建立盤面，並保留本回合通常召喚給協調或其他怪獸。";
    if (targetIds.some((uid) => blue(s, uid)) && /從墓地|復活|特殊召喚|特召/.test(action.label)) return "利用目前所在的區域讓白龍上場，避免為了通常召喚它一次解放兩隻怪獸。";
    return action.advice || `${unitName(s, action.source)}現在符合發動或使用條件。先看目標、代價，以及做完這一步後還剩哪些資源。`;
  }

  function recommend(s, available) {
    const routes = [];
    if (s.winner != null) return { title: s.winner === 0 ? "你贏了" : s.winner === 1 ? "電腦獲勝" : "平手", body: "可以回到上一次自己的決定，或用同樣起手和初始牌序重練。", routes };
    const actions = available.filter((action) => action.actor === 0);
    if (!actions.length) return { title: "正在等待電腦", body: "出現可回應的召喚、效果或戰鬥時，會在你的操作列停下。", routes };
    const pending = s.pending;
    const you = s.players[0];
    const context = ["mon", "gy", "hand", "deck", "banished"].find((zone) => has(s, you[zone], "001"));
    const where = { mon: "怪獸區", gy: "墓地", hand: "手牌", deck: "牌組", banished: "除外區" }[context];
    const boardActions = actions.filter((action) => !system(action) && !cutsOffStone(s, action) &&
      !(action.kind === "set" && c(s, action.source)?.type === "spell" && c(s, action.source)?.subtype !== "quick-play"));
    const goEnd = actions.find((action) => action.kind === "phase" && nextPhase(action) === "end");
    if (goEnd && stoneReady(s)) routes.push({ action: goEnd, reason: "本回合送墓的太古的白石仍在墓地，白龍也還在牌組。結束階段再選擇要不要讓白龍上場。" });
    if (!boardActions.length) {
      if (routes.length) return { title: "留白龍給太古的白石", body: "現在已經有結束階段的特召機會，可以保留其餘手牌。", routes };
      const turn = s.active === 0 && ["main1", "main2", "battle"].includes(s.phase);
      return { title: turn ? "保留手牌，準備下一個時機" : "可以繼續階段", body: turn ?
        `暫時沒有能推進場面的操作。${where ? `白龍目前在${where}。` : ""}可以先結束回合或讓戰鬥繼續，再用下一抽、覆蓋的陷阱或墓地資源找機會。` :
        "在這個時機可以推進階段。有能回應的卡時，操作列會列出選項。", routes };
    }
    const plan = discover(s, boardActions);
    const used = new Set();
    for (const entry of plan) {
      if (used.has(entry.action.source) || (entry.action.kind === "attack" && entry.score < 0) || (entry.score < -1 && routes.length)) continue;
      used.add(entry.action.source);
      routes.push({ action: entry.action, follow: entry.follow, reason: explain(s, entry.action) });
      if (routes.length >= 3) break;
    }
    const drawHint = where ? `唯一的青眼白龍目前在${where}。` : "";
    const hold = s.phase === "battle" && plan[0]?.score < 0 ? "這一輪沒有明顯有利的攻擊，可以先進入主要階段二。" : "提示依現在的手牌與場面計算。若對手回應，請依新場面重看。";
    return { title: pending ? "這個時機能怎麼回應？" : "用現在的牌繼續打", body: `${drawHint}${hold}`, routes };
  }

  function battleSteps(s, actions) {
    const options = [];
    const noDamage = s.players[0].flags.noOpponentDamageTurn === s.turn;
    for (const action of actions.filter((entry) => entry.kind === "attack" && !entry.data?.defenderChooses)) {
      const attacker = unitName(s, action.source);
      const atk = power(s, action.source);
      const target = action.targets?.[0];
      if (target && !visible(s, target)) {
        if (atk >= 1800) options.push({ action, score: 3 + atk / 1000, title: "用高攻擊力探開覆蓋怪獸",
          reason: `${attacker}的攻擊力是 ${atk}。覆蓋怪獸的守備力尚未公開，先確認結果再決定下一次攻擊。` });
        continue;
      }
      const defense = target && position(s, target) === "def";
      const opposing = target ? (defense ? guard(s, target) : power(s, target)) : 0;
      const pierces = engine().helpers.pierces(s, action.source);
      const canDamage = !noDamage && (!defense || pierces);
      const damage = canDamage ? Math.max(0, atk - opposing) : 0;
      const lp = s.players[1].lp;
      const gain = target ? power(s, target) : 0;
      const boosted = atk + gain;
      const boostedDamage = canDamage ? Math.max(0, boosted - opposing) : 0;
      if (target && c(s, action.source)?.attribute === "light" && has(s, s.players[0].hand, "019") && gain > 0 && boosted > opposing &&
          (atk <= opposing || (damage < lp && boostedDamage >= lp))) {
        const lethal = boostedDamage >= lp;
        options.push({ action, score: lethal ? 100 + boostedDamage / 1000 : 8 + boostedDamage / 800,
          title: lethal ? "用歐尼斯特打出致勝傷害" : "用歐尼斯特打贏這場戰鬥",
          reason: `先用${attacker}攻擊${unitName(s, target)}。${atk} 攻擊力加上對方的 ${gain}，可升到 ${boosted}${boostedDamage ? `，預計造成 ${boostedDamage} 傷害` : ""}。`,
          follow: "進入傷害步驟後，從手牌發動歐尼斯特。不能在宣告攻擊時就先用。" });
      }
      if (atk <= opposing || (!target && !damage)) continue;
      const lethal = damage >= lp;
      const comparison = target ? `${attacker}的 ${atk} 攻擊力高於${unitName(s, target)}的 ${opposing} ${defense ? "守備力" : "攻擊力"}。` : `對方場上沒有怪獸，${attacker}可以直接攻擊。`;
      options.push({ action, score: lethal ? 110 + damage / 1000 : 9 + damage / 800,
        title: lethal ? "這次攻擊有機會結束決鬥" : target ? "先清掉對手的怪獸" : "直接攻擊壓低對手 LP",
        reason: `${comparison}${damage ? `預計造成 ${damage} 傷害${lethal ? `，足以扣完電腦剩下的 ${lp} LP` : ""}。` : "這次進攻能清除阻擋攻擊的怪獸。"}` });
    }
    return options.sort((a, b) => b.score - a.score);
  }

  function phaseStep(s, action) {
    const next = nextPhase(action);
    if (next === "standby") return "先進入準備階段，處理這個階段能發動的效果。";
    if (next === "main1") return "進入主要階段一，才能從手牌通常召喚、發動多數魔法或覆蓋陷阱。";
    if (next === "main2") return "場上沒有穩妥的進攻，先停止攻擊。進入主要階段二後，可以補怪獸或覆蓋陷阱。";
    if (next === "end" && stoneReady(s)) return "太古的白石本回合已送墓，白龍還在牌組。進入結束階段後就能嘗試特召。";
    if (next === "end") return "這回合先把手牌和場上資源留下來，於對手回合等待合適的回應時機。";
    if (next === "draw" && s.players[0].hand.length > 6) return "結束回合前先把手牌調整到 6 張。";
    return "把回合交給電腦。若出現能用的反制或防守效果，教學會在那個時機停下。";
  }

  function walkthrough(s, available) {
    if (s.winner != null) return s.winner === 0 ? { title: "你打敗了電腦", reason: "決鬥結束。" } :
      { title: s.winner === 1 ? "這一局由電腦獲勝" : "這一局平手", reason: "可同局重練，試試改變展開順序、守備或反制時機。" };
    const actions = available.filter((action) => action.actor === 0);
    if (!actions.length) return { title: "等電腦行動", reason: "輪到你或出現可回應的效果時，會接著顯示下一步。" };
    const step = (action, title, reason, follow) => ({ action, title, reason, follow });
    const pass = actions.find((action) => action.kind === "pass");
    const phase = (where) => actions.find((action) => action.kind === "phase" && nextPhase(action) === where);
    const transition = actions.find((action) => action.kind === "phase");
    const ranks = recommend(s, actions).routes;
    const primary = ranks[0];
    const onlyEndPhase = primary?.action.kind === "phase" && nextPhase(primary.action) === "end";
    const link = s.pending;

    if (link?.type === "attack" && link.stage === "damage" && pass) {
      const honest = actions.find((action) => serial(s, action.source) === "019");
      if (honest) {
        const basic = knownLine(s, pass);
        const boosted = knownLine(s, honest);
        const damage = basic.players[1].lp - boosted.players[1].lp;
        if (damage > 0 || evaluate(boosted) > evaluate(basic) + 1) {
          return step(honest, boosted.winner === 0 ? "現在發動歐尼斯特，有機會獲勝" : "現在發動歐尼斯特扭轉戰鬥",
            damage > 0 ? `如果沒有其他效果干擾，這次戰鬥會多對電腦造成 ${damage} 傷害。` : "增加光屬性怪獸的攻擊力，可以避免吃下原本的戰鬥損失。");
        }
        return step(pass, "保留歐尼斯特", "這次加攻對戰鬥沒有更好的結果，留到能改變勝負的時候再用。");
      }
    }
    if (link?.type === "attack" && pass && primary) {
      const afterPass = knownLine(s, pass);
      if (afterPass.winner === 0 || (afterPass.winner == null && evaluate(knownLine(s, primary.action)) <= evaluate(afterPass))) {
        return step(pass, "讓這次戰鬥繼續", "按目前場面，先保留手上的效果，等需要改變戰鬥結果時再用。");
      }
    }
    if (!link && s.phase === "battle") {
      const attack = battleSteps(s, actions)[0];
      if (attack && (attack.score >= 100 || !primary || onlyEndPhase || primary.action.kind === "attack")) return attack;
      if (phase("main2") && (!primary || primary.action.kind === "attack")) return step(phase("main2"), "保留怪獸，先停止攻擊", phaseStep(s, phase("main2")));
    }
    if (!link && phase("battle")) {
      const battle = phase("battle");
      const after = knownLine(s, battle);
      const attack = after.phase === "battle" && !after.pending ? battleSteps(after, engine().actions(after))[0] : null;
      if (attack && (attack.score >= 100 || !primary || onlyEndPhase)) {
        return step(battle, attack.title, "現在有可用的進攻。先進入戰鬥階段，才能宣告攻擊。", attack.action.label);
      }
    }
    if (primary) {
      const action = primary.action;
      const sendsStone = ["021", "026", "030"].includes(serial(s, action.source)) &&
        has(s, action.targets ?? [], "012") && !has(s, action.targets ?? [], "001") && has(s, s.players[0].deck, "001");
      const isRevival = has(s, action.targets ?? [], "001") && /復活|從墓地特召|特殊召喚.*墓地/.test(action.label);
      const title = sendsStone || (onlyEndPhase && stoneReady(s)) ? "用太古的白石在結束階段叫出白龍" :
        link ? "在這個時機作出回應" : isRevival ? "先把青眼白龍復活到場上" :
          action.kind === "synchro" || oneStarSynchroSetup(s, action) ? "準備 9 星同步召喚" :
            action.kind === "set" ? "先佈防，留下反擊機會" : "先建立能進攻的場面";
      const follow = sendsStone || (stoneReady(s) && nextPhase(action) === "end") ?
        "結束階段發動太古的白石，從牌組特殊召喚青眼白龍。" : primary.follow;
      return step(action, title, primary.reason, follow);
    }
    if (pass) return step(pass, "先保留反制", "這個時機沒有必要提早交出資源。先讓目前的動作處理，再看對手下一步。");
    if (transition) return step(phase("end") ?? transition, "推進到下一個可操作時機", phaseStep(s, phase("end") ?? transition));
    return step(actions[0], "完成目前的操作", explain(s, actions[0]));
  }

  window.SDRB_DUEL_STRATEGY = { actionGroup, computer, recommend, walkthrough, limitations };
})();
