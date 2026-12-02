import { unlockAudio, playPlant, playUproot, playSpliceChord, playBloom, playWither, playWarn, isMuted, setMuted } from "./audio.js";
import { WICK_MS, startVine, coach, clickHostLetter, moveCursor, setSide, toggleSide, typeLetter, uproot, backspace, freshTray, glimpseScar, commitSplice, tick, showTitle } from "./round.js";

const BEST_KEY = "splice-living-ledger-best";

function readBest() {
  try {
    const value = Number(localStorage.getItem(BEST_KEY));
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}

function writeBest(score) {
  try {
    localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // Private mode can refuse storage. The vine still finishes.
  }
}

function el(tag, attrs, ...kids) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value == null || value === false) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2).toLowerCase(), value);
    else node.setAttribute(key, String(value));
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    node.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return node;
}

function leafMark(on) {
  return el("span", { class: on ? "leaf on" : "leaf off", "aria-hidden": "true" });
}

function tile(letter, className, attrs, onClick) {
  const tag = onClick ? "button" : "span";
  return el(tag, {
    type: onClick ? "button" : null,
    class: `tile ${className || ""}`,
    text: letter,
    onclick: onClick,
    ...attrs,
  });
}

function chainLine(chain) {
  const shown = chain.length > 6 ? ["…", ...chain.slice(-5)] : chain;
  return shown.join("  →  ");
}

function fitStage(stage) {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
}

function renderTitle(game) {
  const exampleHost = ["C", "R", "A", "N", "E"];
  return el("section", { class: "screen title-screen" },
    el("p", { class: "kicker", text: "The living ledger" }),
    el("h1", { class: "title", text: "Splice" }),
    el("p", { class: "deck", text: "Keep a scar of the living word. Grow every other letter from seed." }),
    el("div", { class: "cards" },
      el("article", { class: "card" },
        el("h2", { text: "Scar" }),
        el("p", { text: "Click two letters. That run must survive, in the same order, inside the next word. Leave at least one letter behind." })),
      el("article", { class: "card" },
        el("h2", { text: "Seeds" }),
        el("p", { text: "Plant tray seeds before the scar, after it, or both. The joined letters must be a ledger word that is not already on the vine." })),
      el("article", { class: "card" },
        el("h2", { text: "Bloom" }),
        el("p", { text: "Five splices bloom the vine. Longer words and longer scars score more. The wick relights when you splice. If it dies, you lose a leaf." }))),
    el("div", { class: "example" },
      el("div", { class: "example-copy" },
        el("h2", { text: "How a splice looks" }),
        el("p", { text: "CRANE abandons C and R, keeps the scar ANE, plants B, and becomes BANE." })),
      el("div", { class: "example-board" },
        el("div", { class: "row" },
          exampleHost.map((letter, index) => tile(letter, index < 2 ? "abandoned" : "scar"))),
        el("div", { class: "row result-row" },
          tile("B", "seed"),
          el("span", { class: "plus", text: "+" }),
          tile("A", "scar"),
          tile("N", "scar"),
          tile("E", "scar"),
          el("span", { class: "plus", text: "=" }),
          el("strong", { class: "result-word", text: "BANE" })))),
    el("div", { class: "controls" },
      el("p", { text: "Mouse: click the scar’s first and last letter, choose Before or After, then click seeds. Click a planted seed to return it." }),
      el("p", { text: "Keyboard: arrows move. Shift+arrows mark the scar. Type to plant. Tab switches side. Backspace uproots. Enter splices." }),
      el("p", { text: "New tray deals seeds. New vine starts over. Plant again after the bloom or the wither." })),
    el("div", { class: "action-row" },
      el("button", { type: "button", id: "begin-btn", class: "btn primary", text: "Begin the vine", onclick: () => begin(game) }),
      el("p", { class: "ledger-count", text: `${game.ledger.size.toLocaleString("en-US")} common words in the ledger. Best vine ${readBest().toLocaleString("en-US")}.` })));
}

function letterClass(game, index) {
  const classes = [];
  if (game.scar && index >= game.scar.start && index <= game.scar.end && game.scar.start !== game.scar.end) classes.push("scar");
  else if (game.scar && game.scar.start === game.scar.end && index === game.scar.start) classes.push("pending");
  else if (game.scar && game.scar.start !== game.scar.end) classes.push("abandoned");
  if (game.keyboard && index === game.cursor) classes.push("cursor");
  return classes.join(" ");
}

