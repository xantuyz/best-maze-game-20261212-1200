// Lantern Labyrinth — game loop and screens. Fixed-timestep
// simulation (1/60), timer from accumulated dt, deterministic seeds.
import { VIEW_W, VIEW_H, LEVELS, rankForRun } from "./config.js";
import { createWorld, stepPlayer, routeTo, updateKeeperMotion, keeperReady, say } from "./world.js";
import { drainLantern, revealAround, feedLantern } from "./lantern.js";
import { updateWisps, nearestWispDistance } from "./wisps.js";
import { drawGame, mazeGeometry } from "./render.js";
import { createAudio } from "./audio.js";
import { createInput } from "./input.js";
import { shotSceneFromUrl, setupShotScene } from "./shots.js";

export function createGame(canvas) {
  const ctx = canvas.getContext("2d");
  const game = {
    canvas,
    ctx,
    audio: createAudio(),
    screen: "title",
    world: createWorld(0),
    elapsed: 0,
    freezeForShot: false,
    lastResult: null,
    totals: { time: 0, steps: 0, embers: 0, par: 0, rank: "C" },
    wispWarnCooldown: 0,
    helpers: { revealAround },
  };

  game.startLevel = function startLevel(levelIndex) {
    game.world = createWorld(levelIndex);
    game.screen = "play";
    game.freezeForShot = false;
  };

  game.startRun = function startRun() {
    game.totals = { time: 0, steps: 0, embers: 0, par: 0, rank: "C" };
    game.startLevel(0);
    say(game.world, "Find the teal EXIT portal. Mind your light!");
  };

  game.finishLevel = function finishLevel() {
    const world = game.world;
    const rank = rankForRun(world.time, world.steps, world.embersFound, world.parSteps);
    game.lastResult = {
      level: world.levelIndex + 1,
      time: world.time,
      steps: world.steps,
      embers: world.embersFound,
      embersTotal: world.embers.length,
      rank,
    };
    game.totals.time += world.time;
    game.totals.steps += world.steps;
    game.totals.embers += world.embersFound;
    game.totals.par += world.parSteps;
    game.audio.playPortal();
    if (world.levelIndex >= LEVELS.length - 1) {
      game.totals.rank = rankForRun(game.totals.time, game.totals.steps, game.totals.embers, game.totals.par);
      game.screen = "win";
    } else {
      game.screen = "clear";
    }
  };

  game.update = function update(dt) {
    game.elapsed += dt;
    if (game.screen !== "play") return;
    const world = game.world;
    world.time += dt;
    if (world.messageT > 0) world.messageT -= dt;
    if (world.invulnerable > 0) world.invulnerable -= dt;
    if (game.wispWarnCooldown > 0) game.wispWarnCooldown -= dt;

    const burnedOut = drainLantern(world.lantern, dt, world.levelIndex);
    if (burnedOut) {
      // Darkness wins this round: back to the entrance, time lost,
      // but the charted map stays charted.
      world.darkOuts++;
      world.time += 10;
      world.player.x = world.start.x;
      world.player.y = world.start.y;
      world.player.px = world.start.x;
      world.player.py = world.start.y;
      world.player.fromX = world.start.x;
      world.player.fromY = world.start.y;
      world.player.moveT = 1;
      world.path = [];
      feedLantern(world.lantern, 55);
      say(world, "Your lantern died! +10s — back to the entrance.");
      game.audio.playDarkOut();
    }

    updateKeeperMotion(world, dt);
    if (keeperReady(world)) {
      const dir = nextMoveDirection(game);
      if (dir) {
        const event = stepPlayer(world, dir);
        handleStepEvent(game, event);
      }
    }
    updateWisps(world, dt, () => {
      say(world, "A wisp stole your light! +5s");
      game.audio.playWispHit();
    });
    if (nearestWispDistance(world) <= 3 && game.wispWarnCooldown <= 0) {
      game.wispWarnCooldown = 2.4;
      game.audio.playWispNear();
    }
  };

  game.draw = function draw() {
    drawGame(ctx, game);
  };

  return game;
}

function nextMoveDirection(game) {
  const world = game.world;
  const held = game.input ? game.input.currentDirection() : null;
  if (held) {
    world.path = [];
    return held;
  }
  if (world.path.length > 0) {
    const next = world.path.shift();
    const dir = { x: next.x - world.player.x, y: next.y - world.player.y };
    if (Math.abs(dir.x) + Math.abs(dir.y) === 1) return dir;
    world.path = [];
  }
  return null;
}

function handleStepEvent(game, event) {
  const world = game.world;
  if (event === "step") game.audio.playStep();
  else if (event === "wall") game.audio.playBump();
  else if (event === "locked") {
    game.audio.playLocked();
    world.path = [];
  } else if (event === "ember") game.audio.playEmber();
  else if (event === "key") game.audio.playKey();
  else if (event === "door") game.audio.playDoor();
  else if (event === "exit") game.finishLevel();
}

export function bootGame() {
  const canvas = document.getElementById("game");
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const game = createGame(canvas);

  game.input = createInput(canvas, {
    onDirection() {
      game.audio.unlock();
    },
    onConfirm() {
      game.audio.unlock();
      if (game.screen === "title" || game.screen === "win") game.startRun();
      else if (game.screen === "clear") game.startLevel(game.world.levelIndex + 1);
      else if (game.screen === "paused") game.screen = "play";
    },
    onPause() {
      if (game.screen === "play") game.screen = "paused";
      else if (game.screen === "paused") game.screen = "play";
    },
    onMute() {
      game.audio.unlock();
      game.audio.toggleMute();
    },
    onRestart() {
      if (game.screen === "play" || game.screen === "paused") {
        game.startLevel(game.world.levelIndex);
      }
    },
    onClick(x, y) {
      game.audio.unlock();
      if (game.screen === "title" || game.screen === "win") {
        game.startRun();
        return;
      }
      if (game.screen === "clear") {
        game.startLevel(game.world.levelIndex + 1);
        return;
      }
      if (game.screen !== "play") return;
      const geo = mazeGeometry(game.world);
      const tileX = Math.floor((x - geo.x) / geo.tile);
      const tileY = Math.floor((y - geo.y) / geo.tile);
      if (tileX < 0 || tileY < 0 || tileX >= game.world.maze.size || tileY >= game.world.maze.size) return;
      const route = routeTo(game.world, { x: tileX, y: tileY });
      if (route && route.length > 0) {
        game.world.path = route;
      } else if (tileX === game.world.exit.x && tileY === game.world.exit.y) {
        say(game.world, "No open route — a locked door bars the way.");
      }
    },
  });

  const scene = shotSceneFromUrl();
  if (scene) {
    setupShotScene(game, scene);
    game.draw();
  } else {
    // A lively title backdrop: level 1, already partly charted.
    game.screen = "title";
  }

  let last = performance.now();
  let accumulator = 0;
  const STEP = 1 / 60;
  function frame(now) {
    const frameSeconds = Math.min(0.25, (now - last) / 1000);
    last = now;
    if (!game.freezeForShot) {
      accumulator += frameSeconds;
      while (accumulator >= STEP) {
        game.update(STEP);
        accumulator -= STEP;
      }
    }
    game.draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.__lanternLabyrinth = game;
  return game;
}

if (typeof document !== "undefined") {
  bootGame();
}
