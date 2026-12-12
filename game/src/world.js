// World state for one level: the keeper, embers, keys, locked doors,
// the exit portal, timer and step counter — and the rules that move
// the keeper through the maze and collect what he finds.
import { LEVELS, MOVE_SECONDS, EMBER_LIGHT, levelSeed } from "./config.js";
import { generateMaze, findPath, distanceField, farthestTile, deadEnds, tileKey, isFloor } from "./maze.js";
import { createLantern, revealAround, revealQuadrant, feedLantern } from "./lantern.js";
import { createWisps } from "./wisps.js";

export function createWorld(levelIndex) {
  const spec = LEVELS[levelIndex];
  const maze = generateMaze(spec.size, levelSeed(levelIndex), spec.braid);
  const start = { x: 1, y: 1 };
  const exitInfo = farthestTile(maze, start);
  const exit = exitInfo.tile;
  const solution = findPath(maze, start, exit, null) || [];
  const taken = new Set([tileKey(start.x, start.y), tileKey(exit.x, exit.y)]);

  const doors = placeDoors(maze, solution, spec.doors, taken);
  const doorBlocked = (x, y) => doors.some((d) => !d.open && d.x === x && d.y === y);
  const keys = placeKeys(maze, start, doors, taken);
  const embers = placeEmbers(maze, start, doors, spec.embers, taken);
  const compass = levelIndex >= 1 ? placeTreasure(maze, start, doorBlocked, taken, 0.35) : null;
  const mapShard = levelIndex >= 1 ? placeTreasure(maze, start, doorBlocked, taken, 0.6) : null;

  const world = {
    levelIndex,
    spec,
    maze,
    start,
    exit,
    parSteps: solution.length,
    doors,
    keys,
    embers,
    compass,
    mapShard,
    hasCompass: false,
    lantern: createLantern(),
    explored: new Set(),
    player: {
      x: start.x, y: start.y, px: start.x, py: start.y,
      fromX: start.x, fromY: start.y, moveT: 1, facing: 1, keysHeld: 0,
    },
    path: [],
    heldDir: null,
    steps: 0,
    time: 0,
    embersFound: 0,
    invulnerable: 0,
    message: "",
    messageT: 0,
    finished: false,
    darkOuts: 0,
    wisps: [],
  };
  world.wisps = createWisps(world, spec.wisps, taken);
  revealAround(world, start.x, start.y);
  return world;
}

function placeDoors(maze, solution, count, taken) {
  const doors = [];
  if (count === 0 || solution.length < 12) return doors;
  const start = { x: 1, y: 1 };
  const exit = solution[solution.length - 1];
  // Prefer chokepoints: tiles whose removal disconnects the exit, so
  // the locked door truly bars the way until the key is found.
  const chokepoints = solution.filter((tile, index) => {
    if (index < 6 || index > solution.length - 5) return false;
    return findPath(maze, start, exit, (x, y) => x === tile.x && y === tile.y) === null;
  });
  const fractions = count === 1 ? [0.58] : [0.42, 0.74];
  for (const fraction of fractions) {
    const wanted = solution.length * fraction;
    let best = null;
    let bestScore = Infinity;
    for (const tile of chokepoints) {
      if (taken.has(tileKey(tile.x, tile.y))) continue;
      if (doors.some((d) => Math.abs(d.x - tile.x) + Math.abs(d.y - tile.y) < 6)) continue;
      const score = Math.abs(solution.indexOf(tile) - wanted);
      if (score < bestScore) { bestScore = score; best = tile; }
    }
    if (!best) {
      let index = Math.floor(wanted);
      while (index < solution.length - 3 && taken.has(tileKey(solution[index].x, solution[index].y))) index++;
      best = solution[Math.min(index, solution.length - 4)];
    }
    if (best && !taken.has(tileKey(best.x, best.y))) {
      doors.push({ x: best.x, y: best.y, open: false });
      taken.add(tileKey(best.x, best.y));
    }
  }
  return doors;
}

