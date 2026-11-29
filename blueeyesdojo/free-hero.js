// HERO opponent for the free-duel table. Card identities and effects use the DI01-AE catalog.
(() => {
  "use strict";
  const code = (n) => `DI01-AE${String(n).padStart(3, "0")}`;
  const counts = { 1: 2, 2: 3, 3: 3, 4: 2, 6: 3, 7: 2, 9: 2, 12: 3, 13: 1, 14: 2,
    15: 2, 16: 3, 17: 2, 18: 3, 19: 2, 20: 2, 22: 1, 26: 2 };
  window.SDRB_DUEL_CPU_DECK = Object.entries(counts).flatMap(([n, quantity]) => Array(quantity).fill(code(n)));
  window.SDRB_DUEL_CPU_EXTRA = [27, 29, 30, 31, 32, 33].map(code);
  const is = (h, s, uid, n) => h.card(s, uid)?.code === code(n);
  const name = (s, uid, h) => h.unit(s, uid)?.position === "set" ? "覆蓋卡" : h.name(s, uid);
  const hero = (h, s, uid) => h.isMonster(s, uid) && h.card(s, uid).en.includes("HERO");
  const elemental = (h, s, uid) => hero(h, s, uid) && h.card(s, uid).en.startsWith("Elemental HERO");
  const destiny = (h, s, uid) => hero(h, s, uid) && h.card(s, uid).en.startsWith("Destiny HERO");
  const open = (h, s, uid) => h.unit(s, uid)?.position !== "set";
  const ownMonsters = (h, s, p) => h.ids(s, p, "mon").filter((uid) => open(h, s, uid));
  const allField = (h, s, p) => ["mon", "st", "field"].flatMap((zone) => h.ids(s, p, zone));
  const on = (h, s, uid, zone, p) => h.at(s, uid)?.zone === zone && (p == null || h.at(s, uid).player === p);
  const used = (s, p, key) => s.players[p].flags[key] === s.turn;
  const mark = (s, p, key) => { s.players[p].flags[key] = s.turn; };
  const action = (p, kind, source, targets, label, score, apply) => ({ actor: p, kind, source, targets, label, score, apply });
  const pairs = (uids) => uids.flatMap((uid, index) => uids.slice(index + 1).map((other) => [uid, other]));

  function search(h, s, p, target) {
    if (!on(h, s, target, "deck", p)) return;
    h.move(s, target, p, "hand");
    h.log(s, `電腦將「${h.name(s, target)}」加入手牌。`);
    h.shuffle(s, p);
  }

  function spell(h, s, p, source, targets, resolve, settings = {}) {
    if (on(h, s, source, "hand", p) && !h.move(s, source, p, "st", undefined, "face")) return;
    h.unit(s, source).position = "face";
    settings.cost?.(s);
    h.startEffect(s, {
      actor: p, source, targets, label: h.name(s, source), origin: "st", tags: { cardActivation: true, ...settings.tags },
      resolve: (state) => {
        resolve(state);
        if (on(h, state, source, "st", p)) h.send(state, source, "resolve");
      },
      cancel: (state) => { if (on(h, state, source, "st", p)) h.send(state, source, "negate"); }
    });
  }

  function fusionPairs(h, s, p, n) {
    const ownField = h.ids(s, p, "mon");
    const pool = n === 17 ? [...ownField, ...h.ids(s, p, "gy")]
      : n === 20 ? [...h.ids(s, p, "hand"), ...h.ids(s, p, "deck")]
        : [...ownField, ...h.ids(s, p, "hand")];
    const available = h.ids(s, p, "extra").filter((id) => n === 20 ? is(h, s, id, 31) : [27, 29, 30, 31].some((value) => is(h, s, id, value)) && (n !== 17 || elemental(h, s, id)));
    return available.flatMap((result) => pairs(pool.filter((uid) => hero(h, s, uid))).filter(([a, b]) => {
      if (!s.players[p].mon.includes(null) && ![a, b].some((uid) => ownField.includes(uid))) return false;
      if (is(h, s, result, 27)) return h.card(s, a).attribute !== h.card(s, b).attribute;
      if (is(h, s, result, 30)) return elemental(h, s, a) && elemental(h, s, b) && h.card(s, a).attribute !== h.card(s, b).attribute;
      if (is(h, s, result, 29)) return (is(h, s, a, 1) && is(h, s, b, 30)) || (is(h, s, b, 1) && is(h, s, a, 30));
      return (h.card(s, a).lvl >= 6 && destiny(h, s, b)) || (h.card(s, b).lvl >= 6 && destiny(h, s, a));
    }).map((materials) => [result, materials]));
  }

  function collect(s, p, h) {
    if (p !== 1) return [];
    const player = s.players[p];
    const result = [];
    const main = !s.pending && s.active === p && h.main(s);
    const set = h.ids(s, p, "st").filter((uid) => !open(h, s, uid) && h.unit(s, uid).setTurn < s.turn);
    const own = ownMonsters(h, s, p);
    const foe = ownMonsters(h, s, 1 - p);
    const seen = new Set();
    const spellSources = (main ? [...player.hand, ...set] : [...set, ...player.hand.filter((uid) => is(h, s, uid, 26) && !allField(h, s, p).length)])
      .filter((uid) => {
        const c = h.card(s, uid);
        if (!["spell", "trap"].includes(c?.type) || (on(h, s, uid, "hand", p) && !player.st.includes(null)) || seen.has(c.code)) return false;
        seen.add(c.code);
        return true;
      });
    for (const source of spellSources) {
      const n = Number(h.card(s, source).code.slice(-3));
      const use = (targets, label, score, resolve, settings) => result.push(action(p, "effect", source, targets, label, score,
        (state) => spell(h, state, p, source, targets, resolve, settings)));
      if (main && [15, 17, 20].includes(n) && (n !== 20 || !used(s, p, "heroFusionDestiny"))) {
        for (const [fusion, materials] of fusionPairs(h, s, p, n)) {
          if (player.flags.heroDarkOnly === s.turn && h.card(s, fusion).attribute !== "dark") continue;
          use([fusion, ...materials], `以${materialNames(s, materials, h)}融合召喚「${h.name(s, fusion)}」`, n === 20 ? 31 : is(h, s, fusion, 27) ? 25 : 21,
            (state) => {
              const allowed = n === 17 ? ["mon", "gy"] : n === 20 ? ["hand", "deck"] : ["hand", "mon"];
              if (!on(h, state, fusion, "extra", p) || materials.some((id) => {
                const location = h.at(state, id);
                return location?.player !== p || !allowed.includes(location.zone);
              })) return;
              for (const uid of materials) {
                if (n === 17) h.move(state, uid, p, "banished");
                else h.send(state, uid, "fusion");
              }
              if (h.summon(state, fusion, p, "atk", { proper: true, method: "fusion", materials }) && n === 20) {
                h.unit(state, fusion).heroDestinyEnd = state.turn + 1;
                mark(state, p, "heroDarkOnly");
              }
              if (n === 20) mark(state, p, "heroFusionDestiny");
              if (n === 20) h.shuffle(state, p);
            }, { tags: { ash: n === 20 } });
        }
      }
      if (main && n === 16 && !own.length) {
        for (const target of player.deck.filter((uid) => elemental(h, s, uid) && h.card(s, uid).lvl <= 4 && h.canSummon(s, uid, p))) {
          use([target], `英雄駕到：特殊召喚「${h.name(s, target)}」`, is(h, s, target, 2) ? 15 : 10,
            (state) => { h.summon(state, target, p); h.shuffle(state, p); }, {
              tags: { ash: true }, cost: (state) => { state.players[p].lp = Math.ceil(state.players[p].lp / 2); }
            });
        }
      }
      if (main && [18, 22].includes(n)) {
        for (const target of player.deck.filter((uid) => n === 18 ? elemental(h, s, uid) : h.card(s, uid).species === "Warrior" && h.card(s, uid).lvl <= 4)) {
          use([target], `檢索「${h.name(s, target)}」`, is(h, s, target, 2) ? 14 : 9, (state) => search(h, state, p, target));
        }
      }
      const response = !s.pending?.tags?.counter && (s.pending?.type === "attack" && s.pending.stage === "declare" || ["effect", "phase"].includes(s.pending?.type));
      if (n === 19 && (main || response && on(h, s, source, "st", p))) {
        for (const target of own.filter((uid) => hero(h, s, uid))) {
          const attr = h.card(s, target).attribute;
          const fusion = h.ids(s, p, "extra").find((uid) => is(h, s, uid, attr === "water" ? 32 : attr === "wind" ? 33 : 0));
          if (!fusion || !h.canTarget(s, target, p) || player.flags.heroDarkOnly === s.turn) continue;
          use([target, fusion], `假面變身：「${h.name(s, fusion)}」`, is(h, s, fusion, 32) && allField(h, s, 1 - p).length > foe.length ? 24 : 12,
            (state) => {
              if (!on(h, state, target, "mon", p)) return;
              h.send(state, target, "effect");
              h.summon(state, fusion, p, "atk", { proper: true });
            });
        }
      }
      if (n === 26 && (main || response) && (on(h, s, source, "st", p) || !allField(h, s, p).length)) {
        for (const target of foe.filter((uid) => !h.negated(s, uid) && !h.isNormal(s, uid) && h.canTarget(s, uid, p))) {
          const opposing = s.pending?.type === "effect" && s.pending.source === target ? s.pending : null;
          use([target], `無限泡影：無效「${h.name(s, target)}」的效果`, opposing ? 37 : 8,
            (state) => {
              if (!on(h, state, target, "mon", 1 - p)) return;
              h.unit(state, target).negatedUntil = state.turn;
              if (opposing) h.negateEffect(state, opposing);
            });
        }
      }
    }

    if (main) {
      for (const source of own.filter((uid) => is(h, s, uid, 12) && !h.negated(s, uid))) {
        const fusion = player.deck.find((uid) => is(h, s, uid, 15));
        if (fusion && h.unit(s, source).vyonSearchTurn !== s.turn) {
          for (const banished of player.gy.filter((uid) => hero(h, s, uid))) {
            result.push(action(p, "effect", source, [banished, fusion], `仿生人除外「${h.name(s, banished)}」，取得「${h.name(s, fusion)}」`, 17, (state) => {
              h.unit(state, source).vyonSearchTurn = state.turn;
              h.move(state, banished, p, "banished");
              search(h, state, p, fusion);
            }));
          }
        }
      }
      for (const source of player.gy.filter((uid) => is(h, s, uid, 7))) {
        const target = player.deck.find((uid) => is(h, s, uid, 7));
        if (!target || !h.canSummon(s, target, p)) continue;
        result.push(action(p, "effect", source, [target], "除外墓地魔性人，特召牌組同名卡", 11, (state) => {
          h.move(state, source, p, "banished");
          h.summon(state, target, p, "def");
          h.shuffle(state, p);
        }));
      }
    }
    const link = s.pending;
    const damage = link?.type === "attack" && link.stage === "damage";
    if (damage && link.target) {
      const target = link.actor === p ? link.source : link.target;
      const enemy = link.actor === p ? link.target : link.source;
      const source = player.hand.find((uid) => is(h, s, uid, 4));
      if (source && hero(h, s, target) && h.unit(s, target).position === "atk" && !used(s, p, "heroHonestNeos") && h.canTarget(s, target, p)) {
        const power = h.unit(s, target).position === "atk" ? h.atk(s, target) : h.def(s, target);
        const against = h.unit(s, enemy).position === "atk" ? h.atk(s, enemy) : h.def(s, enemy);
        if (power <= against && power + 2500 > against) result.push(action(p, "effect", source, [target], "誠實新生人：HERO 增加 2500 攻擊力", 38, (state) => {
          h.send(state, source, "cost");
          mark(state, p, "heroHonestNeos");
          h.startEffect(state, { actor: p, source, targets: [target], label: h.name(state, source), origin: "hand",
            resolve: (next) => { if (on(h, next, target, "mon", p)) h.unit(next, target).tempAtk += 2500; } });
        }));
      }
    }
    if (link?.type === "effect" && !link.tags?.counter && link.actor !== p && !used(s, p, "heroAsh") && link.tags?.ash) {
      const source = player.hand.find((uid) => is(h, s, uid, 14));
      if (source) result.push(action(p, "effect", source, [], "灰流麗：無效牌組相關效果", 41, (state) => {
        const opposing = state.pending;
        h.send(state, source, "cost");
        mark(state, p, "heroAsh");
        h.startEffect(state, { actor: p, source, label: h.name(state, source), origin: "hand", resolve: (next) => h.negateEffect(next, opposing) });
      }));
    }
    if (link?.type === "phase" && s.active !== p && ["main1", "battle"].includes(link.nextPhase) && !used(s, p, "heroMaxx")) {
      const source = player.hand.find((uid) => is(h, s, uid, 13));
      if (source) result.push(action(p, "effect", source, [], "增殖的 G：準備回應特殊召喚", 7, (state) => {
        h.send(state, source, "cost");
        mark(state, p, "heroMaxx");
        h.log(state, "電腦發動增殖的 G。你每次特召後，電腦會抽牌。");
      }));
    }
    return result;
  }

  const materialNames = (s, ids, h) => ids.map((uid) => `「${h.name(s, uid)}」`).join("＋");

  function event(s, e, h) {
    const { actor: p, uid } = e;
    if (e.type === "summon" && ["synchro", "fusion", "special"].includes(e.method) && p === 0 && used(s, 1, "heroMaxx")) h.draw(s, 1);
    if (e.type === "phase") {
      if (e.phase === "end") for (const id of h.ids(s, 1, "mon")) {
        if (h.unit(s, id).heroDestinyEnd === s.turn) h.destroy(s, id, "effect", 1);
      }
      if (e.phase === "standby" && s.players[1].flags.heroDpeRevive === s.turn) {
        h.queue(s, 1, (state) => h.ids(state, 1, "gy").filter((id) => destiny(h, state, id) && h.canSummon(state, id, 1))
          .map((id) => action(1, "effect", id, [id], `毀滅鳳凰人效果：復活「${h.name(state, id)}」`, is(h, state, id, 31) ? 28 : 11,
            (next) => h.summon(next, id, 1))));
      }
      return;
    }
    if (e.type === "destroy" && e.owner === 1 && is(h, s, uid, 31) && !used(s, 1, "heroDpeTrigger")) {
      mark(s, 1, "heroDpeTrigger");
      s.players[1].flags.heroDpeRevive = s.turn + 1;
      return;
    }
    if (e.type === "send" && e.owner === 1 && is(h, s, uid, 3) && !used(s, 1, "heroShadow")) {
      h.queue(s, 1, (state) => !used(state, 1, "heroShadow") ? h.ids(state, 1, "deck")
        .filter((id) => hero(h, state, id) && !is(h, state, id, 3))
        .map((target) => action(1, "effect", uid, [target], `影霧女郎檢索「${h.name(state, target)}」`, is(h, state, target, 2) ? 21 : 13,
          (next) => { mark(next, 1, "heroShadow"); search(h, next, 1, target); })) : []);
    }
    if (e.type !== "summon" || p !== 1 || !e.faceUp || h.negated(s, uid)) return;
    const queueSearch = (filter, title, flag) => {
      if (flag && used(s, p, flag)) return;
      h.queue(s, p, (state) => h.ids(state, p, "deck").filter((id) => filter(state, id)).map((target) =>
        action(p, "effect", uid, [target], `${title}檢索「${h.name(state, target)}」`, is(h, state, target, 2) ? 23 : 13,
          (next) => { if (flag) mark(next, p, flag); search(h, next, p, target); })));
    };
    if (is(h, s, uid, 2) && e.method !== "flip") queueSearch((state, id) => hero(h, state, id), "天空俠");
    if (is(h, s, uid, 3) && e.method === "special") queueSearch((state, id) => is(h, state, id, 19), "影霧女郎", "heroShadow");
    if (is(h, s, uid, 27)) queueSearch((state, id) => is(h, state, id, 17), "日昇俠", "heroSunrise");
    if (is(h, s, uid, 6) && e.method === "normal" && !used(s, p, "heroLiquid")) {
      h.queue(s, p, (state) => h.ids(state, p, "gy").filter((id) => elemental(h, state, id) && !is(h, state, id, 6) && h.card(state, id).lvl <= 4 && h.canSummon(state, id, p))
        .map((target) => action(p, "effect", uid, [target], `液態人復活「${h.name(state, target)}」`, 20, (next) => {
          mark(next, p, "heroLiquid"); h.summon(next, target, p, "def");
        })));
    }
    if (is(h, s, uid, 12) && e.method !== "flip" && !used(s, p, "heroVyon")) {
      h.queue(s, p, (state) => h.ids(state, p, "deck").filter((id) => hero(h, state, id))
        .map((target) => action(p, "effect", uid, [target], `仿生人送墓「${h.name(state, target)}」`, is(h, state, target, 3) ? 23 : is(h, state, target, 7) ? 21 : 10, (next) => {
          mark(next, p, "heroVyon"); h.send(next, target, "effect"); h.shuffle(next, p);
        })));
    }
    if (is(h, s, uid, 29)) {
      const types = new Set([0, 1].flatMap((player) => ownMonsters(h, s, player).map((id) => h.card(s, id).attribute))).size;
      const targets = allField(h, s, 0).sort((a, b) => h.atk(s, b) - h.atk(s, a)).slice(0, types);
      for (const target of targets) h.destroy(s, target, "effect", p);
    }
    if (is(h, s, uid, 32)) {
      const destroyed = [...h.ids(s, 0, "st"), ...h.ids(s, 0, "field")].filter((id) => h.destroy(s, id, "effect", p));
      if (destroyed.length) for (const target of ownMonsters(h, s, 0)) h.unit(s, target).tempAtk -= 300;
    }
    if (is(h, s, uid, 33)) {
      const target = ownMonsters(h, s, 0).filter((id) => h.canTarget(s, id, p)).sort((a, b) => h.atk(s, b) - h.atk(s, a))[0];
      if (target) h.unit(s, target).tempAtk -= Math.ceil(h.atk(s, target) / 2);
    }
  }

  function fieldAtk(s, uid, h) {
    const p = h.unit(s, uid).controller;
    if (!on(h, s, uid, "mon", p) || !open(h, s, uid)) return 0;
    const sources = ownMonsters(h, s, p).filter((id) => !h.negated(s, id));
    const foe = ownMonsters(h, s, 1 - p).filter((id) => !h.negated(s, id));
    const attributes = new Set(ownMonsters(h, s, p).map((id) => h.card(s, id).attribute)).size;
    return sources.filter((id) => is(h, s, id, 27)).length * attributes * 200
      - foe.filter((id) => is(h, s, id, 31)).length * h.ids(s, 1 - p, "gy").filter((id) => hero(h, s, id)).length * 200
      + (is(h, s, uid, 29) && !h.negated(s, uid) ? h.ids(s, p, "gy").filter((id) => h.isMonster(s, id)).length * 300 : 0);
  }

  window.SDRB_DUEL_HERO = { collect, event, fieldAtk,
    protectDestruction: (s, uid, reason, actor, h) => reason !== "battle" && on(h, s, uid, "mon") && is(h, s, uid, 29) && !h.negated(s, uid),
    preventsSummon: (s, uid, p, h) => s.players[p].flags.heroDarkOnly === s.turn && !(hero(h, s, uid) && h.card(s, uid).attribute === "dark")
  };
})();
