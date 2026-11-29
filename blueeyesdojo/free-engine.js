(() => {
  "use strict";

  const types = ["monster", "synchro", "fusion", "link", "xyz"];
  const extraTypes = types.slice(1);
  const restrictedSummons = ["SDRB-AE018", "SDRB-AEP01"];
  const zones = ["deck", "hand", "mon", "st", "field", "gy", "banished", "extra"];
  const main = (s) => s.phase === "main1" || s.phase === "main2";
  const phaseNames = {
    draw: "抽牌階段", standby: "準備階段", main1: "主要階段 1",
    battle: "戰鬥階段", main2: "主要階段 2", end: "結束階段",
  };
  const modules = () => [window.SDRB_DUEL_MONSTERS, window.SDRB_DUEL_BACKROW, window.SDRB_DUEL_HERO].filter(Boolean);
  const catalog = new Map([...(window.SDRB_CARDS ?? []), ...(window.DI01_CARDS ?? []), ...(window.SDRB_DUEL_CPU_CARDS ?? [])]
    .map((card) => [card.code, card]));
  const locales = ["你", "對手"];
  const emptyPlayer = () => ({
    lp: 8000, deck: [], hand: [], mon: Array(5).fill(null), st: Array(5).fill(null),
    field: null, gy: [], banished: [], extra: [], normalUsed: false, flags: {},
  });

  const unit = (s, uid) => s.units[uid];
  const card = (s, uid) => catalog.get(unit(s, uid)?.code ?? uid);
  const name = (s, uid) => card(s, uid)?.zh ?? unit(s, uid)?.code ?? uid;
  const ids = (s, p, zone) => zone === "field" ? [s.players[p].field].filter(Boolean) : s.players[p][zone].filter(Boolean);
  const isMonster = (s, uid) => types.includes(card(s, uid)?.type);
  const isTuner = (s, uid) => card(s, uid)?.tuner === true;
  const isDragon = (s, uid) => card(s, uid)?.species === "Dragon";
  const isBlueEyes = (s, uid) =>
    isMonster(s, uid) && (card(s, uid)?.en?.includes("Blue-Eyes") || card(s, uid)?.code === "SDRB-AEP02");
  const negated = (s, uid) => unit(s, uid)?.negatedUntil >= s.turn;

  function at(s, uid) {
    if (!unit(s, uid)) return null;
    const p = unit(s, uid).controller;
    const player = s.players[p];
    for (const zone of zones) {
      const index = zone === "field" ? (player.field === uid ? 0 : -1) : player[zone].indexOf(uid);
      if (index >= 0) return { player: p, zone, index };
    }
    return null;
  }

  function isNormal(s, uid) {
    if (card(s, uid)?.normal === true) return true;
    return card(s, uid)?.code === "SDRB-AEP02" && ["hand", "gy"].includes(at(s, uid)?.zone);
  }

  function random(s) {
    let x = s.rng >>> 0;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    s.rng = x >>> 0;
    return s.rng / 4294967296;
  }

  function shuffle(s, p) {
    const deck = s.players[p].deck;
    for (let i = deck.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random(s) * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
  }

  function log(s, message) {
    s.log.push(message);
  }

  function emit(s, event) {
    for (const module of modules()) module.event?.(s, event, helpers);
  }

  function move(s, uid, p, zone, index, position) {
    const u = unit(s, uid);
    if (!u || !s.players[p] || !zones.includes(zone)) return false;
    const from = at(s, uid);
    if (from?.zone === "mon" && zone !== "mon" && u.banishOnLeave && zone !== "banished") {
      zone = "banished";
      p = u.owner;
      index = undefined;
    }
    const destination = s.players[p];
    if (zone === "field" && destination.field !== null && destination.field !== uid) return false;
    if (zone === "mon" || zone === "st") {
      index ??= destination[zone].indexOf(null);
      if (index < 0 || index >= 5 || (destination[zone][index] && destination[zone][index] !== uid)) return false;
    }
    if (from) {
      const origin = s.players[from.player];
      if (from.zone === "field") origin.field = null;
      else if (from.zone === "mon" || from.zone === "st") origin[from.zone][from.index] = null;
      else origin[from.zone].splice(from.index, 1);
    }
    const oldPosition = u.position;
    u.controller = p;
    u.position = position ?? (zone === "mon" ? "atk" : "face");
    if (zone === "field") destination.field = uid;
    else if (zone === "mon" || zone === "st") destination[zone][index] = uid;
    else if (index == null) destination[zone].push(uid);
    else destination[zone].splice(index, 0, uid);
    if (u.position === "set") u.setTurn = s.turn;
    if (["deck", "extra", "hand"].includes(zone)) u.proper = false;
    if (from?.zone === "mon" && (zone !== "mon" || u.position === "set")) resetMonster(u);
    emit(s, { type: "move", uid, actor: p, owner: u.owner, from, to: { player: p, zone, index }, position: oldPosition });
    return true;
  }

  function resetMonster(u) {
    Object.assign(u, {
      tempAtk: 0, tempDef: 0, attacked: 0, cannotAttack: false, noAttackUntil: 0, negatedUntil: 0,
      protectTargetingUntil: 0, protectDestructionUntil: 0, tributeProtection: false,
      banishOnLeave: false, changedTurn: 0,
    });
    delete u.baseAtk;
    delete u.baseDef;
    delete u.controllerReturn;
  }

  function send(s, uid, reason = "effect") {
    const u = unit(s, uid);
    const from = at(s, uid);
    if (!from || from.zone === "gy") return false;
    const position = u.position;
    if (!move(s, uid, u.owner, "gy")) return false;
    if (at(s, uid)?.zone === "gy") emit(s, { type: "send", uid, actor: from.player, owner: u.owner, from, reason, position });
    return true;
  }

  function destroy(s, uid, reason = "effect", actor) {
    const from = at(s, uid);
    if (!from || !["mon", "field", "st"].includes(from.zone)) return false;
    if (modules().some((module) => module.protectDestruction?.(s, uid, reason, actor, helpers))) return false;
    const position = unit(s, uid).position;
    const sent = send(s, uid, reason === "battle" ? "battle" : "destroy");
    if (sent) {
      log(s, `${name(s, uid)}遭到破壞。`);
      emit(s, { type: "destroy", uid, actor: actor ?? from.player, reason, owner: unit(s, uid).owner, from, position });
    }
    return sent;
  }

  function canTarget(s, uid, actor) {
    const u = unit(s, uid);
    return Boolean(u && !(u.protectTargetingUntil >= s.turn) &&
      !modules().some((module) => module.preventsTarget?.(s, uid, actor, helpers)));
  }

  function canSummon(s, uid, p, options = {}) {
    const from = at(s, uid);
    const c = card(s, uid);
    if (!from || !isMonster(s, uid) || !s.players[p].mon.includes(null) || from.zone === "mon") return false;
    const requiresProcedure = restrictedSummons.includes(c.code);
    if (["deck", "hand"].includes(from.zone) && requiresProcedure && !options.proper) return false;
    if (["gy", "banished"].includes(from.zone) && (extraTypes.includes(c.type) || requiresProcedure) && !unit(s, uid).proper) return false;
    const normal = ["normal", "extraNormal", "flip"].includes(options.method);
    return normal || !modules().some((module) => module.preventsSummon?.(s, uid, p, helpers));
  }

  function summon(s, uid, p, position = "atk", options = {}) {
    if (!canSummon(s, uid, p, options)) return false;
    const { proper = false, method = "special", index, materials = [] } = options;
    if (card(s, uid).type === "link") position = "atk";
    if (!move(s, uid, p, "mon", index, position)) return false;
    const u = unit(s, uid);
    u.summonedTurn = s.turn;
    u.attacked = 0;
    if (proper) u.proper = true;
    const faceUp = position !== "set";
    const verbs = { normal: "通常召喚", extraNormal: "額外通常召喚", special: "特殊召喚", synchro: "同步召喚", fusion: "融合召喚", flip: "反轉召喚" };
    log(s, faceUp ? `${locales[p]}${verbs[method] ?? "特殊召喚"}「${name(s, uid)}」。` : `${locales[p]}覆蓋一隻怪獸。`);
    emit(s, { type: "summon", uid, actor: p, method, faceUp, materials });
    return true;
  }

  function damage(s, p, amount, sourcePlayer) {
    if (amount <= 0 || s.winner !== null) return;
    if (sourcePlayer != null && sourcePlayer !== p && s.players[sourcePlayer].flags.noOpponentDamageTurn === s.turn) return;
    const player = s.players[p];
    player.lp = Math.max(0, player.lp - amount);
    log(s, `${locales[p]}受到 ${amount} 點傷害。`);
    if (player.lp === 0) {
      s.winner = 1 - p;
      log(s, `${locales[s.winner]}取得勝利。`);
    }
  }

  function draw(s, p, count = 1) {
    const player = s.players[p];
    if (player.deck.length < count) {
      log(s, `${locales[p]}的牌組無法再抽牌。`);
      s.winner = 1 - p;
      return [];
    }
    const drawn = player.deck.slice(0, count);
    for (const uid of drawn) move(s, uid, p, "hand");
    if (count > 0) log(s, `${locales[p]}抽了 ${count} 張牌。`);
    return drawn;
  }

  function findAttack(s) {
    for (let link = s.pending; link; link = link.previous) if (link.type === "attack") return link;
    return null;
  }

  function atk(s, uid) {
    const u = unit(s, uid);
    const attack = findAttack(s);
    const opponent = attack?.source === uid ? attack.target : attack?.target === uid ? attack.source : null;
    const battleBonus = attack?.calculating && opponent
      ? modules().reduce((total, module) => total + (module.battleBonus?.(s, uid, opponent, helpers) ?? 0), 0) : 0;
    const fieldBonus = at(s, uid)?.zone === "mon" && u.position !== "set"
      ? modules().reduce((total, module) => total + (module.fieldAtk?.(s, uid, helpers) ?? 0), 0) : 0;
    return Math.max(0, (u?.baseAtk ?? card(s, uid)?.atk ?? 0) + (u?.tempAtk ?? 0) + battleBonus + fieldBonus);
  }

  const def = (s, uid) => Math.max(0, (unit(s, uid)?.baseDef ?? card(s, uid)?.def ?? 0) + (unit(s, uid)?.tempDef ?? 0));
  const pierces = (s, uid) => Boolean(unit(s, uid)?.piercing) || modules().some((module) => module.pierces?.(s, uid, helpers));
  const preventsMultiSummon = (s) => modules().some((module) => module.preventsMultiSummon?.(s, helpers));

  const newPending = (s, type, spec) => ({ ...spec, type, id: ++s.serial });
  function queue(s, actor, choices, options = {}) {
    s.queued.push({ actor, choices, optional: options.optional !== false, label: options.label });
  }

  function startEffect(s, spec) {
    if (s.winner !== null || !spec || typeof spec.resolve !== "function") return false;
    const previous = s.pending;
    const depth = previous?.type === "effect" ? previous.depth + 1 : 1;
    s.pending = newPending(s, "effect", {
      targets: [], tags: {}, ...spec, previous, depth, responder: 1 - spec.actor,
    });
    if (spec.label) log(s, `${locales[spec.actor]}發動「${spec.label}」。`);
    return true;
  }

  function negateLink(s, link, effectOnly = false) {
    for (let current = s.pending; current; current = current.previous) {
      if (current.id !== link?.id || !["effect", "summon"].includes(current.type)) continue;
      if (effectOnly && current.type !== "effect") return false;
      current.negated = true;
      current.effectOnly = effectOnly;
      const action = current.type === "summon" ? "召喚" : effectOnly ? "效果" : "發動";
      log(s, `「${current.label ?? name(s, current.source)}」的${action}被無效。`);
      if (current === s.pending) resolvePending(s);
      return true;
    }
    return false;
  }

  const negatePending = (s) => negateLink(s, s.pending);
  const negateEffect = (s, link = s.pending) => negateLink(s, link, true);
  function cancelAttack(s) {
    const link = findAttack(s);
    if (!link) return false;
    link.cancelled = true;
    log(s, `「${name(s, link.source)}」的攻擊被無效。`);
    if (s.pending === link) s.pending = null;
    return true;
  }

  function finishAttack(s) {
    const attack = findAttack(s);
    if (!attack) return false;
    attack.stage = "damage";
    attack.done = true;
    if (s.pending === attack) resolvePending(s);
    return true;
  }

  function resolvePending(s) {
    const link = s.pending;
    if (!link) return;
    s.pending = link.previous ?? null;
    if (link.type === "effect" || link.type === "summon") {
      if (link.negated) link.cancel?.(s, { effectOnly: Boolean(link.effectOnly) });
      else link.resolve(s);
      if (link.type === "effect" && link.previous?.type === "effect") link.previous.done = true;
      return;
    }
    if (link.type === "attack" && !link.cancelled) resolveBattle(s, link);
    if (link.type === "phase") {
      emit(s, { type: "phaseExit", phase: s.phase, actor: s.active, turn: s.turn });
      if (s.winner === null) enterPhase(s, link.nextPhase);
    }
  }

  function resolveBattle(s, attack) {
    const { source, target, actor, responder } = attack;
    const opponent = 1 - actor;
    if (at(s, source)?.zone !== "mon" || unit(s, source).controller !== actor || unit(s, source).position !== "atk") return;
    if (target === null) {
      if (ids(s, opponent, "mon").length === 0) damage(s, opponent, atk(s, source), actor);
      return;
    }
    if (at(s, target)?.zone !== "mon" || unit(s, target).controller === actor) return;
    // Damage bonuses need the current battle's two participants.
    const saved = s.pending;
    s.pending = { ...attack, stage: "damage", responder, calculating: true };
    const attackValue = atk(s, source);
    const targetValue = unit(s, target).position === "atk" ? atk(s, target) : def(s, target);
    s.pending = saved;
    if (unit(s, target).position === "atk") {
      if (attackValue > targetValue) {
        damage(s, opponent, attackValue - targetValue, actor);
        destroy(s, target, "battle", actor);
      } else if (attackValue < targetValue) {
        damage(s, actor, targetValue - attackValue, opponent);
        destroy(s, source, "battle", opponent);
      } else if (attackValue > 0) {
        destroy(s, source, "battle", opponent);
        destroy(s, target, "battle", actor);
      }
    } else if (attackValue > targetValue) {
      if (pierces(s, source)) {
        damage(s, opponent, attackValue - targetValue, actor);
      }
      destroy(s, target, "battle", actor);
    } else if (attackValue < targetValue) {
      damage(s, actor, targetValue - attackValue, opponent);
    }
    emit(s, { type: "battle", source, target, actor });
  }

  function enterPhase(s, phase) {
    if (phase === "draw") {
      s.active = 1 - s.active;
      s.turn += 1;
      s.players[s.active].normalUsed = false;
      for (const u of Object.values(s.units)) {
        u.tempAtk = 0;
        u.tempDef = 0;
        u.attacked = 0;
      }
      log(s, `第 ${s.turn} 回合，輪到${locales[s.active]}。`);
    }
    s.phase = phase;
    if (phase === "draw") draw(s, s.active);
    else log(s, `${locales[s.active]}進入${phaseNames[phase]}。`);
    if (s.winner === null) emit(s, { type: "phase", phase, actor: s.active });
  }

  function pass(s) {
    const link = s.pending;
    if (link.cancelled || link.negated || link.done || link.type === "choice" || link.type === "summon" || link.type === "phase") {
      resolvePending(s);
      return;
    }
    if (link.type === "effect") {
      if (link.responder !== link.actor && link.depth === 1) link.responder = link.actor;
      else resolvePending(s);
      return;
    }
    if (link.stage === "declare") {
      if (at(s, link.source)?.zone !== "mon" || unit(s, link.source).controller !== link.actor || unit(s, link.source).position !== "atk") {
        s.pending = null;
        return;
      }
      const defenders = ids(s, 1 - link.actor, "mon");
      if ((link.target === null && defenders.length) || (link.target && (!defenders.includes(link.target) || defenders.some((uid) => !link.defenders.includes(uid)) || link.defenders.some((uid) => !defenders.includes(uid))))) {
        s.pending = null;
        const attacker = unit(s, link.source);
        attacker.attacked = Math.max(0, attacker.attacked - 1);
        log(s, "防守怪獸改變，請重新選擇攻擊對象。");
        return;
      }
      if (link.target && unit(s, link.target).position === "set") {
        unit(s, link.target).position = "def";
        log(s, `「${name(s, link.target)}」翻為表側守備表示。`);
      }
      if (link.target === null) {
        resolvePending(s);
        return;
      }
      link.stage = "damage";
      link.responder = link.actor;
      return;
    }
    if (link.responder === link.actor) link.responder = 1 - link.actor;
    else resolvePending(s);
  }

  function collect(s, actor) {
    return modules().flatMap((module) => module.collect?.(s, actor, helpers) ?? []);
  }

  function pendingChoices(s) {
    const link = s.pending;
    if (!link || link.cancelled || link.negated || link.done) return [];
    if (link.type === "choice") return link.choices;
    if (link.depth >= 4) return [];
    const choices = collect(s, link.responder);
    const required = choices.filter((choice) => choice.required);
    return required.length ? required : choices;
  }

  function settle(s) {
    while (s.winner === null) {
      if (s.pending) {
        if (pendingChoices(s).length > 0) return;
        pass(s);
      } else if (s.queued.length > 0) {
        const entry = s.queued.shift();
        const choices = typeof entry.choices === "function" ? entry.choices(s) : entry.choices;
        if (choices?.length) {
          s.pending = newPending(s, "choice", {
            ...entry, choices, responder: entry.actor, source: choices[0].source,
          });
        }
      } else {
        return;
      }
    }
    s.pending = null;
    s.queued.length = 0;
  }

  function keyFor(action) {
    return action.key ?? [action.kind, action.actor, action.source, ...(action.targets ?? []), JSON.stringify(action.data ?? null), action.label].join("|");
  }

  const make = (actor, kind, label, apply, fields = {}) => ({ actor, kind, label, apply, ...fields });
  const canNormal = (s, uid) => card(s, uid)?.type === "monster" && !restrictedSummons.includes(card(s, uid).code);

  function tributeOptions(s, actor, uid) {
    const level = card(s, uid).lvl;
    const required = level >= 7 ? 2 : level >= 5 ? 1 : 0;
    const field = ids(s, actor, "mon");
    if (required === 0) return s.players[actor].mon.includes(null) ? [[]] : [];
    if (required === 1) return field.map((id) => [id]);
    const double = (id) => card(s, id).code === "SDRB-AE010" && isDragon(s, uid) && !negated(s, id);
    return [
      ...field.filter(double).map((id) => [id]),
      ...field.flatMap((id, i) => field.slice(i + 1).map((other) => [id, other])),
    ];
  }

  function normalAction(s, actor, uid, materials, position, method = "normal") {
    const verb = position === "set" ? "覆蓋" : method === "extraNormal" ? "額外通常召喚" : "通常召喚";
    const label = `${verb}「${name(s, uid)}」${materials.length ? `（解放 ${materials.map((id) => name(s, id)).join("、")}）` : ""}`;
    return make(actor, position === "set" ? "set" : "normal", label, (next) => {
      const player = next.players[actor];
      if (method === "extraNormal") player.flags.mausoleumNormalTurn = next.turn;
      else player.normalUsed = true;
      const materialState = materials.map((id) => ({ ...unit(next, id), uid: id }));
      for (const mat of materials) send(next, mat, "tribute");
      const resolve = (state) => {
        if (!summon(state, uid, actor, position, { method, materials })) return;
        for (const module of modules()) module.onTribute?.(state, uid, materials, helpers, materialState);
      };
      if (position === "set") {
        resolve(next);
      } else {
        next.pending = newPending(next, "summon", {
          actor, source: uid, targets: materials, responder: 1 - actor, method, position,
          resolve, cancel: (state) => send(state, uid, "negate"), label: name(next, uid),
        });
      }
    }, { source: uid, targets: materials, group: "召喚", data: { position, method } });
  }

  function synchroActions(s, actor) {
    const field = ids(s, actor, "mon").filter((uid) => unit(s, uid).position !== "set");
    const tuners = field.filter((uid) => isTuner(s, uid));
    const nonTuners = field.filter((uid) => !isTuner(s, uid));
    const actions = [];
    for (const uid of ids(s, actor, "extra")) {
      const synchro = card(s, uid);
      if (synchro?.type !== "synchro") continue;
      const allowed = nonTuners.filter((id) => {
        if (synchro.code === "SDRB-AE041") return isNormal(s, id);
        if (synchro.code === "SDRB-AE042") return isBlueEyes(s, id);
        return true;
      });
      for (const tuner of tuners) {
        const levelLeft = synchro.lvl - card(s, tuner).lvl;
        for (let mask = 1; mask < 2 ** allowed.length; mask += 1) {
          const materials = [tuner, ...allowed.filter((_, i) => mask & (1 << i))];
          const total = materials.slice(1).reduce((sum, id) => sum + card(s, id).lvl, 0);
          if (levelLeft !== total) continue;
          for (const position of ["atk", "def"]) {
            const label = `同步召喚「${name(s, uid)}」（${position === "atk" ? "攻擊" : "守備"}）`;
            actions.push(make(actor, "synchro", label, (next) => {
              for (const mat of materials) send(next, mat, "synchro");
              next.pending = newPending(next, "summon", {
                actor, source: uid, targets: materials, responder: 1 - actor,
                method: "synchro", position, label: name(next, uid),
                resolve: (state) => summon(state, uid, actor, position, { proper: true, method: "synchro", materials }),
                cancel: (state) => send(state, uid, "negate"),
              });
            }, { source: uid, targets: materials, group: "同步召喚", data: { position, method: "synchro" } }));
          }
        }
      }
    }
    return actions;
  }

  function positionActions(s, actor) {
    const field = ids(s, actor, "mon");
    return field.filter((uid) => {
      const u = unit(s, uid);
      return card(s, uid).type !== "link" && u.summonedTurn !== s.turn && u.changedTurn !== s.turn && !u.attacked;
    }).map((uid) => {
      const previous = unit(s, uid).position;
      const position = previous === "atk" ? "def" : "atk";
      const label = previous === "set" ? `反轉召喚「${name(s, uid)}」` : `將「${name(s, uid)}」改為${position === "atk" ? "攻擊" : "守備"}表示`;
      return make(actor, "position", label, (next) => {
        const u = unit(next, uid);
        u.changedTurn = next.turn;
        if (previous === "set") {
          next.pending = newPending(next, "summon", {
            actor, source: uid, targets: [], responder: 1 - actor,
            method: "flip", position, label: name(next, uid),
            resolve: (state) => {
              unit(state, uid).position = position;
              log(state, `${locales[actor]}反轉召喚「${name(state, uid)}」。`);
              emit(state, { type: "summon", uid, actor, method: "flip", faceUp: true });
            },
            cancel: (state) => send(state, uid, "negate"),
          });
        } else {
          u.position = position;
          log(next, label + "。");
        }
      }, { source: uid, group: "表示形式", data: { position } });
    });
  }

  function setBackrowActions(s, actor) {
    const player = s.players[actor];
    return player.hand.flatMap((uid) => {
      const c = card(s, uid);
      if (!["spell", "trap"].includes(c.type)) return [];
      const zone = c.subtype === "field" ? "field" : "st";
      if (zone === "st" && !player.st.includes(null)) return [];
      const label = `覆蓋「${name(s, uid)}」`;
      return [make(actor, "set", label, (next) => {
        const oldField = next.players[actor].field;
        if (zone === "field" && oldField) send(next, oldField, "rule");
        if (move(next, uid, actor, zone, undefined, "set")) {
          log(next, `${locales[actor]}覆蓋一張${zone === "field" ? "場地魔法" : "魔法／陷阱"}。`);
        }
      }, { source: uid, group: "覆蓋", data: { zone }, score: c.type === "trap" ? 22 : 4 })];
    });
  }

  function attackActions(s, actor) {
    const opponent = 1 - actor;
    const defenders = ids(s, opponent, "mon");
    const choosesDefender = defenders.length > 1 && modules().some((module) => module.controlsAttackTargets?.(s, opponent, helpers));
    const targetName = (state, uid) => unit(state, uid).position === "set" ? "覆蓋怪獸" : `「${name(state, uid)}」`;
    const announce = (next, uid, target) => {
      unit(next, uid).attacked += 1;
      if (card(next, uid)?.code === "SDRB-AE001") next.players[actor].flags.blueEyesAttackedTurn = next.turn;
      next.pending = newPending(next, "attack", { source: uid, target, actor, responder: opponent, stage: "declare", defenders });
      log(next, `「${name(next, uid)}」${target == null ? "直接攻擊" : `攻擊${targetName(next, target)}`}。`);
      emit(next, { type: "attack", actor, source: uid, target });
    };
    return ids(s, actor, "mon").flatMap((uid) => {
      const u = unit(s, uid);
      if (u.position !== "atk" || u.cannotAttack || u.noAttackUntil >= s.turn) return [];
      if (card(s, uid)?.code === "SDRB-AE001" && s.players[actor].flags.burstAttackLockTurn === s.turn) return [];
      const limits = modules().flatMap((module) => {
        const limit = module.attackLimit?.(s, actor, uid, helpers);
        return limit == null ? [] : [limit];
      });
      if (u.attacked >= (limits.length ? Math.min(...limits) : 1)) return [];
      if (choosesDefender) {
        return [make(actor, "attack", `「${name(s, uid)}」攻擊，由防守方選擇對象`, (next) => {
          queue(next, opponent, (current) => defenders.map((target) => {
            const power = unit(current, target).position === "atk" ? atk(current, target) : def(current, target);
            const label = `獨裁者：讓「${name(current, uid)}」攻擊「${name(current, target)}」`;
            return make(opponent, "target", label, (resolved) => announce(resolved, uid, target), {
              source: target, targets: [target], group: "獨裁者選擇攻擊對象", score: power / 200,
            });
          }), { optional: false });
        }, { source: uid, group: "攻擊", data: { defenderChooses: true } })];
      }
      return (defenders.length ? defenders : [null]).map((target) => {
        const label = `「${name(s, uid)}」${target == null ? "直接攻擊" : `攻擊${targetName(s, target)}`}`;
        return make(actor, "attack", label, (next) => announce(next, uid, target), { source: uid, targets: target == null ? [] : [target], group: "攻擊" });
      });
    });
  }

  function actions(s) {
    if (s.winner !== null) return [];
    if (s.pending) {
      const link = s.pending;
      const choices = [...pendingChoices(s)];
      if ((link.type !== "choice" || link.optional) && !choices.some((choice) => choice.required)) {
        choices.push(make(link.responder, "pass", link.type === "choice" ? "略過這個效果" : "不回應", pass, {
          group: "回應", data: { pending: link.id },
        }));
      }
      return choices.map((action) => ({ actor: link.responder, ...action, key: keyFor({ actor: link.responder, ...action }) }));
    }
    const actor = s.active;
    const available = collect(s, actor);
    if (main(s)) {
      const player = s.players[actor];
      const normalCards = ids(s, actor, "hand").filter((id) => canNormal(s, id));
      if (!player.normalUsed) {
        for (const uid of normalCards) {
          for (const materials of tributeOptions(s, actor, uid)) {
            available.push(normalAction(s, actor, uid, materials, "atk"), normalAction(s, actor, uid, materials, "set"));
          }
        }
      }
      if (card(s, player.field)?.code === "SDRB-AE026" && !unit(s, player.field).activating &&
          unit(s, player.field).position !== "set" && player.flags.mausoleumNormalTurn !== s.turn && player.mon.includes(null)) {
        for (const uid of normalCards.filter((id) => isTuner(s, id) && card(s, id).attribute === "light" && card(s, id).lvl === 1)) {
          available.push(normalAction(s, actor, uid, [], "atk", "extraNormal"));
        }
      }
      available.push(...positionActions(s, actor), ...synchroActions(s, actor), ...setBackrowActions(s, actor));
    }
    if (s.phase === "battle") available.push(...attackActions(s, actor));
    const transitions = {
      draw: ["standby"], standby: ["main1"], main1: s.turn === 1 ? ["end"] : ["battle", "end"],
      battle: ["main2", "end"], main2: ["end"], end: ["draw"],
    };
    for (const phase of transitions[s.phase]) {
      const overLimit = phase === "draw" && s.players[actor].hand.length > 6;
      available.push(make(actor, "phase", overLimit ? "調整手牌上限" : phase === "draw" ? "交給另一方" : `進入${phaseNames[phase]}`, (next) => {
        if (overLimit) {
          queue(next, actor, (current) => current.players[actor].hand.map((uid) => make(actor, "discard", `捨棄「${name(current, uid)}」以調整手牌`, (state) => {
            send(state, uid, "discard");
            log(state, `${locales[actor]}為了手牌上限捨棄「${name(state, uid)}」。`);
          }, { source: uid, targets: [uid], group: "手牌上限 6 張" })), { optional: false });
          return;
        }
        next.pending = newPending(next, "phase", { actor, responder: 1 - actor, nextPhase: phase });
      }, { group: "階段", data: { phase } }));
    }
    return available.map((action) => ({ actor, ...action, key: keyFor({ actor, ...action }) }));
  }

  function perform(s, action) {
    const key = typeof action === "string" ? action : action?.key;
    const legal = actions(s).find((candidate) => candidate.key === key);
    if (!legal) return s;
    if (s.pending?.type === "choice" && legal.kind !== "pass") s.pending = null;
    legal.apply?.(s);
    settle(s);
    return s;
  }

  function create(options = {}) {
    const seed = Number.isFinite(options.seed) ? options.seed : Date.now();
    const s = {
      players: [emptyPlayer(), emptyPlayer()], units: {}, turn: 1, active: options.first === 1 ? 1 : 0,
      phase: "draw", pending: null, winner: null, log: [], serial: 0, queued: [],
      rng: (seed >>> 0) || 2463534242,
    };
    const fixed = (window.SDRB_CARDS ?? []).filter((c) => c.pool === "fixed");
    const heroes = window.DI01_CARDS ?? [];
    const playerDeck = fixed.filter((c) => !extraTypes.includes(c.type)).map((c) => c.code);
    const playerExtra = fixed.filter((c) => extraTypes.includes(c.type)).map((c) => c.code);
    const expand = (cards) => cards.flatMap((c) => Array(c.qty ?? 1).fill(c.code));
    const defaultDeck = expand(heroes.filter((c) => !extraTypes.includes(c.type)));
    const defaultExtra = expand(heroes.filter((c) => extraTypes.includes(c.type)));
    const cpuDeck = window.SDRB_DUEL_CPU_DECK ?? (defaultDeck.length ? defaultDeck : playerDeck);
    const cpuExtra = window.SDRB_DUEL_CPU_EXTRA ?? (defaultExtra.length ? defaultExtra : playerExtra);
    function add(p, code, zone) {
      if (!catalog.has(code)) throw new RangeError(`Unknown card code ${code}`);
      const uid = `p${p}-${++s.serial}`;
      s.units[uid] = {
        code, owner: p, controller: p, position: "face", setTurn: 0, summonedTurn: 0,
        attacked: 0, proper: false, tempAtk: 0, tempDef: 0, changedTurn: 0,
      };
      s.players[p][zone].push(uid);
    }
    for (const [p, deck, extra, opening, order] of [
      [0, playerDeck, playerExtra, options.opening, options.deckOrder],
      [1, cpuDeck, cpuExtra, options.opponentOpening, options.opponentDeck],
    ]) {
      const remaining = [...deck];
      for (const code of opening ?? []) {
        const index = remaining.indexOf(code);
        if (index < 0) throw new RangeError(`Card is unavailable for this opening hand: ${code}`);
        remaining.splice(index, 1);
        add(p, code, "hand");
      }
      if (order) {
        const unmatched = [...remaining];
        for (const code of order) {
          const index = unmatched.indexOf(code);
          if (index < 0) throw new RangeError(`Card is unavailable for this deck order: ${code}`);
          unmatched.splice(index, 1);
          add(p, code, "deck");
        }
        if (unmatched.length) throw new RangeError("Deck order must specify every remaining card.");
      } else {
        for (const code of remaining) add(p, code, "deck");
        shuffle(s, p);
      }
      for (const code of extra) add(p, code, "extra");
      if (!opening) {
        for (const uid of s.players[p].deck.splice(0, 5)) s.players[p].hand.push(uid);
      }
    }
    log(s, `第 1 回合，${locales[s.active]}先攻。先攻第一回合不抽牌，也不進入戰鬥階段。`);
    return s;
  }

  function snapshot(value) {
    if (Array.isArray(value)) return value.map(snapshot);
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, snapshot(item)]));
    return value;
  }

  const helpers = {
    card, name, unit, at, ids, move, send, summon, emit, log, queue, draw, random, shuffle,
    damage, destroy, negated, isMonster, isNormal, isTuner, isDragon, isBlueEyes,
    canSummon, canTarget, preventsMultiSummon, startEffect, resolvePending, negatePending, negateLink, negateEffect,
    cancelAttack, finishAttack, atk, def, pierces, main,
  };

  window.SDRB_DUEL = { create, actions, perform, card, snapshot, helpers, phaseNames };
})();
