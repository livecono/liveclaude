import { describe, it, expect } from 'vitest';
import {
  LiveClaudeError,
  APIError,
  FileSystemError,
  SecurityError,
  CommandError,
  handleAPIError,
} from '../errors.js';

describe('Error Classes', () => {
  describe('LiveClaudeError', () => {
    it('should format error message with code', () => {
      const error = new LiveClaudeError('Test error', 'TEST_ERROR');
      expect(error.format()).toContain('[TEST_ERROR]');
      expect(error.format()).toContain('Test error');
    });

    it('should include cause and recommendation when provided', () => {
      const error = new LiveClaudeError(
        'Test error',
        'TEST_ERROR',
        'Something went wrong',
        'Try again'
      );
      const formatted = error.format();
      expect(formatted).toContain('Cause: Something went wrong');
      expect(formatted).toContain('Recommendation: Try again');
    });
  });

  describe('FileSystemError', () => {
    it('should create fileNotFound error', () => {
      const error = FileSystemError.fileNotFound('/path/to/file');
      expect(error.code).toBe('FILE_NOT_FOUND');
      expect(error.format()).toContain('/path/to/file');
    });

    it('should create permissionDenied error', () => {
      const error = FileSystemError.permissionDenied('/path/to/file');
      expect(error.code).toBe('PERMISSION_DENIED');
    });

    it('should create fileTooLarge error with size info', () => {
      const error = FileSystemError.fileTooLarge('/file', 2 * 1024 * 1024, 1024 * 1024);
      expect(error.code).toBe('FILE_TOO_LARGE');
      expect(error.format()).toContain('2048');
      expect(error.format()).toContain('1024');
    });

    it('should create binaryFile error', () => {
      const error = FileSystemError.binaryFile('/path/to/binary');
      expect(error.code).toBe('BINARY_FILE');
    });
  });

  describe('SecurityError', () => {
    it('should create pathTraversal error', () => {
      const error = SecurityError.pathTraversal('../../../etc/passwd');
      expect(error.code).toBe('PATH_TRAVERSAL');
    });

    it('should create dangerousCommand error', () => {
      const error = SecurityError.dangerousCommand('rm -rf /', 'Dangerous deletion');
      expect(error.code).toBe('DANGEROUS_COMMAND');
    });
  });

  describe('CommandError', () => {
    it('should create timeout error', () => {
      const error = CommandError.timeout('long-running-command', 30000);
      expect(error.code).toBe('COMMAND_TIMEOUT');
      expect(error.format()).toContain('30');
    });

    it('should create executionFailed error', () => {
      const error = CommandError.executionFailed('failing-cmd', 1, 'error output');
      expect(error.code).toBe('COMMAND_FAILED');
      expect(error.stderr).toBe('error output');
    });
  });

  describe('handleAPIError', () => {
    it('should handle 401 authentication error', () => {
      const error = new Error('Unauthorized') as Error & { status: number };
      error.status = 401;
      const result = handleAPIError(error);
      expect(result.statusCode).toBe(401);
      expect(result.format()).toContain('Authentication');
    });

    it('should handle 429 rate limit error', () => {
      const error = new Error('Too many requests') as Error & { status: number };
      error.status = 429;
      const result = handleAPIError(error);
      expect(result.statusCode).toBe(429);
      expect(result.format()).toContain('Rate limit');
    });

    it('should handle 503 service unavailable', () => {
      const error = new Error('Service unavailable') as Error & { status: number };
      error.status = 503;
      const result = handleAPIError(error);
      expect(result.statusCode).toBe(503);
    });

    it('should handle unknown errors', () => {
      const result = handleAPIError('not an error');
      expect(result.message).toContain('Unknown');
    });
  });
});
