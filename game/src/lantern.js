// The lantern: light as a draining resource, its radius, and the
// fog of war. Explored tiles stay dimly visible forever; only the
// lantern's pool is fully bright.
import { LIGHT_DRAIN_PER_SECOND } from "./config.js";
import { tileKey } from "./maze.js";

export function createLantern() {
  return { light: 100, flicker: 0 };
}

export function lightRadius(lantern) {
  return 1.7 + (Math.max(0, lantern.light) / 100) * 2.6;
}

export function drainLantern(lantern, dt, levelIndex) {
  lantern.light -= LIGHT_DRAIN_PER_SECOND * (1 + levelIndex * 0.12) * dt;
  lantern.flicker += dt * 9;
  if (lantern.light < 0) lantern.light = 0;
  return lantern.light <= 0;
}

export function feedLantern(lantern, amount) {
  lantern.light = Math.min(100, lantern.light + amount);
}

export function revealAround(world, cx, cy) {
  const radius = lightRadius(world.lantern) + 0.35;
  const reach = Math.ceil(radius);
  for (let y = cy - reach; y <= cy + reach; y++) {
    for (let x = cx - reach; x <= cx + reach; x++) {
      if (x < 0 || y < 0 || x >= world.maze.size || y >= world.maze.size) continue;
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= radius * radius) world.explored.add(tileKey(x, y));
    }
  }
}

export function revealQuadrant(world, cx, cy) {
  const half = Math.floor(world.maze.size / 2);
  const x0 = cx < half ? 0 : half;
  const y0 = cy < half ? 0 : half;
  for (let y = y0; y < Math.min(world.maze.size, y0 + half + 1); y++) {
    for (let x = x0; x < Math.min(world.maze.size, x0 + half + 1); x++) {
      world.explored.add(tileKey(x, y));
    }
  }
}

export function exploredFraction(world) {
  const total = world.maze.size * world.maze.size;
  return Math.min(1, world.explored.size / total);
}
