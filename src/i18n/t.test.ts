import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { MK } from './mk';
import { setLanguage, t, tn } from './t';
import { parseLanguageChoice, resolveLanguage } from './language';

afterEach(() => setLanguage('en'));

describe('t', () => {
  it('speaks English by default and fills in braces', () => {
    expect(t('Deleted {amount}', { amount: '5 ден' })).toBe('Deleted 5 ден');
  });
  it('picks the form for a count', () => {
    expect(tn(1, '{n} entry', '{n} entries')).toBe('1 entry');
    expect(tn(3, '{n} entry', '{n} entries')).toBe('3 entries');
  });
  it('falls back to English for a text without a translation', () => {
    setLanguage('mk');
    expect(t('No such text anywhere')).toBe('No such text anywhere');
  });
});

describe('language choice', () => {
  it('follows the device unless set', () => {
    expect(resolveLanguage('system', ['mk-MK', 'en'])).toBe('mk');
    expect(resolveLanguage('system', ['en-US'])).toBe('en');
    expect(resolveLanguage('en', ['mk'])).toBe('en');
    expect(parseLanguageChoice('fr')).toBe('system');
  });
});

// Every text given to t() or tn() in the code, read from the source.
function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}
const STRING = String.raw`'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"`;
const unquote = (s: string) => s.slice(1, -1).replace(/\\(.)/g, '$1');
const braces = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

const files = sourceFiles(join(__dirname, '..')).filter((f) => !f.includes('/i18n/'));
const keys = new Map<string, string>();
const dynamic: string[] = [];
for (const file of files) {
  const src = readFileSync(file, 'utf8');
  for (const m of src.matchAll(new RegExp(String.raw`\btx?\(\s*(${STRING})`, 'g'))) keys.set(unquote(m[1]), file);
  for (const m of src.matchAll(new RegExp(String.raw`\btn\(\s*[^,]+,\s*(${STRING})\s*,\s*(${STRING})`, 'g'))) {
    keys.set(unquote(m[1]), file);
    keys.set(unquote(m[2]), file);
  }
  for (const m of src.matchAll(/\bt\(\s*`/g)) dynamic.push(`${file} @${m.index}`);
}

describe('the Macedonian translation', () => {
  it('has found the texts', () => {
    expect(keys.size).toBeGreaterThan(0);
  });
  it('never builds a text to translate from pieces', () => {
    expect(dynamic).toEqual([]);
  });
  it('covers every text, with the same braces', () => {
    const missing = [...keys.keys()].filter((k) => !(k in MK));
    expect(missing).toEqual([]);
    const mismatched = [...keys.keys()].filter((k) => k in MK && braces(k).join() !== braces(MK[k]).join());
    expect(mismatched).toEqual([]);
  });
  it('has no leftover translations', () => {
    expect(Object.keys(MK).filter((k) => !keys.has(k))).toEqual([]);
  });
});
