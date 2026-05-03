import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { BrainConfig } from "./config.js";
import { pathExists, toPosix } from "../utils/fs.js";

export type WritableAgentFile = {
  path: string;
  content: string;
};

export async function writeAgentFiles(vaultRoot: string, config: BrainConfig, files: WritableAgentFile[]) {
  const written: Array<{ path: string; action: "created" | "updated" }> = [];

  for (const file of files) {
    const relativePath = toPosix(file.path);
    const allowed =
      relativePath.startsWith(`${config.vault.wikiDir}/`) ||
      relativePath.startsWith(`${config.vault.outputDir}/`);

    if (!allowed) {
      throw new Error(`Refusing to write outside wiki/ or output/: ${file.path}`);
    }
    if (relativePath.includes("..")) {
      throw new Error(`Refusing unsafe path: ${file.path}`);
    }

    const destination = path.join(vaultRoot, relativePath);
    const existed = await pathExists(destination);
    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, file.content, "utf8");
    written.push({ path: relativePath, action: existed ? "updated" : "created" });
  }

  return written;
}
