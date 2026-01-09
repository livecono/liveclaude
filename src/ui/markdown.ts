/**
 * Simple markdown renderer for terminal output
 */

import { colors, style } from './colors.js';

/**
 * Render markdown text for terminal display
 */
export function renderMarkdown(text: string): string {
  let result = text;

  // Code blocks (```language ... ```)
  result = result.replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) => {
    const langLabel = lang ? `${colors.dim}[${lang}]${colors.reset}\n` : '';
    const formattedCode = code
      .split('\n')
      .map((line: string) => `${colors.gray}│${colors.reset} ${colors.yellow}${line}${colors.reset}`)
      .join('\n');
    return `\n${langLabel}${formattedCode}\n`;
  });

  // Inline code (`code`)
  result = result.replace(/`([^`]+)`/g, `${colors.yellow}$1${colors.reset}`);

  // Bold (**text** or __text__)
  result = result.replace(/\*\*([^*]+)\*\*/g, `${colors.bold}$1${colors.reset}`);
  result = result.replace(/__([^_]+)__/g, `${colors.bold}$1${colors.reset}`);

  // Italic (*text* or _text_) - be careful not to match already processed bold
  result = result.replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, `${colors.italic}$1${colors.reset}`);
  result = result.replace(/(?<!_)_([^_]+)_(?!_)/g, `${colors.italic}$1${colors.reset}`);

  // Headers (# Header)
  result = result.replace(/^### (.+)$/gm, `${colors.bold}${colors.cyan}   $1${colors.reset}`);
  result = result.replace(/^## (.+)$/gm, `${colors.bold}${colors.brightCyan}  $1${colors.reset}`);
  result = result.replace(/^# (.+)$/gm, `${colors.bold}${colors.brightCyan}$1${colors.reset}\n${'─'.repeat(40)}`);

  // Bullet lists (- item or * item)
  result = result.replace(/^(\s*)[-*] (.+)$/gm, `$1${colors.cyan}•${colors.reset} $2`);

  // Numbered lists (1. item)
  result = result.replace(/^(\s*)(\d+)\. (.+)$/gm, `$1${colors.cyan}$2.${colors.reset} $3`);

  // Horizontal rule (--- or ***)
  result = result.replace(/^[-*]{3,}$/gm, colors.dim + '─'.repeat(40) + colors.reset);

  // Links [text](url)
  result = result.replace(/\[([^\]]+)\]\(([^)]+)\)/g, `${colors.underline}${colors.blue}$1${colors.reset} ${colors.dim}($2)${colors.reset}`);

  // Blockquotes (> text)
  result = result.replace(/^> (.+)$/gm, `${colors.dim}│${colors.reset} ${colors.italic}$1${colors.reset}`);

  return result;
}

/**
 * Wrap text to fit terminal width
 */
export function wrapText(text: string, width: number = process.stdout.columns || 80): string {
  const lines = text.split('\n');
  const wrapped: string[] = [];

  for (const line of lines) {
    if (line.length <= width) {
      wrapped.push(line);
      continue;
    }

    // Simple word wrap
    let current = '';
    const words = line.split(' ');

    for (const word of words) {
      if ((current + ' ' + word).length > width) {
        if (current) {
          wrapped.push(current);
        }
        current = word;
      } else {
        current = current ? current + ' ' + word : word;
      }
    }

    if (current) {
      wrapped.push(current);
    }
  }

  return wrapped.join('\n');
}

/**
 * Truncate text with ellipsis
 */
export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) {
    return text;
  }
  return text.substring(0, maxLength - 3) + '...';
}

/**
 * Format file path for display
 */
export function formatPath(filePath: string): string {
  return style.path(filePath);
}

/**
 * Format a key-value pair
 */
export function formatKeyValue(key: string, value: string): string {
  return `${style.dim(key + ':')} ${value}`;
}
