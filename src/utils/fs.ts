import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";

export async function pathExists(filePath: string) {
  try {
    await stat(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function ensureDir(dirPath: string) {
  await mkdir(dirPath, { recursive: true });
}

export async function writeFileIfMissing(filePath: string, content: string) {
  if (await pathExists(filePath)) return false;
  await ensureDir(path.dirname(filePath));
  await writeFile(filePath, content, "utf8");
  return true;
}

export function toPosix(filePath: string) {
  return filePath.split(path.sep).join("/");
}
