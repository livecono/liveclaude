import { describe, it, expect, beforeEach, afterEach, vi, beforeAll, afterAll } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

// We need to test filesystem tools with a mock config
// Create a test directory and mock the config to use it

describe('Filesystem Tools', () => {
  let testDir: string;

  beforeAll(() => {
    testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'liveclaude-fs-test-'));
  });

  afterAll(() => {
    fs.rmSync(testDir, { recursive: true, force: true });
  });

  beforeEach(() => {
    // Clean test directory between tests
    const files = fs.readdirSync(testDir);
    for (const file of files) {
      fs.rmSync(path.join(testDir, file), { recursive: true, force: true });
    }

    // Mock the config module
    vi.doMock('../config.js', () => ({
      getConfig: () => ({
        workingDirectory: testDir,
        maxFileSize: 1024 * 1024,
      }),
    }));
  });

  afterEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
  });

  describe('readFile', () => {
    it('should read entire file', async () => {
      const filePath = path.join(testDir, 'test.txt');
      fs.writeFileSync(filePath, 'Hello, World!');

      const { readFile } = await import('../tools/filesystem.js');
      const result = await readFile({ path: 'test.txt' });

      expect(result.success).toBe(true);
      expect(result.output).toBe('Hello, World!');
    });

    it('should read specific line range', async () => {
      const filePath = path.join(testDir, 'lines.txt');
      fs.writeFileSync(filePath, 'Line 1\nLine 2\nLine 3\nLine 4\nLine 5');

      const { readFile } = await import('../tools/filesystem.js');
      const result = await readFile({ path: 'lines.txt', start_line: 2, end_line: 4 });

      expect(result.success).toBe(true);
      expect(result.output).toBe('Line 2\nLine 3\nLine 4');
    });

    it('should return error for non-existent file', async () => {
      const { readFile } = await import('../tools/filesystem.js');
      const result = await readFile({ path: 'nonexistent.txt' });

      expect(result.success).toBe(false);
      expect(result.error).toContain('FILE_NOT_FOUND');
    });

    it('should detect binary files', async () => {
      const filePath = path.join(testDir, 'binary.bin');
      fs.writeFileSync(filePath, Buffer.from([0x00, 0x01, 0x02, 0x03]));

      const { readFile } = await import('../tools/filesystem.js');
      const result = await readFile({ path: 'binary.bin' });

      expect(result.success).toBe(false);
      expect(result.error).toContain('BINARY_FILE');
    });
  });

  describe('writeFile', () => {
    it('should write new file', async () => {
      const { writeFile } = await import('../tools/filesystem.js');
      const result = await writeFile({ path: 'new.txt', content: 'New content' });

      expect(result.success).toBe(true);
      expect(fs.readFileSync(path.join(testDir, 'new.txt'), 'utf-8')).toBe('New content');
    });

    it('should create parent directories', async () => {
      const { writeFile } = await import('../tools/filesystem.js');
      const result = await writeFile({
        path: 'subdir/deep/file.txt',
        content: 'Deep content',
      });

      expect(result.success).toBe(true);
      expect(fs.existsSync(path.join(testDir, 'subdir/deep/file.txt'))).toBe(true);
    });

    it('should overwrite existing file', async () => {
      const filePath = path.join(testDir, 'existing.txt');
      fs.writeFileSync(filePath, 'Old content');

      const { writeFile } = await import('../tools/filesystem.js');
      const result = await writeFile({ path: 'existing.txt', content: 'New content' });

      expect(result.success).toBe(true);
      expect(fs.readFileSync(filePath, 'utf-8')).toBe('New content');
    });
  });

  describe('editFile', () => {
    it('should replace unique string', async () => {
      const filePath = path.join(testDir, 'edit.txt');
      fs.writeFileSync(filePath, 'Hello, World!');

      const { editFile } = await import('../tools/filesystem.js');
      const result = await editFile({
        path: 'edit.txt',
        old_string: 'World',
        new_string: 'Universe',
      });

      expect(result.success).toBe(true);
      expect(fs.readFileSync(filePath, 'utf-8')).toBe('Hello, Universe!');
    });

    it('should fail if string not found', async () => {
      const filePath = path.join(testDir, 'edit.txt');
      fs.writeFileSync(filePath, 'Hello, World!');

      const { editFile } = await import('../tools/filesystem.js');
      const result = await editFile({
        path: 'edit.txt',
        old_string: 'NotFound',
        new_string: 'Replacement',
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('not found');
    });

    it('should fail if string is not unique', async () => {
      const filePath = path.join(testDir, 'edit.txt');
      fs.writeFileSync(filePath, 'Hello Hello Hello');

      const { editFile } = await import('../tools/filesystem.js');
      const result = await editFile({
        path: 'edit.txt',
        old_string: 'Hello',
        new_string: 'Hi',
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain('3 times');
    });
  });

  describe('listDirectory', () => {
    it('should list directory contents', async () => {
      fs.writeFileSync(path.join(testDir, 'file1.txt'), 'content');
      fs.writeFileSync(path.join(testDir, 'file2.txt'), 'content');
      fs.mkdirSync(path.join(testDir, 'subdir'));

      const { listDirectory } = await import('../tools/filesystem.js');
      const result = await listDirectory({ path: '.' });

      expect(result.success).toBe(true);
      expect(result.output).toContain('[DIR] subdir');
      expect(result.output).toContain('[FILE] file1.txt');
      expect(result.output).toContain('[FILE] file2.txt');
    });

    it('should show directories first', async () => {
      fs.writeFileSync(path.join(testDir, 'aaa.txt'), 'content');
      fs.mkdirSync(path.join(testDir, 'zzz'));

      const { listDirectory } = await import('../tools/filesystem.js');
      const result = await listDirectory({ path: '.' });

      expect(result.success).toBe(true);
      const lines = result.output.split('\n');
      expect(lines[0]).toContain('[DIR]');
    });

    it('should return error for non-existent directory', async () => {
      const { listDirectory } = await import('../tools/filesystem.js');
      const result = await listDirectory({ path: 'nonexistent' });

      expect(result.success).toBe(false);
      expect(result.error).toContain('FILE_NOT_FOUND');
    });
  });

  describe('searchFiles', () => {
    it('should find files matching pattern', async () => {
      fs.writeFileSync(path.join(testDir, 'file1.ts'), 'content');
      fs.writeFileSync(path.join(testDir, 'file2.ts'), 'content');
      fs.writeFileSync(path.join(testDir, 'file.js'), 'content');

      const { searchFiles } = await import('../tools/filesystem.js');
      const result = await searchFiles({ pattern: '*.ts' });

      expect(result.success).toBe(true);
      expect(result.output).toContain('file1.ts');
      expect(result.output).toContain('file2.ts');
      expect(result.output).not.toContain('file.js');
    });

    it('should search recursively with ** pattern', async () => {
      fs.mkdirSync(path.join(testDir, 'src'));
      fs.mkdirSync(path.join(testDir, 'src/nested'));
      fs.writeFileSync(path.join(testDir, 'src/deep.ts'), 'content');
      fs.writeFileSync(path.join(testDir, 'src/nested/deeper.ts'), 'content');

      const { searchFiles } = await import('../tools/filesystem.js');
      const result = await searchFiles({ pattern: '**/*.ts' });

      expect(result.success).toBe(true);
      expect(result.output).toContain('deep.ts');
      expect(result.output).toContain('deeper.ts');
    });

    it('should return message when no files match', async () => {
      const { searchFiles } = await import('../tools/filesystem.js');
      const result = await searchFiles({ pattern: '*.xyz' });

      expect(result.success).toBe(true);
      expect(result.output).toContain('No files found');
    });
  });
});
