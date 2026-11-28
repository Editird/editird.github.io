// Training opponent: DUEL-IGNITION DECK HERO (Asian English, DI01-AE, released 2024-11-30).
// 50 cards: Main Deck 40 (22 monsters, 16 spells, 2 traps) + Extra Deck 10 (7 Fusion, 3 Link).
// Konami Neuron catalog (Asian English):
// https://www.db.yugioh-card.com/yugiohdb/card_search.action?ope=1&pid=5000001418000&request_locale=ae&rp=99999
// cid = Konami database id. There is no official Traditional Chinese text; zh names follow common
// Taiwanese player usage, and aka lists other names you may see, so the catalog search finds them.
window.DI01_CARDS = [
  {
    code: "DI01-AE001", en: "Elemental HERO Neos", zh: "元素英雄 新宇俠", aka: ["新宇俠"],
    type: "monster", pool: "opponent", cid: "6653", qty: 1,
    lvl: 7, atk: 2500, def: 2000, attribute: "light", species: "Warrior", normal: true,
    detail: "7 星光屬性戰士族通常怪獸，沒有效果。主要當作閃光新生翼人等融合怪獸的指定素材。"
  },
  {
    code: "DI01-AE002", en: "Elemental HERO Stratos", zh: "元素英雄 天空俠", aka: ["空氣人", "天空俠"],
    type: "monster", pool: "opponent", cid: "6784", qty: 2,
    lvl: 4, atk: 1800, def: 300, attribute: "wind", species: "Warrior",
    detail: "通常召喚或特殊召喚成功時，二選一發動：從牌組檢索一隻 HERO 怪獸；或破壞場上的魔法／陷阱，數量最多等於自己場上本卡以外的 HERO 數量。卡面沒有每回合一次的限制。"
  },
  {
    code: "DI01-AE003", en: "Elemental HERO Shadow Mist", zh: "元素英雄 影霧女郎", aka: ["影霧"],
    type: "monster", pool: "opponent", cid: "11308", qty: 2,
    lvl: 4, atk: 1000, def: 1500, attribute: "dark", species: "Warrior",
    detail: "特殊召喚成功時，可從牌組檢索一張「Change」速攻魔法，例如假面變身。送去墓地時，可從牌組檢索本卡以外的一隻 HERO 怪獸。兩個效果每回合只能選一個用一次。"
  },
  {
    code: "DI01-AE004", en: "Elemental HERO Honest Neos", zh: "元素英雄 誠實新生人", aka: ["真誠新宇俠"],
    type: "monster", pool: "opponent", cid: "12901", qty: 1,
    lvl: 7, atk: 2500, def: 2000, attribute: "light", species: "Warrior",
    detail: "快速效果：從手牌捨棄本卡，指定場上一隻 HERO，攻擊力增加 2500 到回合結束。快速效果：本卡在場時捨棄手牌一隻 HERO，本卡增加該怪獸的攻擊力到回合結束。兩個效果每回合各一次。"
  },
  {
    code: "DI01-AE005", en: "Elemental HERO Spirit of Neos", zh: "元素英雄 新生之魂", aka: ["新宇精靈"],
    type: "monster", pool: "opponent", cid: "17403", qty: 1,
    lvl: 7, atk: 2500, def: 2000, attribute: "light", species: "Warrior",
    detail: "對手怪獸宣告攻擊時，可從手牌以守備表示特殊召喚本卡，本卡不會被戰鬥破壞。特殊召喚成功時，可從牌組檢索「融合」或一張記載元素英雄卡名的魔法／陷阱。自己主要階段可把本卡洗回牌組，從牌組特召一隻元素英雄通常怪獸。各效果每回合一次。"
  },
  {
    code: "DI01-AE006", en: "Elemental HERO Liquid Soldier", zh: "元素英雄 液態人", aka: ["液態俠"],
    type: "monster", pool: "opponent", cid: "14911", qty: 1,
    lvl: 4, atk: 1400, def: 1300, attribute: "water", species: "Warrior",
    detail: "通常召喚成功時，可從墓地特召液態人以外的一隻 4 星以下 HERO。作為 HERO 融合怪獸的素材送墓或除外時，可抽兩張，再捨棄一張。兩個效果每回合只能選一個用一次。"
  },
  {
    code: "DI01-AE007", en: "Destiny HERO - Malicious", zh: "命運英雄 魔性人", aka: ["邪虐魔俠"],
    type: "monster", pool: "opponent", cid: "6949", qty: 2,
    lvl: 6, atk: 800, def: 800, attribute: "dark", species: "Warrior",
    detail: "除外墓地的本卡，從牌組特召一隻「命運英雄 魔性人」。常用來湊出融合或連結素材。"
  },
  {
    code: "DI01-AE008", en: "Destiny HERO - Dark Angel", zh: "命運英雄 暗黑天使",
    type: "monster", pool: "opponent", cid: "12706", qty: 1,
    lvl: 1, atk: 0, def: 0, attribute: "dark", species: "Warrior",
    detail: "自己墓地有三隻以上命運英雄時，可捨棄本卡，把自己墓地一隻命運英雄以守備表示特召到對手場上。在場上時，其控制者發動的魔法效果會被無效並破壞那張卡。自己準備階段可除外墓地的本卡與一隻命運英雄，雙方各從牌組選一張通常魔法放到牌組最上方。"
  },
  {
    code: "DI01-AE009", en: "Destiny HERO - Denier", zh: "命運英雄 否定人",
    type: "monster", pool: "opponent", cid: "16504", qty: 1,
    lvl: 3, atk: 1100, def: 600, attribute: "dark", species: "Warrior",
    detail: "通常召喚或特殊召喚成功時，可從牌組、墓地或除外區選一隻命運英雄放到牌組最上方，每回合一次。自己場上或墓地有否定人以外的命運英雄時，可從墓地特召本卡，每場決鬥一次。"
  },
  {
    code: "DI01-AE010", en: "Vision HERO Increase", zh: "幻影英雄 增量人",
    type: "monster", pool: "opponent", cid: "9063", qty: 2,
    lvl: 3, atk: 900, def: 1100, attribute: "dark", species: "Warrior",
    detail: "在墓地時，自己受到傷害可把本卡當作永續陷阱放到魔法／陷阱區。主要階段可解放一隻 HERO，特召魔法／陷阱區的本卡。從魔法／陷阱區特召成功時，可從牌組特召一隻 4 星以下幻影英雄。各效果每回合一次。"
  },
  {
    code: "DI01-AE011", en: "Vision HERO Faris", zh: "幻影英雄 獨善人",
    type: "monster", pool: "opponent", cid: "9190", qty: 1,
    lvl: 5, atk: 1600, def: 1800, attribute: "dark", species: "Warrior",
    detail: "捨棄手牌另一隻 HERO，從手牌特召本卡。召喚或特殊召喚成功時，可把牌組獨善人以外的一隻幻影英雄當作永續陷阱放到魔法／陷阱區；之後本回合只能從額外牌組特召 HERO。各效果每回合一次。"
  },
  {
    code: "DI01-AE012", en: "Vision HERO Vyon", zh: "幻影英雄 仿生人",
    type: "monster", pool: "opponent", cid: "9229", qty: 3,
    lvl: 4, atk: 1000, def: 1200, attribute: "dark", species: "Warrior",
    detail: "通常召喚或特殊召喚成功時，可從牌組把一隻 HERO 送墓。另可除外墓地一隻 HERO，從牌組檢索一張「融合」。各效果每回合一次。"
  },
  {
    code: "DI01-AE013", en: "Maxx \"C\"", zh: "增殖的 G", aka: ["增殖的G", "蟑螂"],
    type: "monster", pool: "opponent", cid: "9455", qty: 2,
    lvl: 2, atk: 500, def: 200, attribute: "earth", species: "Insect",
    detail: "手坑。快速效果：把手牌的本卡送墓，本回合你每次特殊召喚怪獸，對手都抽一張牌（一次同時特召多隻也只抽一張）。每回合一次。"
  },
  {
    code: "DI01-AE014", en: "Ash Blossom & Joyous Spring", zh: "灰流麗", aka: ["灰流晴"],
    type: "monster", pool: "opponent", cid: "12950", qty: 2,
    lvl: 3, atk: 0, def: 1800, attribute: "fire", species: "Zombie", tuner: true,
    detail: "手坑。發動的卡片或效果包含「從牌組加入手牌」「從牌組特殊召喚」「從牌組送墓」任一項時，可從手牌捨棄本卡，無效那個效果。每回合一次。例如可無效賢士的檢索或龍之靈廟的送墓。"
  },
  {
    code: "DI01-AE015", en: "Polymerization", zh: "融合",
    type: "spell", subtype: "normal", pool: "opponent", cid: "4837", qty: 1,
    detail: "以自己手牌或場上的怪獸作為融合素材，從額外牌組融合召喚一隻融合怪獸。"
  },
  {
    code: "DI01-AE016", en: "A Hero Lives", zh: "英雄駕到", aka: ["英雄到來"],
    type: "spell", subtype: "normal", pool: "opponent", cid: "7187", qty: 3,
    detail: "自己場上沒有表側表示的怪獸時，支付一半 LP 發動，從牌組特召一隻 4 星以下元素英雄。不消耗通常召喚。"
  },
  {
    code: "DI01-AE017", en: "Miracle Fusion", zh: "奇蹟融合",
    type: "spell", subtype: "normal", pool: "opponent", cid: "6432", qty: 2,
    detail: "除外自己場上或墓地的指定融合素材，從額外牌組融合召喚一隻元素英雄融合怪獸。"
  },
  {
    code: "DI01-AE018", en: "E - Emergency Call", zh: "E－緊急呼叫", aka: ["緊急呼喚"],
    type: "spell", subtype: "normal", pool: "opponent", cid: "6672", qty: 2,
    detail: "從牌組把一隻元素英雄加入手牌。"
  },
  {
    code: "DI01-AE019", en: "Mask Change", zh: "假面變身", aka: ["假面變化"],
    type: "spell", subtype: "quick-play", pool: "opponent", cid: "9066", qty: 2,
    detail: "指定自己場上一隻 HERO 送墓，從額外牌組特召一隻與它屬性相同的假面英雄。這副牌組中，水屬性對應酸素，風屬性對應陣風。速攻魔法覆蓋後，從下一回合起也能在對手回合發動。"
  },
  {
    code: "DI01-AE020", en: "Fusion Destiny", zh: "融合命運",
    type: "spell", subtype: "normal", pool: "opponent", cid: "14304", qty: 1,
    detail: "以手牌或牌組的怪獸為素材，融合召喚一隻素材記載命運英雄的融合怪獸；它會在下一回合的結束階段被破壞。發動後本回合只能特召闇屬性 HERO。每回合只能發動一張。"
  },
  {
    code: "DI01-AE021", en: "Favorite Hero", zh: "摯愛英雄", aka: ["至愛英雄"],
    type: "spell", subtype: "equip", pool: "opponent", cid: "14913", qty: 1,
    detail: "只能裝備給 5 星以上 HERO。自己場地區有卡時，裝備怪獸增加等於原本守備力的攻擊力，且不會成為對手卡片效果的對象。戰鬥階段開始時，可從手牌或牌組發動一張場地魔法，每回合一次。裝備怪獸戰鬥破壞對手怪獸時，可把本卡送墓，讓它再攻擊一次。原盒沒有場地魔法。"
  },
  {
    code: "DI01-AE022", en: "Reinforcement of the Army", zh: "增援",
    type: "spell", subtype: "normal", pool: "opponent", cid: "5328", qty: 1,
    detail: "從牌組把一隻 4 星以下戰士族怪獸加入手牌。"
  },
  {
    code: "DI01-AE023", en: "Called by the Grave", zh: "墓穴的指名者",
    type: "spell", subtype: "quick-play", pool: "opponent", cid: "13619", qty: 2,
    detail: "指定對手墓地一隻怪獸並除外。直到下一回合結束，那隻怪獸及同名卡發動的效果與在場上的效果都無效。也就是說，它可以除外你墓地的白石等怪獸，讓它的效果暫時不能用。"
  },
  {
    code: "DI01-AE024", en: "Forbidden Droplet", zh: "禁忌的一滴",
    type: "spell", subtype: "quick-play", pool: "opponent", cid: "15299", qty: 1,
    detail: "把自己手牌或場上任意數量的其他卡送墓，選相同數量的對手效果怪獸，直到回合結束攻擊力減半、效果無效。對手不能用與送墓卡原本種類（怪獸／魔法／陷阱）相同的卡或效果連鎖。每回合只能發動一張。"
  },
  {
    code: "DI01-AE025", en: "Favorite Contact", zh: "摯愛接觸", aka: ["至愛接觸"],
    type: "trap", subtype: "normal", pool: "opponent", cid: "17471", qty: 1,
    detail: "通常陷阱。把手牌、場上、墓地或除外區的指定融合素材以任意順序放回牌組最下方，無視召喚條件從額外牌組特召一隻素材記載 HERO 的融合怪獸。素材包含新宇俠時，雙方都不能讓這隻怪獸回到額外牌組。每回合只能發動一張。"
  },
  {
    code: "DI01-AE026", en: "Infinite Impermanence", zh: "無限泡影",
    type: "trap", subtype: "normal", pool: "opponent", cid: "13631", qty: 1,
    detail: "指定對手場上一隻表側怪獸，效果無效到回合結束。若是覆蓋後發動且處理時仍在場上，本回合同一直行的其他魔法／陷阱效果也無效。自己場上沒有卡時可從手牌發動。例如可讓青眼精靈龍的效果失效。"
  },
  {
    code: "DI01-AE027", en: "Elemental HERO Sunrise", zh: "元素英雄 日昇俠", aka: ["日升俠"],
    type: "fusion", pool: "opponent", cid: "14910", qty: 1,
    lvl: 7, atk: 2500, def: 1200, attribute: "light", species: "Warrior",
    materials: "兩隻屬性不同的 HERO 怪獸",
    detail: "必須融合召喚。自己場上全部怪獸的攻擊力，依自己場上的屬性種類數，每種增加 200。特殊召喚時可從牌組檢索奇蹟融合。自己其他 HERO 的攻擊宣告時，可指定並破壞場上一張卡。兩個效果每回合各一次。"
  },
  {
    code: "DI01-AE028", en: "Wake Up Your Elemental HERO", zh: "喚醒你的元素英雄", rarity: "UR",
    type: "fusion", pool: "opponent", cid: "17247", qty: 1,
    lvl: 10, atk: 2500, def: 2100, attribute: "light", species: "Warrior",
    materials: "一隻元素英雄融合怪獸＋一隻以上戰士族怪獸",
    detail: "本盒唯一 UR。必須融合召喚。每用一個素材，攻擊力增加 300。一次戰鬥階段中，可以攻擊怪獸的次數等於素材中融合怪獸的數量。與怪獸戰鬥後，破壞該怪獸並給予對手等於其原本攻擊力的傷害。融合召喚的本卡被破壞時，必須從手牌或牌組特召一隻戰士族怪獸。"
  },
  {
    code: "DI01-AE029", en: "Elemental HERO Shining Neos Wingman", zh: "元素英雄 閃光新生翼人", aka: ["閃耀新宇翼人"],
    type: "fusion", pool: "opponent", cid: "17443", qty: 1,
    lvl: 8, atk: 3100, def: 2500, attribute: "light", species: "Warrior",
    materials: "元素英雄 新宇俠＋一隻「Wingman」融合怪獸",
    detail: "必須融合召喚。自己墓地每有一隻怪獸，攻擊力增加 300，且不會被卡片效果破壞。特殊召喚時，可破壞對手的卡，數量最多等於雙方場上怪獸的屬性種類數，每回合一次。戰鬥破壞怪獸時，給予對手等於其原本攻擊力的傷害。"
  },
  {
    code: "DI01-AE030", en: "Elemental HERO Flame Wingman - Infernal Rage", zh: "元素英雄 火焰翼人－火焰射擊",
    type: "fusion", pool: "opponent", cid: "18663", qty: 1,
    lvl: 8, atk: 2100, def: 1200, attribute: "wind", species: "Warrior",
    materials: "兩隻屬性不同的元素英雄怪獸",
    detail: "必須融合召喚。特殊召喚時可從牌組或墓地把一張「Favorite」卡加入手牌。以通常怪獸為素材融合召喚的本卡，可解放自己，從牌組或額外牌組無視召喚條件特召一隻不能通常召喚的 7 星以下元素英雄。各效果每回合一次。"
  },
  {
    code: "DI01-AE031", en: "Destiny HERO - Destroyer Phoenix Enforcer", zh: "命運英雄 毀滅鳳凰人", aka: ["DPE", "毀滅不死鳥魔俠"],
    type: "fusion", pool: "opponent", cid: "16524", qty: 1,
    lvl: 8, atk: 2500, def: 2100, attribute: "dark", species: "Warrior",
    materials: "一隻 6 星以上 HERO＋一隻命運英雄",
    detail: "對手場上的怪獸，依自己墓地的 HERO 卡數，每張減少 200 攻擊力。快速效果：指定自己場上一張卡與場上另一張卡破壞。被戰鬥或效果破壞時，可在下一回合的準備階段，從墓地特召一隻命運英雄（包括自己）。兩個效果每回合各一次。"
  },
  {
    code: "DI01-AE032", en: "Masked HERO Acid", zh: "假面英雄 酸素", aka: ["酸水"],
    type: "fusion", pool: "opponent", cid: "9272", qty: 1,
    lvl: 8, atk: 2600, def: 2100, attribute: "water", species: "Warrior",
    materials: "不能融合召喚，只能用假面變身特召",
    detail: "特殊召喚成功時，破壞對手場上全部魔法／陷阱；若有破壞，對手場上全部怪獸攻擊力減少 300。"
  },
  {
    code: "DI01-AE033", en: "Masked HERO Blast", zh: "假面英雄 陣風", aka: ["暴風"],
    type: "fusion", pool: "opponent", cid: "11930", qty: 1,
    lvl: 6, atk: 2200, def: 1800, attribute: "wind", species: "Warrior",
    materials: "不能融合召喚，只能用假面變身特召",
    detail: "特殊召喚成功時，可讓對手一隻表側怪獸的攻擊力變成當前的一半。每回合一次，可支付 500 LP，讓對手一張魔法／陷阱回到手牌；對手回合也能用。"
  },
  {
    code: "DI01-AE034", en: "Xtra HERO Wonder Driver", zh: "特異英雄 神杖先驅", aka: ["神奇驅動者"],
    type: "link", pool: "opponent", cid: "13543", qty: 1,
    link: 2, arrows: "上、下", atk: 1900, attribute: "light", species: "Warrior",
    materials: "兩隻 HERO 怪獸",
    detail: "HERO 召喚或特召到本卡箭頭指向的自己區域時，可把自己墓地一張「融合」類魔法或「Change」速攻魔法覆蓋到場上，每回合一次。被戰鬥破壞送墓，或被對手效果破壞送墓時，可從手牌特召一隻 HERO。"
  },
  {
    code: "DI01-AE035", en: "Xtra HERO Cross Crusader", zh: "特異英雄 交錯小子", aka: ["十字魔俠"],
    type: "link", pool: "opponent", cid: "14295", qty: 1,
    link: 2, arrows: "左下、右下", atk: 1600, attribute: "dark", species: "Warrior",
    materials: "兩隻戰士族怪獸",
    detail: "連結召喚時，可從墓地特召一隻命運英雄。可解放一隻命運英雄，從牌組檢索一隻不同名的 HERO。各效果每回合一次；發動任一效果的回合只能特召 HERO。"
  },
  {
    code: "DI01-AE036", en: "Xtra HERO Infernal Devicer", zh: "特異英雄 地獄切裂者", aka: ["地獄操控者"],
    type: "link", pool: "opponent", cid: "14936", qty: 1,
    link: 2, arrows: "左下、下", atk: 1700, attribute: "dark", species: "Fiend",
    materials: "兩隻 HERO 怪獸",
    detail: "連結召喚時，可展示額外牌組一隻 HERO 融合怪獸，從牌組把它記載的融合素材中最多兩張不同名的卡加入手牌；每回合一次，發動回合只能特召 HERO。本卡箭頭指向的惡魔族怪獸，攻擊力和守備力增加各自等級 ×100。"
  }
];
