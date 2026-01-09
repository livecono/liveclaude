/**
 * Gemini API agent with conversation management
 */

import {
  GoogleGenerativeAI,
  GenerativeModel,
  ChatSession,
  Content,
  Part,
  FunctionCall,
} from '@google/generative-ai';
import { getConfig } from './config.js';
import { getTools, executeTool } from './tools/index.js';
import { handleAPIError } from './errors.js';

const SYSTEM_PROMPT = `You are a helpful AI coding assistant running in a CLI environment.
You have access to tools for file operations and command execution.
Always explain what you're about to do before using tools.
Be concise in your responses.
When writing or editing code, ensure it follows best practices.`;

/** Maximum retry attempts for transient errors */
const MAX_RETRIES = 3;

/** Base delay for exponential backoff (ms) */
const BASE_RETRY_DELAY = 1000;

/**
 * Estimate token count (rough approximation: ~4 chars per token)
 */
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/**
 * Estimate tokens for any content type
 */
function estimateContentTokens(content: unknown): number {
  if (typeof content === 'string') {
    return estimateTokens(content);
  }
  return estimateTokens(JSON.stringify(content));
}

/**
 * Agent class for Gemini API interaction
 */
export class Agent {
  private genAI: GoogleGenerativeAI;
  private model: GenerativeModel;
  private chatSession: ChatSession | null = null;
  private conversationHistory: Content[] = [];
  private totalTokens = 0;
  private readonly config = getConfig();
  private currentAccumulatedText = '';

  constructor() {
    this.genAI = new GoogleGenerativeAI(this.config.apiKey);
    this.model = this.genAI.getGenerativeModel({
      model: this.config.model,
      systemInstruction: SYSTEM_PROMPT,
      tools: [{ functionDeclarations: getTools() }],
    });
    this.initChat();
  }

  /**
   * Initialize or reinitialize chat session
   */
  private initChat(): void {
    this.chatSession = this.model.startChat({
      history: this.conversationHistory,
    });
  }

  /**
   * Get current token usage
   */
  getTokenUsage(): { used: number; limit: number } {
    return {
      used: this.totalTokens,
      limit: this.config.contextLimit,
    };
  }

  /**
   * Clear conversation history
   */
  clearHistory(): void {
    this.conversationHistory = [];
    this.totalTokens = 0;
    this.currentAccumulatedText = '';
    this.initChat();
  }

  /**
   * Save partial response to history (called on interrupt)
   */
  savePartialResponse(): void {
    if (this.currentAccumulatedText) {
      this.conversationHistory.push({
        role: 'model',
        parts: [{ text: this.currentAccumulatedText + ' (interrupted)' }],
      });
      this.totalTokens += estimateTokens(this.currentAccumulatedText);
      this.currentAccumulatedText = '';
      this.initChat();
    }
  }

  /**
   * Prune old messages to stay within context limit
   */
  private pruneHistory(): void {
    while (this.totalTokens > this.config.contextLimit && this.conversationHistory.length > 2) {
      const removed = this.conversationHistory.shift();
      if (removed) {
        this.totalTokens -= estimateContentTokens(removed.parts);
      }
    }
    this.initChat();
  }