function renderPlay(game) {
  const live = coach(game);
  const ready = live.view.state === "ready";
  const secs = Math.max(0, Math.ceil(game.wickMs / 1000));
  const wickPct = Math.max(0, Math.min(100, (game.wickMs / WICK_MS) * 100));
  const wickClass = wickPct < 28 ? "danger" : wickPct < 55 ? "warn" : "ok";
  return el("section", { class: "screen play-screen" },
    el("header", { class: "hud" },
      el("div", { class: "brand-lock" },
        el("span", { class: "brand", text: "Splice" }),
        el("span", { class: "hud-note", text: `${game.splices} / 5 splices` })),
      el("div", { class: "leaves", "aria-label": `${game.leaves} leaves left` },
        [0, 1, 2].map((i) => leafMark(i < game.leaves))),
      el("div", { class: "score-block" },
        el("span", { class: "score-label", text: "Score" }),
        el("strong", { id: "score", class: "score", text: String(game.score) })),
      el("div", { class: "wick", id: "wick" },
        el("div", { class: "wick-top" },
          el("span", { text: "Wick" }),
          el("span", { id: "wick-secs", text: `${secs}s` })),
        el("div", { class: "wick-track" },
          el("div", { id: "wick-fill", class: `wick-fill ${wickClass}`, style: `width:${wickPct}%` })))),
    el("p", { class: "chain", text: chainLine(game.chain) }),
    el("p", { id: "last-event", class: `banner ${game.lastEvent ? "show" : ""}`, text: game.lastEvent || "The living word is waiting." }),
    el("div", { class: "board" },
      el("div", { class: "board-label" },
        el("span", { text: "Living word" }),
        el("span", { class: "hint", text: "Copper stays. Faded letters are abandoned." })),
      el("div", { class: "row living", id: "living" },
        game.host.split("").map((letter, index) => tile(letter, letterClass(game, index), { "data-host-index": index }, () => {
          clickHostLetter(game, index);
          draw();
        })))),
    el("div", { class: "equation" },
      el("div", { class: "side-toggle" },
        sideButton(game, "before", "Before"),
        sideButton(game, "after", "After")),
      el("div", { class: "row equation-row" },
        plantedTiles(game, "before"),
        game.scar && game.scar.start !== game.scar.end
          ? live.view.scar.split("").map((letter) => tile(letter, "scar"))
          : el("span", { class: "scar-wait wide", text: "Mark a scar above" }),
        plantedTiles(game, "after"),
        el("span", { class: "plus", text: "=" }),
        el("strong", { id: "preview-word", class: live.kind, text: live.view.word || "—" }))),
    el("p", { id: "coach", class: `coach ${live.kind}`, text: live.text }),
    el("div", { class: "tray-wrap" },
      el("span", { class: "bed-label", text: "Seed tray" }),
      el("div", { class: "row tray", id: "tray" },
        game.tray.map((letter, index) => tile(letter, "seed", { "data-seed-index": index }, () => {
          const ch = game.tray[index];
          if (!ch) return;
          if (typeLetter(game, ch)) playPlant();
          draw();
        })))),
    el("div", { class: "action-row play-actions" },
      el("button", {
        type: "button",
        id: "splice-btn",
        class: ready ? "btn primary" : "btn primary disabled",
        text: ready ? `Splice ${live.view.word}` : "Splice",
        disabled: ready ? null : true,
        onclick: () => spliceNow(game),
      }),
      el("button", { type: "button", id: "glimpse-btn", class: "btn", text: game.glimpseUsed ? "Glimpse used" : "Glimpse", disabled: game.glimpseUsed ? true : null, onclick: () => { glimpseScar(game); draw(); } }),
      el("button", { type: "button", id: "new-tray-btn", class: "btn", text: "New tray", onclick: () => { freshTray(game); draw(); } }),
      el("button", { type: "button", id: "new-vine-btn", class: "btn ghost", text: "New vine", onclick: () => begin(game) }),
      el("button", { type: "button", id: "mute-btn", class: "btn ghost", text: isMuted() ? "Sound off" : "Sound on", onclick: () => { setMuted(!isMuted()); draw(); } })));
}

function sideButton(game, side, label) {
  const active = game.side === side;
  return el("button", {
    type: "button",
    class: active ? "btn side-btn active" : "btn side-btn",
    "data-side": side,
    text: active ? `${label} · planting here` : label,
    onclick: () => { setSide(game, side); draw(); },
  });
}

