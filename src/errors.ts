/**
 * Error handling for LiveClaude CLI
 */

/**
 * Base error class for LiveClaude
 */
export class LiveClaudeError extends Error {
  constructor(
    message: string,
    public code: string,
    public cause?: string,
    public recommendation?: string
  ) {
    super(message);
    this.name = 'LiveClaudeError';
  }

  format(): string {
    let msg = `\x1b[31m[${this.code}] ${this.message}\x1b[0m`;
    if (this.cause) {
      msg += `\n  Cause: ${this.cause}`;
    }
    if (this.recommendation) {
      msg += `\n  Recommendation: ${this.recommendation}`;
    }
    return msg;
  }
}

/**
 * API related errors
 */
export class APIError extends LiveClaudeError {
  constructor(
    message: string,
    public statusCode?: number,
    cause?: string,
    recommendation?: string
  ) {
    super(message, `API_${statusCode || 'ERROR'}`, cause, recommendation);
    this.name = 'APIError';
  }
}

/**
 * File system errors
 */
export class FileSystemError extends LiveClaudeError {
  constructor(message: string, code: string, cause?: string, recommendation?: string) {
    super(message, code, cause, recommendation);
    this.name = 'FileSystemError';
  }

  static fileNotFound(path: string): FileSystemError {
    return new FileSystemError(
      `File not found: ${path}`,
      'FILE_NOT_FOUND',
      'The specified file does not exist',
      'Check the file path and try again'
    );
  }

  static permissionDenied(path: string): FileSystemError {
    return new FileSystemError(
      `Permission denied: ${path}`,
      'PERMISSION_DENIED',
      'Insufficient permissions to access the file',
      'Check file permissions or run with appropriate privileges'
    );
  }

  static fileTooLarge(path: string, size: number, maxSize: number): FileSystemError {
    return new FileSystemError(
      `File too large: ${path}`,
      'FILE_TOO_LARGE',
      `File size (${(size / 1024).toFixed(1)}KB) exceeds limit (${(maxSize / 1024).toFixed(1)}KB)`,
      'Use a smaller file or increase the size limit'
    );
  }

  static diskFull(): FileSystemError {
    return new FileSystemError(
      'Disk is full',
      'DISK_FULL',
      'No space left on device',
      'Free up disk space and try again'
    );
  }

  static binaryFile(path: string): FileSystemError {
    return new FileSystemError(
      `Binary file detected: ${path}`,
      'BINARY_FILE',
      'Only text files are supported',
      'Use a text file instead'
    );
  }
}

/**
 * Security errors
 */
export class SecurityError extends LiveClaudeError {
  constructor(message: string, code: string, cause?: string, recommendation?: string) {
    super(message, code, cause, recommendation);
    this.name = 'SecurityError';
  }

  static pathTraversal(path: string): SecurityError {
    return new SecurityError(
      `Path traversal blocked: ${path}`,
      'PATH_TRAVERSAL',
      'Attempted to access path outside working directory',
      'Use paths within the working directory only'
    );
  }

  static dangerousCommand(command: string, reason: string): SecurityError {
    return new SecurityError(
      `Dangerous command blocked: ${command}`,
      'DANGEROUS_COMMAND',
      reason,
      'Confirm the command is safe before execution'
    );
  }
}

/**
 * Command execution errors
 */
export class CommandError extends LiveClaudeError {
  constructor(
    message: string,
    code: string,
    public stdout?: string,
    public stderr?: string,
    cause?: string,
    recommendation?: string
  ) {
    super(message, code, cause, recommendation);
    this.name = 'CommandError';
  }

  static timeout(command: string, timeout: number): CommandError {
    return new CommandError(
      `Command timed out: ${command}`,
      'COMMAND_TIMEOUT',
      undefined,
      undefined,
      `Command did not complete within ${timeout / 1000}s`,
      'Increase timeout or optimize the command'
    );
  }

  static executionFailed(command: string, exitCode: number, stderr?: string): CommandError {
    return new CommandError(
      `Command failed with exit code ${exitCode}`,
      'COMMAND_FAILED',
      undefined,
      stderr,
      `Exit code: ${exitCode}`,
      'Check the command syntax and try again'
    );
  }
}

/**
 * Handle API errors from Anthropic SDK
 */
export function handleAPIError(error: unknown): APIError {
  if (error instanceof Error) {
    const statusCode = (error as { status?: number }).status;

    if (statusCode === 401) {
      return new APIError(
        'Authentication failed',
        401,
        'Invalid API key',
        'Check your ANTHROPIC_API_KEY environment variable'
      );
    }

    if (statusCode === 429) {
      return new APIError(
        'Rate limit exceeded',
        429,
        'Too many requests',
        'Wait a moment and try again'
      );
    }

    if (statusCode === 503) {
      return new APIError(
        'Service temporarily unavailable',
        503,
        'API server is overloaded',
        'Wait a moment and try again'
      );
    }

    if (statusCode === 529) {
      return new APIError(
        'API overloaded',
        529,
        'Too many concurrent requests',
        'Wait a moment and try again'
      );
    }

    return new APIError(
      error.message,
      statusCode,
      'API request failed',
      'Check your network connection and try again'
    );
  }

  return new APIError(
    'Unknown API error',
    undefined,
    'An unexpected error occurred',
    'Try again or check logs for details'
  );
}
