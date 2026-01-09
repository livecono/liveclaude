/**
 * Terminal spinner for loading states
 */

import { colors } from './colors.js';

const SPINNER_FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
const SPINNER_INTERVAL = 80;

export class Spinner {
  private frames = SPINNER_FRAMES;
  private interval = SPINNER_INTERVAL;
  private currentFrame = 0;
  private timer: NodeJS.Timeout | null = null;
  private message: string;
  private stream = process.stdout;

  constructor(message = 'Thinking') {
    this.message = message;
  }

  /**
   * Start the spinner
   */
  start(message?: string): void {
    if (message) {
      this.message = message;
    }

    // Hide cursor
    this.stream.write('\x1b[?25l');

    this.timer = setInterval(() => {
      this.render();
    }, this.interval);

    this.render();
  }

  /**
   * Render current frame
   */
  private render(): void {
    const frame = this.frames[this.currentFrame];
    this.stream.write(`\r${colors.cyan}${frame}${colors.reset} ${colors.dim}${this.message}...${colors.reset}`);
    this.currentFrame = (this.currentFrame + 1) % this.frames.length;
  }

  /**
   * Update spinner message
   */
  update(message: string): void {
    this.message = message;
  }

  /**
   * Stop the spinner
   */
  stop(finalMessage?: string): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }

    // Clear spinner line
    this.stream.write('\r\x1b[K');

    // Show cursor
    this.stream.write('\x1b[?25h');

    if (finalMessage) {
      this.stream.write(finalMessage + '\n');
    }
  }

  /**
   * Stop with success message
   */
  succeed(message?: string): void {
    this.stop(`${colors.green}✓${colors.reset} ${message || this.message}`);
  }

  /**
   * Stop with failure message
   */
  fail(message?: string): void {
    this.stop(`${colors.red}✗${colors.reset} ${message || this.message}`);
  }

  /**
   * Stop with warning message
   */
  warn(message?: string): void {
    this.stop(`${colors.yellow}⚠${colors.reset} ${message || this.message}`);
  }

  /**
   * Stop with info message
   */
  info(message?: string): void {
    this.stop(`${colors.blue}ℹ${colors.reset} ${message || this.message}`);
  }
}

/**
 * Create and start a spinner
 */
export function createSpinner(message?: string): Spinner {
  const spinner = new Spinner(message);
  return spinner;
}
