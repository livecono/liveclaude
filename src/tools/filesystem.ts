/**
 * File system tools implementation
 */

import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { validatePath, isBinaryContent } from '../security.js';
import { FileSystemError } from '../errors.js';
import { getConfig } from '../config.js';
import type { ToolResult } from '../types.js';

/**
 * Simple glob pattern matcher
 */
function matchGlob(pattern: string, str: string): boolean {
  // Convert glob pattern to regex
  const regexPattern = pattern
    .replace(/\*\*/g, '{{GLOBSTAR}}')
    .replace(/\*/g, '[^/]*')
    .replace(/\?/g, '.')
    .replace(/{{GLOBSTAR}}/g, '.*');
  const regex = new RegExp(`^${regexPattern}$`);
  return regex.test(str);
}

/**
 * Recursively find files matching glob pattern
 */
async function globFiles(baseDir: string, pattern: string): Promise<string[]> {
  const results: string[] = [];

  async function walk(dir: string, relativePath: string = ''): Promise<void> {
    const entries = await fs.readdir(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      const relPath = relativePath ? path.join(relativePath, entry.name) : entry.name;

      if (entry.isDirectory()) {
        // Always recurse into directories for ** patterns
        await walk(fullPath, relPath);
      } else if (entry.isFile()) {
        if (matchGlob(pattern, relPath)) {
          results.push(fullPath);
        }
      }
    }
  }

  await walk(baseDir);
  return results;
}

/**
 * Read file contents
 */
export async function readFile(input: Record<string, unknown>): Promise<ToolResult> {
  const config = getConfig();
  const filePath = input.path as string;
  const startLine = input.start_line as number | undefined;
  const endLine = input.end_line as number | undefined;

  try {
    const validatedPath = validatePath(filePath, config.workingDirectory);

    // Check file stats
    const stats = await fs.stat(validatedPath);
    if (stats.size > config.maxFileSize) {
      throw FileSystemError.fileTooLarge(filePath, stats.size, config.maxFileSize);
    }

    // Read file
    const buffer = await fs.readFile(validatedPath);

    // Check for binary content
    if (isBinaryContent(buffer)) {
      throw FileSystemError.binaryFile(filePath);
    }

    let content = buffer.toString('utf-8');

    // Handle line range
    if (startLine !== undefined || endLine !== undefined) {
      const lines = content.split('\n');
      const start = (startLine ?? 1) - 1;
      const end = endLine ?? lines.length;
      content = lines.slice(start, end).join('\n');
    }

    return {
      success: true,
      output: content,
    };
  } catch (error) {
    if (error instanceof FileSystemError) {
      return { success: false, output: '', error: error.format() };
    }
    const nodeError = error as NodeJS.ErrnoException;
    if (nodeError.code === 'ENOENT') {
      return { success: false, output: '', error: FileSystemError.fileNotFound(filePath).format() };
    }
    if (nodeError.code === 'EACCES') {
      return { success: false, output: '', error: FileSystemError.permissionDenied(filePath).format() };
    }
    return { success: false, output: '', error: `Error reading file: ${nodeError.message}` };
  }
}

/**
 * Write file contents
 */
export async function writeFile(input: Record<string, unknown>): Promise<ToolResult> {
  const config = getConfig();
  const filePath = input.path as string;
  const content = input.content as string;

  try {
    const validatedPath = validatePath(filePath, config.workingDirectory);

    // Check content size
    const contentSize = Buffer.byteLength(content, 'utf-8');
    if (contentSize > config.maxFileSize) {
      throw FileSystemError.fileTooLarge(filePath, contentSize, config.maxFileSize);
    }

    // Ensure parent directory exists
    const parentDir = path.dirname(validatedPath);
    await fs.mkdir(parentDir, { recursive: true });

    // Write file
    await fs.writeFile(validatedPath, content, 'utf-8');

    return {
      success: true,
      output: `File written successfully: ${filePath}`,
    };
  } catch (error) {
    if (error instanceof FileSystemError) {
      return { success: false, output: '', error: error.format() };
    }
    const nodeError = error as NodeJS.ErrnoException;
    if (nodeError.code === 'EACCES') {
      return { success: false, output: '', error: FileSystemError.permissionDenied(filePath).format() };
    }
    if (nodeError.code === 'ENOSPC') {
      return { success: false, output: '', error: FileSystemError.diskFull().format() };
    }
    return { success: false, output: '', error: `Error writing file: ${nodeError.message}` };
  }
}

