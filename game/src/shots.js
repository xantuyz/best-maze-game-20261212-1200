// Screenshot scenes (?shot=play|door|danger|win). Each scene starts
// the real game from its fixed level seed and autopilots the keeper
// with the same BFS routes a clicking player would take, for a fixed
// number of simulation steps — so every frame is reproducible.
import { createWorld, routeTo, stepPlayer } from "./world.js";
import { findPath } from "./maze.js";

export const SHOT_SCENES = ["play", "door", "danger", "win"];

export function shotSceneFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const scene = params.get("shot");
  return SHOT_SCENES.includes(scene) ? scene : null;
}

// Drive the game object with its own update() until a condition is
// met. The autopilot replans a BFS route whenever it runs out.
export function runAutopilot(game, chooseTarget, shouldStop, maxSeconds) {
  const dt = 1 / 60;
  let elapsed = 0;
  while (elapsed < maxSeconds && !shouldStop(game)) {
    if (game.screen === "play" && game.world.path.length === 0 && game.world.player.moveT >= 1) {
      const target = chooseTarget(game);
      if (target) {
        const route = routeTo(game.world, target);
        if (route && route.length > 0) game.world.path = route;
      }
    }
    game.update(dt);
    elapsed += dt;
    if (game.screen !== "play") break;
  }
  return elapsed;
}

// The honest route to the portal: if a locked door bars it, fetch
// the brass key first, then walk through the door.
export function questTarget(game) {
  const world = game.world;
  if (routeTo(world, world.exit)) return world.exit;
  if (world.player.keysHeld === 0) {
    const key = world.keys.find((k) => !k.taken);
    if (key) return key;
  }
  const door = world.doors.find((d) => !d.open);
  return door || world.exit;
}

function nearestEmberOrExit(game) {
  const world = game.world;
  let best = null;
  let bestLength = Infinity;
  for (const ember of world.embers) {
    if (ember.taken) continue;
    const route = routeTo(world, ember);
    if (route && route.length < bestLength) {
      bestLength = route.length;
      best = ember;
    }
  }
  if (best && bestLength <= 16) return best;
  return world.exit;
}

export function setupShotScene(game, scene) {
  if (scene === "play") {
    game.startLevel(0);
    game.screen = "play";
    // Real play: embers first, then toward the portal, stopping
    // mid-maze with the map half-charted and light to spare.
    runAutopilot(game, nearestEmberOrExit,
      (g) => g.world.steps >= 40 || g.world.time >= 16, 30);
    game.world.path = [];
  } else if (scene === "door") {
    game.startLevel(1);
    game.screen = "play";
    const door = game.world.doors[0];
    // First tour a couple of embers like a real run, then walk toward
    // the locked door — deliberately not picking the key up yet, so
    // door, key, ember and a far wisp all show in one frame.
    const keyTiles = new Set(game.world.keys.map((k) => k.x + "," + k.y));
    const avoidKeyAndDoor = (x, y) => keyTiles.has(x + "," + y) ||
      game.world.doors.some((d) => !d.open && d.x === x && d.y === y);
    let tourGuard = 0;
    while (tourGuard++ < 60 * 40 && game.world.embersFound < 2 && game.world.steps < 44) {
      const p = game.world.player;
      if (game.world.path.length === 0 && p.moveT >= 1) {
        let bestRoute = null;
        for (const ember of game.world.embers) {
          if (ember.taken) continue;
          const route = findPath(game.world.maze, p, ember, avoidKeyAndDoor);
          if (route && (!bestRoute || route.length < bestRoute.length)) bestRoute = route;
        }
        if (!bestRoute || bestRoute.length === 0) break;
        game.world.path = bestRoute;
      }
      game.update(1 / 60);
      if (game.screen !== "play") break;
    }
    game.world.path = [];
    let guard = 0;
    while (guard++ < 60 * 45) {
      const p = game.world.player;
      const near = Math.abs(p.x - door.x) + Math.abs(p.y - door.y);
      if (near <= 2 && p.moveT >= 1) break;
      if (game.world.path.length === 0 && p.moveT >= 1) {
        const route = findPath(game.world.maze, p, door,
          (x, y) => keyTiles.has(x + "," + y));
        if (!route || route.length <= 2) break;
        game.world.path = route.slice(0, route.length - 2);
      }
      game.update(1 / 60);
      if (game.screen !== "play") break;
    }
    game.world.path = [];
    frameDoorScene(game);
  } else if (scene === "danger") {
    game.startLevel(2);
    game.screen = "play";
    runAutopilot(game, questTarget,
      (g) => g.world.steps >= 52 || g.world.time > 30, 40);
    game.world.path = [];
    frameDangerScene(game);
  } else if (scene === "win") {
    game.startLevel(0);
    game.screen = "play";
    // Play level 1 for real: grab a couple of embers, then the portal.
    let embersWanted = 2;
    runAutopilot(game, (g) => {
      if (embersWanted > 0 && g.world.embersFound >= embersWanted) embersWanted = 0;
      return embersWanted > 0 ? nearestEmberOrExit(g) : g.world.exit;
    }, (g) => g.screen !== "play", 180);
  }
  game.freezeForShot = true;
}

