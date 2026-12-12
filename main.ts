// Lantern Labyrinth hand-in program (Node 22, standard library only).
// Copies the static game and its screenshots to the output directory
// (/output in the grader, MAKEFUN_OUTPUT_DIR elsewhere) and writes
// dossier.json with the vendored make.fun library. Nothing here is
// generated from time or chance, so two runs write identical bytes.
import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, type DossierCaps } from "./vendor/makefun-game.ts";

const repoRoot = fileURLToPath(new URL(".", import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

function copyEntry(name: string): void {
  const source = join(repoRoot, name);
  if (!existsSync(source)) throw new Error(name + "/ is missing beside main.ts");
  cpSync(source, join(outputDir, name), { recursive: true });
}

if (!existsSync(join(repoRoot, "game", "index.html"))) {
  throw new Error("game/index.html is missing — the maze has no door in");
}

mkdirSync(outputDir, { recursive: true });
copyEntry("game");
copyEntry("screenshots");

// The scorer's caps: dossier text, screenshot count and size, and the
// game tree's file count, total bytes, and longest path.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

writeFileSync(join(outputDir, "dossier.json"), buildDossier(outputDir, caps));
console.log("Lantern Labyrinth handed in to " + outputDir);
