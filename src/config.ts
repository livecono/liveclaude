/**
 * Configuration management for LiveClaude CLI (Gemini)
 */

import type { Config } from './types.js';

/**
 * Default configuration values
 */
const DEFAULT_CONFIG: Omit<Config, 'apiKey' | 'workingDirectory'> = {
  model: 'gemini-2.0-flash-exp',
  maxTokens: 8192,
  commandTimeout: 30000, // 30 seconds
  maxCommandTimeout: 300000, // 5 minutes
  maxFileSize: 1024 * 1024, // 1MB
  maxOutputSize: 100 * 1024, // 100KB
  contextLimit: 1000000, // 1M tokens (Gemini has larger context)
};

/**
 * Parse command line arguments
 */
function parseArgs(): Partial<Config> {
  const args = process.argv.slice(2);
  const config: Partial<Config> = {};

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    const nextArg = args[i + 1];

    switch (arg) {
      case '--model':
      case '-m':
        if (nextArg) {
          config.model = nextArg;
          i++;
        }
        break;
      case '--timeout':
      case '-t':
        if (nextArg) {
          const timeout = parseInt(nextArg, 10) * 1000;
          if (!isNaN(timeout) && timeout > 0 && timeout <= DEFAULT_CONFIG.maxCommandTimeout) {
            config.commandTimeout = timeout;
          }
          i++;
        }
        break;
      case '--max-tokens':
        if (nextArg) {
          const tokens = parseInt(nextArg, 10);
          if (!isNaN(tokens) && tokens > 0) {
            config.maxTokens = tokens;
          }
          i++;
        }
        break;
    }
  }

  return config;
}

/**
 * Load and validate configuration
 */
export function loadConfig(): Config {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    console.error('\x1b[31mError: GEMINI_API_KEY environment variable is not set.\x1b[0m');
    console.error('\nPlease set your API key:');
    console.error('  export GEMINI_API_KEY=your-api-key');
    process.exit(1);
  }

  const cliArgs = parseArgs();

  return {
    ...DEFAULT_CONFIG,
    ...cliArgs,
    apiKey,
    workingDirectory: process.cwd(),
  };
}

/**
 * Get config singleton
 */
let configInstance: Config | null = null;

export function getConfig(): Config {
  if (!configInstance) {
    configInstance = loadConfig();
  }
  return configInstance;
}
