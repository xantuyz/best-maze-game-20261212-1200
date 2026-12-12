// The charting minimap: explored corridors fill in bright, the
// unvisited maze stays dark, and the EXIT portal is always marked.
import { PALETTE, PANEL_X, PANEL_W } from "./config.js";
import { tileKey } from "./maze.js";
import { exploredFraction } from "./lantern.js";

export const MINIMAP_BOX = { x: PANEL_X + 24, y: 118, size: 302 };

export function drawMinimap(ctx, world) {
  const box = MINIMAP_BOX;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, PANEL_X + 8, 84, PANEL_W - 16, 392, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = PALETTE.ink;
  ctx.font = "800 25px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("MAP", box.x, 103);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "600 16px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(Math.round(exploredFraction(world) * 100) + "% charted", box.x + box.size, 103);
  ctx.textAlign = "left";

  const size = world.maze.size;
  const cell = box.size / size;
  ctx.fillStyle = "#0a0e24";
  ctx.fillRect(box.x, box.y, box.size, box.size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!world.explored.has(tileKey(x, y))) continue;
      ctx.fillStyle = world.maze.walls[y][x] ? "#5a6cb0" : "#c9d2ff";
      ctx.fillRect(box.x + x * cell, box.y + y * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
  for (const ember of world.embers) {
    if (ember.taken || !world.explored.has(tileKey(ember.x, ember.y))) continue;
    dot(ctx, box, cell, ember.x, ember.y, PALETTE.ember, Math.max(3, cell * 0.34));
  }
  for (const key of world.keys) {
    if (key.taken || !world.explored.has(tileKey(key.x, key.y))) continue;
    dot(ctx, box, cell, key.x, key.y, PALETTE.gold, Math.max(3.4, cell * 0.38));
  }
  for (const door of world.doors) {
    if (door.open || !world.explored.has(tileKey(door.x, door.y))) continue;
    ctx.fillStyle = PALETTE.danger;
    ctx.fillRect(box.x + door.x * cell - 1, box.y + door.y * cell - 1, cell + 2, cell + 2);
  }
  // The portal beacon is charted from the start — the goal is never
  // a secret, only the route is.
  const exitCx = box.x + (world.exit.x + 0.5) * cell;
  const exitCy = box.y + (world.exit.y + 0.5) * cell;
  ctx.fillStyle = PALETTE.teal;
  ctx.beginPath();
  ctx.arc(exitCx, exitCy, Math.max(6, cell * 0.62), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#eafffa";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = PALETTE.teal;
  ctx.font = "800 15px system-ui, sans-serif";
  const labelX = Math.min(box.x + box.size - 42, Math.max(box.x + 2, exitCx - 20));
  ctx.fillText("EXIT", labelX, Math.max(box.y + 10, exitCy - Math.max(13, cell)));

  const px = box.x + (world.player.px + 0.5) * cell;
  const py = box.y + (world.player.py + 0.5) * cell;
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.arc(px, py, Math.max(5.5, cell * 0.55), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#3a1c00";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.strokeRect(box.x, box.y, box.size, box.size);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = "600 15.5px system-ui, sans-serif";
  ctx.fillText("Bright = explored · dark = still unknown", box.x, box.y + box.size + 24);
}

function dot(ctx, box, cell, x, y, color, radius) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(box.x + (x + 0.5) * cell, box.y + (y + 0.5) * cell, radius, 0, Math.PI * 2);
  ctx.fill();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
