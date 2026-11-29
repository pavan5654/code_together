import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildConvertedFilename,
  getStarterTemplate,
  EXECUTABLE_LANGUAGES,
} from '../src/utils/languages.js';

describe('Frontend Language Utilities', () => {
  it('updates file extensions cleanly when switching across C++, Python, Java, JavaScript, and C', () => {
    assert.equal(buildConvertedFilename('main.cpp', 'python'), 'main.py');
    assert.equal(buildConvertedFilename('main.py', 'java'), 'Main.java');
    assert.equal(buildConvertedFilename('Main.java', 'javascript'), 'main.js');
    assert.equal(buildConvertedFilename('main.js', 'c'), 'main.c');
    assert.equal(buildConvertedFilename('main.c', 'cpp'), 'main.cpp');
  });

  it('avoids duplicate filenames in the same workspace', () => {
    assert.equal(
      buildConvertedFilename('main.cpp', 'python', ['main.py', 'README.md']),
      'main-2.py'
    );
  });

  it('provides non-empty starter templates for all executable languages', () => {
    for (const lang of EXECUTABLE_LANGUAGES) {
      const tpl = getStarterTemplate(lang);
      assert.ok(tpl.trim().length > 0, `Missing starter template for ${lang}`);
    }
  });
});