/**
 * Edit file by replacing text
 */
export async function editFile(input: Record<string, unknown>): Promise<ToolResult> {
  const config = getConfig();
  const filePath = input.path as string;
  const oldString = input.old_string as string;
  const newString = input.new_string as string;

  try {
    const validatedPath = validatePath(filePath, config.workingDirectory);

    // Read current content
    const buffer = await fs.readFile(validatedPath);
    if (isBinaryContent(buffer)) {
      throw FileSystemError.binaryFile(filePath);
    }

    const content = buffer.toString('utf-8');

    // Check if old_string exists and is unique
    const occurrences = content.split(oldString).length - 1;
    if (occurrences === 0) {
      return {
        success: false,
        output: '',
        error: `String not found in file: "${oldString.substring(0, 50)}${oldString.length > 50 ? '...' : ''}"`,
      };
    }
    if (occurrences > 1) {
      return {
        success: false,
        output: '',
        error: `String found ${occurrences} times in file. old_string must be unique.`,
      };
    }

    // Replace and write
    const newContent = content.replace(oldString, newString);
    await fs.writeFile(validatedPath, newContent, 'utf-8');

    return {
      success: true,
      output: `File edited successfully: ${filePath}`,
    };
  } catch (error) {
    if (error instanceof FileSystemError) {
      return { success: false, output: '', error: error.format() };
    }
    const nodeError = error as NodeJS.ErrnoException;
    if (nodeError.code === 'ENOENT') {
      return { success: false, output: '', error: FileSystemError.fileNotFound(filePath).format() };
    }
    if (nodeError.code === 'EACCES') {
      return { success: false, output: '', error: FileSystemError.permissionDenied(filePath).format() };
    }
    return { success: false, output: '', error: `Error editing file: ${nodeError.message}` };
  }
}

/**
 * List directory contents
 */
export async function listDirectory(input: Record<string, unknown>): Promise<ToolResult> {
  const config = getConfig();
  const dirPath = (input.path as string) || '.';

  try {
    const validatedPath = validatePath(dirPath, config.workingDirectory);

    const entries = await fs.readdir(validatedPath, { withFileTypes: true });
    const results: string[] = [];

    for (const entry of entries) {
      const type = entry.isDirectory() ? '[DIR]' : '[FILE]';
      results.push(`${type} ${entry.name}`);
    }

    results.sort((a, b) => {
      // Directories first, then files, alphabetically
      const aIsDir = a.startsWith('[DIR]');
      const bIsDir = b.startsWith('[DIR]');
      if (aIsDir !== bIsDir) return aIsDir ? -1 : 1;
      return a.localeCompare(b);
    });

    return {
      success: true,
      output: results.join('\n') || '(empty directory)',
    };
  } catch (error) {
    const nodeError = error as NodeJS.ErrnoException;
    if (nodeError.code === 'ENOENT') {
      return { success: false, output: '', error: FileSystemError.fileNotFound(dirPath).format() };
    }
    if (nodeError.code === 'EACCES') {
      return { success: false, output: '', error: FileSystemError.permissionDenied(dirPath).format() };
    }
    return { success: false, output: '', error: `Error listing directory: ${nodeError.message}` };
  }
}

/**
 * Search for files matching pattern
 */
export async function searchFiles(input: Record<string, unknown>): Promise<ToolResult> {
  const config = getConfig();
  const pattern = input.pattern as string;
  const basePath = (input.path as string) || '.';

  try {
    const validatedPath = validatePath(basePath, config.workingDirectory);

    const matches = await globFiles(validatedPath, pattern);
    const relativePaths = matches.map((match) =>
      path.relative(config.workingDirectory, match)
    );

    if (relativePaths.length === 0) {
      return {
        success: true,
        output: 'No files found matching pattern.',
      };
    }

    return {
      success: true,
      output: relativePaths.join('\n'),
    };
  } catch (error) {
    return { success: false, output: '', error: `Error searching files: ${(error as Error).message}` };
  }
}
