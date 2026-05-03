import { Command } from "commander";
import { initCommand } from "./commands/init.js";
import { authCommand } from "./commands/auth.js";
import { modelsCommand } from "./commands/models.js";
import { ingestCommand } from "./commands/ingest.js";
import { askCommand } from "./commands/ask.js";
import { statusCommand } from "./commands/status.js";
import { sourcesCommand } from "./commands/sources.js";
import { ingestAllCommand, ingestChangedCommand, ingestForceCommand } from "./commands/ingest-batch.js";
import { compressCommand, experimentsCommand, reorganizeCommand, weaveCommand } from "./commands/experiments.js";
import { cleanCommand, pruneCommand, worthCommand } from "./commands/worth.js";
import { syncCommand } from "./commands/sync.js";
import { runTui } from "./tui.js";
import { loadEnvFile } from "./utils/env.js";

export async function runCli() {
  await loadEnvFile();

  const program = new Command();

  program
    .name("brain")
    .description("Local-first TUI agent harness for maintaining an AI-written markdown wiki.")
    .version("0.1.0");

  program.addCommand(initCommand());
  program.addCommand(authCommand());
  program.addCommand(modelsCommand());
  program.addCommand(ingestCommand());
  program.addCommand(ingestAllCommand());
  program.addCommand(ingestChangedCommand());
  program.addCommand(ingestForceCommand());
  program.addCommand(askCommand());
  program.addCommand(statusCommand());
  program.addCommand(sourcesCommand());
  program.addCommand(syncCommand());
  program.addCommand(worthCommand());
  program.addCommand(pruneCommand());
  program.addCommand(cleanCommand());
  program.addCommand(experimentsCommand());
  program.addCommand(weaveCommand());
  program.addCommand(reorganizeCommand());
  program.addCommand(compressCommand());
  program
    .command("tui", { isDefault: true })
    .description("Open the interactive terminal UI.")
    .action(async () => {
      await runTui();
    });

  await program.parseAsync(process.argv);
}
