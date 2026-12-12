// All drawing: the maze under lantern light, the keeper, embers,
// locked doors, wisps, the teal EXIT portal with its light pillar,
// the HUD, legend, and the title / clear / victory panels.
import {
  VIEW_W, VIEW_H, TOP_BAR_H, MAZE_BOX, PANEL_X, PANEL_W, PALETTE, LEVELS, formatTime,
} from "./config.js";
import { tileKey } from "./maze.js";
import { lightRadius } from "./lantern.js";
import { drawMinimap, roundRect } from "./minimap.js";

export function mazeGeometry(world) {
  const tile = Math.floor(Math.min(MAZE_BOX.w, MAZE_BOX.h) / world.maze.size);
  const w = tile * world.maze.size;
  const h = tile * world.maze.size;
  return {
    tile,
    x: MAZE_BOX.x + Math.floor((MAZE_BOX.w - w) / 2),
    y: MAZE_BOX.y + Math.floor((MAZE_BOX.h - h) / 2),
    w, h,
  };
}

export function tileCenter(geo, x, y) {
  return { x: geo.x + (x + 0.5) * geo.tile, y: geo.y + (y + 0.5) * geo.tile };
}

export function drawGame(ctx, game) {
  const world = game.world;
  ctx.fillStyle = PALETTE.night;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawTopBar(ctx, game);
  const geo = mazeGeometry(world);
  drawMazeTiles(ctx, world, geo);
  drawExitPillar(ctx, world, geo, game.elapsed);
  drawItems(ctx, world, geo, game.elapsed);
  drawWisps(ctx, world, geo);
  drawKeeper(ctx, world, geo, game.elapsed);
  drawLanternGlow(ctx, world, geo);
  drawExitLabel(ctx, world, geo);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.strokeRect(geo.x - 1, geo.y - 1, geo.w + 2, geo.h + 2);
  drawMinimap(ctx, world);
  drawLegend(ctx, game);
  if (world.messageT > 0 && game.screen === "play") drawMessage(ctx, world);
  if (game.screen === "title") drawTitle(ctx, game);
  if (game.screen === "paused") drawPaused(ctx);
  if (game.screen === "clear") drawLevelClear(ctx, game);
  if (game.screen === "win") drawVictory(ctx, game);
}

function drawTopBar(ctx, game) {
  const world = game.world;
  ctx.fillStyle = "#121736";
  ctx.fillRect(0, 0, VIEW_W, TOP_BAR_H);
  ctx.fillStyle = PALETTE.amber;
  ctx.font = "900 27px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("LANTERN LABYRINTH", 20, 34);
  const stats = [
    ["TIME", formatTime(world.time)],
    ["STEPS", String(world.steps)],
    ["LEVEL", (world.levelIndex + 1) + " / " + LEVELS.length],
    ["EMBERS", world.embersFound + " / " + world.embers.length],
    ["KEYS", String(world.player.keysHeld)],
  ];
  let x = 372;
  for (const [label, value] of stats) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = "700 14px system-ui, sans-serif";
    ctx.fillText(label, x, 18);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = "800 27px system-ui, sans-serif";
    ctx.fillText(value, x, 44);
    x += label === "EMBERS" ? 118 : label === "TIME" ? 128 : 104;
  }
  // Lantern light bar — the run's clock you can see shrinking.
  const barX = 952;
  const barW = 214;
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "700 14px system-ui, sans-serif";
  ctx.fillText("LANTERN LIGHT", barX, 18);
  ctx.fillStyle = "#262e5c";
  roundRect(ctx, barX, 30, barW, 18, 9);
  ctx.fill();
  const frac = Math.max(0, world.lantern.light / 100);
  ctx.fillStyle = frac < 0.25 ? PALETTE.danger : PALETTE.amber;
  if (frac > 0.01) {
    roundRect(ctx, barX, 30, Math.max(14, barW * frac), 18, 9);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "600 14px system-ui, sans-serif";
  ctx.fillText(game.audio.muted ? "M: sound off" : "M: sound on", 1184, 40);
  if (world.hasCompass) drawCompass(ctx, world, 905, 34);
}

