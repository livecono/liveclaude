import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

describe('Config Module', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('should load config with API key from environment', async () => {
    process.env.GEMINI_API_KEY = 'test-api-key';

    const { loadConfig } = await import('../config.js');
    const config = loadConfig();

    expect(config.apiKey).toBe('test-api-key');
    expect(config.model).toBe('gemini-2.0-flash-exp');
    expect(config.maxTokens).toBe(8192);
    expect(config.commandTimeout).toBe(30000);
    expect(config.maxFileSize).toBe(1024 * 1024);
    expect(config.contextLimit).toBe(1000000);
  });

  it('should have correct default values', async () => {
    process.env.GEMINI_API_KEY = 'test-key';

    const { loadConfig } = await import('../config.js');
    const config = loadConfig();

    expect(config.maxCommandTimeout).toBe(300000);
    expect(config.maxOutputSize).toBe(100 * 1024);
  });

  it('should set workingDirectory to cwd', async () => {
    process.env.GEMINI_API_KEY = 'test-key';

    const { loadConfig } = await import('../config.js');
    const config = loadConfig();

    expect(config.workingDirectory).toBe(process.cwd());
  });
});
