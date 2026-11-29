// Popup coach: a small bubble anchored to the element the learner should use next,
// plus one-off "first time" tips that remember they were seen.
(() => {
  "use strict";

  const GAP = 12;
  const MARGIN = 8;
  const tipKey = "sdrb-dojo-tips-v1";
  const bubble = document.getElementById("coach");
  const tipBox = document.getElementById("tip");
  let current = null;
  let minimized = false;
  let tipQueue = [];
  let activeTip = null;
  let tipPending = false;
  let seen = { off: false, ids: [] };

  try {
    const saved = JSON.parse(localStorage.getItem(tipKey) ?? "null");
    if (saved && Array.isArray(saved.ids)) seen = { off: Boolean(saved.off), ids: saved.ids };
  } catch { /* Tips still work without storage. */ }

  function save() {
    try { localStorage.setItem(tipKey, JSON.stringify(seen)); } catch { /* Optional storage. */ }
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = window.SDRB_CARD_NAMES.format(text);
    return node;
  }

  function button(className, text, onClick) {
    const node = el("button", className, text);
    node.type = "button";
    node.addEventListener("click", onClick);
    return node;
  }

  function resolve(anchor) {
    const node = typeof anchor === "function" ? anchor() : anchor;
    return node && node.isConnected && node.getClientRects().length ? node : null;
  }

  // Place `box` beside `anchor` on the first side that fits inside the viewport.
  function place(box, anchor, prefer, avoid) {
    const target = resolve(anchor);
    const width = box.offsetWidth;
    const height = box.offsetHeight;
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;
    const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max));
    if (!target) {
      const table = document.getElementById("table").getBoundingClientRect();
      box.dataset.side = "none";
      box.style.left = `${clamp(table.left + (table.width - width) / 2, MARGIN, vw - width - MARGIN)}px`;
      box.style.top = `${clamp(table.top + table.height * 0.38 - height / 2, MARGIN, vh - height - MARGIN)}px`;
      return;
    }
    const rect = target.getBoundingClientRect();
    const fits = {
      top: rect.top - GAP - height >= MARGIN,
      bottom: rect.bottom + GAP + height <= vh - MARGIN,
      right: rect.right + GAP + width <= vw - MARGIN,
      left: rect.left - GAP - width >= MARGIN
    };
    const order = [...new Set([...(prefer ?? []), "top", "right", "left", "bottom"])];
    // Skip sides whose box would cover `avoid` (the main bubble when placing a tip).
    const blocked = (name) => {
      if (!avoid || avoid.hidden) return false;
      const other = avoid.getBoundingClientRect();
      const x = name === "left" ? rect.left - GAP - width : name === "right" ? rect.right + GAP : rect.left + rect.width / 2 - width / 2;
      const y = name === "top" ? rect.top - GAP - height : name === "bottom" ? rect.bottom + GAP : rect.top + rect.height / 2 - height / 2;
      return x < other.right && x + width > other.left && y < other.bottom && y + height > other.top;
    };
    let side = order.find((name) => fits[name] && !blocked(name));
    if (!side && avoid) {
      // Every side would cover the main bubble: park the tip at the bottom of the left column instead.
      const panel = document.getElementById("detail").getBoundingClientRect();
      const wide = panel.width >= width && panel.height > height;
      box.dataset.side = "none";
      box.style.left = `${Math.round(wide ? panel.left + (panel.width - width) / 2 : MARGIN)}px`;
      box.style.top = `${Math.round((wide ? panel.bottom : vh) - height - MARGIN)}px`;
      return;
    }
    side = side ?? order.find((name) => fits[name]) ?? "top";
    let left;
    let top;
    if (side === "top" || side === "bottom") {
      left = clamp(rect.left + rect.width / 2 - width / 2, MARGIN, vw - width - MARGIN);
      top = side === "top" ? rect.top - GAP - height : rect.bottom + GAP;
      box.style.setProperty("--arrow", `${clamp(rect.left + rect.width / 2 - left, 16, width - 16)}px`);
    } else {
      top = clamp(rect.top + rect.height / 2 - height / 2, MARGIN, vh - height - MARGIN);
      left = side === "left" ? rect.left - GAP - width : rect.right + GAP;
      box.style.setProperty("--arrow", `${clamp(rect.top + rect.height / 2 - top, 16, height - 16)}px`);
    }
    box.dataset.side = side;
    box.style.left = `${Math.round(clamp(left, MARGIN, vw - width - MARGIN))}px`;
    box.style.top = `${Math.round(clamp(top, MARGIN, vh - height - MARGIN))}px`;
  }

  // content: { chip, title, body, hint, more, items:[nodes], actions:[{label, onClick, primary, disabled}], anchor, prefer, wide }
  function show(content, { focus = false } = {}) {
    current = content;
    minimized = false;
    bubble.replaceChildren();
    bubble.classList.toggle("wide", Boolean(content.wide));
    const head = el("div", "coach-top");
    head.append(el("span", "coach-chip", content.chip ?? "提示"),
      button("coach-min", "–", minimize));
    head.lastElementChild.setAttribute("aria-label", "收合提示");
    head.lastElementChild.title = "收合提示（Esc）";
    const title = el("h2", "coach-title", content.title);
    title.id = "coach-title";
    title.tabIndex = -1;
    bubble.append(head, title);
    // On phones the long explanation folds away so the bubble covers less of the table.
    const compact = window.matchMedia("(max-width: 860px), (orientation: portrait) and (max-width: 1024px)").matches;
    const folded = compact && content.body && (content.hint || content.actions?.length) && !content.items?.length;
    if (content.body && !folded) bubble.append(el("p", "coach-body", content.body));
    if (content.hint) {
      const hint = el("p", "coach-hint");
      hint.append(el("span", "", "✦"), document.createTextNode(window.SDRB_CARD_NAMES.format(content.hint)));
      bubble.append(hint);
    }
    for (const node of content.items ?? []) bubble.append(node);
    const moreText = [folded ? content.body : null, content.more].filter(Boolean).join(" ");
    if (moreText) {
      const more = el("details", "coach-more");
      more.append(el("summary", "", "更多說明"), el("p", "", moreText));
      more.addEventListener("toggle", reposition);
      bubble.append(more);
    }
    const feedback = el("p", "coach-feedback");
    feedback.hidden = true;
    bubble.append(feedback);
    if (content.actions?.length) {
      const row = el("div", "coach-actions");
      for (const action of content.actions) {
        const node = button(action.primary ? "coach-primary" : "coach-secondary", action.label, action.onClick);
        node.disabled = Boolean(action.disabled);
        if (action.primary) node.append(el("span", "", " →"));
        row.append(node);
      }
      bubble.append(row);
    }
    bubble.hidden = false;
    document.body.classList.remove("coach-minimized");
    reposition();
    if (focus) title.focus({ preventScroll: true });
  }

  function reposition() {
    if (!bubble.hidden && current) place(bubble, current.anchor, current.prefer);
    if (!tipBox.hidden && activeTip) place(tipBox, activeTip.anchor, activeTip.prefer ?? ["bottom", "right", "left", "top"], bubble);
  }

  function minimize() {
    if (!current) return;
    minimized = true;
    bubble.hidden = true;
    document.body.classList.add("coach-minimized");
    document.getElementById("hint-toggle")?.focus({ preventScroll: true });
  }

  function restore() {
    if (!current) return;
    minimized = false;
    bubble.hidden = false;
    document.body.classList.remove("coach-minimized");
    reposition();
    bubble.querySelector(".coach-title")?.focus({ preventScroll: true });
  }

  function close() {
    current = null;
    minimized = false;
    bubble.hidden = true;
    document.body.classList.remove("coach-minimized");
    hideTip();
  }

  function shake(message) {
    if (!current) return;
    if (minimized) restore();
    const feedback = bubble.querySelector(".coach-feedback");
    feedback.textContent = window.SDRB_CARD_NAMES.format(message);
    feedback.hidden = false;
    bubble.classList.remove("shake");
    void bubble.offsetWidth;
    bubble.classList.add("shake");
    reposition();
  }

  function clearFeedback() {
    const feedback = bubble.querySelector(".coach-feedback");
    if (feedback) feedback.hidden = true;
  }

  function hideTip() {
    tipBox.hidden = true;
    activeTip = null;
    if (tipQueue.length && !tipPending) {
      tipPending = true;
      setTimeout(() => { tipPending = false; nextTip(); }, 250);
    }
  }

  function nextTip() {
    activeTip = tipQueue.shift() ?? null;
    if (!activeTip) return;
    if (!resolve(activeTip.anchor)) { hideTip(); return; }
    tipBox.replaceChildren(el("span", "tip-label", "小提醒"), el("p", "", activeTip.text));
    const row = el("div", "tip-actions");
    row.append(button("tip-ok", "知道了", hideTip), button("tip-off", "不再提示", () => {
      seen.off = true;
      tipQueue = [];
      save();
      hideTip();
    }));
    tipBox.append(row);
    tipBox.hidden = false;
    reposition();
  }

  // Show a one-off tip the first time `id` comes up.
  function tip(id, text, anchor, prefer) {
    if (seen.off || seen.ids.includes(id) || tipQueue.some((item) => item.id === id) || activeTip?.id === id) return;
    seen.ids.push(id);
    save();
    tipQueue.push({ id, text, anchor, prefer });
    if (!activeTip && !tipPending) {
      tipPending = true;
      setTimeout(() => { tipPending = false; nextTip(); }, 450);
    }
  }

  function resetTips() {
    seen = { off: false, ids: [] };
    save();
  }

  window.addEventListener("resize", reposition);
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || document.querySelector("dialog[open]")) return;
    if (!tipBox.hidden) hideTip();
    else if (!bubble.hidden) minimize();
  });

  window.SDRB_COACH = {
    show, reposition, minimize, restore, close, shake, clearFeedback, tip, resetTips,
    get minimized() { return minimized; },
    get tipsOff() { return seen.off; }
  };
})();
