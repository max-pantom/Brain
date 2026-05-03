import { readFile } from "node:fs/promises";
import path from "node:path";
import fg from "fast-glob";
import { toPosix } from "../utils/fs.js";

export type SearchHit = {
  file: string;
  line: number;
  text: string;
};

export async function listMarkdown(root: string, dirs: string[]) {
  return fg(dirs.map((dir) => `${dir.replace(/\/$/, "")}/**/*.md`), {
    cwd: root,
    dot: false,
    onlyFiles: true,
    ignore: ["**/node_modules/**", "**/.git/**"]
  });
}

export async function searchMarkdown(root: string, dirs: string[], query: string): Promise<SearchHit[]> {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const files = await listMarkdown(root, dirs);
  const hits: SearchHit[] = [];

  for (const file of files) {
    const absolute = path.join(root, file);
    const content = await readFile(absolute, "utf8");
    const lines = content.split(/\r?\n/);
    lines.forEach((line, index) => {
      const lower = line.toLowerCase();
      if (terms.some((term) => lower.includes(term))) {
        hits.push({ file: toPosix(file), line: index + 1, text: line.trim() });
      }
    });
  }

  return hits;
}
