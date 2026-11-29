(() => {
  "use strict";

  const codeOf = (s, uid) => s.units[uid]?.code;
  const isCode = (s, uid, number) => codeOf(s, uid) === "SDRB-AE" + number;
  const isWhiteDragon = (s, uid) => isCode(s, uid, "001") || (
    isCode(s, uid, "P01") && ["atk", "def"].includes(s.units[uid]?.position)
  );
  const isMain = (s, player) => !s.pending && s.active === player && ["main1", "main2"].includes(s.phase);
  const faceUp = (s, uid) => uid != null && s.units[uid].position !== "set";
  const flagUsed = (s, p, key) => s.players[p].flags[key] === s.turn;
  const markUsed = (s, p, key) => { if (key) s.players[p].flags[key] = s.turn; };
  const fieldAt = (s, h, uid, player) => h.at(s, uid)?.zone === "mon" &&
    (player == null || h.at(s, uid)?.player === player) && faceUp(s, uid);
  const canAttack = (s, uid) => s.units[uid].position === "atk" && !s.units[uid].cannotAttack;
  const inZone = (s, h, uid, p, zone) => {
    const location = h.at(s, uid);
    return location?.zone === zone && location.player === p;
  };
  const positions = [["atk", "攻擊"], ["def", "守備"]];
  const trueLightTargets = new Set(["023", "025"]);
  const limitedActivations = new Set(["021", "022", "023", "024", "025", "029", "039"]);

  const freelySummonableFromHand = (s, uid) => !isCode(s, uid, "018") && !isCode(s, uid, "P01");

  function choosePairs(values) {
    return values.flatMap((first, index) => values.slice(index + 1).map(second => [first, second]));
  }

  function handReturn(s, h, uid) {
    const owner = s.units[uid].owner;
    h.move(s, uid, owner, ["synchro", "fusion", "link", "xyz"].includes(h.card(s, uid).type) ? "extra" : "hand");
  }

  function moveSt(s, h, uid, p, position) {
    const slot = s.players[p].st.indexOf(null);
    return slot >= 0 && h.move(s, uid, p, "st", slot, position);
  }

  function quickWindow(s, p, allowDamage = false) {
    if (!allowDamage && s.pending?.type === "attack" && s.pending.stage === "damage") return false;
    if (s.pending?.type === "summon" || s.pending?.tags?.counter) return false;
    return s.pending ? s.pending.responder === p : s.active === p;
  }

  function collect(s, p, h) {
    const actions = [];
    const self = s.players[p];
    const opponent = s.players[1 - p];
    const hand = h.ids(s, p, "hand");
    const deck = h.ids(s, p, "deck").sort((a, b) => codeOf(s, a).localeCompare(codeOf(s, b)));
    const gy = h.ids(s, p, "gy");
    const ownFace = h.ids(s, p, "mon").filter(uid => faceUp(s, uid));
    const oppFace = h.ids(s, 1 - p, "mon").filter(uid => faceUp(s, uid));
    const summonable = uid => h.canSummon(s, uid, p);
    const canTarget = uid => h.canTarget(s, uid, p);
    const dragons = list => list.filter(uid => h.isDragon(s, uid));
    const named = uid => h.name(s, uid);
    const main = isMain(s, p);
    const quick = quickWindow(s, p);
    const firstFree = self.st.indexOf(null);

    function add(source, text, options = {}) {
      const card = h.card(s, source);
      const location = h.at(s, source);
      const clause = options.mode === "effect" ? "效果" : "發動";
      const actionLabel = options.label ?? clause + card.zh + (text ? "｜" + text : "");
      const displayTargets = options.choices ?? options.targets ?? [];
      actions.push({
        kind: "effect",
        actor: p,
        source,
        targets: displayTargets,
        label: actionLabel,
        group: card.zh,
        score: options.score ?? 48,
        data: options.data,
        apply(state) {
          const { mode = "activation" } = options;
          const activation = mode === "activation";
          const persistent = ["field", "continuous", "equip"].includes(card.subtype);
          const loc = h.at(state, source);
          if (!loc || loc.zone !== location.zone || loc.player !== p) return;
          if (activation) {
            if (card.subtype === "field") {
              const prior = state.players[p].field;
              if (prior != null && prior !== source) h.send(state, prior, "rule");
              if (!h.move(state, source, p, "field", undefined, "face")) return;
            } else if (location.zone === "hand") {
              if (!moveSt(state, h, source, p, "face")) return;
            } else {
              h.unit(state, source).position = "face";
            }
            h.unit(state, source).activating = true;
          }
          options.cost?.(state);
          markUsed(state, p, options.once);
          const origin = location.zone === "gy" ? "gy" :
            card.type === "trap" ? "trap" : card.subtype === "field" ? "field" : "spell";
          const onField = next => ["field", "st"].includes(h.at(next, source)?.zone);
          h.startEffect(state, {
            actor: p,
            source,
            targets: options.targets ?? [],
            origin,
            label: actionLabel,
            tags: { cardActivation: activation, counter: card.subtype === "counter", ash: options.ash === true },
            resolve(next) {
              if (activation) h.unit(next, source).activating = false;
              if (!persistent || onField(next) || location.zone === "gy") options.resolve?.(next);
              if (activation && !persistent && onField(next)) h.send(next, source, "rule");
            },
            cancel(next, context) {
              if (activation) {
                const sourceUnit = h.unit(next, source);
                sourceUnit.activating = false;
                if (context?.effectOnly) {
                  if (!persistent && onField(next)) h.send(next, source, "rule");
                  return;
                }
                if (options.once && limitedActivations.has(card.code.slice(-3))) delete next.players[p].flags[options.once];
                if (onField(next)) {
                  sourceUnit.negatedActivation = true;
                  h.destroy(next, source, "effect", 1 - p);
                  delete sourceUnit.negatedActivation;
                }
              }
            }
          });
        }
      });
    }

    function collectSummon(source, uid, effectName, options = {}) {
      for (const [position, display] of h.card(s, uid).type === "link" ? positions.slice(0, 1) : positions) {
        add(source, effectName + named(uid) + "（" + display + "）", {
          ...options,
          resolve(state) {
            if (options.before?.(state) === false) return;
            const origin = h.at(state, uid);
            if (h.summon(state, uid, p, position)) {
              if (origin?.zone === "deck") h.shuffle(state, p);
              options.after?.(state, uid);
            } else options.onFailed?.(state, uid);
          }
        });
      }
    }

    const sourceCards = [...hand, ...h.ids(s, p, "st"), ...h.ids(s, p, "field")];
    for (const source of sourceCards) {
      const card = h.card(s, source);
      const unit = h.unit(s, source);
      const location = h.at(s, source);
      if (card.pool !== "fixed" || !["spell", "trap"].includes(card.type)) continue;
      const inHand = location.zone === "hand";
      const freshSet = unit.setTurn === s.turn || unit.setTurn > s.turn;
      const set = !inHand && unit.position === "set";
      const faced = !inHand && unit.position !== "set" && !unit.activating;
      const slowReady = main && (set || inHand && (firstFree >= 0 || card.subtype === "field"));
      const quickReady = quick && (set && !freshSet || inHand && s.active === p && firstFree >= 0);
      const trapReady = (quick && set && !freshSet);

      if (isCode(s, source, "021") && slowReady && !flagUsed(s, p, "dragonShrineTurn")) {
        for (const first of dragons(deck)) {
          const secondChoices = h.isNormal(s, first) ? [null, ...dragons(deck).filter(uid => uid !== first)] : [null];
          for (const second of secondChoices) {
            const sends = second ? [first, second] : [first];
            add(source, "送墓 " + sends.map(named).join("、"), {
              once: "dragonShrineTurn",
              ash: true,
              choices: sends,
              score: h.isNormal(s, first) && second ? (isWhiteDragon(s, first) ? 84 : 70) : 50,
              resolve(state) {
                if (!inZone(state, h, first, p, "deck") || !h.send(state, first)) return;
                if (second && inZone(state, h, first, p, "gy") && inZone(state, h, second, p, "deck")) h.send(state, second);
                h.shuffle(state, p);
              }
            });
          }
        }
      }

      if (isCode(s, source, "022") && quickReady && !flagUsed(s, p, "silverCryTurn")) {
        for (const uid of dragons(gy).filter(uid => h.isNormal(s, uid) && summonable(uid))) {
          collectSummon(source, uid, "復活 ", {
            once: "silverCryTurn",
            targets: [uid],
            score: isWhiteDragon(s, uid) ? 94 : 73,
            before: state => inZone(state, h, uid, p, "gy")
          });
        }
      }

      if (isCode(s, source, "023") && slowReady && ownFace.some(uid => isWhiteDragon(s, uid)) &&
          opponent.mon.some(Boolean) && !flagUsed(s, p, "blueEyesAttackedTurn") &&
          !ownFace.some(uid => isWhiteDragon(s, uid) && h.unit(s, uid).attacked)) {
        add(source, "破壞對手全部怪獸", {
          once: "burstAttackLockTurn",
          score: 85,
          resolve(state) {
            for (const uid of h.ids(state, 1 - p, "mon")) h.destroy(state, uid, "effect", p);
          }
        });
      }

      if (isCode(s, source, "024") && quickReady && !flagUsed(s, p, "majestyTurn")) {
        for (const cost of [...hand, ...deck].filter(uid => h.isBlueEyes(s, uid))) {
          for (const uid of [...oppFace, ...ownFace].filter(canTarget)) {
            add(source, "送墓 " + named(cost) + "，封鎖 " + named(uid) + " 的攻擊", {
              once: "majestyTurn",
              cost(state) {
                const fromDeck = inZone(state, h, cost, p, "deck");
                h.send(state, cost, "cost");
                if (fromDeck) h.shuffle(state, p);
              },
              choices: [cost, uid],
              targets: [uid],
              score: s.pending?.source === uid && s.pending?.type === "attack" ? 92 : oppFace.includes(uid) ? 65 : 15,
              resolve(state) {
                if (!fieldAt(state, h, uid)) return;
                h.unit(state, uid).cannotAttack = true;
                if (state.pending?.type === "attack" && state.pending.source === uid) h.cancelAttack(state);
              }
            });
          }
        }
      }

      if (isCode(s, source, "025")) {
        if (slowReady && !flagUsed(s, p, "visionActivationTurn")) {
          add(source, "", { once: "visionActivationTurn", score: 25 });
          if (hand.some(uid => isWhiteDragon(s, uid))) {
            for (const uid of hand.filter(uid => h.isMonster(s, uid) && freelySummonableFromHand(s, uid) && summonable(uid))) {
              collectSummon(source, uid, "展示青眼白龍後特召 ", {
                once: "visionActivationTurn",
                choices: [uid],
                score: (h.card(s, uid).atk ?? 0) / 50 + 35,
                before: state => inZone(state, h, uid, p, "hand")
              });
            }
          }
        }
        if (faced && main && !flagUsed(s, p, "visionEffectTurn")) {
          for (const target of ownFace.filter(canTarget)) {
            const originalWhite = isCode(s, target, "001");
            const canBounce = state => {
              if (!fieldAt(state, h, target, p)) return false;
              handReturn(state, h, target);
              return inZone(state, h, target, h.unit(state, target).owner, "hand");
            };
            add(source, "將 " + named(target) + " 收回", {
              mode: "effect", once: "visionEffectTurn", targets: [target], resolve: canBounce, score: 17
            });
            const isExtra = ["synchro", "fusion", "link", "xyz"].includes(h.card(s, target).type);
            if (isExtra) continue;
            const bounceHand = h.unit(s, target).owner === p ? [...hand, target] : hand;
            const special = bounceHand.filter(uid => h.isMonster(s, uid) &&
              freelySummonableFromHand(s, uid) && (originalWhite || h.isBlueEyes(s, uid)));
            for (const uid of special) {
              collectSummon(source, uid, "收回 " + named(target) + "，特召 ", {
                mode: "effect",
                once: "visionEffectTurn",
                targets: [target],
                choices: [target, uid],
                score: 30 + Math.max(0, ((h.card(s, uid).atk ?? 0) - h.atk(s, target)) / 32),
                before: state => canBounce(state) && inZone(state, h, uid, p, "hand")
              });
            }
          }
        }
      }

      if (isCode(s, source, "026") && slowReady) {
        add(source, "", { score: ownFace.some(uid => isCode(s, uid, "005")) ? 68 : 33 });
      }

      if (isCode(s, source, "027") && slowReady && !h.ids(s, p, "st").some(uid => faceUp(s, uid) && isCode(s, uid, "027"))) {
        const blueEyes = gy.filter(uid => h.isBlueEyes(s, uid));
        if (blueEyes.length < 3) continue;
        for (const uid of blueEyes.filter(summonable)) {
          collectSummon(source, uid, "裝備並復活 ", {
            targets: [uid],
            score: 87,
            before(state) {
              if (!inZone(state, h, uid, p, "gy")) return false;
              h.unit(state, uid).negatedUntil = Number.POSITIVE_INFINITY;
              return true;
            },
            after(state) {
              h.unit(state, uid).negatedUntil = Number.POSITIVE_INFINITY;
              h.unit(state, uid).beaconEquip = source;
              h.unit(state, source).attachedTo = uid;
            },
            onFailed(state) { delete h.unit(state, uid).negatedUntil; }
          });
        }
      }

      if (isCode(s, source, "028") && slowReady) {
        const matches = dragons(deck).filter(uid => h.card(s, uid).atk >= 3000 && h.card(s, uid).def <= 2500);
        for (const cost of hand.filter(uid => uid !== source)) {
          for (const search of [...matches.map(uid => [uid]), ...choosePairs(matches)]) {
            add(source, "捨棄 " + named(cost) + "，檢索 " + search.map(named).join("、"), {
              cost: state => h.send(state, cost, "discard"),
              choices: [cost, ...search],
              ash: true,
              score: search.length > 1 ? 71 : 49,
              resolve(state) {
                for (const uid of search) if (inZone(state, h, uid, p, "deck")) h.move(state, uid, p, "hand");
                h.shuffle(state, p);
              }
            });
          }
        }
      }

      if (isCode(s, source, "029") && slowReady && !flagUsed(s, p, "rhapsodyTurn") &&
          ownFace.some(uid => h.card(s, uid).species === "Spellcaster")) {
        const matches = dragons(gy).filter(summonable);
        const singles = matches.filter(uid => h.isNormal(s, uid)).map(uid => [uid]);
        const pairs = self.mon.filter(uid => uid == null).length >= 2 && !h.preventsMultiSummon(s)
          ? choosePairs(matches).filter(list => list.some(uid => h.isNormal(s, uid)))
          : [];
        for (const list of [...singles, ...pairs]) {
          const modes = list.length === 1 ? positions.map(pos => [pos]) :
            positions.flatMap(first => positions.map(second => [first, second]));
          for (const mode of modes) {
            add(source, "復活 " + list.map((uid, index) => named(uid) + "（" + mode[index][1] + "）").join("、"), {
              once: "rhapsodyTurn",
              targets: list,
              score: list.length > 1 ? 86 : 68,
              resolve(state) {
                markUsed(state, p, "noOpponentDamageTurn");
                if (list.length > 1 && h.preventsMultiSummon(state)) return;
                const remaining = list.map((uid, index) => [uid, mode[index][0]])
                  .filter(([uid]) => inZone(state, h, uid, p, "gy"));
                if (remaining.length > state.players[p].mon.filter(uid => uid == null).length) return;
                for (const [uid, position] of remaining) h.summon(state, uid, p, position);
              }
            });
          }
        }
      }

      if (isCode(s, source, "030") && slowReady) add(source, "", { score: 36 });

      if (isCode(s, source, "031") && slowReady) {
        for (const uid of deck.filter(uid => h.card(s, uid).subtype === "field")) {
          add(source, "檢索 " + named(uid), {
            choices: [uid],
            score: isCode(s, uid, "026") ? 73 : 53,
            ash: true,
            resolve(state) {
              if (!inZone(state, h, uid, p, "deck")) return;
              h.move(state, uid, p, "hand");
              h.shuffle(state, p);
            }
          });
        }
      }

      if ((isCode(s, source, "032") || isCode(s, source, "033")) && slowReady && deck.length >= 2) {
        const tradeIn = isCode(s, source, "032");
        const matches = hand.filter(uid => tradeIn ? h.card(s, uid).lvl === 8 :
          h.isDragon(s, uid) && h.isTuner(s, uid) && h.card(s, uid).atk <= 1000);
        for (const uid of matches) {
          add(source, "捨棄 " + named(uid) + "，抽兩張", {
            cost: state => h.send(state, uid, "discard"),
            choices: [uid],
            ash: true,
            score: isCode(s, uid, "001") || isCode(s, uid, "012") ? 70 : 57,
            resolve: state => h.draw(state, p, 2)
          });
        }
      }

      if (isCode(s, source, "034") && slowReady) {
        const summons = [...hand, ...deck].filter(uid => h.card(s, uid).lvl === 1 && summonable(uid));
        for (const cost of hand.filter(uid => h.isMonster(s, uid))) {
          for (const uid of summons.filter(uid => uid !== cost)) {
            collectSummon(source, uid, "送墓 " + named(cost) + "，特召 ", {
              cost: state => h.send(state, cost, "cost"),
              choices: [cost, uid],
              ash: deck.includes(uid),
              score: 58 + (isCode(s, uid, "005") ? 8 : 0),
              before: state => ["hand", "deck"].includes(h.at(state, uid)?.zone)
            });
          }
        }
      }

      if (isCode(s, source, "035") && quickReady) {
        for (const uid of oppFace.filter(canTarget)) {
          if (!["link"].includes(h.card(s, uid).type)) {
            add(source, "切換 " + named(uid) + " 的表示形式", {
              targets: [uid],
              score: s.pending?.type === "attack" && s.pending.source === uid ? 92 : canAttack(s, uid) ? 56 : 26,
              resolve(state) {
                if (!fieldAt(state, h, uid, 1 - p)) return;
                const target = h.unit(state, uid);
                target.position = target.position === "atk" ? "def" : "atk";
                if (state.pending?.type === "attack" && state.pending.source === uid && target.position !== "atk") h.cancelAttack(state);
              }
            });
          }
          for (const tribute of h.ids(s, p, "mon")) {
            add(source, "解放 " + named(tribute) + "，暫時控制 " + named(uid), {
              targets: [uid],
              choices: [tribute, uid],
              cost: state => h.send(state, tribute, "tribute"),
              score: 38 + Math.max(0, (h.atk(s, uid) - h.atk(s, tribute)) / 55),
              resolve(state) {
                if (!fieldAt(state, h, uid, 1 - p)) return;
                const target = h.unit(state, uid);
                const former = h.at(state, uid);
                const index = state.players[p].mon.indexOf(null);
                if (index < 0 || !h.move(state, uid, p, "mon", index, target.position)) return;
                target.controllerReturn = { player: former.player, index: former.index, turn: state.turn };
                if (state.pending?.type === "attack" && state.pending.source === uid) h.cancelAttack(state);
              }
            });
          }
        }
      }

      if (isCode(s, source, "036") && (trapReady || faced && quick)) {
        const mode = trapReady ? "activation" : "effect";
        if (trapReady) add(source, "翻開", { score: 28 });
        if (flagUsed(s, p, "trueLightTurn")) continue;
        for (const uid of [...hand, ...gy].filter(uid => isWhiteDragon(s, uid) && summonable(uid))) {
          collectSummon(source, uid, "特召 ", {
            mode,
            once: "trueLightTurn",
            choices: [uid],
            score: 92,
            before: state => ["hand", "gy"].includes(h.at(state, uid)?.zone)
          });
        }
        const controlled = [...h.ids(s, p, "mon"), ...h.ids(s, p, "st"), ...gy, self.field].filter(uid => uid != null);
        if (firstFree >= 0) {
          for (const uid of deck.filter(uid => trueLightTargets.has(codeOf(s, uid)?.slice(-3)) &&
              !controlled.some(other => h.card(s, uid).en === h.card(s, other).en))) {
            add(source, "直接覆蓋 " + named(uid), {
              mode,
              once: "trueLightTurn",
              choices: [uid],
              score: isCode(s, uid, "025") ? 62 : 44,
              resolve(state) {
                if (!inZone(state, h, uid, p, "deck") || !moveSt(state, h, uid, p, "set")) return;
                h.unit(state, uid).setTurn = state.turn;
                h.shuffle(state, p);
              }
            });
          }
        }
      }

      const castleReady = set && !freshSet && quickWindow(s, p, true);
      if (isCode(s, source, "037") && (castleReady || faced && quickWindow(s, p, true)) &&
          !h.ids(s, p, "st").some(uid => uid !== source && faceUp(s, uid) && isCode(s, uid, "037"))) {
        const mode = castleReady ? "activation" : "effect";
        if (trapReady) add(source, "翻開", { score: 18 });
        if (h.unit(s, source).castleTurn === s.turn) continue;
        for (const cost of dragons(gy)) {
          for (const uid of ownFace.filter(canTarget)) {
            add(source, "除外 " + named(cost) + "，" + named(uid) + " 攻擊力 +700", {
              mode,
              targets: [uid],
              choices: [cost, uid],
              score: s.pending?.type === "attack" && s.pending.target === uid ? 80 : 33,
              cost(state) {
                h.move(state, cost, p, "banished");
                h.unit(state, source).castleTurn = state.turn;
                h.log(state, "除外 " + named(cost) + " 作為代價。");
              },
              resolve(state) {
                if (fieldAt(state, h, uid)) h.unit(state, uid).tempAtk = (h.unit(state, uid).tempAtk ?? 0) + 700;
              }
            });
          }
        }
      }

      if (isCode(s, source, "038") && trapReady) {
        for (const uid of gy.filter(uid => h.isMonster(s, uid) && summonable(uid))) {
          add(source, "復活 " + named(uid) + "（攻擊）", {
            targets: [uid],
            score: isWhiteDragon(s, uid) ? 88 : 45 + (h.card(s, uid).atk ?? 0) / 95,
            resolve(state) {
              if (!inZone(state, h, uid, p, "gy") || !h.summon(state, uid, p, "atk")) return;
              h.unit(state, source).attachedTo = uid;
              h.unit(state, uid).hauntedBy = source;
            }
          });
        }
      }

      if (isCode(s, source, "039") && trapReady && s.active !== p && !flagUsed(s, p, "ringTurn")) {
        for (const uid of oppFace.filter(uid => canTarget(uid) && h.atk(s, uid) <= opponent.lp)) {
          add(source, "破壞 " + named(uid) + "（雙方受傷害）", {
            once: "ringTurn",
            targets: [uid],
            score: s.pending?.type === "attack" && s.pending.source === uid ? 87 : 48,
            resolve(state) {
              if (!fieldAt(state, h, uid)) return;
              const lp = state.players[p].lp;
              if (!h.destroy(state, uid, "effect", p)) return;
              h.damage(state, p, h.card(state, uid).atk, p);
              if (state.winner == null) h.damage(state, 1 - p, lp - state.players[p].lp, p);
            }
          });
        }
      }

      if (isCode(s, source, "040") && set && !freshSet && s.pending?.responder === p &&
          (s.pending.type === "summon" || s.pending.type === "effect" && s.pending.tags?.cardActivation) &&
          ownFace.some(uid => h.isNormal(s, uid) && h.card(s, uid).lvl >= 7)) {
        const originalLink = s.pending;
        const target = originalLink.source;
        add(source, "無效 " + named(target) + " 的" + (s.pending.type === "summon" ? "召喚" : "發動"), {
          choices: [target],
          score: 95,
          resolve(state) { h.negateLink(state, originalLink); }
        });
      }
    }

    if (main && self.field != null) {
      const source = self.field;
      if (isCode(s, source, "026") && faceUp(s, source) && !h.unit(s, source).activating &&
          h.unit(s, source).mausoleumTurn !== s.turn) {
        const normals = [...hand, ...deck].filter(uid => h.isNormal(s, uid));
        for (const target of ownFace.filter(canTarget)) {
          for (const send of normals) {
            add(source, "指定 " + named(target) + "，送墓 " + named(send), {
              mode: "effect",
              targets: [target],
              choices: [target, send],
              score: isCode(s, target, "005") && !isWhiteDragon(s, send) ? 95 : 51,
              ash: deck.includes(send),
              cost(state) { h.unit(state, source).mausoleumTurn = state.turn; },
              resolve(state) {
                const origin = h.at(state, send);
                if (!origin || origin.player !== p || !["hand", "deck"].includes(origin.zone) || !h.send(state, send)) return;
                if (origin.zone === "deck") h.shuffle(state, p);
                if (!fieldAt(state, h, target)) return;
                const stats = h.card(state, send).lvl * 100;
                const unit = h.unit(state, target);
                unit.tempAtk = (unit.tempAtk ?? 0) + stats;
                unit.tempDef = (unit.tempDef ?? 0) + stats;
                h.log(state, named(target) + " 的攻守各增加 " + stats + "。");
              }
            });
          }
        }
      }
      if (isCode(s, source, "030") && faceUp(s, source) && !h.unit(s, source).activating &&
          h.unit(s, source).ravineTurn !== s.turn) {
        const discard = hand.filter(uid => uid !== source);
        const matches = [...dragons(deck).map(uid => [uid, false]), ...deck.filter(uid =>
          h.card(s, uid).lvl <= 4 && h.card(s, uid).en.includes("Dragunity")).map(uid => [uid, true])];
        for (const cost of discard) {
          for (const [uid, search] of matches) {
            add(source, "捨棄 " + named(cost) + "，" + (search ? "檢索 " : "送墓 ") + named(uid), {
              mode: "effect",
              choices: [cost, uid],
              score: isCode(s, uid, "012") || isCode(s, uid, "001") ? 72 : 45,
              ash: true,
              cost(state) {
                h.unit(state, source).ravineTurn = state.turn;
                h.send(state, cost, "discard");
              },
              resolve(state) {
                if (!inZone(state, h, uid, p, "deck")) return;
                if (search) h.move(state, uid, p, "hand");
                else h.send(state, uid);
                h.shuffle(state, p);
              }
            });
          }
        }
      }
    }

    if (main) {
      const burst = deck.find(uid => isCode(s, uid, "023"));
      const mausoleum = gy.find(uid => isCode(s, uid, "026"));
      if (burst && mausoleum) {
        add(mausoleum, "除外本卡，檢索毀滅的爆裂疾風彈", {
          mode: "effect",
          choices: [burst],
          score: 70,
          ash: true,
          cost: state => h.move(state, mausoleum, p, "banished"),
          resolve(state) {
            if (!inZone(state, h, burst, p, "deck")) return;
            h.move(state, burst, p, "hand");
            h.shuffle(state, p);
          }
        });
      }
    }
    return actions;
  }

  function event(s, event, h) {
    const { type, uid, from, actor, position } = event;
    if (type === "phase" && ["end", "draw"].includes(event.phase)) {
      for (let player = 0; player <= 1; player += 1) {
        for (const monster of h.ids(s, player, "mon")) {
          const unit = h.unit(s, monster);
          const back = unit.controllerReturn;
          if (!back || back.turn > s.turn || event.phase === "draw" && back.turn === s.turn) continue;
          delete unit.controllerReturn;
          if (back.player === player) continue;
          const monsters = s.players[back.player].mon;
          const index = monsters[back.index] == null ? back.index : monsters.indexOf(null);
          if (index >= 0) {
            h.move(s, monster, back.player, "mon", index, unit.position);
            h.log(s, "結束階段，" + h.name(s, monster) + " 回到原本的控制者。");
          } else h.send(s, monster, "rule");
        }
      }
    }
    if (type === "destroy" && h.unit(s, uid)?.hauntedBy) {
      const trap = h.unit(s, uid).hauntedBy;
      delete h.unit(s, uid).hauntedBy;
      if (h.at(s, trap)?.zone === "st") h.destroy(s, trap, "effect");
    }
    if (type === "send" && from?.zone === "mon" && !["battle", "destroy"].includes(event.reason)) {
      const unit = h.unit(s, uid);
      const trap = unit.hauntedBy;
      if (trap) delete h.unit(s, trap).attachedTo;
      delete unit.hauntedBy;
    }
    if (type === "move" && from?.zone === "mon" && (event.to.zone !== "mon" || h.unit(s, uid).position === "set")) {
      const unit = h.unit(s, uid);
      const equip = unit.beaconEquip;
      const trap = unit.hauntedBy;
      delete unit.beaconEquip;
      if (equip && h.at(s, equip)?.zone === "st") h.send(s, equip, "rule");
      // A face-down monster loses its association with Call of the Haunted.
      if (trap && (event.to.zone !== "gy" || h.unit(s, uid).position === "set")) {
        delete unit.hauntedBy;
        delete h.unit(s, trap).attachedTo;
      }
    }
    if (type === "move" && from?.zone === "st" && event.to.zone !== "st" &&
        (isCode(s, uid, "027") || isCode(s, uid, "038"))) {
      const source = h.unit(s, uid);
      const target = source.attachedTo;
      delete source.attachedTo;
      if (target && h.at(s, target)?.zone === "mon") {
        const monster = h.unit(s, target);
        if (isCode(s, uid, "027") && monster.beaconEquip === uid) {
          delete monster.beaconEquip;
          delete monster.negatedUntil;
          h.move(s, target, monster.owner, "banished");
        }
        if (isCode(s, uid, "038") && monster.hauntedBy === uid) {
          delete monster.hauntedBy;
          h.destroy(s, target, "effect", from.player);
        }
      }
    }
    if (type === "send" && from?.zone === "st" && position !== "set" && !h.unit(s, uid).negatedActivation) {
      if (isCode(s, uid, "036")) {
        h.queue(s, actor, [{
          kind: "effect",
          actor,
          source: uid,
          targets: [],
          label: "真正之光送墓｜破壞己方全部怪獸",
          score: 100,
          apply(state) {
            h.startEffect(state, {
              actor, source: uid, targets: [], origin: "gy", label: "真正之光離場效果",
              resolve(next) {
                for (const target of h.ids(next, actor, "mon")) h.destroy(next, target, "effect", actor);
              }
            });
          }
        }], { optional: false, label: "真正之光離場的必發效果" });
      }
      if (isCode(s, uid, "037")) {
        const choices = h.ids(s, actor, "banished").filter(target => h.isDragon(s, target) && h.canSummon(s, target, actor))
          .flatMap(target => positions.map(([position, display]) => ({
            kind: "effect",
            actor,
            source: uid,
            targets: [target],
            label: "龍魂之城｜復活 " + h.name(s, target) + "（" + display + "）",
            score: 80,
            apply(state) {
              h.startEffect(state, {
                actor, source: uid, targets: [target], origin: "gy", label: "龍魂之城離場效果",
                resolve(next) {
                  if (inZone(next, h, target, actor, "banished")) h.summon(next, target, actor, position);
                }
              });
            }
          })));
        if (choices.length) h.queue(s, actor, choices, { optional: true, label: "龍魂之城離場效果" });
      }
      return;
    }
  }

  function preventsTarget(s, uid, actor, h) {
    const location = h.at(s, uid);
    if (location?.zone !== "mon" || actor === location.player || !faceUp(s, uid) || !isWhiteDragon(s, uid)) return false;
    return h.ids(s, location.player, "st").some(source => faceUp(s, source) && !h.unit(s, source).activating && isCode(s, source, "036"));
  }

  function attackLimit(s, p, uid, h) {
    const beacon = h.ids(s, p, "st").find(source => faceUp(s, source) && !h.unit(s, source).activating && isCode(s, source, "027"));
    if (!beacon) return null;
    const holder = h.unit(s, beacon).attachedTo;
    if (h.at(s, holder)?.zone !== "mon") return null;
    return holder === uid ? Math.max(1, h.ids(s, p, "gy").filter(target => h.isBlueEyes(s, target)).length) : 0;
  }

  window.SDRB_DUEL_BACKROW = { collect, event, preventsTarget, attackLimit };
})();
