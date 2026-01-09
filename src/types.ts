/**
 * Shared type definitions for LiveClaude CLI (Gemini)
 */

import type {
  Content,
  Part,
  FunctionDeclaration,
  FunctionCall,
  FunctionResponse,
} from '@google/generative-ai';

// Re-export Gemini types for convenience
export type { Content, Part, FunctionDeclaration, FunctionCall, FunctionResponse };

/**
 * Tool execution result
 */
export interface ToolResult {
  success: boolean;
  output: string;
  error?: string;
}

/**
 * Tool definition with handler
 */
export interface ToolDefinition {
  name: string;
  description: string;
  parameters: {
    type: string;
    properties: Record<string, unknown>;
    required?: string[];
  };
}

/**
 * Tool handler function type
 */
export type ToolHandler = (input: Record<string, unknown>) => Promise<ToolResult>;

/**
 * CLI configuration
 */
export interface Config {
  apiKey: string;
  model: string;
  maxTokens: number;
  commandTimeout: number;
  maxCommandTimeout: number;
  maxFileSize: number;
  maxOutputSize: number;
  contextLimit: number;
  workingDirectory: string;
}

/**
 * Conversation message for history management
 */
export interface ConversationMessage {
  role: 'user' | 'model';
  parts: Part[];
  tokenEstimate?: number;
}

/**
 * Dangerous command pattern
 */
export interface DangerousPattern {
  pattern: RegExp;
  description: string;
}