function plantedTiles(game, side) {
  const text = side === "after" ? game.after : game.before;
  return text.split("").map((letter, index) => tile(letter, "seed planted", {
    "data-uproot-side": side,
    "data-uproot-index": index,
  }, () => {
    uproot(game, side, index);
    playUproot();
    draw();
  }));
}

function renderEnd(game, bloom) {
  const best = Math.max(readBest(), game.score);
  return el("section", { class: bloom ? "screen end-screen bloom" : "screen end-screen wither" },
    el("p", { class: "kicker", text: bloom ? "Five scars held" : "The wick went dark" }),
    el("h1", { class: "title end-title", text: bloom ? "The vine bloomed" : "The vine withered" }),
    el("p", { class: "end-score", text: game.score.toLocaleString("en-US") }),
    el("p", { class: "end-caption", text: bloom ? "Score" : game.lastEvent || "Three leaves fell." }),
    el("p", { class: "end-chain", text: game.chain.join("  →  ") }),
    el("ul", { class: "end-stats" },
      el("li", { text: `${game.splices} splices` }),
      el("li", { text: `${game.leaves} leaves left` }),
      el("li", { text: `Best ${best.toLocaleString("en-US")}` })),
    el("div", { class: "action-row" },
      el("button", { type: "button", id: "again-btn", class: "btn primary", text: "Plant again", onclick: () => begin(game) }),
      el("button", { type: "button", id: "how-btn", class: "btn", text: "How to play", onclick: () => { showTitle(game); draw(); } })));
}

let stageNode = null;
let gameRef = null;
let drawnRev = -1;

function draw() {
  if (!stageNode || !gameRef) return;
  const game = gameRef;
  if (game.screen === "bloom" || game.screen === "wither") {
    const best = readBest();
    if (game.score > best) writeBest(game.score);
  }
  let screen;
  if (game.screen === "title") screen = renderTitle(game);
  else if (game.screen === "bloom") screen = renderEnd(game, true);
  else if (game.screen === "wither") screen = renderEnd(game, false);
  else screen = renderPlay(game);
  stageNode.replaceChildren(screen);
  drawnRev = game.rev;
}

function updateWick() {
  const game = gameRef;
  if (!game || game.screen !== "play" || game.rev !== drawnRev) return;
  const fill = document.getElementById("wick-fill");
  const secs = document.getElementById("wick-secs");
  if (!fill || !secs) return;
  const wickPct = Math.max(0, Math.min(100, (game.wickMs / WICK_MS) * 100));
  fill.style.width = `${wickPct}%`;
  fill.className = `wick-fill ${wickPct < 28 ? "danger" : wickPct < 55 ? "warn" : "ok"}`;
  secs.textContent = `${Math.max(0, Math.ceil(game.wickMs / 1000))}s`;
}

function begin(game) {
  unlockAudio();
  startVine(game);
  draw();
}

function spliceNow(game) {
  unlockAudio();
  const before = game.screen;
  const ok = commitSplice(game);
  if (!ok) {
    playWarn();
    draw();
    return;
  }
  if (game.screen === "bloom") playBloom();
  else playSpliceChord();
  if (before === "play" && game.screen === "wither") playWither();
  draw();
}

function onKey(event) {
  const game = gameRef;
  if (!game || game.screen !== "play") {
    if (event.key === "Enter" && game && (game.screen === "title" || game.screen === "bloom" || game.screen === "wither")) {
      event.preventDefault();
      begin(game);
    }
    return;
  }
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    moveCursor(game, event.key === "ArrowLeft" ? -1 : 1, event.shiftKey);
    draw();
    return;
  }
  if (event.key === "Tab") {
    event.preventDefault();
    toggleSide(game);
    draw();
    return;
  }
  if (event.key === "Backspace") {
    event.preventDefault();
    backspace(game);
    playUproot();
    draw();
    return;
  }
  if (event.key === "Enter") {
    event.preventDefault();
    spliceNow(game);
    return;
  }
  if (/^[a-zA-Z]$/.test(event.key) && !event.metaKey && !event.ctrlKey && !event.altKey) {
    event.preventDefault();
    if (typeLetter(game, event.key)) playPlant();
    draw();
  }
}

export function playSplice(stage, game) {
  stageNode = stage;
  gameRef = game;
  fitStage(stage);
  window.addEventListener("resize", () => fitStage(stage));
  window.addEventListener("keydown", onKey);
  draw();
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(250, now - last);
    last = now;
    if (!document.hidden) {
      const burned = tick(game, dt);
      if (burned) {
        if (game.screen === "wither") playWither();
        else playWarn();
        draw();
      } else {
        updateWick();
      }
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
