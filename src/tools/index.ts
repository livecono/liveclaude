/**
 * Tool registry and executor for Gemini
 */

import type { FunctionDeclaration } from '@google/generative-ai';
import { readFile, writeFile, editFile, listDirectory, searchFiles } from './filesystem.js';
import { runCommand, setReadlineInterface } from './command.js';
import { getToolDefinitions, TOOL_DEFINITIONS } from './definitions.js';
import type { ToolResult, ToolHandler } from '../types.js';
import type * as readline from 'node:readline/promises';

// Export for external use
export { getToolDefinitions, setReadlineInterface };

/**
 * Tool handler registry
 */
const TOOL_HANDLERS: Record<string, ToolHandler> = {
  read_file: readFile,
  write_file: writeFile,
  edit_file: editFile,
  list_directory: listDirectory,
  search_files: searchFiles,
  run_command: runCommand,
};

/**
 * Execute a tool by name
 */
export async function executeTool(name: string, input: Record<string, unknown>): Promise<ToolResult> {
  const handler = TOOL_HANDLERS[name];

  if (!handler) {
    return {
      success: false,
      output: '',
      error: `Unknown tool: ${name}`,
    };
  }

  try {
    return await handler(input);
  } catch (error) {
    return {
      success: false,
      output: '',
      error: `Tool execution error: ${(error as Error).message}`,
    };
  }
}

/**
 * Get tools in Gemini API format (FunctionDeclaration)
 */
export function getTools(): FunctionDeclaration[] {
  return TOOL_DEFINITIONS.map((def) => ({
    name: def.name,
    description: def.description,
    parameters: def.parameters as FunctionDeclaration['parameters'],
  }));
}

/**
 * Initialize tools with readline interface
 */
export function initializeTools(rl: readline.Interface): void {
  setReadlineInterface(rl);
}
