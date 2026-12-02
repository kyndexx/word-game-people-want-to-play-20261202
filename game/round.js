import { assess, bestCoveredSplice, dealTray, pickOpening, scoreSplice } from "./graft.js";

export const WICK_MS = 75000;
export const BLOOM_AT = 5;

export function createGame(ledger, rng = Math.random) {
  return {
    ledger,
    rng,
    screen: "title",
    rev: 1,
    host: "",
    scar: null,
    before: "",
    after: "",
    side: "before",
    tray: [],
    cursor: 0,
    anchor: 0,
    leaves: 3,
    splices: 0,
    score: 0,
    streak: 0,
    chain: [],
    lastEvent: "",
    wickMs: WICK_MS,
    glimpseUsed: false,
    glimpse: null,
    easyDeal: true,
  };
}

function blankPlanting(game) {
  game.scar = null;
  game.before = "";
  game.after = "";
  game.side = "before";
  game.glimpse = null;
}

function adopt(game, host, easy) {
  game.host = host;
  game.cursor = 0;
  game.anchor = 0;
  blankPlanting(game);
  const dealt = dealTray(host, game.ledger, game.rng, easy, new Set(game.chain));
  if (!dealt) return false;
  game.tray = dealt.tray;
  game.glimpseUsed = false;
  game.easyDeal = false;
  return true;
}

export function startVine(game) {
  game.screen = "play";
  game.leaves = 3;
  game.splices = 0;
  game.score = 0;
  game.streak = 0;
  game.lastEvent = "";
  game.wickMs = WICK_MS;
  game.chain = [];
  let host = pickOpening(game.ledger, game.rng);
  if (!adopt(game, host, true)) {
    host = "STONE";
    adopt(game, host, false);
  }
  game.chain = [game.host];
  game.rev += 1;
}

export function coach(game) {
  const used = new Set(game.chain);
  const view = assess(game.host, game.scar?.start, game.scar?.end, game.before, game.after, game.ledger, used);
  if (view.state === "ready") {
    const points = scoreSplice(view.word, view.scar, game.streak + 1);
    return {
      kind: "good",
      text: `${view.word} is in the ledger. Enter splices it for +${points.total}.`,
      view,
      points,
    };
  }
  const kind = view.state === "not-in-ledger" || view.state === "same" || view.state === "too-long" ? "bad" : "info";
  return { kind, text: view.message, view, points: null };
}

export function clickHostLetter(game, index) {
  game.keyboard = false;
  game.cursor = index;
  if (!game.scar || game.scar.start !== game.scar.end) {
    game.anchor = index;
    game.scar = { start: index, end: index };
  } else {
    const a = Math.min(game.anchor, index);
    const b = Math.max(game.anchor, index);
    game.scar = { start: a, end: b };
  }
  game.rev += 1;
}

export function moveCursor(game, dir, shift) {
  if (!game.host) return;
  game.keyboard = true;
  const next = Math.max(0, Math.min(game.host.length - 1, game.cursor + dir));
  game.cursor = next;
  if (shift) {
    const a = Math.min(game.anchor, next);
    const b = Math.max(game.anchor, next);
    game.scar = { start: a, end: b };
  } else {
    game.anchor = next;
    game.scar = null;
  }
  game.rev += 1;
}

export function setSide(game, side) {
  game.side = side === "after" ? "after" : "before";
  game.rev += 1;
}

export function toggleSide(game) {
  game.side = game.side === "before" ? "after" : "before";
  game.rev += 1;
}

export function typeLetter(game, letter) {
  const ch = letter.toUpperCase();
  if (!/^[A-Z]$/.test(ch)) return false;
  const index = game.tray.indexOf(ch);
  if (index < 0) {
    game.lastEvent = `No spare ${ch} is in the tray.`;
    game.rev += 1;
    return false;
  }
  game.tray.splice(index, 1);
  if (game.side === "before") game.before += ch;
  else game.after += ch;
  game.rev += 1;
  return true;
}

