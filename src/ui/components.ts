/**
 * UI components for CLI display
 */

import { colors, style } from './colors.js';
import { truncate } from './markdown.js';
import * as path from 'node:path';
import * as os from 'node:os';

/**
 * Box drawing characters
 */
const box = {
  topLeft: '╭',
  topRight: '╮',
  bottomLeft: '╰',
  bottomRight: '╯',
  horizontal: '─',
  vertical: '│',
  teeRight: '├',
  teeLeft: '┤',
};

/**
 * Get terminal width
 */
function getTerminalWidth(): number {
  return process.stdout.columns || 80;
}

/**
 * Create a horizontal line
 */
export function horizontalLine(char = '─', width?: number): string {
  const w = width || getTerminalWidth();
  return colors.dim + char.repeat(w) + colors.reset;
}

/**
 * Format welcome banner (Claude Code style)
 */
export function welcomeBanner(version: string, model: string, workingDir: string): string {
  const width = Math.min(getTerminalWidth(), 60);
  const lines: string[] = [];

  // Top border
  lines.push(colors.dim + box.topLeft + box.horizontal.repeat(width - 2) + box.topRight + colors.reset);

  // Title
  const title = ' LiveClaude ';
  const titlePadding = Math.floor((width - 2 - title.length) / 2);
  lines.push(
    colors.dim + box.vertical + colors.reset +
    ' '.repeat(titlePadding) +
    colors.bold + colors.brightCyan + title + colors.reset +
    ' '.repeat(width - 2 - titlePadding - title.length) +
    colors.dim + box.vertical + colors.reset
  );

  // Subtitle
  const subtitle = ' CLI Code Agent ';
  const subtitlePadding = Math.floor((width - 2 - subtitle.length) / 2);
  lines.push(
    colors.dim + box.vertical + colors.reset +
    ' '.repeat(subtitlePadding) +
    colors.dim + subtitle + colors.reset +
    ' '.repeat(width - 2 - subtitlePadding - subtitle.length) +
    colors.dim + box.vertical + colors.reset
  );

  // Empty line
  lines.push(colors.dim + box.vertical + ' '.repeat(width - 2) + box.vertical + colors.reset);

  // Bottom border
  lines.push(colors.dim + box.bottomLeft + box.horizontal.repeat(width - 2) + box.bottomRight + colors.reset);

  // Info section
  lines.push('');
  lines.push(`  ${colors.dim}Model:${colors.reset}  ${colors.cyan}${model}${colors.reset}`);
  lines.push(`  ${colors.dim}cwd:${colors.reset}    ${colors.blue}${workingDir}${colors.reset}`);
  lines.push('');
  lines.push(`  ${colors.dim}Type${colors.reset} ${colors.yellow}/help${colors.reset} ${colors.dim}for available commands${colors.reset}`);
  lines.push(`  ${colors.dim}Press${colors.reset} ${colors.yellow}Ctrl+C${colors.reset} ${colors.dim}to interrupt, twice to exit${colors.reset}`);
  lines.push('');

  return lines.join('\n');
}

/**
 * Format prompt with working directory
 */
export function formatPrompt(workingDir: string): string {
  // Show abbreviated path (like ~ for home)
  let displayPath = workingDir;
  const homeDir = os.homedir();

  if (displayPath.startsWith(homeDir)) {
    displayPath = '~' + displayPath.substring(homeDir.length);
  }

  // Get basename for cleaner display
  const basename = path.basename(displayPath) || displayPath;

  return `${colors.blue}${basename}${colors.reset} ${colors.brightCyan}>${colors.reset} `;
}

/**
 * Format tool call header
 */
export function toolCallHeader(toolName: string, args?: Record<string, unknown>): string {
  const icon = getToolIcon(toolName);
  let header = `\n${colors.dim}${box.teeRight}${box.horizontal}${colors.reset} ${icon} ${colors.magenta}${toolName}${colors.reset}`;

  if (args) {
    const argsPreview = formatToolArgs(args);
    if (argsPreview) {
      header += ` ${colors.dim}${argsPreview}${colors.reset}`;
    }
  }

  return header;
}

/**
 * Get icon for tool
 */