// Make sure the locked door, its key and a nearby ember are inside
// the lantern's view for the door scene: top the light up (as an
// ember would) and park the wisps at a readable distance.
function frameDoorScene(game) {
  const world = game.world;
  // No toast in this frame: it would cover the locked door itself.
  world.message = "";
  world.messageT = 0;
  world.lantern.light = Math.max(world.lantern.light, 88);
  const { revealAround } = game.helpers;
  revealAround(world, world.player.x, world.player.y);
  const door = world.doors[0];
  if (door) revealAround(world, door.x, door.y);
  for (const key of world.keys) revealAround(world, key.x, key.y);
  keepWispsAtDistance(world, 5);
}

// Danger: light nearly spent, a wisp two tiles away and closing.
function frameDangerScene(game) {
  const world = game.world;
  world.lantern.light = 34;
  const spot = tileNearPlayer(world, 2);
  if (spot && world.wisps.length > 0) {
    const wisp = world.wisps[0];
    wisp.x = spot.x; wisp.y = spot.y;
    wisp.px = spot.x; wisp.py = spot.y;
    wisp.fromX = spot.x; wisp.fromY = spot.y;
    wisp.moveT = 1;
  }
  keepWispsAtDistance(world, 4, 1);
  game.helpers.revealAround(world, world.player.x, world.player.y);
  world.message = "A dark wisp is hunting your light!";
  world.messageT = 3;
}

function tileNearPlayer(world, wanted) {
  const p = world.player;
  let best = null;
  let bestScore = Infinity;
  for (let y = 1; y < world.maze.size - 1; y++) {
    for (let x = 1; x < world.maze.size - 1; x++) {
      if (world.maze.walls[y][x]) continue;
      const route = findPath(world.maze, p, { x, y }, null);
      if (!route) continue;
      const score = Math.abs(route.length - wanted);
      if (score < bestScore && route.length >= 2) {
        bestScore = score;
        best = { x, y };
      }
    }
  }
  return best;
}

function keepWispsAtDistance(world, minDistance, skipFirst) {
  world.wisps.forEach((wisp, index) => {
    if (skipFirst && index === 0) return;
    const dist = Math.abs(wisp.x - world.player.x) + Math.abs(wisp.y - world.player.y);
    if (dist >= minDistance) return;
    const spot = tileNearPlayer(world, minDistance + 3);
    if (spot) {
      wisp.x = spot.x; wisp.y = spot.y;
      wisp.px = spot.x; wisp.py = spot.y;
      wisp.fromX = spot.x; wisp.fromY = spot.y;
      wisp.moveT = 1;
    }
  });
}

// One manual step helper kept for playtest scripts.
export function autopilotStep(game, target) {
  const route = routeTo(game.world, target);
  if (!route || route.length === 0) return "none";
  const next = route[0];
  const p = game.world.player;
  return stepPlayer(game.world, { x: next.x - p.x, y: next.y - p.y });
}

export function freshWorldForScene(scene) {
  const levels = { play: 0, door: 1, danger: 2, win: 0 };
  return createWorld(levels[scene] || 0);
}