export function uproot(game, side, index) {
  const text = side === "after" ? game.after : game.before;
  const ch = text[index];
  if (!ch) return;
  const next = `${text.slice(0, index)}${text.slice(index + 1)}`;
  if (side === "after") game.after = next;
  else game.before = next;
  game.tray.push(ch);
  game.rev += 1;
}

export function backspace(game) {
  const side = game.side;
  const text = side === "after" ? game.after : game.before;
  if (text.length === 0) {
    const other = side === "after" ? "before" : "after";
    const otherText = other === "after" ? game.after : game.before;
    if (otherText.length === 0) return;
    game.side = other;
    uproot(game, other, otherText.length - 1);
    return;
  }
  uproot(game, side, text.length - 1);
}

export function freshTray(game) {
  const dealt = dealTray(game.host, game.ledger, game.rng, false, new Set(game.chain));
  if (!dealt) {
    game.lastEvent = `${game.host} has no scar left that these seeds can grow.`;
    game.rev += 1;
    return;
  }
  blankPlanting(game);
  game.tray = dealt.tray;
  game.glimpseUsed = false;
  game.lastEvent = `New seeds for ${game.host}. Mark a scar again.`;
  game.rev += 1;
}

export function glimpseScar(game) {
  if (game.glimpseUsed) {
    game.lastEvent = "Glimpse was already used on this tray. Deal a new one to look again.";
    game.rev += 1;
    return;
  }
  const best = bestCoveredSplice(game.host, game.tray, game.ledger, new Set(game.chain));
  game.glimpseUsed = true;
  if (!best) {
    game.lastEvent = "No scar in this tray can grow. Deal a new tray.";
    game.rev += 1;
    return;
  }
  game.glimpse = best;
  game.anchor = best.start;
  game.scar = { start: best.start, end: best.end };
  game.cursor = best.end;
  const noun = best.extras.length === 1 ? "seed" : "seeds";
  game.lastEvent = `Glimpse: keep ${best.scar}. It can grow with ${best.extras.length} ${noun}.`;
  game.rev += 1;
}

export function commitSplice(game) {
  const current = coach(game);
  if (current.view.state !== "ready") {
    game.lastEvent = current.text;
    game.rev += 1;
    return false;
  }
  const { word, scar } = current.view;
  const points = current.points;
  game.streak += 1;
  game.score += points.total;
  game.splices += 1;
  game.chain = [...game.chain, word];
  game.wickMs = WICK_MS;
  game.lastEvent = `${word} spliced. Scar ${scar} held. +${points.total}.`;
  if (game.splices >= BLOOM_AT) {
    game.screen = "bloom";
    blankPlanting(game);
    game.rev += 1;
    return true;
  }
  const grew = adopt(game, word, false);
  if (!grew) {
    const rescue = pickOpening(game.ledger, game.rng);
    adopt(game, rescue, true);
    game.chain = [...game.chain, game.host];
    game.lastEvent = `${word} spliced, and a new shoot unfurls: ${game.host}. +${points.total}.`;
  }
  game.rev += 1;
  return true;
}

export function tick(game, dt) {
  if (game.screen !== "play") return false;
  game.wickMs -= dt;
  if (game.wickMs > 0) return false;
  game.wickMs = 0;
  game.leaves -= 1;
  game.streak = 0;
  const returned = `${game.before}${game.after}`.split("");
  game.tray = game.tray.concat(returned);
  blankPlanting(game);
  if (game.leaves <= 0) {
    game.screen = "wither";
    game.lastEvent = "The wick burned out three times.";
  } else {
    game.wickMs = WICK_MS;
    const noun = game.leaves === 1 ? "leaf" : "leaves";
    game.lastEvent = `The wick died. ${game.leaves} ${noun} left. The vine is relit.`;
  }
  game.rev += 1;
  return true;
}

export function showTitle(game) {
  game.screen = "title";
  game.rev += 1;
}