  /**
   * Process a user message and return response
   * Yields text chunks as they stream
   */
  async *processMessage(userMessage: string): AsyncGenerator<string, void, unknown> {
    if (!this.chatSession) {
      this.initChat();
    }

    // Add user message to history
    const userTokens = estimateTokens(userMessage);
    this.conversationHistory.push({
      role: 'user',
      parts: [{ text: userMessage }],
    });
    this.totalTokens += userTokens;

    // Prune if needed
    if (this.totalTokens > this.config.contextLimit) {
      this.pruneHistory();
    }

    let retryCount = 0;
    this.currentAccumulatedText = '';

    while (true) {
      try {
        // Send message with streaming
        const result = await this.chatSession!.sendMessageStream(userMessage);

        let functionCalls: FunctionCall[] = [];

        // Process stream
        for await (const chunk of result.stream) {
          const text = chunk.text();
          if (text) {
            this.currentAccumulatedText += text;
            yield text;
          }

          // Check for function calls
          const candidates = chunk.candidates;
          if (candidates && candidates[0]?.content?.parts) {
            for (const part of candidates[0].content.parts) {
              if (part.functionCall) {
                functionCalls.push(part.functionCall);
              }
            }
          }
        }

        // Reset retry count on success
        retryCount = 0;

        // Handle function calls
        if (functionCalls.length > 0) {
          // Save assistant response to history
          const assistantParts: Part[] = [];
          if (this.currentAccumulatedText) {
            assistantParts.push({ text: this.currentAccumulatedText });
          }
          for (const fc of functionCalls) {
            assistantParts.push({ functionCall: fc });
          }

          this.conversationHistory.push({
            role: 'model',
            parts: assistantParts,
          });
          this.totalTokens += estimateContentTokens(assistantParts);

          // Execute tools and collect results
          const functionResponses: Part[] = [];
          for (const functionCall of functionCalls) {
            const args = functionCall.args as Record<string, unknown>;
            const argsStr = JSON.stringify(args);
            yield `\n\n🔧 Using tool: ${functionCall.name}|${argsStr}\n`;

            const toolResult = await executeTool(functionCall.name, args);

            if (toolResult.success) {
              yield `✅ ${toolResult.output.substring(0, 300)}${toolResult.output.length > 300 ? '...' : ''}\n`;
            } else {
              yield `❌ ${toolResult.error}\n`;
            }

            functionResponses.push({
              functionResponse: {
                name: functionCall.name,
                response: {
                  success: toolResult.success,
                  output: toolResult.success ? toolResult.output : toolResult.error,
                },
              },
            });
          }

          // Add function responses to history
          this.conversationHistory.push({
            role: 'user',
            parts: functionResponses,
          });
          this.totalTokens += estimateContentTokens(functionResponses);

          // Reinitialize chat with updated history
          this.initChat();

          // Continue conversation with function results
          this.currentAccumulatedText = '';
          yield '\n';

          // Send function responses to get continuation
          const continueResult = await this.chatSession!.sendMessageStream(functionResponses);

          for await (const chunk of continueResult.stream) {
            const text = chunk.text();
            if (text) {
              this.currentAccumulatedText += text;
              yield text;
            }

            // Check for more function calls
            const candidates = chunk.candidates;
            if (candidates && candidates[0]?.content?.parts) {
              for (const part of candidates[0].content.parts) {
                if (part.functionCall) {
                  functionCalls.push(part.functionCall);
                }
              }
            }
          }

          // If there are new function calls, continue the loop
          if (functionCalls.length > functionResponses.length) {
            continue;
          }
        }

        // Save final response to history
        if (this.currentAccumulatedText) {
          this.conversationHistory.push({
            role: 'model',
            parts: [{ text: this.currentAccumulatedText }],
          });
          this.totalTokens += estimateTokens(this.currentAccumulatedText);
          this.currentAccumulatedText = '';
        }

        break;
      } catch (error) {
        const apiError = handleAPIError(error);

        // Retry on transient errors with exponential backoff
        if (apiError.statusCode && [429, 503, 529].includes(apiError.statusCode)) {
          retryCount++;
          if (retryCount <= MAX_RETRIES) {
            const delay = BASE_RETRY_DELAY * Math.pow(2, retryCount - 1);
            yield `\n⏳ ${apiError.message}, retrying in ${delay / 1000}s (${retryCount}/${MAX_RETRIES})...\n`;
            await this.sleep(delay);
            continue;
          }
          yield `\n❌ Max retries (${MAX_RETRIES}) exceeded.\n`;
        }

        throw apiError;
      }
    }
  }

  /**
   * Alias for processMessage (compatibility with previous API)
   */
  chat(userMessage: string): AsyncGenerator<string, void, unknown> {
    return this.processMessage(userMessage);
  }

  /**
   * Sleep helper
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
