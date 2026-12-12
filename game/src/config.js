// Lantern Labyrinth — tuning constants and palette for every level.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TOP_BAR_H = 66;
export const MAZE_BOX = { x: 18, y: 84, w: 876, h: 618 };
export const PANEL_X = 912;
export const PANEL_W = 350;
export const MOVE_SECONDS = 0.20;
export const LIGHT_DRAIN_PER_SECOND = 0.62;
export const EMBER_LIGHT = 26;
export const WISP_LIGHT_LOSS = 24;
export const WISP_TIME_PENALTY = 5;

export const LEVELS = [
  { size: 15, doors: 0, wisps: 1, embers: 5, braid: 0.10, wispEvery: 0.62 },
  { size: 19, doors: 1, wisps: 2, embers: 6, braid: 0.07, wispEvery: 0.56 },
  { size: 23, doors: 1, wisps: 3, embers: 7, braid: 0.06, wispEvery: 0.50 },
  { size: 27, doors: 2, wisps: 4, embers: 8, braid: 0.05, wispEvery: 0.45 },
  { size: 31, doors: 2, wisps: 5, embers: 9, braid: 0.04, wispEvery: 0.40 },
];

export const PALETTE = {
  night: "#0d1026",
  panel: "#171c3d",
  panelEdge: "#39457c",
  wallSeen: "#46548f",
  wallTop: "#6473b3",
  floorSeen: "#2b3464",
  wallDim: "#2e3970",
  floorDim: "#222b57",
  wallHidden: "#1b2247",
  floorHidden: "#141a3a",
  amber: "#ffb347",
  amberDeep: "#ff8c1a",
  teal: "#2ee6c8",
  tealDeep: "#0e8f7d",
  ember: "#ff7a29",
  wisp: "#9b6bff",
  gold: "#ffd84d",
  ink: "#f4f1e4",
  muted: "#aab4e0",
  danger: "#ff5d73",
};

const LEVEL_SEEDS = [20261212, 21099044, 20261212 + 2 * 7919, 20261212 + 3 * 7919, 20261212 + 4 * 7919];

export function levelSeed(levelIndex) {
  return LEVEL_SEEDS[levelIndex] || 20261212 + levelIndex * 7919;
}

export function formatTime(seconds) {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const rest = safe - minutes * 60;
  const whole = Math.floor(rest);
  const tenth = Math.floor((rest - whole) * 10);
  return String(minutes).padStart(2, "0") + ":" + String(whole).padStart(2, "0") + "." + tenth;
}

export function rankForRun(seconds, steps, embers, parSteps) {
  const efficiency = parSteps > 0 ? parSteps / Math.max(1, steps) : 0;
  const score = efficiency * 100 + embers * 4 - seconds * 0.35;
  if (score >= 82) return "S";
  if (score >= 62) return "A";
  if (score >= 42) return "B";
  return "C";
}