function drawCompass(ctx, world, cx, cy) {
  const dx = world.exit.x - world.player.x;
  const dy = world.exit.y - world.player.y;
  const angle = Math.atan2(dy, dx);
  ctx.strokeStyle = PALETTE.teal;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.teal;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(13, 0);
  ctx.lineTo(-6, -6);
  ctx.lineTo(-6, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMazeTiles(ctx, world, geo) {
  const size = world.maze.size;
  const p = world.player;
  const radius = lightRadius(world.lantern);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const wall = world.maze.walls[y][x];
      const explored = world.explored.has(tileKey(x, y));
      const dist = Math.hypot(x - p.px, y - p.py);
      const lit = dist <= radius;
      let color;
      if (lit) color = wall ? PALETTE.wallSeen : PALETTE.floorSeen;
      else if (explored) color = wall ? PALETTE.wallDim : PALETTE.floorDim;
      else color = wall ? PALETTE.wallHidden : PALETTE.floorHidden;
      ctx.fillStyle = color;
      ctx.fillRect(geo.x + x * geo.tile, geo.y + y * geo.tile, geo.tile, geo.tile);
      if (wall && (lit || explored)) {
        ctx.fillStyle = lit ? PALETTE.wallTop : "#39457c";
        ctx.fillRect(geo.x + x * geo.tile, geo.y + y * geo.tile, geo.tile, Math.max(3, geo.tile * 0.16));
      }
      if (!wall && lit && (x + y) % 2 === 0) {
        ctx.fillStyle = "rgba(255,255,255,0.045)";
        ctx.fillRect(geo.x + x * geo.tile, geo.y + y * geo.tile, geo.tile, geo.tile);
      }
    }
  }
}

