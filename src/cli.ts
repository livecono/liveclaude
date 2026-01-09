/**
 * CLI REPL interface with Claude Code style UI
 */

import * as readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { Agent } from './agent.js';
import { initializeTools } from './tools/index.js';
import { getConfig } from './config.js';
import {
  colors,
  style,
  createSpinner,
  Spinner,
  renderMarkdown,
  welcomeBanner,
  formatPrompt,
  toolCallHeader,
  toolResult,
  errorMessage,
  warningMessage,
  successMessage,
  commandHelp,
  tokenUsage,
  goodbyeMessage,
  dangerousCommandWarning,
} from './ui/index.js';

/**
 * CLI class for REPL interaction
 */
export class CLI {
  private rl: readline.Interface;
  private agent: Agent;
  private isStreaming = false;
  private abortController: AbortController | null = null;
  private sigintHandler: () => void;
  private sigintCount = 0;
  private sigintResetTimer: NodeJS.Timeout | null = null;
  private spinner: Spinner | null = null;
  private currentResponseText = '';

  constructor() {
    this.rl = readline.createInterface({ input, output });
    this.agent = new Agent();

    // Initialize tools with readline interface
    initializeTools(this.rl);

    // Bind SIGINT handler so it can be removed later
    this.sigintHandler = this.handleSigint.bind(this);

    // Handle Ctrl+C
    this.setupSignalHandlers();
  }

  /**
   * Handle SIGINT (Ctrl+C) signal
   */
  private handleSigint(): void {
    this.sigintCount++;

    // Reset count after 1 second
    if (this.sigintResetTimer) {
      clearTimeout(this.sigintResetTimer);
    }
    this.sigintResetTimer = setTimeout(() => {
      this.sigintCount = 0;
    }, 1000);

    if (this.isStreaming) {
      // Abort current stream and save partial response
      this.abortController?.abort();
      this.stopSpinner();
      this.agent.savePartialResponse();
      this.isStreaming = false;
      console.log(`\n${colors.yellow}(interrupted)${colors.reset}\n`);
      this.sigintCount = 0;
    } else if (this.sigintCount >= 2) {
      // Double Ctrl+C - exit
      console.log(goodbyeMessage());
      this.close();
      process.exit(0);
    } else {
      // First Ctrl+C when not streaming
      console.log(`\n${colors.dim}Press Ctrl+C again to exit${colors.reset}`);
    }
  }

  /**
   * Setup signal handlers
   */
  private setupSignalHandlers(): void {
    process.on('SIGINT', this.sigintHandler);
  }

  /**
   * Start spinner with message
   */
  private startSpinner(message: string): void {
    this.spinner = createSpinner(message);
    this.spinner.start();
  }

  /**
   * Stop spinner
   */
  private stopSpinner(): void {
    if (this.spinner) {
      this.spinner.stop();
      this.spinner = null;
    }
  }

  /**
   * Display welcome message
   */
  private displayWelcome(): void {
    const config = getConfig();
    console.log(welcomeBanner('1.0.0', config.model, config.workingDirectory));
  }

  /**
   * Handle special commands
   */
  private handleCommand(userInput: string): boolean {
    const command = userInput.toLowerCase().trim();

    switch (command) {
      case '/exit':
      case '/quit':
      case '/q':
        console.log(goodbyeMessage());
        this.close();
        process.exit(0);
        return true;

      case '/clear':
        this.agent.clearHistory();
        console.log(successMessage('Conversation history cleared.') + '\n');
        return true;

      case '/tokens':
        const usage = this.agent.getTokenUsage();
        console.log(tokenUsage(usage.used, usage.limit) + '\n');
        return true;

      case '/help':
      case '/?':
        console.log(commandHelp());
        return true;

      default:
        if (command.startsWith('/')) {
          console.log(warningMessage(`Unknown command: ${command}`));
          return true;
        }
        return false;
    }
  }

  /**
   * Format output with markdown rendering
   */
  private formatOutput(text: string): string {
    return renderMarkdown(text);
  }

  /**
   * Process user input
   */
  private async processInput(userInput: string): Promise<void> {
    if (!userInput.trim()) {
      return;
    }

    // Check for commands
    if (this.handleCommand(userInput)) {
      return;
    }

    this.isStreaming = true;
    this.abortController = new AbortController();
    this.currentResponseText = '';

    // Start with spinner
    this.startSpinner('Thinking');

    let hasStartedStreaming = false;
    let accumulatedText = '';

    try {
      for await (const chunk of this.agent.chat(userInput)) {
        if (this.abortController.signal.aborted) {
          break;
        }

        // Check if this is a tool usage indicator
        if (chunk.includes('🔧 Using tool:')) {
          this.stopSpinner();
          hasStartedStreaming = true;

          // Extract tool name and args
          const toolMatch = chunk.match(/🔧 Using tool: (\w+)\|(.+)/);
          if (toolMatch) {
            try {
              const args = JSON.parse(toolMatch[2]);
              console.log(toolCallHeader(toolMatch[1], args));
            } catch {
              console.log(toolCallHeader(toolMatch[1]));
            }
          } else {
            // Fallback for old format
            const simpleMatch = chunk.match(/🔧 Using tool: (\w+)/);
            if (simpleMatch) {
              console.log(toolCallHeader(simpleMatch[1]));
            }
          }
          continue;
        }

        // Check if this is a tool result
        if (chunk.startsWith('✅ ') || chunk.startsWith('❌ ')) {
          const success = chunk.startsWith('✅');
          const output = chunk.substring(2).trim();
          console.log(toolResult(success, output));
          continue;
        }

        // Stop spinner on first text chunk
        if (!hasStartedStreaming) {
          this.stopSpinner();
          hasStartedStreaming = true;
          process.stdout.write('\n');
        }

        // Accumulate text for markdown processing
        accumulatedText += chunk;
        this.currentResponseText += chunk;

        // Stream the chunk directly for now (markdown will be applied on newlines)
        process.stdout.write(chunk);
      }

      if (hasStartedStreaming) {
        console.log('\n');
      } else {
        this.stopSpinner();
      }
    } catch (error) {
      this.stopSpinner();

      if ((error as Error).name === 'AbortError') {
        console.log(`\n${colors.yellow}(interrupted)${colors.reset}\n`);
      } else {
        const errorMsg = error instanceof Error ? error.message : 'Unknown error';
        console.log(errorMessage(errorMsg));
      }
    } finally {
      this.isStreaming = false;
      this.abortController = null;
      this.currentResponseText = '';
    }
  }

  /**
   * Start the REPL loop
   */
  async run(): Promise<void> {
    this.displayWelcome();

    const config = getConfig();

    while (true) {
      try {
        const prompt = formatPrompt(config.workingDirectory);
        const userInput = await this.rl.question(prompt);
        await this.processInput(userInput);
      } catch (error) {
        // Handle readline close (Ctrl+D)
        if ((error as NodeJS.ErrnoException).code === 'ERR_USE_AFTER_CLOSE' ||
            (error as Error).message?.includes('readline was closed')) {
          console.log(goodbyeMessage());
          break;
        }
        console.log(errorMessage((error as Error).message));
      }
    }

    this.close();
  }

  /**
   * Close the CLI and cleanup resources
   */
  close(): void {
    // Remove SIGINT handler to prevent memory leaks
    process.off('SIGINT', this.sigintHandler);

    if (this.sigintResetTimer) {
      clearTimeout(this.sigintResetTimer);
    }

    this.stopSpinner();
    this.rl.close();
  }
}
