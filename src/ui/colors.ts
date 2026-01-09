/**
 * ANSI color codes and styling utilities
 */

export const colors = {
  // Reset
  reset: '\x1b[0m',

  // Text styles
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  italic: '\x1b[3m',
  underline: '\x1b[4m',

  // Foreground colors
  black: '\x1b[30m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  gray: '\x1b[90m',

  // Bright foreground colors
  brightRed: '\x1b[91m',
  brightGreen: '\x1b[92m',
  brightYellow: '\x1b[93m',
  brightBlue: '\x1b[94m',
  brightMagenta: '\x1b[95m',
  brightCyan: '\x1b[96m',
  brightWhite: '\x1b[97m',

  // Background colors
  bgBlack: '\x1b[40m',
  bgRed: '\x1b[41m',
  bgGreen: '\x1b[42m',
  bgYellow: '\x1b[43m',
  bgBlue: '\x1b[44m',
  bgMagenta: '\x1b[45m',
  bgCyan: '\x1b[46m',
  bgWhite: '\x1b[47m',
  bgGray: '\x1b[100m',
};

/**
 * Apply color to text
 */
export function colorize(text: string, ...styles: string[]): string {
  return styles.join('') + text + colors.reset;
}

/**
 * Semantic color helpers
 */
export const style = {
  // UI elements
  primary: (text: string) => colorize(text, colors.brightCyan),
  secondary: (text: string) => colorize(text, colors.gray),
  accent: (text: string) => colorize(text, colors.magenta),

  // Status
  success: (text: string) => colorize(text, colors.green),
  error: (text: string) => colorize(text, colors.red),
  warning: (text: string) => colorize(text, colors.yellow),
  info: (text: string) => colorize(text, colors.blue),

  // Text styles
  bold: (text: string) => colorize(text, colors.bold),
  dim: (text: string) => colorize(text, colors.dim),
  italic: (text: string) => colorize(text, colors.italic),

  // Combined styles
  header: (text: string) => colorize(text, colors.bold, colors.brightCyan),
  label: (text: string) => colorize(text, colors.bold, colors.white),
  value: (text: string) => colorize(text, colors.cyan),
  path: (text: string) => colorize(text, colors.blue),
  code: (text: string) => colorize(text, colors.yellow),
  tool: (text: string) => colorize(text, colors.magenta),
};
