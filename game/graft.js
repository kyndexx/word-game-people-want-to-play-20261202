const OPENINGS = [
  "CRANE", "PLANT", "STONE", "LIGHT", "WATER", "HEART", "BREAD", "TRAIN",
  "BRAIN", "SMILE", "GRAPE", "CLOUD", "FRESH", "NIGHT", "SHARP", "CLEAR",
  "ROUND", "SOUND", "FLAME", "BRICK", "PEARL", "MAPLE", "RIVER", "STORM",
];

export function scoreSplice(word, scar, streakAfter) {
  const base = word.length * 20 + scar.length * 25;
  const bonus = Math.max(0, streakAfter - 1) * 40;
  return { base, bonus, total: base + bonus };
}

export function scarOf(host, start, end) {
  if (start == null || end == null) return "";
  const a = Math.min(start, end);
  const b = Math.max(start, end);
  return host.slice(a, b + 1);
}

export function assess(host, scarStart, scarEnd, before, after, ledger, used) {
  if (scarStart == null || scarEnd == null) {
    return { state: "need-scar", message: "Click two letters to mark the scar." };
  }
  const a = Math.min(scarStart, scarEnd);
  const b = Math.max(scarStart, scarEnd);
  const scar = host.slice(a, b + 1);
  if (scar.length < 2) {
    return { state: "short-scar", scar, message: "A scar needs two or more touching letters." };
  }
  if (scar.length >= host.length) {
    return { state: "whole-word", scar, message: "Leave at least one letter of the living word behind." };
  }
  if (before.length + after.length < 1) {
    return { state: "need-seed", scar, message: "Plant at least one seed before or after the scar." };
  }
  const word = `${before}${scar}${after}`;
  if (word.length > 8) {
    return { state: "too-long", scar, word, message: "Keep the new word to eight letters." };
  }
  if (word === host || used?.has(word)) {
    return { state: "same", scar, word, message: `${word} is already on this vine. Grow a different word.` };
  }
  if (!ledger.has(word)) {
    return { state: "not-in-ledger", scar, word, message: `${word} is not in the ledger.` };
  }
  const preview = scoreSplice(word, scar, 1);
  return {
    state: "ready",
    scar,
    word,
    start: a,
    end: b,
    message: `${word} is in the ledger.`,
    preview,
  };
}

function countsOf(letters) {
  const counts = new Map();
  const text = Array.isArray(letters) ? letters.join("") : letters;
  for (const ch of text) counts.set(ch, (counts.get(ch) || 0) + 1);
  return counts;
}

function canSpell(extras, tray) {
  const have = countsOf(tray);
  for (const [letter, count] of countsOf(extras)) {
    if ((have.get(letter) || 0) < count) return false;
  }
  return true;
}

export function listSplices(host, ledger, banned) {
  const scars = [];
  for (let len = host.length - 1; len >= 2; len -= 1) {
    for (let i = 0; i <= host.length - len; i += 1) {
      scars.push({ scar: host.slice(i, i + len), start: i, end: i + len - 1 });
    }
  }
  const found = [];
  for (const word of ledger.words) {
    if (word === host || banned?.has(word) || word.length < 3 || word.length > 8) continue;
    for (const slice of scars) {
      const at = word.indexOf(slice.scar);
      if (at < 0) continue;
      const extras = `${word.slice(0, at)}${word.slice(at + slice.scar.length)}`;
      if (extras.length < 1 || extras.length > 4) continue;
      found.push({
        word,
        scar: slice.scar,
        start: slice.start,
        end: slice.end,
        extras,
        at,
      });
      break;
    }
  }
  return found;
}

function weightedPick(items, rng, weight) {
  let total = 0;
  const weights = items.map((item) => {
    const value = Math.max(1, weight(item));
    total += value;
    return value;
  });
  let roll = rng() * total;
  for (let i = 0; i < items.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) return items[i];
  }
  return items[items.length - 1];
}

function shuffle(items, rng) {
  const next = items.slice();
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

const DECOY_BAG = "EEEEEEEEAAAAAAAIIIIIIIOOOOOOONNNNNNRRRRRRTTTTTTLLLLSSSSUUUDDDDGGGBBCCMMPPFFHHWWYYKVXZJQ";

export function dealTray(host, ledger, rng, easy, banned) {
  let options = listSplices(host, ledger, banned);
  if (options.length === 0) options = listSplices(host, ledger);
  if (options.length === 0) return null;
  let pool = options.filter((option) => option.scar.length >= 3 && option.extras.length <= 3);
  if (easy) {
    const gentle = options.filter((option) => option.extras.length === 1 && option.scar.length >= 3);
    if (gentle.length > 0) pool = gentle;
  }
  if (pool.length === 0) pool = options.filter((option) => option.extras.length <= 2);
  if (pool.length === 0) pool = options;
  const primary = weightedPick(pool, rng, (option) => option.scar.length * 4 + option.word.length);
  const altPool = pool.filter((option) => option.word !== primary.word && option.extras.length <= 3);
  const chosen = [primary];
  if (altPool.length > 0 && primary.extras.length <= 3) chosen.push(weightedPick(altPool, rng, () => 1));
  let need = new Map();
  const absorb = (extras) => {
    const local = countsOf(extras);
    for (const [letter, count] of local) need.set(letter, Math.max(need.get(letter) || 0, count));
  };
  absorb(primary.extras);
  if (chosen[1]) absorb(chosen[1].extras);
  let needCount = [...need.values()].reduce((sum, count) => sum + count, 0);
  if (needCount > 6) {
    need = countsOf(primary.extras);
    needCount = primary.extras.length;
    chosen.length = 1;
  }
  if (needCount > 6) {
    const easyOption = options
      .filter((option) => option.extras.length <= 2)
      .sort((a, b) => a.extras.length - b.extras.length || b.scar.length - a.scar.length)[0];
    if (!easyOption) return null;
    need = countsOf(easyOption.extras);
    needCount = easyOption.extras.length;
    chosen.length = 0;
    chosen.push(easyOption);
  }
  const tray = [];
  for (const [letter, count] of need) {
    for (let i = 0; i < count; i += 1) tray.push(letter);
  }
  while (tray.length < 8) tray.push(DECOY_BAG[Math.floor(rng() * DECOY_BAG.length)]);
  return { tray: shuffle(tray, rng), primary: chosen[0] };
}

export function bestCoveredSplice(host, tray, ledger, banned) {
  let ready = listSplices(host, ledger, banned).filter((option) => canSpell(option.extras, tray));
  if (ready.length === 0) ready = listSplices(host, ledger).filter((option) => canSpell(option.extras, tray));
  ready.sort((a, b) => {
    const scoreA = a.word.length * 20 + a.scar.length * 25;
    const scoreB = b.word.length * 20 + b.scar.length * 25;
    return scoreB - scoreA || a.extras.length - b.extras.length;
  });
  return ready[0] || null;
}

export function pickOpening(ledger, rng) {
  const fertile = OPENINGS.filter((word) => ledger.has(word) && listSplices(word, ledger).length >= 12);
  const pool = fertile.length > 0 ? fertile : [...ledger.words].filter((word) => word.length >= 4 && word.length <= 6);
  if (pool.length === 0) return "STONE";
  return pool[Math.floor(rng() * pool.length)];
}

export function arrangeSplice(option) {
  return {
    before: option.word.slice(0, option.at),
    after: option.word.slice(option.at + option.scar.length),
  };
}