// A key must be reachable without opening its door, and sit in a
// side branch near the door so finding it reroutes the run.
function placeKeys(maze, start, doors, taken) {
  const keys = [];
  const ends = deadEnds(maze);
  for (const door of doors) {
    const blocked = (x, y) => doors.some((d) => d.x === x && d.y === y);
    const reach = distanceField(maze, start, blocked);
    let best = null;
    let bestScore = Infinity;
    for (const tile of ends.concat([{ x: door.x, y: door.y }])) {
      const key = tileKey(tile.x, tile.y);
      if (taken.has(key) || !reach.has(key)) continue;
      const nearDoor = Math.abs(tile.x - door.x) + Math.abs(tile.y - door.y);
      if (nearDoor < 3) continue;
      const score = nearDoor + Math.max(0, 14 - reach.get(key)) * 0.6;
      if (score < bestScore) { bestScore = score; best = tile; }
    }
    if (!best) {
      for (const [key, d] of reach) {
        if (taken.has(key) || d < 6) continue;
        const parts = key.split(",");
        const tile = { x: Number(parts[0]), y: Number(parts[1]) };
        const nearDoor = Math.abs(tile.x - door.x) + Math.abs(tile.y - door.y);
        if (nearDoor >= 3 && nearDoor < bestScore) { bestScore = nearDoor; best = tile; }
      }
    }
    if (best) {
      keys.push({ x: best.x, y: best.y, taken: false });
      taken.add(tileKey(best.x, best.y));
    }
  }
  return keys;
}

function placeEmbers(maze, start, doors, count, taken) {
  const embers = [];
  const ends = maze.rng.shuffle(deadEnds(maze));
  const dist = distanceField(maze, start, null);
  // One ember glows near each locked door, so the door scene always
  // shows why detouring is worth it.
  for (const door of doors) {
    let best = null;
    let bestDist = Infinity;
    for (const [key] of dist) {
      if (taken.has(key)) continue;
      const parts = key.split(",");
      const tile = { x: Number(parts[0]), y: Number(parts[1]) };
      const near = Math.abs(tile.x - door.x) + Math.abs(tile.y - door.y);
      if (near >= 2 && near < bestDist) { bestDist = near; best = tile; }
    }
    if (best) {
      embers.push({ x: best.x, y: best.y, taken: false });
      taken.add(tileKey(best.x, best.y));
    }
  }
  for (const tile of ends) {
    if (embers.length >= count) break;
    const key = tileKey(tile.x, tile.y);
    if (taken.has(key) || (dist.get(key) || 0) < 5) continue;
    embers.push({ x: tile.x, y: tile.y, taken: false });
    taken.add(key);
  }
  let guard = 0;
  while (embers.length < count && guard++ < 400) {
    const x = maze.rng.int(1, maze.size - 2);
    const y = maze.rng.int(1, maze.size - 2);
    const key = tileKey(x, y);
    if (!isFloor(maze, x, y) || taken.has(key) || (dist.get(key) || 0) < 6) continue;
    embers.push({ x, y, taken: false });
    taken.add(key);
  }
  return embers;
}

function placeTreasure(maze, start, blocked, taken, depthFraction) {
  const reach = distanceField(maze, start, blocked);
  let far = 0;
  for (const d of reach.values()) far = Math.max(far, d);
  const target = far * depthFraction;
  let best = null;
  let bestScore = Infinity;
  const candidates = deadEnds(maze).concat(
    [...reach.keys()].map((key) => {
      const parts = key.split(",");
      return { x: Number(parts[0]), y: Number(parts[1]) };
    }));
  for (const tile of candidates) {
    const key = tileKey(tile.x, tile.y);
    if (taken.has(key) || !reach.has(key) || reach.get(key) < 3) continue;
    const score = Math.abs(reach.get(key) - target);
    if (score < bestScore) { bestScore = score; best = tile; }
  }
  if (best) taken.add(tileKey(best.x, best.y));
  return best ? { x: best.x, y: best.y, taken: false } : null;
}

