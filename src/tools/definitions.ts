/**
 * Tool definitions for Gemini API (Function Calling)
 */

import type { ToolDefinition } from '../types.js';

export const TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    name: 'read_file',
    description: 'Read contents of a file. Can read entire file or specific line range.',
    parameters: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description: 'Path to the file (relative to working directory)',
        },
        start_line: {
          type: 'number',
          description: 'Starting line number (1-indexed, optional)',
        },
        end_line: {
          type: 'number',
          description: 'Ending line number (inclusive, optional)',
        },
      },
      required: ['path'],
    },
  },
  {
    name: 'write_file',
    description: 'Write content to a file. Creates new file or overwrites existing file.',
    parameters: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description: 'Path to the file (relative to working directory)',
        },
        content: {
          type: 'string',
          description: 'Content to write to the file',
        },
      },
      required: ['path', 'content'],
    },
  },
  {
    name: 'edit_file',
    description: 'Edit a file by replacing old_string with new_string. The old_string must be unique in the file.',
    parameters: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description: 'Path to the file (relative to working directory)',
        },
        old_string: {
          type: 'string',
          description: 'The exact string to find and replace (must be unique in file)',
        },
        new_string: {
          type: 'string',
          description: 'The string to replace old_string with',
        },
      },
      required: ['path', 'old_string', 'new_string'],
    },
  },
  {
    name: 'list_directory',
    description: 'List contents of a directory.',
    parameters: {
      type: 'object',
      properties: {
        path: {
          type: 'string',
          description: 'Path to the directory (relative to working directory, defaults to current directory)',
        },
      },
      required: [],
    },
  },
  {
    name: 'search_files',
    description: 'Search for files matching a glob pattern.',
    parameters: {
      type: 'object',
      properties: {
        pattern: {
          type: 'string',
          description: 'Glob pattern to match (e.g., "**/*.ts", "src/*.js")',
        },
        path: {
          type: 'string',
          description: 'Base directory for search (relative to working directory, defaults to current directory)',
        },
      },
      required: ['pattern'],
    },
  },
  {
    name: 'run_command',
    description: 'Execute a bash command in the working directory. Output is captured and returned.',
    parameters: {
      type: 'object',
      properties: {
        command: {
          type: 'string',
          description: 'The bash command to execute',
        },
        timeout: {
          type: 'number',
          description: 'Timeout in seconds (default: 30, max: 300)',
        },
      },
      required: ['command'],
    },
  },
];

/**
 * Get tool definitions for Gemini API
 */
export function getToolDefinitions(): ToolDefinition[] {
  return TOOL_DEFINITIONS;
}
