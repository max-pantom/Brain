#!/usr/bin/env node
import { runCli } from "./cli.js";

runCli().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message);
  if (process.env.BRAIN_DEBUG === "true" && error instanceof Error) {
    console.error(error.stack);
  }
  process.exit(1);
});
