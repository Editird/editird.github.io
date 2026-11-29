// English card names on screen. Keep the original names for lookup and game data.
(() => {
  "use strict";

  const references = {
    "SDRB-AE001": ["白龍"],
    "SDRB-AE005": ["少女"],
    "SDRB-AE006": ["護人"],
    "SDRB-AE007": ["賢士"],
    "SDRB-AE008": ["祭司"],
    "SDRB-AE010": ["守護者"],
    "SDRB-AE011": ["傳說白石"],
    "SDRB-AE012": ["太古白石"],
    "SDRB-AE013": ["海馬人"],
    "SDRB-AE014": ["獨裁者"],
    "SDRB-AE015": ["堅甲龍"],
    "SDRB-AE016": ["努特龍"],
    "SDRB-AE017": ["妖醒龍"],
    "SDRB-AE018": ["混源龍"],
    "SDRB-AE021": ["龍的靈廟", "龍之靈廟", "靈廟"],
    "SDRB-AE022": ["銀龍的轟鳴", "轟咆"],
    "SDRB-AE023": ["爆裂疾風彈", "疾風彈"],
    "SDRB-AE024": ["威光"],
    "SDRB-AE025": ["幻出"],
    "SDRB-AE026": ["靈堂"],
    "SDRB-AE028": ["覺醒旋律"],
    "SDRB-AE030": ["龍谷"],
    "SDRB-AE033": ["調和寶牌"],
    "SDRB-AE035": ["敵控"],
    "SDRB-AE040": ["看破"],
    "SDRB-AE041": ["蒼眼龍", "銀龍"],
    "SDRB-AE042": ["精靈龍"],
    "SDRB-AEP01": ["亞白龍"],
    "SDRB-AEP04": ["噴射龍"],
    "DI01-AE003": ["影霧女郎"],
    "DI01-AE004": ["誠實新生人"],
    "DI01-AE006": ["液態人"],
    "DI01-AE007": ["魔性人"],
    "DI01-AE009": ["否定人"],
    "DI01-AE010": ["增量人"],
    "DI01-AE011": ["獨善人"],
    "DI01-AE012": ["仿生人"],
    "DI01-AE015": ["融合術"],
    "DI01-AE020": ["命運融合"],
    "DI01-AE027": ["日昇俠"],
    "DI01-AE029": ["閃光新生翼人"],
    "DI01-AE030": ["火焰翼人－火焰射擊"],
    "DI01-AE031": ["毀滅鳳凰人"],
    "DI01-AE032": ["酸素"],
    "DI01-AE033": ["陣風"]
  };

  const searchable = (card) => [card.en, card.zh, card.code, ...(card.aka ?? []), ...(references[card.code] ?? [])];

  const translations = new Map();
  for (const card of [...window.SDRB_CARDS, ...(window.DI01_CARDS ?? [])]) {
    for (const name of searchable(card)) {
      // A bare 融合 can mean the summon method as well as the card.
      if (!["融合", "暴風"].includes(name) && /\p{Script=Han}/u.test(name)) translations.set(name, card.en);
    }
  }
  translations.set("青眼究極龍", "Blue-Eyes Ultimate Dragon");
  translations.set("「融合」", "「Polymerization」");
  translations.set("《融合》", "《Polymerization》");

  const escape = (name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp([...translations.keys()].sort((a, b) => b.length - a.length).map(escape).join("|"), "gu");
  const hanOrDigit = /[\p{Script=Han}\d]/u;

  function format(text) {
    if (typeof text !== "string") return text;
    return text.replace(pattern, (name, index) => {
      if (name === "「融合」" && text.charAt(index + name.length) === "類") return name;
      const english = translations.get(name);
      if (!/^[A-Za-z]/.test(english)) return english;
      const before = hanOrDigit.test(text.charAt(index - 1)) ? " " : "";
      const after = hanOrDigit.test(text.charAt(index + name.length)) ? " " : "";
      return `${before}${english}${after}`;
    });
  }

  window.SDRB_CARD_NAMES = { format, searchable };
})();
