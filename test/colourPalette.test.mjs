import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  defaultPaletteColours,
  paletteColours,
  addCustomColour,
  removeCustomColour,
  isDefaultColour,
  customColoursFromSettings,
  hexColourFromInput,
} from '../src/renderer/colourPalette.mjs';

test('the defaults are the chosen eleven colours in order', () => {
  assert.deepEqual(defaultPaletteColours, ['#ff0000', '#ff9000', '#fff600', '#37ff00', '#00aeff', '#0026ff', '#cc00ff', '#ff0dd7', '#946000', '#000000', '#c8c8c8']);
});

test('the palette always starts with every default, then the added colours', () => {
  assert.deepEqual(paletteColours(['#123456']), [...defaultPaletteColours, '#123456']);
  assert.deepEqual(paletteColours([]), defaultPaletteColours);
});

test('any number of colours can be added', () => {
  let customColours = [];
  for (let index = 0; index < 40; index++) customColours = addCustomColour(customColours, `#1234${String(index).padStart(2, '0')}`);
  assert.equal(customColours.length, 40);
});

test('adding a default or an already added colour changes nothing', () => {
  assert.deepEqual(addCustomColour(['#123456'], '#FF0000'), ['#123456']);
  assert.deepEqual(addCustomColour(['#123456'], '#123456'), ['#123456']);
});

test('only added colours can be removed, never a default', () => {
  assert.deepEqual(removeCustomColour(['#123456', '#abcdef'], '#123456'), ['#abcdef']);
  assert.equal(isDefaultColour('#946000'), true);
  assert.equal(isDefaultColour('#123456'), false);
});

test('colours added under the old palette carry over, minus the defaults', () => {
  assert.deepEqual(customColoursFromSettings({ colourPalette: ['#ff0000', '#123456'] }), ['#123456']);
  assert.deepEqual(customColoursFromSettings({ customColours: ['#abcdef'] }), ['#abcdef']);
  assert.deepEqual(customColoursFromSettings({}), []);
});

test('typed hex codes are accepted with or without a hash, in any case', () => {
  assert.equal(hexColourFromInput('FF0000'), '#ff0000');
  assert.equal(hexColourFromInput(' #00AeFf '), '#00aeff');
});

test('typed text that is not a six digit hex code is refused', () => {
  for (const typedText of ['', 'FF00', 'FF00000', 'GG0000', 'red']) assert.equal(hexColourFromInput(typedText), null);
});
