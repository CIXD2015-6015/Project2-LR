import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/mood.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext },
}).outputText;
const { band, displayedHue, hueSpectrumMax, interpretMood } = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);
const settings = (shape, energy, hue, invert = false) => ({ shape, energy, hue, invert });

test("the open hue spectrum has distinct red and pink endpoints and covers every tone", () => {
  assert.equal(interpretMood(settings(50, 50, 0)).tone, "red");
  assert.equal(interpretMood(settings(50, 50, hueSpectrumMax)).tone, "pink");
  const tones = new Set();
  for (let hue = 0; hue <= hueSpectrumMax; hue++) {
    tones.add(interpretMood(settings(50, 50, hue)).tone);
  }
  assert.equal(tones.size, 8);
  assert.equal(displayedHue(settings(50, 50, hueSpectrumMax, true)), 150);
});

test("activation and tension boundaries match the specified ranges", () => {
  for (const [value, expected] of [
    [0, 0],
    [33, 0],
    [34, 1],
    [66, 1],
    [67, 2],
    [100, 2],
  ]) {
    assert.equal(band(value), expected);
  }
});

test("all nine energy/tension categories and all eight hue families are interpreted", () => {
  const categories = new Set();
  const hues = [0, 30, 60, 120, 180, 220, 280, 320];
  for (const shape of [0, 50, 100]) {
    for (const energy of [0, 50, 100]) {
      for (const hue of hues) {
        const input = settings(shape, energy, hue);
        const result = interpretMood(input);
        assert.equal(result.words.length, 3);
        assert.equal(new Set(result.words).size, 3);
        assert.ok(result.explanation.includes(result.tone));
        assert.deepEqual(result, interpretMood(input));
        categories.add(result.words.slice(0, 2).join(", "));
      }
    }
  }
  assert.equal(categories.size, 9);
  assert.equal(new Set(hues.map((hue) => interpretMood(settings(50, 50, hue)).tone)).size, 8);
});

test("invert uses the displayed complementary hue without changing the main category", () => {
  for (let hue = 0; hue < 360; hue++) {
    const original = settings(85, 95, hue);
    const inverted = { ...original, invert: true };
    assert.equal(displayedHue(inverted), (hue + 180) % 360);
    assert.deepEqual(
      interpretMood(inverted),
      interpretMood({ ...original, hue: (hue + 180) % 360 }),
    );
    assert.deepEqual(
      interpretMood(original).words.slice(0, 2),
      interpretMood(inverted).words.slice(0, 2),
    );
    assert.deepEqual(original, settings(85, 95, hue));
  }
});

test("representative low- and high-activation results differ", () => {
  assert.deepEqual(interpretMood(settings(0, 0, 220)).words, ["Calm", "Content", "Peaceful"]);
  assert.deepEqual(interpretMood(settings(100, 100, 0)).words, ["Intense", "Tense", "Agitated"]);
  assert.deepEqual(interpretMood(settings(100, 100, 60)).words, [
    "Intense",
    "Tense",
    "Overstimulated",
  ]);
});
