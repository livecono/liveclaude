/**
 * Command execution tool implementation
 */

import { spawn } from 'node:child_process';
import { getConfig } from '../config.js';
import { isDangerousCommand, sanitizeCommand } from '../security.js';
import { CommandError } from '../errors.js';
import type { ToolResult } from '../types.js';
import * as readline from 'node:readline/promises';
import { colors, dangerousCommandWarning } from '../ui/index.js';

// Store readline interface for user confirmation
let rl: readline.Interface | null = null;

/**
 * Set readline interface for user confirmation prompts
 */
export function setReadlineInterface(readlineInterface: readline.Interface): void {
  rl = readlineInterface;
}

/**
 * Prompt user for confirmation
 */
async function confirmCommand(command: string, reason: string): Promise<boolean> {
  if (!rl) {
    console.log(`${colors.yellow}Warning: No readline interface, skipping confirmation${colors.reset}`);
    return false;
  }

  console.log(dangerousCommandWarning(command, reason));

  const answer = await rl.question(`${colors.yellow}Execute this command? (y/N): ${colors.reset}`);
  return answer.toLowerCase() === 'y' || answer.toLowerCase() === 'yes';
}

/**
 * Execute a bash command
 */
export async function runCommand(input: Record<string, unknown>): Promise<ToolResult> {
  const config = getConfig();
  const command = input.command as string;
  const timeoutSecs = input.timeout as number | undefined;

  // Calculate timeout
  let timeout = config.commandTimeout;
  if (timeoutSecs !== undefined) {
    timeout = Math.min(timeoutSecs * 1000, config.maxCommandTimeout);
  }

  try {
    // Sanitize command
    const sanitizedCommand = sanitizeCommand(command);

    // Check for dangerous commands
    const dangerousPattern = isDangerousCommand(sanitizedCommand);
    if (dangerousPattern) {
      const confirmed = await confirmCommand(sanitizedCommand, dangerousPattern.description);
      if (!confirmed) {
        return {
          success: false,
          output: '',
          error: `Command execution cancelled by user: ${dangerousPattern.description}`,
        };
      }
    }

    // Execute command
    return await executeCommand(sanitizedCommand, timeout, config.workingDirectory, config.maxOutputSize);
  } catch (error) {
    if (error instanceof CommandError) {
      return { success: false, output: '', error: error.format() };
    }
    return { success: false, output: '', error: `Error executing command: ${(error as Error).message}` };
  }
}

/**
 * Create a clean environment for command execution
 * Excludes sensitive variables like API keys
 */
function createCleanEnv(): NodeJS.ProcessEnv {
  const sensitiveKeys = [
    'GEMINI_API_KEY',
    'GOOGLE_API_KEY',
    'ANTHROPIC_API_KEY',
    'OPENAI_API_KEY',
    'API_KEY',
    'SECRET',
    'TOKEN',
    'PASSWORD',
    'CREDENTIAL',
  ];

  const cleanEnv: NodeJS.ProcessEnv = {};

  for (const [key, value] of Object.entries(process.env)) {
    // Skip sensitive environment variables
    const isPublic = !sensitiveKeys.some(
      (sensitive) => key.toUpperCase().includes(sensitive)
    );
    if (isPublic) {
      cleanEnv[key] = value;
    }
  }

  return cleanEnv;
}

/**
 * Execute command with timeout and output capture
 */
function executeCommand(
  command: string,
  timeout: number,
  cwd: string,
  maxOutputSize: number
): Promise<ToolResult> {
  return new Promise((resolve) => {
    const child = spawn('bash', ['-c', command], {
      cwd,
      env: createCleanEnv(),
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    let killed = false;
    let outputTruncated = false;

    const timeoutId = setTimeout(() => {
      killed = true;
      child.kill('SIGTERM');

      // Force kill after 5 seconds if not terminated
      setTimeout(() => {
        if (!child.killed) {
          child.kill('SIGKILL');
        }
      }, 5000);
    }, timeout);

    child.stdout?.on('data', (data: Buffer) => {
      const chunk = data.toString();
      if (stdout.length + chunk.length <= maxOutputSize) {
        stdout += chunk;
      } else if (!outputTruncated) {
        stdout += chunk.substring(0, maxOutputSize - stdout.length);
        outputTruncated = true;
      }
    });

    child.stderr?.on('data', (data: Buffer) => {
      const chunk = data.toString();
      if (stderr.length + chunk.length <= maxOutputSize) {
        stderr += chunk;
      }
    });

    child.on('close', (code) => {
      clearTimeout(timeoutId);

      if (killed) {
        resolve({
          success: false,
          output: stdout,
          error: CommandError.timeout(command, timeout).format(),
        });
        return;
      }

      let output = stdout;
      if (stderr) {
        output += (output ? '\n\n' : '') + 'STDERR:\n' + stderr;
      }
      if (outputTruncated) {
        output += '\n\n(output truncated)';
      }

      if (code === 0) {
        resolve({
          success: true,
          output: output || '(no output)',
        });
      } else {
        resolve({
          success: false,
          output,
          error: `Command exited with code ${code}`,
        });
      }
    });

    child.on('error', (error) => {
      clearTimeout(timeoutId);
      resolve({
        success: false,
        output: '',
        error: `Failed to execute command: ${error.message}`,
      });
    });
  });
}
