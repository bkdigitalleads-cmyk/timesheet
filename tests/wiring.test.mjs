// Checks on how a few screens are wired (read as text, since they need React Native to run).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('calculator: the box being typed in comes up above the keyboard', () => {
  assert.match(read('src/screens/Calculator.tsx'), /<ScrollView automaticallyAdjustKeyboardInsets /);
});