function getToolIcon(toolName: string): string {
  const icons: Record<string, string> = {
    read_file: '📄',
    write_file: '✏️',
    edit_file: '📝',
    list_directory: '📁',
    search_files: '🔍',
    run_command: '⚡',
  };
  return icons[toolName] || '🔧';
}

/**
 * Format tool arguments for preview
 */
function formatToolArgs(args: Record<string, unknown>): string {
  const parts: string[] = [];

  if (args.path) {
    parts.push(String(args.path));
  }
  if (args.command) {
    parts.push(truncate(String(args.command), 40));
  }
  if (args.pattern) {
    parts.push(String(args.pattern));
  }

  return parts.length > 0 ? `(${parts.join(', ')})` : '';
}

/**
 * Format tool result
 */
export function toolResult(success: boolean, output: string, maxPreviewLength = 200): string {
  const icon = success ? colors.green + '✓' + colors.reset : colors.red + '✗' + colors.reset;
  const preview = truncate(output.split('\n')[0], maxPreviewLength);

  return `${colors.dim}${box.vertical}${colors.reset}  ${icon} ${colors.dim}${preview}${colors.reset}`;
}

/**
 * Format error message
 */
export function errorMessage(error: string): string {
  return `\n${colors.red}✗ Error:${colors.reset} ${error}\n`;
}

/**
 * Format warning message
 */
export function warningMessage(warning: string): string {
  return `\n${colors.yellow}⚠ Warning:${colors.reset} ${warning}\n`;
}

/**
 * Format success message
 */
export function successMessage(message: string): string {
  return `${colors.green}✓${colors.reset} ${message}`;
}

/**
 * Format info message
 */
export function infoMessage(message: string): string {
  return `${colors.blue}ℹ${colors.reset} ${message}`;
}

/**
 * Format token usage display
 */
export function tokenUsage(used: number, limit: number): string {
  const percentage = (used / limit) * 100;
  const percentStr = percentage.toFixed(1);

  let color = colors.green;
  if (percentage > 80) {
    color = colors.red;
  } else if (percentage > 50) {
    color = colors.yellow;
  }

  return `${colors.dim}Tokens:${colors.reset} ${color}${used.toLocaleString()}${colors.reset}${colors.dim}/${limit.toLocaleString()} (${percentStr}%)${colors.reset}`;
}

/**
 * Format command help
 */
export function commandHelp(): string {
  const commands = [
    { cmd: '/help', desc: 'Show this help message' },
    { cmd: '/clear', desc: 'Clear conversation history' },
    { cmd: '/tokens', desc: 'Show token usage' },
    { cmd: '/exit', desc: 'Exit the CLI' },
  ];

  const shortcuts = [
    { key: 'Ctrl+C', desc: 'Interrupt current response' },
    { key: 'Ctrl+C (x2)', desc: 'Exit the CLI' },
    { key: 'Ctrl+D', desc: 'Exit the CLI' },
  ];

  const lines: string[] = [];
  lines.push('');
  lines.push(`${colors.bold}Commands${colors.reset}`);
  for (const { cmd, desc } of commands) {
    lines.push(`  ${colors.yellow}${cmd.padEnd(12)}${colors.reset} ${colors.dim}${desc}${colors.reset}`);
  }

  lines.push('');
  lines.push(`${colors.bold}Keyboard Shortcuts${colors.reset}`);
  for (const { key, desc } of shortcuts) {
    lines.push(`  ${colors.cyan}${key.padEnd(12)}${colors.reset} ${colors.dim}${desc}${colors.reset}`);
  }
  lines.push('');

  return lines.join('\n');
}

/**
 * Format dangerous command warning
 */
export function dangerousCommandWarning(command: string, reason: string): string {
  const lines: string[] = [];
  lines.push('');
  lines.push(`${colors.yellow}${colors.bold}⚠  Dangerous command detected${colors.reset}`);
  lines.push(`${colors.dim}${box.vertical}${colors.reset}  Command: ${colors.red}${command}${colors.reset}`);
  lines.push(`${colors.dim}${box.vertical}${colors.reset}  Reason:  ${reason}`);
  lines.push('');
  return lines.join('\n');
}

/**
 * Format goodbye message
 */
export function goodbyeMessage(): string {
  return `\n${colors.dim}Goodbye!${colors.reset}\n`;
}
