/**
 * Security validation for LiveClaude CLI
 */

import * as path from 'node:path';
import * as fs from 'node:fs';
import { SecurityError } from './errors.js';
import type { DangerousPattern } from './types.js';

/**
 * Dangerous command patterns that require user confirmation
 */
const DANGEROUS_PATTERNS: DangerousPattern[] = [
  { pattern: /\brm\s+(-[a-zA-Z]*[rR][a-zA-Z]*\s+|.*-[a-zA-Z]*f[a-zA-Z]*)/i, description: 'Recursive/forced deletion' },
  { pattern: /\brm\s+-rf\b/i, description: 'Forced recursive deletion' },
  { pattern: /\bsudo\b/i, description: 'Superuser command' },
  { pattern: /\bchmod\s+[0-7]*7[0-7]*\b/i, description: 'World-writable permissions' },
  { pattern: /\bchown\b/i, description: 'Ownership change' },
  { pattern: /\bmkfs\b/i, description: 'Filesystem creation' },
  { pattern: /\bdd\b/i, description: 'Direct disk write' },
  { pattern: />\s*\/dev\//i, description: 'Direct device write' },
  { pattern: /\bformat\b/i, description: 'Disk formatting' },
  { pattern: /\breboot\b/i, description: 'System reboot' },
  { pattern: /\bshutdown\b/i, description: 'System shutdown' },
  { pattern: /\bsystemctl\s+(stop|disable|mask)\b/i, description: 'Service management' },
  { pattern: /\bkill\s+-9\b/i, description: 'Force kill process' },
  { pattern: /\bpkill\b/i, description: 'Process kill by name' },
  { pattern: /\bkillall\b/i, description: 'Kill all processes' },
  { pattern: />\s*~\/\.\w+/i, description: 'Overwriting dotfiles' },
  { pattern: /\bpasswd\b/i, description: 'Password change' },
  { pattern: /\buseradd\b/i, description: 'User creation' },
  { pattern: /\buserdel\b/i, description: 'User deletion' },
  { pattern: /\bcurl\b.*\|\s*(ba)?sh\b/i, description: 'Remote script execution' },
  { pattern: /\bwget\b.*\|\s*(ba)?sh\b/i, description: 'Remote script execution' },
];

/**
 * Shell metacharacters that need escaping
 */
const SHELL_METACHARACTERS = /[;&|`$(){}[\]<>!\\'"*?~#]/g;

/**
 * Validate that a path is within the working directory
 * Prevents path traversal attacks including:
 * - Directory escape via "../"
 * - Symlink escape
 * - Trailing path separator bypass
 */
export function validatePath(targetPath: string, workingDirectory: string): string {
  // Resolve to absolute path
  const absolutePath = path.isAbsolute(targetPath)
    ? path.normalize(targetPath)
    : path.resolve(workingDirectory, targetPath);

  // Check for path traversal - ensure workdir ends with separator to prevent bypass
  // e.g., "/home/user/project-evil" should not pass for workdir "/home/user/project"
  const normalizedPath = path.normalize(absolutePath);
  const normalizedWorkDir = path.normalize(workingDirectory);
  const workDirWithSep = normalizedWorkDir.endsWith(path.sep)
    ? normalizedWorkDir
    : normalizedWorkDir + path.sep;

  // Path must either equal the working directory or start with workdir + separator
  if (normalizedPath !== normalizedWorkDir && !normalizedPath.startsWith(workDirWithSep)) {
    throw SecurityError.pathTraversal(targetPath);
  }

  // Check for symlink escape using realpath
  try {
    if (fs.existsSync(normalizedPath)) {
      const realPath = fs.realpathSync(normalizedPath);
      if (realPath !== normalizedWorkDir && !realPath.startsWith(workDirWithSep)) {
        throw SecurityError.pathTraversal(targetPath);
      }
    } else {
      // For non-existent paths, check parent directory
      const parentDir = path.dirname(normalizedPath);
      if (fs.existsSync(parentDir)) {
        const realParentPath = fs.realpathSync(parentDir);
        if (realParentPath !== normalizedWorkDir && !realParentPath.startsWith(workDirWithSep)) {
          throw SecurityError.pathTraversal(targetPath);
        }
      }
    }
  } catch (error) {
    if (error instanceof SecurityError) {
      throw error;
    }
    // If we can't resolve, allow it (file might not exist yet)
  }

  return normalizedPath;
}

/**
 * Check if a command is dangerous
 */
export function isDangerousCommand(command: string): DangerousPattern | null {
  for (const pattern of DANGEROUS_PATTERNS) {
    if (pattern.pattern.test(command)) {
      return pattern;
    }
  }
  return null;
}

/**
 * Escape shell argument to prevent injection
 */
export function escapeShellArg(arg: string): string {
  // If the argument contains no special characters, return as-is
  if (!SHELL_METACHARACTERS.test(arg)) {
    return arg;
  }

  // Wrap in single quotes and escape any existing single quotes
  return `'${arg.replace(/'/g, "'\\''")}'`;
}

/**
 * Validate and escape command arguments
 */
export function sanitizeCommand(command: string): string {
  // Basic validation - don't allow null bytes
  if (command.includes('\0')) {
    throw SecurityError.dangerousCommand(command, 'Null byte in command');
  }

  return command;
}

/**
 * Check if content appears to be binary
 */
export function isBinaryContent(buffer: Buffer): boolean {
  // Check first 8KB for null bytes or high concentration of non-printable chars
  const checkLength = Math.min(buffer.length, 8192);
  let nonPrintable = 0;

  for (let i = 0; i < checkLength; i++) {
    const byte = buffer[i];
    // Null byte is a strong indicator of binary
    if (byte === 0) {
      return true;
    }
    // Count non-printable chars (excluding common whitespace)
    if (byte < 32 && byte !== 9 && byte !== 10 && byte !== 13) {
      nonPrintable++;
    }
  }

  // If more than 10% non-printable, likely binary
  return nonPrintable / checkLength > 0.1;
}
