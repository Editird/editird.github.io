(function () {
  "use strict";

  const ID = Object.freeze({
    blueEyes: "SDRB-AE001", maiden: "SDRB-AE005", protector: "SDRB-AE006",
    sage: "SDRB-AE007", master: "SDRB-AE008", rider: "SDRB-AE009",
    keeper: "SDRB-AE010", legend: "SDRB-AE011", ancients: "SDRB-AE012",
    kaibaman: "SDRB-AE013", dictator: "SDRB-AE014", hardened: "SDRB-AE015",
    nuit: "SDRB-AE016", brotaur: "SDRB-AE017", levianeer: "SDRB-AE018",
    honest: "SDRB-AE019", carboneddon: "SDRB-AE020", azure: "SDRB-AE041",
    spirit: "SDRB-AE042"
  });
  const mentionsBlueEyes = new Set([
    ID.blueEyes, ID.maiden, ID.legend, ID.kaibaman, ID.dictator,
    "SDRB-AE023", "SDRB-AE025", "SDRB-AE036",
    "SDRB-AEP01", "SDRB-AEP02", "SDRB-AEP04", "SDRB-AEP05", "SDRB-AEP07", "SDRB-AEP10"
  ]);
  const positions = [["atk", "攻擊"], ["def", "守備"]];

  const matches = (s, uid, code, h) => h.card(s, uid)?.code === code;
  const available = (s, uid, h) => !h.negated(s, uid);
  const faceUp = (s, uid, h) => h.at(s, uid)?.zone === "mon" && h.unit(s, uid).position !== "set";
  const known = (s, p, zones, h) => zones.flatMap(zone => h.ids(s, p, zone));
  const onField = (s, h) => [0, 1].flatMap(p => known(s, p, ["mon", "st", "field"], h));
  const byId = (s, p, zone, code, h) => h.ids(s, p, zone).filter(uid => matches(s, uid, code, h));
  const isBlueEyesWhite = (s, uid, h) => matches(s, uid, ID.blueEyes, h);
  const eligibleTuner = (s, uid, h) => {
    const c = h.card(s, uid);
    return c?.lvl === 1 && c.attribute === "light" && h.isTuner(s, uid);
  };
  const freeSlot = (s, p) => s.players[p].mon.some(uid => uid == null);
  const alreadyUsed = (s, p, key) => s.players[p].flags[key] === s.turn;
  const markUsed = (s, p, key) => { s.players[p].flags[key] = s.turn; };
  const once = (s, p, key) => {
    if (alreadyUsed(s, p, key)) return false;
    markUsed(s, p, key);
    return true;
  };

  function choice(actor, source, targets, label, apply, score = 25, kind = "monsterEffect") {
    return { kind, actor, source, targets, label, group: "怪獸效果", apply, score };
  }

  function effect(actor, source, options, h) {
    const { label, targets = [], choices = targets, origin = "mon", cost, score, resolve, ash = false } = options;
    const action = choice(actor, source, choices, label, s => {
      if (cost && !cost(s)) return;
      h.startEffect(s, { actor, source, targets, origin, label, resolve, tags: { monster: true, ash } });
    }, score);
    if (options.required) action.required = true;
    return action;
  }

  function summonEffects(actor, source, options, h) {
    return positions.map(([position, display]) => effect(actor, source, {
      ...options, label: `${options.label}（${display}）`,
      resolve: state => options.resolve(state, position)
    }, h));
  }

  function addToHand(s, p, uid, h) {
    const location = h.at(s, uid);
    if (!location || !h.move(s, uid, p, "hand")) return false;
    if (location.zone === "deck") h.shuffle(s, p);
    h.log(s, `${h.name(s, uid)}加入手牌。`);
    return true;
  }

  function summonFrom(s, p, uid, origin, h, position = "atk", options) {
    const location = h.at(s, uid);
    if (location?.player !== p || location.zone !== origin || !h.canSummon(s, uid, p, options)) return false;
    if (!h.summon(s, uid, p, position, options)) return false;
    if (origin === "deck") h.shuffle(s, p);
    return true;
  }

  function blueEyesTargets(s, p, zones, h) {
    return known(s, p, zones, h).filter(uid => h.isBlueEyes(s, uid));
  }

  function targetableEffectMonsters(s, p, h) {
    return h.ids(s, p, "mon").filter(uid =>
      faceUp(s, uid, h) && !h.isNormal(s, uid) && h.canTarget(s, uid, p));
  }

  function summonChoices(s, p, source, uid, text, h, { origin = "mon", score = 45, key, ash = false } = {}) {
    const zone = h.at(s, uid).zone;
    const where = { hand: "手牌", deck: "牌組", gy: "墓地", extra: "額外牌組" }[zone];
    const label = `${text}：從${where}特殊召喚 ${h.name(s, uid)}`;
    return summonEffects(p, source, {
      label, origin, choices: [uid], score, ash: ash || zone === "deck",
      cost: key ? state => once(state, p, key) : undefined,
      resolve: (state, position) => summonFrom(state, p, uid, zone, h, position)
    }, h);
  }

  function replacementTargets(s, p, source, from, key, h) {
    if (alreadyUsed(s, p, key)) return [];
    return blueEyesTargets(s, p, [from], h).flatMap(uid =>
      targetableEffectMonsters(s, p, h).flatMap(target => summonEffects(p, source, {
        label: `${h.name(s, source)}：送墓 ${h.name(s, target)}，特殊召喚 ${h.name(s, uid)}`,
        origin: h.at(s, source).zone, targets: [target], choices: [target, uid], score: 62, ash: from === "deck",
        cost: state => {
          if (!once(state, p, key)) return false;
          const zone = h.at(state, source)?.zone;
          if (zone === "hand") return h.send(state, source, "cost");
          if (zone === "gy") {
            if (!h.move(state, source, p, "deck")) return false;
            h.shuffle(state, p);
          }
          return true;
        },
        resolve: (state, position) => {
          if (!faceUp(state, target, h) || h.at(state, target).player !== p) return;
          if (h.send(state, target, "effect") && h.at(state, target)?.zone === "gy") {
            summonFrom(state, p, uid, from, h, position);
          }
        }
      }, h)));
  }

  function dictatorActions(s, p, uid, zone, h) {
    if (zone === "hand") {
      if (!freeSlot(s, p) || alreadyUsed(s, p, "dictatorSummon")) return [];
      return known(s, p, ["hand", "deck"], h).filter(target => isBlueEyesWhite(s, target, h)).flatMap(target =>
        summonEffects(p, uid, {
          label: `龍之獨裁者：送墓青眼白龍（${h.at(s, target).zone === "hand" ? "手牌" : "牌組"}）並登場`,
          origin: "hand", choices: [target], score: 54,
          cost: state => {
            const zone = h.at(state, target)?.zone;
            if (!once(state, p, "dictatorSummon") || !h.send(state, target, "cost")) return false;
            if (zone === "deck") h.shuffle(state, p);
            return true;
          },
          resolve: (state, position) => summonFrom(state, p, uid, "hand", h, position)
        }, h));
    }
    if (alreadyUsed(s, p, "dictatorRevive") || !freeSlot(s, p)) return [];
    return h.ids(s, p, "hand").filter(cost => mentionsBlueEyes.has(h.card(s, cost)?.code))
      .flatMap(cost => {
        const targets = blueEyesTargets(s, p, ["gy"], h)
          .filter(target => h.canSummon(s, target, p) && h.canTarget(s, target, p));
        if (targets.length && isBlueEyesWhite(s, cost, h)) targets.push(cost);
        return targets.flatMap(target => summonEffects(p, uid, {
          label: `龍之獨裁者：捨棄 ${h.name(s, cost)}，復活 ${h.name(s, target)}`,
          choices: cost === target ? [target] : [cost, target], targets: [target], score: 68,
          cost: state => once(state, p, "dictatorRevive") && h.send(state, cost, "cost"),
          resolve: (state, position) => summonFrom(state, p, target, "gy", h, position)
        }, h));
      });
  }

  function combinations(ids, size, from = 0, prefix = []) {
    if (size === 0) return [prefix];
    const results = [];
    for (let i = from; i <= ids.length - size; i++) {
      results.push(...combinations(ids, size - 1, i + 1, [...prefix, ids[i]]));
    }
    return results;
  }

  function levianeerSummons(s, p, source, h) {
    if (!freeSlot(s, p)) return [];
    const materials = h.ids(s, p, "gy").filter(uid => ["light", "dark"].includes(h.card(s, uid)?.attribute));
    return combinations(materials, 3).flatMap(used => positions.map(([position, display]) => choice(p, source, used,
      `混源龍：除外 ${used.map(uid => h.name(s, uid)).join("、")}後登場（${display}）`,
      state => {
        if (!used.every(uid => h.at(state, uid)?.zone === "gy")) return;
        const attributes = new Set(used.map(uid => h.card(state, uid).attribute));
        const mode = attributes.size > 1 ? "mixed" : [...attributes][0];
        for (const uid of used) h.move(state, uid, p, "banished");
        h.unit(state, source).levianeerSummon = mode;
        summonFrom(state, p, source, "hand", h, position, { proper: true, method: "special" });
        delete h.unit(state, source).levianeerSummon;
      }, 48, "specialSummon")));
  }

  function highLevelDragonSummons(s, p, source, h) {
    if (!freeSlot(s, p)) return [];
    return h.ids(s, p, "hand").filter(uid => (h.card(s, uid)?.lvl ?? 0) >= 8).flatMap(uid =>
      positions.map(([position, display]) => choice(p, source, [uid],
        `堅甲戰龍：送墓 ${h.name(s, uid)}並登場（${display}）`, state => {
          if (h.send(state, uid, "cost")) summonFrom(state, p, source, "hand", h, position);
        }, 35, "specialSummon")));
  }

  function riderActions(s, p, source, h) {
    if (!s.players[p].st.some(uid => uid == null)) return [];
    return h.ids(s, p, "mon").filter(uid =>
      faceUp(s, uid, h) && h.isNormal(s, uid) && h.isDragon(s, uid) && h.canTarget(s, uid, p))
      .map(uid => effect(p, source, {
        label: `暴風龍的防人：裝備給 ${h.name(s, uid)}`,
        origin: h.at(s, source).zone, targets: [uid], score: 38,
        resolve: state => {
          const location = h.at(state, source);
          if (!location || !["hand", "mon"].includes(location.zone) || !faceUp(state, uid, h)) return;
          if (h.move(state, source, p, "st", undefined, "face")) {
            h.unit(state, source).riderEquippedTo = uid;
            h.log(state, `暴風龍的防人裝備給${h.name(state, uid)}。`);
          }
        }
      }, h));
  }

  function mainActions(s, p, h) {
    if (s.active !== p || !["main1", "main2"].includes(s.phase)) return [];
    const actions = [];
    for (const source of known(s, p, ["hand", "mon", "gy"], h)) {
      const zone = h.at(s, source).zone;
      const code = h.card(s, source)?.code;
      if (zone === "mon" && (!faceUp(s, source, h) || !available(s, source, h))) continue;

      if (code === ID.sage && zone === "hand") {
        actions.push(...replacementTargets(s, p, source, "deck", "sageReplace", h));
      } else if (code === ID.protector && zone === "mon") {
        actions.push(...replacementTargets(s, p, source, "hand", "protectorReplace", h));
      } else if (code === ID.master && zone === "gy") {
        actions.push(...replacementTargets(s, p, source, "gy", "masterReplace", h));
      } else if (code === ID.kaibaman && zone === "mon") {
        for (const target of byId(s, p, "hand", ID.blueEyes, h)) {
          actions.push(...summonEffects(p, source, {
            label: "海馬人：解放自己，從手牌特殊召喚青眼白龍", choices: [target], score: 64,
            cost: state => h.send(state, source, "cost"),
            resolve: (state, position) => summonFrom(state, p, target, "hand", h, position)
          }, h));
        }
      } else if (code === ID.dictator && zone !== "gy") {
        actions.push(...dictatorActions(s, p, source, zone, h));
      } else if (code === ID.hardened && zone === "hand") {
        actions.push(...highLevelDragonSummons(s, p, source, h));
      } else if (code === ID.levianeer && zone === "hand") {
        actions.push(...levianeerSummons(s, p, source, h));
      } else if (code === ID.ancients && zone === "gy" && !alreadyUsed(s, p, "ancientsRecover")) {
        for (const target of blueEyesTargets(s, p, ["gy"], h).filter(uid => h.canTarget(s, uid, p))) {
          actions.push(effect(p, source, {
            label: `太古的白石：除外自己，回收 ${h.name(s, target)}`,
            origin: "gy", targets: [target], score: 32,
            cost: state => once(state, p, "ancientsRecover") && h.move(state, source, p, "banished"),
            resolve: state => {
              if (h.at(state, target)?.zone === "gy") addToHand(state, p, target, h);
            }
          }, h));
        }
      } else if (code === ID.carboneddon && zone === "gy" && !alreadyUsed(s, p, "carboneddon")) {
        const targets = known(s, p, ["hand", "deck"], h).filter(uid =>
          h.isNormal(s, uid) && h.isDragon(s, uid) && h.card(s, uid).lvl <= 7 && h.canSummon(s, uid, p));
        for (const target of targets) {
          const targetZone = h.at(s, target).zone;
          actions.push(effect(p, source, {
            label: `碳素龍：除外自己，以守備表示特殊召喚 ${h.name(s, target)}`,
            origin: "gy", choices: [target], score: 36, ash: true,
            cost: state => once(state, p, "carboneddon") && h.move(state, source, p, "banished"),
            resolve: state => summonFrom(state, p, target, targetZone, h, "def")
          }, h));
        }
      } else if (code === ID.honest && zone === "mon") {
        actions.push(effect(p, source, {
          label: "歐尼斯特：回到手牌", score: 18,
          resolve: state => {
            if (faceUp(state, source, h)) addToHand(state, h.unit(state, source).owner, source, h);
          }
        }, h));
      } else if (code === ID.rider && zone !== "gy") {
        actions.push(...riderActions(s, p, source, h));
      }
    }
    return actions;
  }

  function spiritSwapActions(s, p, source, h) {
    if (!h.unit(s, source).summonedBySynchro) return [];
    return h.ids(s, p, "extra").filter(uid => {
      const card = h.card(s, uid);
      return card?.type === "synchro" && card.attribute === "light" && h.isDragon(s, uid) && card.code !== ID.spirit;
    }).map(target => effect(p, source, {
      label: `青眼精靈龍：解放自己，從額外牌組叫出 ${h.name(s, target)}`,
      choices: [target], score: s.pending?.targets?.includes(source) ? 70 : 9,
      cost: state => h.send(state, source, "cost"),
      resolve: state => {
        if (summonFrom(state, p, target, "extra", h, "def")) {
          h.unit(state, target).spiritDestroyAt = state.turn;
        }
      }
    }, h));
  }

  function maidenOnAttack(s, p, source, h) {
    const dragons = known(s, p, ["hand", "deck", "gy"], h)
      .filter(uid => isBlueEyesWhite(s, uid, h) && h.canSummon(s, uid, p));
    return [...dragons, null].flatMap(target => {
      const where = target ? { hand: "手牌", deck: "牌組", gy: "墓地" }[h.at(s, target).zone] : "";
      const targetZone = target ? h.at(s, target).zone : "";
      const options = {
        label: `少女：無效攻擊並切換表示${where ? `，從${where}召喚青眼白龍` : ""}`,
        choices: target ? [target] : [], score: 72, ash: true,
        cost: state => once(state, p, "maiden"),
        resolve: (state, position) => {
          if (h.cancelAttack(state) === false || !faceUp(state, source, h)) return;
          const unit = h.unit(state, source);
          unit.position = unit.position === "atk" ? "def" : "atk";
          if (target) summonFrom(state, p, target, targetZone, h, position);
        }
      };
      return target ? summonEffects(p, source, options, h) : [effect(p, source, options, h)];
    });
  }

  function nuitResponses(s, p, source, h) {
    if (alreadyUsed(s, p, source + ":nuit")) return [];
    const targets = known(s, p, ["hand", "deck", "gy"], h).filter(uid =>
      h.isNormal(s, uid) && h.isDragon(s, uid) && h.canSummon(s, uid, p));
    if (!targets.length) {
      return [effect(p, source, {
        label: "努特龍：處理被指定時的效果", required: true, ash: true,
        cost: state => once(state, p, source + ":nuit"),
        resolve: state => h.log(state, "努特龍目前沒有可特殊召喚的怪獸。")
      }, h)];
    }
    return targets.flatMap(uid => {
      const zone = h.at(s, uid).zone;
      return summonEffects(p, source, {
        label: `努特龍：特殊召喚 ${h.name(s, uid)}（攻守歸零）`, choices: [uid], score: 41, required: true, ash: true,
        cost: state => once(state, p, source + ":nuit"),
        resolve: (state, position) => {
          if (!summonFrom(state, p, uid, zone, h, position)) return;
          h.unit(state, uid).baseAtk = 0;
          h.unit(state, uid).baseDef = 0;
        }
      }, h);
    });
  }

  function honestResponses(s, p, pending, h) {
    if (!pending.source || !pending.target) return [];
    const ally = pending.actor === p ? pending.source : pending.target;
    const rival = pending.actor === p ? pending.target : pending.source;
    if (!faceUp(s, ally, h) || h.card(s, ally)?.attribute !== "light") return [];
    return byId(s, p, "hand", ID.honest, h).map(source => effect(p, source, {
      label: `歐尼斯特：讓 ${h.name(s, ally)} 增加 ${h.atk(s, rival)} 攻擊力`,
      origin: "hand", choices: [ally], score: h.atk(s, ally) <= h.atk(s, rival) ? 88 : 15,
      cost: state => h.send(state, source, "cost"),
      resolve: state => {
        if (!faceUp(state, ally, h)) return;
        const unit = h.unit(state, ally);
        const gain = h.atk(state, rival);
        unit.tempAtk = (unit.tempAtk || 0) + gain;
        h.log(state, `${h.name(state, ally)}增加 ${gain} 攻擊力直到回合結束。`);
      }
    }, h));
  }

  function responses(s, p, pending, h) {
    if (pending.tags?.counter) return [];
    if (pending.type === "attack" && pending.stage === "damage") return honestResponses(s, p, pending, h);
    const actions = [];
    for (const source of h.ids(s, p, "mon")) {
      if (!faceUp(s, source, h) || !available(s, source, h)) continue;
      const code = h.card(s, source)?.code;
      if (code === ID.maiden && !alreadyUsed(s, p, "maiden")) {
        if (pending.type === "attack" && pending.stage === "declare" && pending.target === source) {
          actions.push(...maidenOnAttack(s, p, source, h));
        } else if (pending.type === "effect" && pending.targets.includes(source)) {
          actions.push(...known(s, p, ["hand", "deck", "gy"], h)
            .filter(uid => isBlueEyesWhite(s, uid, h) && h.canSummon(s, uid, p))
            .flatMap(uid => summonChoices(s, p, source, uid, "少女回應指定效果", h, { key: "maiden", score: 68, ash: true })));
        }
      } else if (code === ID.nuit && pending.type === "effect" && pending.targets.includes(source)) {
        actions.push(...nuitResponses(s, p, source, h));
      } else if (code === ID.spirit) {
        if (pending.type === "effect" && pending.origin === "gy" && !alreadyUsed(s, p, source + ":spiritNegate")) {
          actions.push(effect(p, source, {
            label: `青眼精靈龍：無效墓地效果「${pending.label}」`, score: pending.actor === p ? 0 : 90,
            cost: state => once(state, p, source + ":spiritNegate"),
            resolve: state => h.negatePending(state)
          }, h));
        }
        if (["effect", "attack", "phase"].includes(pending.type)) {
          actions.push(...spiritSwapActions(s, p, source, h));
        }
      }
    }
    return actions;
  }

  function collect(s, p, h) {
    if (s.pending) return responses(s, p, s.pending, h);
    const actions = mainActions(s, p, h);
    if (s.active === p && !["draw", "standby"].includes(s.phase)) {
      for (const source of byId(s, p, "mon", ID.spirit, h)) {
        if (faceUp(s, source, h) && available(s, source, h)) actions.push(...spiritSwapActions(s, p, source, h));
      }
    }
    return actions;
  }

  function searchTrigger(s, p, source, zone, candidates, label, h) {
    const choices = candidates.map(uid => effect(p, source, {
      label: `${label}：將 ${h.name(s, uid)} 加入手牌`, choices: [uid],
      targets: zone === "gy" ? [uid] : [], ash: zone === "deck",
      score: matches(s, uid, ID.maiden, h) ? 66 : 42,
      resolve: state => {
        if (h.at(state, uid)?.zone === zone) addToHand(state, p, uid, h);
      }
    }, h));
    if (choices.length) h.queue(s, p, choices, { label });
  }

  function brotaurSearch(s, p, source, h) {
    if (alreadyUsed(s, p, "brotaurSearch")) return;
    const possible = onField(s, h).filter(uid => faceUp(s, uid, h) && h.canTarget(s, uid, p));
    const choices = possible.flatMap(target => {
      const card = h.card(s, target);
      const searches = h.ids(s, p, "deck").filter(uid => {
        const c = h.card(s, uid);
        return c.species === card.species && c.attribute === card.attribute && c.en !== card.en;
      });
      return searches.flatMap(uid => h.ids(s, p, "hand").map(discard => effect(p, source, {
        label: `妖醒龍：指定 ${h.name(s, target)}，捨棄 ${h.name(s, discard)}，檢索 ${h.name(s, uid)}`,
        choices: [target, discard, uid], targets: [target], score: 36, ash: true,
        cost: state => once(state, p, "brotaurSearch"),
        resolve: state => {
          if (!faceUp(state, target, h) || !h.send(state, discard, "effect")) return;
          addToHand(state, p, uid, h);
        }
      }, h)));
    });
    if (choices.length) h.queue(s, p, choices, { label: "妖醒龍的檢索效果" });
  }

  function levianeerTrigger(s, p, source, mode, h) {
    if (alreadyUsed(s, p, "levianeer")) return;
    const create = (label, choices, resolve, score = 55) => effect(p, source, {
      label, choices, score, cost: state => once(state, p, "levianeer"),
      resolve: state => {
        resolve(state);
        h.unit(state, source).noAttackUntil = state.turn;
      }
    }, h);
    let actions = [];
    if (mode === "light") {
      actions = h.ids(s, p, "gy").filter(uid => h.canSummon(s, uid, p)).map(uid => create(
        `混源龍：以守備表示復活 ${h.name(s, uid)}`, [uid],
        state => summonFrom(state, p, uid, "gy", h, "def")));
    } else if (mode === "dark" && s.players[1 - p].hand.length) {
      actions = [create("混源龍：將對手隨機一張手牌洗回牌組", [], state => {
        const hand = state.players[1 - p].hand;
        if (!hand.length) return;
        h.move(state, hand[Math.floor(h.random(state) * hand.length)], 1 - p, "deck");
        h.shuffle(state, 1 - p);
      })];
    } else if (mode === "mixed") {
      const cards = onField(s, h);
      const title = uid => {
        const location = h.at(s, uid);
        if (location.player === p || h.unit(s, uid).position !== "set") return h.name(s, uid);
        return `對手覆蓋的${location.zone === "mon" ? "怪獸" : "魔法／陷阱"} ${location.index + 1}`;
      };
      actions = [...combinations(cards, 1), ...combinations(cards, 2)].map(uids => create(
        `混源龍：破壞 ${uids.map(title).join("、")}`, uids,
        state => {
          for (const uid of uids) {
            if (["mon", "st", "field"].includes(h.at(state, uid)?.zone)) h.destroy(state, uid, "effect", p);
          }
        }, uids.filter(uid => h.at(s, uid)?.player !== p).length * 38));
    }
    if (actions.length) h.queue(s, p, actions, { label: "混源龍的召喚效果" });
  }

  function summoned(s, { uid, actor: p, method, faceUp: shown }, h) {
    if (!shown || !available(s, uid, h)) return;
    const normal = method === "normal" || method === "extraNormal";
    const code = h.card(s, uid)?.code;
    if (code === ID.sage && normal) {
      const eligible = h.ids(s, p, "deck").filter(target =>
        eligibleTuner(s, target, h) && !matches(s, target, ID.sage, h));
      searchTrigger(s, p, uid, "deck", eligible, "賢士的召喚效果", h);
    } else if (code === ID.protector && normal && freeSlot(s, p)) {
      const eligible = h.ids(s, p, "hand").filter(target => eligibleTuner(s, target, h));
      const actions = eligible.flatMap(target => summonChoices(s, p, uid, target, "護人的召喚效果", h));
      if (actions.length) h.queue(s, p, actions, { label: "護人的召喚效果" });
    } else if (code === ID.master && normal) {
      const eligible = h.ids(s, p, "gy").filter(target => eligibleTuner(s, target, h) && h.canTarget(s, target, p));
      searchTrigger(s, p, uid, "gy", eligible, "祭司的召喚效果", h);
    } else if (code === ID.azure && !normal && method !== "flip") {
      h.queue(s, p, [effect(p, uid, {
        label: "蒼眼銀龍：保護目前己方場上的龍族怪獸", score: 80,
        resolve: state => {
          for (const dragon of h.ids(state, p, "mon")) {
            if (!faceUp(state, dragon, h) || !h.isDragon(state, dragon)) continue;
            const unit = h.unit(state, dragon);
            unit.protectTargetingUntil = state.turn + 1;
            unit.protectDestructionUntil = state.turn + 1;
          }
          h.log(state, "己方目前的龍族怪獸直到下回合結束免於效果指定或效果破壞。");
        }
      }, h)], { optional: false, label: "蒼眼銀龍的保護效果" });
    } else if (code === ID.spirit) {
      h.unit(s, uid).summonedBySynchro = method === "synchro";
    } else if (code === ID.brotaur && !normal && method !== "flip") {
      brotaurSearch(s, p, uid, h);
    } else if (code === ID.levianeer && h.unit(s, uid).levianeerSummon) {
      levianeerTrigger(s, p, uid, h.unit(s, uid).levianeerSummon, h);
    }
  }

  function keeperTriggers(s, sent, p, h) {
    if (alreadyUsed(s, p, "keeper") || !freeSlot(s, p)) return [];
    const eligible = known(s, p, ["hand", "gy"], h).filter(uid => matches(s, uid, ID.keeper, h) && uid !== sent.uid);
    return eligible.flatMap(uid => {
      const zone = h.at(s, uid).zone;
      const toRecover = h.isNormal(s, sent.uid)
        ? h.ids(s, p, "gy").filter(target => h.isNormal(s, target) && h.isDragon(s, target)) : [];
      return [null, ...toRecover].flatMap(target => summonEffects(p, uid, {
        label: `守護者：特殊召喚自己${target ? `並回收 ${h.name(s, target)}` : ""}`,
        origin: zone, choices: target ? [target] : [], score: target ? 60 : 42,
        cost: state => once(state, p, "keeper"),
        resolve: (state, position) => {
          if (!summonFrom(state, p, uid, zone, h, position) || !target || h.at(state, target)?.zone !== "gy") return;
          addToHand(state, p, target, h);
        }
      }, h));
    });
  }

  function sentToGrave(s, sent, h) {
    const { uid, owner, from, reason } = sent;
    if (matches(s, uid, ID.legend, h)) {
      const target = byId(s, owner, "deck", ID.blueEyes, h)[0];
      h.queue(s, owner, [effect(owner, uid, {
        label: target ? "傳說的白石：從牌組將青眼白龍加入手牌" : "處理傳說的白石的送墓效果",
        origin: "gy", choices: target ? [target] : [], score: 70, ash: true,
        resolve: state => {
          if (h.at(state, target)?.zone === "deck") addToHand(state, owner, target, h);
          else h.log(state, "牌組裡沒有青眼白龍可以加入手牌。");
        }
      }, h)], { optional: false, label: "傳說的白石送墓效果" });
    } else if (matches(s, uid, ID.ancients, h)) {
      h.unit(s, uid).ancientsSentTurn = s.turn;
    }
    if (from?.zone !== "mon" || sent.position === "set" || !h.isDragon(s, uid)
      || matches(s, uid, ID.keeper, h) || !["effect", "battle", "destroy"].includes(reason)) return;
    for (const p of [s.active, 1 - s.active]) {
      const choices = keeperTriggers(s, sent, p, h);
      if (choices.length) h.queue(s, p, choices, { label: "龍之靈廟的守護者的復活效果" });
    }
  }

  function destroyed(s, destroyedEvent, h) {
    const { owner, actor, uid: lost, reason, from } = destroyedEvent;
    const p = from?.player ?? owner;
    if (from?.zone !== "mon" || !h.isMonster(s, lost) || !freeSlot(s, p)
      || (reason !== "battle" && !(reason === "effect" && actor === 1 - p))
      || alreadyUsed(s, p, "brotaurRevive")) return;
    const actions = known(s, p, ["hand", "gy"], h)
      .filter(uid => uid !== lost && matches(s, uid, ID.brotaur, h)).flatMap(uid => {
        const zone = h.at(s, uid).zone;
        return summonEffects(p, uid, {
          label: `妖醒龍：從${zone === "hand" ? "手牌" : "墓地"}特殊召喚自己`, origin: zone, score: 41,
          cost: state => once(state, p, "brotaurRevive"),
          resolve: (state, position) => {
            if (summonFrom(state, p, uid, zone, h, position)) h.unit(state, uid).banishOnLeave = true;
          }
        }, h);
      });
    if (actions.length) h.queue(s, p, actions, { label: "妖醒龍的復活效果" });
  }

  function phaseEffects(s, { phase, actor: p }, h) {
    if (phase === "standby") {
      for (const source of byId(s, p, "mon", ID.azure, h)) {
        if (!faceUp(s, source, h) || !available(s, source, h)) continue;
        const choices = h.ids(s, p, "gy").filter(uid => h.isNormal(s, uid) && h.canSummon(s, uid, p) && h.canTarget(s, uid, p))
          .flatMap(uid => summonEffects(p, source, {
            label: `蒼眼銀龍：復活 ${h.name(s, uid)}`, targets: [uid], score: h.atk(s, uid) > 0 ? 66 : 34,
            cost: state => once(state, p, source + ":azureRevive"),
            resolve: (state, position) => summonFrom(state, p, uid, "gy", h, position)
          }, h));
        if (choices.length) h.queue(s, p, choices, { label: "蒼眼銀龍的準備階段效果" });
      }
    } else if (phase === "end") {
      for (const controller of [p, 1 - p]) {
        for (const source of byId(s, controller, "gy", ID.ancients, h)) {
          if (h.unit(s, source).ancientsSentTurn !== s.turn || alreadyUsed(s, controller, source + ":ancientsEnd")) continue;
          const choices = blueEyesTargets(s, controller, ["deck"], h)
            .filter(uid => h.canSummon(s, uid, controller)).flatMap(uid => summonChoices(
              s, controller, source, uid, "太古的白石", h, { origin: "gy", key: source + ":ancientsEnd", score: 75 }));
          if (choices.length) h.queue(s, controller, choices, { label: "太古的白石的結束階段效果" });
        }
      }
    }
  }

  function endSpiritEffect(s, h) {
    for (const p of [s.active, 1 - s.active]) {
      for (const uid of h.ids(s, p, "mon")) {
        if (h.unit(s, uid).spiritDestroyAt !== s.turn) continue;
        delete h.unit(s, uid).spiritDestroyAt;
        h.destroy(s, uid, "effect", p);
      }
    }
  }

  function moved(s, movement, h) {
    if (movement.from?.zone === "mon"
      && (movement.to?.zone !== "mon" || h.unit(s, movement.uid).position === "set")) {
      for (const p of [0, 1]) {
        for (const uid of byId(s, p, "st", ID.rider, h)) {
          if (h.unit(s, uid).riderEquippedTo === movement.uid) {
            delete h.unit(s, uid).riderEquippedTo;
            h.send(s, uid, "effect");
          }
        }
      }
      const unit = h.unit(s, movement.uid);
      delete unit.baseAtk;
      delete unit.baseDef;
      delete unit.tributeProtection;
      delete unit.summonedBySynchro;
      delete unit.protectTargetingUntil;
      delete unit.protectDestructionUntil;
      delete unit.spiritDestroyAt;
      delete unit.noAttackUntil;
      for (const player of s.players) {
        for (const key of ["nuit", "spiritNegate", "azureRevive"]) {
          delete player.flags[movement.uid + ":" + key];
        }
      }
    }
    if (movement.from?.zone === "st" && movement.to?.zone !== "st") {
      delete h.unit(s, movement.uid).riderEquippedTo;
    }
    if (movement.from?.zone === "gy" && movement.to?.zone !== "gy") {
      delete h.unit(s, movement.uid).ancientsSentTurn;
    }
  }

  function event(s, data, h) {
    if (data.type === "summon") summoned(s, data, h);
    else if (data.type === "send") sentToGrave(s, data, h);
    else if (data.type === "destroy") destroyed(s, data, h);
    else if (data.type === "phase") phaseEffects(s, data, h);
    else if (data.type === "phaseExit" && data.phase === "end") endSpiritEffect(s, h);
    else if (data.type === "move") moved(s, data, h);
  }

  function controlsAttackTargets(s, defender, h) {
    const monsters = h.ids(s, defender, "mon").filter(uid => faceUp(s, uid, h));
    return monsters.some(uid => h.isBlueEyes(s, uid))
      && monsters.some(uid => matches(s, uid, ID.dictator, h) && available(s, uid, h));
  }

  function battleBonus(s, uid, target, h) {
    return target && matches(s, uid, ID.carboneddon, h) && available(s, uid, h)
      && h.card(s, target)?.attribute === "fire" ? 1000 : 0;
  }

  function equippedRider(s, uid, h) {
    return [0, 1].flatMap(p => byId(s, p, "st", ID.rider, h))
      .find(rider => h.unit(s, rider).riderEquippedTo === uid);
  }

  function protectDestruction(s, uid, reason, actor, h) {
    const unit = h.unit(s, uid);
    if (reason === "effect" && (unit.protectDestructionUntil >= s.turn || unit.tributeProtection)) {
      h.log(s, `${h.name(s, uid)}受到保護，免於效果破壞。`);
      return true;
    }
    const rider = equippedRider(s, uid, h);
    if (rider && h.destroy(s, rider, reason, actor)) {
      h.log(s, `暴風龍的防人代替${h.name(s, uid)}被破壞。`);
      return true;
    }
    return false;
  }

  function onTribute(s, uid, materials, h) {
    if (faceUp(s, uid, h) && (h.card(s, uid)?.lvl ?? 0) >= 7 && materials.some(target => matches(s, target, ID.hardened, h))) {
      h.unit(s, uid).tributeProtection = true;
    }
  }

  function preventsMultiSummon(s, h) {
    return [0, 1].some(p => byId(s, p, "mon", ID.spirit, h)
      .some(uid => faceUp(s, uid, h) && available(s, uid, h)));
  }

  window.SDRB_DUEL_MONSTERS = {
    collect, event, controlsAttackTargets, battleBonus, protectDestruction, onTribute,
    preventsMultiSummon, pierces: (s, uid, h) => Boolean(equippedRider(s, uid, h))
  };
}());
