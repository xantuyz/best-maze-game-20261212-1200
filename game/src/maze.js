// Procedural maze generation: recursive backtracker, then braiding
// (knocking extra walls down) so wrong turns loop back instead of
// always ending in a dead end. Also owns grid pathfinding (BFS).
import { createRandom } from "./random.js";

export const DIRS = [
  { x: 1, y: 0, name: "east" },
  { x: -1, y: 0, name: "west" },
  { x: 0, y: 1, name: "south" },
  { x: 0, y: -1, name: "north" },
];

export function tileKey(x, y) {
  return x + "," + y;
}

export function generateMaze(size, seed, braidChance) {
  const rng = createRandom(seed);
  const walls = [];
  for (let y = 0; y < size; y++) walls.push(new Array(size).fill(true));
  const visited = new Set();
  const stack = [{ x: 1, y: 1 }];
  walls[1][1] = false;
  visited.add(tileKey(1, 1));
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const options = [];
    for (const dir of DIRS) {
      const nx = cell.x + dir.x * 2;
      const ny = cell.y + dir.y * 2;
      if (nx > 0 && ny > 0 && nx < size - 1 && ny < size - 1 && !visited.has(tileKey(nx, ny))) {
        options.push({ dir, nx, ny });
      }
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const choice = rng.pick(options);
    walls[cell.y + choice.dir.y][cell.x + choice.dir.x] = false;
    walls[choice.ny][choice.nx] = false;
    visited.add(tileKey(choice.nx, choice.ny));
    stack.push({ x: choice.nx, y: choice.ny });
  }
  braidMaze(walls, size, rng, braidChance);
  return { size, walls, rng };
}

export function braidMaze(walls, size, rng, braidChance) {
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      if (!walls[y][x]) continue;
      const horizontal = !walls[y][x - 1] && !walls[y][x + 1] && walls[y - 1][x] && walls[y + 1][x];
      const vertical = !walls[y - 1][x] && !walls[y + 1][x] && walls[y][x - 1] && walls[y][x + 1];
      if ((horizontal || vertical) && rng.chance(braidChance)) walls[y][x] = false;
    }
  }
}

export function isFloor(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.size && y < maze.size && !maze.walls[y][x];
}

export function floorTiles(maze) {
  const tiles = [];
  for (let y = 0; y < maze.size; y++) {
    for (let x = 0; x < maze.size; x++) {
      if (!maze.walls[y][x]) tiles.push({ x, y });
    }
  }
  return tiles;
}

export function deadEnds(maze) {
  return floorTiles(maze).filter((tile) => {
    let open = 0;
    for (const dir of DIRS) if (isFloor(maze, tile.x + dir.x, tile.y + dir.y)) open++;
    return open === 1;
  });
}

// Breadth-first search. blocked(x,y) marks extra impassable tiles
// (locked doors). Returns the tile list from start (exclusive) to goal.
export function findPath(maze, start, goal, blocked) {
  if (start.x === goal.x && start.y === goal.y) return [];
  const cameFrom = new Map();
  const queue = [{ x: start.x, y: start.y }];
  cameFrom.set(tileKey(start.x, start.y), null);
  let head = 0;
  while (head < queue.length) {
    const cell = queue[head++];
    for (const dir of DIRS) {
      const nx = cell.x + dir.x;
      const ny = cell.y + dir.y;
      const key = tileKey(nx, ny);
      if (!isFloor(maze, nx, ny) || cameFrom.has(key)) continue;
      if (blocked && blocked(nx, ny) && !(nx === goal.x && ny === goal.y)) continue;
      cameFrom.set(key, cell);
      if (nx === goal.x && ny === goal.y) {
        const path = [];
        let cursor = { x: nx, y: ny };
        while (cursor && !(cursor.x === start.x && cursor.y === start.y)) {
          path.unshift(cursor);
          cursor = cameFrom.get(tileKey(cursor.x, cursor.y));
        }
        return path;
      }
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

export function distanceField(maze, start, blocked) {
  const dist = new Map();
  const queue = [{ x: start.x, y: start.y }];
  dist.set(tileKey(start.x, start.y), 0);
  let head = 0;
  while (head < queue.length) {
    const cell = queue[head++];
    const d = dist.get(tileKey(cell.x, cell.y));
    for (const dir of DIRS) {
      const nx = cell.x + dir.x;
      const ny = cell.y + dir.y;
      const key = tileKey(nx, ny);
      if (!isFloor(maze, nx, ny) || dist.has(key)) continue;
      if (blocked && blocked(nx, ny)) continue;
      dist.set(key, d + 1);
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

export function farthestTile(maze, start) {
  const dist = distanceField(maze, start, null);
  let best = start;
  let bestDist = -1;
  for (const [key, d] of dist) {
    if (d > bestDist) {
      bestDist = d;
      const parts = key.split(",");
      best = { x: Number(parts[0]), y: Number(parts[1]) };
    }
  }
  return { tile: best, distance: bestDist };
}