export function doorAt(world, x, y) {
  return world.doors.find((d) => d.x === x && d.y === y) || null;
}

export function isBlockedForPlayer(world, x, y) {
  if (!isFloor(world.maze, x, y)) return true;
  const door = doorAt(world, x, y);
  return Boolean(door && !door.open && world.player.keysHeld === 0);
}

// Click-to-walk: BFS route that treats locked doors as walls unless
// the keeper already carries a key.
export function routeTo(world, goal) {
  const blocked = (x, y) => {
    const door = doorAt(world, x, y);
    return Boolean(door && !door.open && world.player.keysHeld === 0);
  };
  return findPath(world.maze, world.player, goal, blocked);
}

export function say(world, text) {
  world.message = text;
  world.messageT = 2.6;
}

// Advance the keeper one tile. Returns an event name for sound and
// screen changes: "step", "ember", "key", "door", "locked", "exit".
export function stepPlayer(world, dir) {
  const p = world.player;
  const nx = p.x + dir.x;
  const ny = p.y + dir.y;
  if (!isFloor(world.maze, nx, ny)) return "wall";
  const door = doorAt(world, nx, ny);
  if (door && !door.open) {
    if (p.keysHeld === 0) {
      say(world, "Locked. Find the brass key.");
      return "locked";
    }
    door.open = true;
    p.keysHeld--;
    say(world, "The brass key turns. Door open!");
    moveKeeper(world, nx, ny);
    return "door";
  }
  moveKeeper(world, nx, ny);
  return collectAt(world, nx, ny);
}

function moveKeeper(world, nx, ny) {
  const p = world.player;
  p.fromX = p.x;
  p.fromY = p.y;
  if (nx !== p.x) p.facing = nx > p.x ? 1 : -1;
  p.x = nx;
  p.y = ny;
  p.moveT = 0;
  world.steps++;
  revealAround(world, nx, ny);
}

function collectAt(world, x, y) {
  const p = world.player;
  for (const ember of world.embers) {
    if (!ember.taken && ember.x === x && ember.y === y) {
      ember.taken = true;
      world.embersFound++;
      feedLantern(world.lantern, EMBER_LIGHT);
      say(world, "Ember caught — lantern burns brighter.");
      return "ember";
    }
  }
  for (const key of world.keys) {
    if (!key.taken && key.x === x && key.y === y) {
      key.taken = true;
      p.keysHeld++;
      say(world, "Brass key! A locked door can open now.");
      return "key";
    }
  }
  if (world.compass && !world.compass.taken && world.compass.x === x && world.compass.y === y) {
    world.compass.taken = true;
    world.hasCompass = true;
    say(world, "Compass found — it points to the EXIT.");
    return "key";
  }
  if (world.mapShard && !world.mapShard.taken && world.mapShard.x === x && world.mapShard.y === y) {
    world.mapShard.taken = true;
    revealQuadrant(world, x, y);
    say(world, "Map shard — a quarter of the maze is charted!");
    return "key";
  }
  if (x === world.exit.x && y === world.exit.y) {
    world.finished = true;
    return "exit";
  }
  return "step";
}

export function updateKeeperMotion(world, dt) {
  const p = world.player;
  if (p.moveT < 1) {
    p.moveT = Math.min(1, p.moveT + dt / MOVE_SECONDS);
    const t = p.moveT;
    const ease = t * t * (3 - 2 * t);
    p.px = p.fromX + (p.x - p.fromX) * ease;
    p.py = p.fromY + (p.y - p.fromY) * ease;
  } else {
    p.px = p.x;
    p.py = p.y;
  }
}

export function keeperReady(world) {
  return world.player.moveT >= 1;
}