function drawExitPillar(ctx, world, geo, elapsed) {
  const c = tileCenter(geo, world.exit.x, world.exit.y);
  const beamW = geo.tile * 0.72;
  const gradient = ctx.createLinearGradient(0, geo.y, 0, c.y);
  gradient.addColorStop(0, "rgba(46,230,200,0.02)");
  gradient.addColorStop(1, "rgba(46,230,200,0.42)");
  ctx.fillStyle = gradient;
  ctx.fillRect(c.x - beamW / 2, geo.y, beamW, c.y - geo.y);
  const pulse = 1 + Math.sin(elapsed * 3.2) * 0.08;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.scale(pulse, pulse);
  ctx.strokeStyle = PALETTE.teal;
  ctx.lineWidth = Math.max(3, geo.tile * 0.11);
  ctx.beginPath();
  ctx.ellipse(0, 0, geo.tile * 0.34, geo.tile * 0.42, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "#d9fff7";
  ctx.lineWidth = Math.max(1.6, geo.tile * 0.05);
  ctx.beginPath();
  ctx.ellipse(0, 0, geo.tile * 0.2, geo.tile * 0.27, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "rgba(46,230,200,0.35)";
  ctx.beginPath();
  ctx.ellipse(0, 0, geo.tile * 0.19, geo.tile * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawExitLabel(ctx, world, geo) {
  const c = tileCenter(geo, world.exit.x, world.exit.y);
  const labelY = Math.max(geo.y + 15, c.y - geo.tile * 0.95);
  ctx.font = "900 19px system-ui, sans-serif";
  const w = ctx.measureText("EXIT").width + 20;
  ctx.fillStyle = PALETTE.tealDeep;
  roundRect(ctx, c.x - w / 2, labelY - 14, w, 28, 14);
  ctx.fill();
  ctx.fillStyle = "#eafffa";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("EXIT", c.x, labelY + 1);
  ctx.textAlign = "left";
}

function drawItems(ctx, world, geo, elapsed) {
  for (const ember of world.embers) {
    if (!ember.taken) drawEmber(ctx, world, geo, ember, elapsed);
  }
  for (const key of world.keys) {
    if (!key.taken) drawBrassKey(ctx, world, geo, key, elapsed);
  }
  for (const door of world.doors) drawDoor(ctx, world, geo, door);
  if (world.compass && !world.compass.taken) drawTreasure(ctx, world, geo, world.compass, "C");
  if (world.mapShard && !world.mapShard.taken) drawTreasure(ctx, world, geo, world.mapShard, "M");
}

function visibleEnough(world, tile) {
  const dist = Math.hypot(tile.x - world.player.px, tile.y - world.player.py);
  return dist <= lightRadius(world.lantern) + 1.4 || world.explored.has(tileKey(tile.x, tile.y));
}

function drawEmber(ctx, world, geo, ember, elapsed) {
  if (!visibleEnough(world, ember)) return;
  const c = tileCenter(geo, ember.x, ember.y);
  const flicker = 1 + Math.sin(elapsed * 7 + ember.x * 2 + ember.y) * 0.13;
  const r = geo.tile * 0.3 * flicker;
  const glow = ctx.createRadialGradient(c.x, c.y, 1, c.x, c.y, geo.tile * 0.95);
  glow.addColorStop(0, "rgba(255,150,40,0.55)");
  glow.addColorStop(1, "rgba(255,120,20,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(c.x, c.y, geo.tile * 0.95, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.ember;
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - r * 1.35);
  ctx.quadraticCurveTo(c.x + r, c.y - r * 0.1, c.x + r * 0.62, c.y + r * 0.72);
  ctx.quadraticCurveTo(c.x, c.y + r * 1.05, c.x - r * 0.62, c.y + r * 0.72);
  ctx.quadraticCurveTo(c.x - r, c.y - r * 0.1, c.x, c.y - r * 1.35);
  ctx.fill();
  ctx.fillStyle = "#ffe9a8";
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + r * 0.28, r * 0.34, r * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawBrassKey(ctx, world, geo, key, elapsed) {
  if (!visibleEnough(world, key)) return;
  const c = tileCenter(geo, key.x, key.y);
  const bob = Math.sin(elapsed * 3 + key.x) * geo.tile * 0.05;
  const glow = ctx.createRadialGradient(c.x, c.y + bob, 1, c.x, c.y + bob, geo.tile * 0.8);
  glow.addColorStop(0, "rgba(255,216,77,0.5)");
  glow.addColorStop(1, "rgba(255,216,77,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(c.x, c.y + bob, geo.tile * 0.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = Math.max(3, geo.tile * 0.1);
  ctx.beginPath();
  ctx.arc(c.x - geo.tile * 0.14, c.y + bob - geo.tile * 0.1, geo.tile * 0.17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(c.x - geo.tile * 0.02, c.y + bob + geo.tile * 0.02);
  ctx.lineTo(c.x + geo.tile * 0.3, c.y + bob + geo.tile * 0.3);
  ctx.moveTo(c.x + geo.tile * 0.18, c.y + bob + geo.tile * 0.18);
  ctx.lineTo(c.x + geo.tile * 0.3, c.y + bob + geo.tile * 0.1);
  ctx.stroke();
}

function drawDoor(ctx, world, geo, door) {
  if (!visibleEnough(world, door)) return;
  const x = geo.x + door.x * geo.tile;
  const y = geo.y + door.y * geo.tile;
  const t = geo.tile;
  if (door.open) {
    ctx.fillStyle = "rgba(120,90,50,0.55)";
    ctx.fillRect(x + t * 0.06, y + t * 0.06, t * 0.2, t * 0.88);
    return;
  }
  ctx.fillStyle = "#7a4a21";
  ctx.fillRect(x + t * 0.08, y + t * 0.04, t * 0.84, t * 0.92);
  ctx.strokeStyle = "#4c2c10";
  ctx.lineWidth = Math.max(2, t * 0.06);
  ctx.strokeRect(x + t * 0.08, y + t * 0.04, t * 0.84, t * 0.92);
  ctx.beginPath();
  ctx.moveTo(x + t * 0.36, y + t * 0.04);
  ctx.lineTo(x + t * 0.36, y + t * 0.96);
  ctx.moveTo(x + t * 0.64, y + t * 0.04);
  ctx.lineTo(x + t * 0.64, y + t * 0.96);
  ctx.stroke();
  // Padlock — readable even in a small screenshot.
  const cx = x + t / 2;
  const cy = y + t * 0.54;
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = Math.max(3, t * 0.09);
  ctx.beginPath();
  ctx.arc(cx, cy - t * 0.13, t * 0.14, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = PALETTE.gold;
  roundRect(ctx, cx - t * 0.19, cy - t * 0.13, t * 0.38, t * 0.34, t * 0.07);
  ctx.fill();
  ctx.fillStyle = "#5c4300";
  ctx.beginPath();
  ctx.arc(cx, cy + t * 0.02, t * 0.055, 0, Math.PI * 2);
  ctx.fill();
}

function drawTreasure(ctx, world, geo, item, letter) {
  if (!visibleEnough(world, item)) return;
  const c = tileCenter(geo, item.x, item.y);
  ctx.fillStyle = "#20306e";
  ctx.beginPath();
  ctx.arc(c.x, c.y, geo.tile * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.teal;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fillStyle = PALETTE.teal;
  ctx.font = "900 " + Math.round(geo.tile * 0.42) + "px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(letter, c.x, c.y + 1);
  ctx.textAlign = "left";
}

function drawWisps(ctx, world, geo) {
  for (const wisp of world.wisps) {
    const dist = Math.hypot(wisp.px - world.player.px, wisp.py - world.player.py);
    if (dist > lightRadius(world.lantern) + 2.2 && !world.explored.has(tileKey(wisp.x, wisp.y))) continue;
    const c = tileCenter(geo, wisp.px, wisp.py);
    const bob = Math.sin(wisp.phase) * geo.tile * 0.07;
    const r = geo.tile * 0.42;
    const glow = ctx.createRadialGradient(c.x, c.y + bob, 1, c.x, c.y + bob, geo.tile * 1.05);
    glow.addColorStop(0, "rgba(155,107,255,0.5)");
    glow.addColorStop(1, "rgba(120,70,255,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(c.x, c.y + bob, geo.tile * 1.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#8b5cf6";
    ctx.beginPath();
    ctx.arc(c.x, c.y + bob - r * 0.15, r, Math.PI, 0);
    for (let i = 0; i <= 4; i++) {
      const wx = c.x + r - (i * r * 2) / 4;
      const wy = c.y + bob + r * 0.95 + (i % 2 === 0 ? -r * 0.22 : r * 0.12);
      ctx.lineTo(wx, wy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#f3eaff";
    ctx.beginPath();
    ctx.ellipse(c.x - r * 0.34, c.y + bob - r * 0.22, r * 0.17, r * 0.26, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x + r * 0.34, c.y + bob - r * 0.22, r * 0.17, r * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#241047";
    ctx.beginPath();
    ctx.arc(c.x - r * 0.34, c.y + bob - r * 0.16, r * 0.08, 0, Math.PI * 2);
    ctx.arc(c.x + r * 0.34, c.y + bob - r * 0.16, r * 0.08, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawKeeper(ctx, world, geo, elapsed) {
  const p = world.player;
  if (world.invulnerable > 0 && Math.floor(elapsed * 10) % 2 === 0) ctx.globalAlpha = 0.45;
  const c = tileCenter(geo, p.px, p.py);
  const t = geo.tile;
  const bob = p.moveT < 1 ? Math.sin(p.moveT * Math.PI) * t * 0.06 : 0;
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + t * 0.38, t * 0.3, t * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak
  ctx.fillStyle = "#b3541e";
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - t * 0.34 - bob);
  ctx.quadraticCurveTo(c.x + t * 0.36, c.y + t * 0.05, c.x + t * 0.3, c.y + t * 0.4);
  ctx.lineTo(c.x - t * 0.3, c.y + t * 0.4);
  ctx.quadraticCurveTo(c.x - t * 0.36, c.y + t * 0.05, c.x, c.y - t * 0.34 - bob);
  ctx.fill();
  ctx.fillStyle = "#8a3d12";
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - t * 0.34 - bob);
  ctx.quadraticCurveTo(c.x + t * 0.2, c.y, c.x + t * 0.16, c.y + t * 0.4);
  ctx.lineTo(c.x - t * 0.05, c.y + t * 0.4);
  ctx.quadraticCurveTo(c.x - t * 0.12, c.y, c.x, c.y - t * 0.34 - bob);
  ctx.fill();
  // Hood and face
  ctx.fillStyle = "#f2c894";
  ctx.beginPath();
  ctx.arc(c.x, c.y - t * 0.2 - bob, t * 0.19, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#7c340d";
  ctx.lineWidth = Math.max(2.4, t * 0.07);
  ctx.beginPath();
  ctx.arc(c.x, c.y - t * 0.22 - bob, t * 0.23, Math.PI * 0.95, Math.PI * 2.05);
  ctx.stroke();
  ctx.fillStyle = "#2b1a08";
  ctx.beginPath();
  ctx.arc(c.x + p.facing * t * 0.07, c.y - t * 0.2 - bob, Math.max(1.8, t * 0.04), 0, Math.PI * 2);
  ctx.fill();
  // The lantern itself, held out front.
  const lx = c.x + p.facing * t * 0.42;
  const ly = c.y + t * 0.08 - bob;
  ctx.strokeStyle = "#3a2a12";
  ctx.lineWidth = Math.max(2, t * 0.05);
  ctx.beginPath();
  ctx.moveTo(c.x + p.facing * t * 0.16, c.y + t * 0.02);
  ctx.lineTo(lx, ly - t * 0.16);
  ctx.stroke();
  ctx.fillStyle = "#ffe9a8";
  roundRect(ctx, lx - t * 0.11, ly - t * 0.14, t * 0.22, t * 0.3, t * 0.05);
  ctx.fill();
  ctx.strokeStyle = "#6b4a12";
  ctx.lineWidth = Math.max(1.8, t * 0.045);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawLanternGlow(ctx, world, geo) {
  const c = tileCenter(geo, world.player.px, world.player.py);
  const radiusPx = lightRadius(world.lantern) * geo.tile;
  const flicker = 1 + Math.sin(world.lantern.flicker) * 0.018;
  const glow = ctx.createRadialGradient(c.x, c.y, geo.tile * 0.3, c.x, c.y, radiusPx * flicker);
  glow.addColorStop(0, "rgba(255,196,96,0.46)");
  glow.addColorStop(0.55, "rgba(255,150,50,0.22)");
  glow.addColorStop(1, "rgba(255,130,30,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(c.x, c.y, radiusPx * flicker, 0, Math.PI * 2);
  ctx.fill();
}

function drawLegend(ctx, game) {
  const x = PANEL_X + 8;
  const w = PANEL_W - 16;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, 488, w, 214, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "800 19px system-ui, sans-serif";
  ctx.textBaseline = "middle";
  ctx.fillText("HOW TO PLAY", x + 16, 510);
  const rows = [
    [PALETTE.teal, "EXIT portal — clear the level"],
    [PALETTE.ember, "Ember — refills lantern light"],
    [PALETTE.gold, "Brass key — opens locked door"],
    [PALETTE.wisp, "Dark wisp — steals light + 5s"],
  ];
  rows.forEach(([color, text], i) => {
    const y = 538 + i * 27;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + 24, y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = "600 16px system-ui, sans-serif";
    ctx.fillText(text, x + 42, y);
  });
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "600 16px system-ui, sans-serif";
  ctx.fillText("WASD / arrows · click a tile to walk", x + 16, 654);
  ctx.fillText("Fading light punishes wrong turns.", x + 16, 678);
  void game;
}

function drawMessage(ctx, world) {
  ctx.font = "700 21px system-ui, sans-serif";
  const w = ctx.measureText(world.message).width + 44;
  const x = MAZE_BOX.x + (MAZE_BOX.w - w) / 2;
  ctx.fillStyle = "rgba(13,16,38,0.88)";
  roundRect(ctx, x, 648, w, 42, 21);
  ctx.fill();
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(world.message, x + w / 2, 670);
  ctx.textAlign = "left";
}

function panel(ctx, w, h) {
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2;
  ctx.fillStyle = "rgba(6,8,22,0.62)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = "#171d45";
  roundRect(ctx, x, y, w, h, 22);
  ctx.fill();
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 3;
  ctx.stroke();
  return { x, y, w, h };
}

function drawTitle(ctx, game) {
  const box = panel(ctx, 700, 470);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = PALETTE.amber;
  ctx.font = "900 58px system-ui, sans-serif";
  ctx.fillText("LANTERN", VIEW_W / 2, box.y + 78);
  ctx.fillStyle = PALETTE.teal;
  ctx.fillText("LABYRINTH", VIEW_W / 2, box.y + 140);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "600 21px system-ui, sans-serif";
  ctx.fillText("Your lantern is fading. Chart the dark maze,", VIEW_W / 2, box.y + 198);
  ctx.fillText("gather embers, unlock doors, dodge the wisps —", VIEW_W / 2, box.y + 228);
  ctx.fillText("and reach the glowing EXIT portal. 5 levels.", VIEW_W / 2, box.y + 258);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "600 18px system-ui, sans-serif";
  ctx.fillText("WASD / arrows or click to walk · P pause · M mute · R restart", VIEW_W / 2, box.y + 302);
  drawButton(ctx, VIEW_W / 2 - 150, box.y + 336, 300, 62, "START  (Space)");
  ctx.textAlign = "left";
  void game;
}

export function drawButton(ctx, x, y, w, h, label) {
  ctx.fillStyle = PALETTE.amberDeep;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = "#ffd9a0";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#2b1500";
  ctx.font = "900 25px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.textAlign = "left";
}

function drawPaused(ctx) {
  const box = panel(ctx, 460, 240);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "900 44px system-ui, sans-serif";
  ctx.fillText("PAUSED", VIEW_W / 2, box.y + 80);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "600 19px system-ui, sans-serif";
  ctx.fillText("P or Esc to resume · R restart level", VIEW_W / 2, box.y + 140);
  ctx.textAlign = "left";
}

function statRows(ctx, rows, cx, startY) {
  rows.forEach(([label, value], i) => {
    const y = startY + i * 44;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = "700 19px system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(label, cx - 18, y);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = "800 27px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(value, cx + 18, y);
  });
  ctx.textAlign = "left";
}

function drawLevelClear(ctx, game) {
  const result = game.lastResult;
  const box = panel(ctx, 620, 500);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = PALETTE.teal;
  ctx.font = "900 54px system-ui, sans-serif";
  ctx.fillText("LEVEL CLEAR!", VIEW_W / 2, box.y + 70);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "700 20px system-ui, sans-serif";
  ctx.fillText("Level " + result.level + " of " + LEVELS.length + " — the portal hums behind you", VIEW_W / 2, box.y + 118);
  ctx.fillStyle = PALETTE.amber;
  ctx.font = "900 84px system-ui, sans-serif";
  ctx.fillText(result.rank, VIEW_W / 2, box.y + 196);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "700 16px system-ui, sans-serif";
  ctx.fillText("RANK", VIEW_W / 2, box.y + 246);
  statRows(ctx, [
    ["TIME", formatTime(result.time)],
    ["STEPS", String(result.steps)],
    ["EMBERS", result.embers + " / " + result.embersTotal],
  ], VIEW_W / 2, box.y + 292);
  drawButton(ctx, VIEW_W / 2 - 170, box.y + 414, 340, 60, "NEXT LEVEL  (Space)");
  ctx.textAlign = "left";
}

function drawVictory(ctx, game) {
  const totals = game.totals;
  const box = panel(ctx, 660, 520);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = PALETTE.amber;
  ctx.font = "900 52px system-ui, sans-serif";
  ctx.fillText("LABYRINTH LIT!", VIEW_W / 2, box.y + 68);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = "600 20px system-ui, sans-serif";
  ctx.fillText("All 5 levels charted. The keeper can rest.", VIEW_W / 2, box.y + 116);
  ctx.fillStyle = PALETTE.teal;
  ctx.font = "900 84px system-ui, sans-serif";
  ctx.fillText(totals.rank, VIEW_W / 2, box.y + 192);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "700 16px system-ui, sans-serif";
  ctx.fillText("FINAL RANK", VIEW_W / 2, box.y + 242);
  statRows(ctx, [
    ["TOTAL TIME", formatTime(totals.time)],
    ["TOTAL STEPS", String(totals.steps)],
    ["EMBERS", String(totals.embers)],
  ], VIEW_W / 2, box.y + 290);
  drawButton(ctx, VIEW_W / 2 - 160, box.y + 434, 320, 60, "PLAY AGAIN  (Space)");
  ctx.textAlign = "left";
}
