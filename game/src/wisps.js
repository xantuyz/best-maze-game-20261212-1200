// Dark wisps patrol the corridors. They drift at random until the
// lantern comes close, then hunt. A touch steals light and time.
import { DIRS, isFloor, findPath, distanceField, tileKey } from "./maze.js";
import { WISP_LIGHT_LOSS, WISP_TIME_PENALTY } from "./config.js";

export function createWisps(world, count, taken) {
  const wisps = [];
  const dist = distanceField(world.maze, world.start, null);
  const candidates = [];
  for (const [key, d] of dist) {
    if (d < world.maze.size * 0.9 || taken.has(key)) continue;
    const parts = key.split(",");
    candidates.push({ x: Number(parts[0]), y: Number(parts[1]) });
  }
  const shuffled = world.maze.rng.shuffle(candidates);
  for (let i = 0; i < Math.min(count, shuffled.length); i++) {
    const spot = shuffled[i * 3] || shuffled[i];
    wisps.push({
      x: spot.x, y: spot.y, px: spot.x, py: spot.y,
      fromX: spot.x, fromY: spot.y, moveT: 1, timer: i * 0.23, phase: i * 1.7,
    });
  }
  return wisps;
}

export function updateWisps(world, dt, onTouch) {
  for (const wisp of world.wisps) {
    wisp.phase += dt * 3.1;
    if (wisp.moveT < 1) {
      wisp.moveT = Math.min(1, wisp.moveT + dt / 0.34);
      const t = wisp.moveT;
      wisp.px = wisp.fromX + (wisp.x - wisp.fromX) * t;
      wisp.py = wisp.fromY + (wisp.y - wisp.fromY) * t;
      continue;
    }
    wisp.timer -= dt;
    if (wisp.timer > 0) continue;
    wisp.timer = world.spec.wispEvery;
    patrolWisp(world, wisp);
  }
  checkWispTouch(world, onTouch);
}

export function patrolWisp(world, wisp) {
  const p = world.player;
  const manhattan = Math.abs(wisp.x - p.x) + Math.abs(wisp.y - p.y);
  let next = null;
  if (manhattan <= 6) {
    const path = findPath(world.maze, wisp, p, (x, y) =>
      world.doors.some((d) => !d.open && d.x === x && d.y === y));
    if (path && path.length > 0) next = path[0];
  }
  if (!next) {
    const options = DIRS
      .map((dir) => ({ x: wisp.x + dir.x, y: wisp.y + dir.y }))
      .filter((tile) => isFloor(world.maze, tile.x, tile.y) &&
        !world.doors.some((d) => !d.open && d.x === tile.x && d.y === tile.y) &&
        !(tile.x === world.exit.x && tile.y === world.exit.y));
    if (options.length > 0) next = world.maze.rng.pick(options);
  }
  if (next) {
    wisp.fromX = wisp.x;
    wisp.fromY = wisp.y;
    wisp.x = next.x;
    wisp.y = next.y;
    wisp.moveT = 0;
  }
}

export function checkWispTouch(world, onTouch) {
  if (world.invulnerable > 0 || world.finished) return;
  const p = world.player;
  for (const wisp of world.wisps) {
    if (wisp.x === p.x && wisp.y === p.y) {
      world.lantern.light = Math.max(4, world.lantern.light - WISP_LIGHT_LOSS);
      world.time += WISP_TIME_PENALTY;
      world.invulnerable = 2.2;
      banishWisp(world, wisp);
      if (onTouch) onTouch();
      return;
    }
  }
}

export function banishWisp(world, wisp) {
  const dist = distanceField(world.maze, world.player, null);
  let best = { x: wisp.x, y: wisp.y };
  let bestDist = -1;
  for (const [key, d] of dist) {
    if (d > bestDist && d < world.maze.size) {
      bestDist = d;
      const parts = key.split(",");
      best = { x: Number(parts[0]), y: Number(parts[1]) };
    }
  }
  wisp.x = best.x;
  wisp.y = best.y;
  wisp.px = best.x;
  wisp.py = best.y;
  wisp.fromX = best.x;
  wisp.fromY = best.y;
  wisp.moveT = 1;
  wisp.timer = 1.2;
}

export function nearestWispDistance(world) {
  let best = Infinity;
  for (const wisp of world.wisps) {
    const d = Math.abs(wisp.x - world.player.x) + Math.abs(wisp.y - world.player.y);
    if (d < best) best = d;
  }
  return best;
}
