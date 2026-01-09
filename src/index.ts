#!/usr/bin/env node
/**
 * LiveClaude - CLI Code Agent
 * Entry point
 */

import { CLI } from './cli.js';
import { loadConfig } from './config.js';

async function main(): Promise<void> {
  try {
    // Load and validate config (exits if API key missing)
    loadConfig();

    // Start CLI
    const cli = new CLI();
    await cli.run();
  } catch (error) {
    console.error('\x1b[31mFatal error:\x1b[0m', (error as Error).message);
    process.exit(1);
  }
}

main();
