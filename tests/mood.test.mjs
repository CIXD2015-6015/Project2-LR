import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/mood.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext },
}).outputText;
const {
  band,
  displayedHue,
  glbPulseDurationSeconds,
  hueSpectrumMax,
  interpretMood,
  sliderResponse,
} = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);
const settings = (shape, energy, hue, invert = false, multi = true) => ({
  shape,
  energy,
  hue,
  invert,
  multi,
});

test("the open hue spectrum has distinct red and pink endpoints and covers every tone", () => {
  assert.equal(interpretMood(settings(50, 50, 0)).tone, "red");
  assert.equal(interpretMood(settings(50, 50, hueSpectrumMax)).tone, "pink");
  const tones = new Set();
  const explanations = new Set();
  for (let hue = 0; hue <= hueSpectrumMax; hue++) {
    const result = interpretMood(settings(50, 50, hue));
    tones.add(result.tone);
    explanations.add(result.explanation);
  }
  assert.equal(tones.size, 12);
  assert.equal(explanations.size, hueSpectrumMax + 1);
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

test("shape and energy responses preserve endpoints and distinguish every slider value", () => {
  const responses = Array.from({ length: 101 }, (_, value) => sliderResponse(value));
  assert.equal(responses[0], 0);
  assert.equal(responses[100], 1);
  assert.ok(responses[25] > 0.34);
  assert.ok(responses.every((response, index) => index === 0 || response > responses[index - 1]));
  assert.equal(sliderResponse(-1), 0);
  assert.equal(sliderResponse(101), 1);
});

test("GLB pulse duration slows with lower energy and stays within the intended range", () => {
  assert.equal(glbPulseDurationSeconds(0), 4);
  assert.equal(glbPulseDurationSeconds(100), 2);
  const durations = [0, 25, 50, 75, 100].map(glbPulseDurationSeconds);
  assert.ok(durations.every((duration, index) => index === 0 || duration < durations[index - 1]));
  assert.ok(Math.abs(glbPulseDurationSeconds(50) - 2.72) < 1e-10);
  assert.equal(glbPulseDurationSeconds(-1), 4);
  assert.equal(glbPulseDurationSeconds(101), 2);
});

test("all 108 energy, shape, and hue combinations produce distinct word triplets", () => {
  const combinations = new Set();
  const tones = new Set();
  const hues = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
  for (const shape of [0, 50, 100]) {
    for (const energy of [0, 50, 100]) {
      for (const hue of hues) {
        const input = settings(shape, energy, hue);
        const result = interpretMood(input);
        assert.equal(result.words.length, 3);
        assert.equal(new Set(result.words).size, 3);
        assert.ok(result.explanation.includes(result.tone));
        assert.deepEqual(result, interpretMood(input));
        combinations.add(result.words.join(", "));
        tones.add(result.tone);
      }
    }
  }
  assert.equal(combinations.size, 108);
  assert.equal(tones.size, 12);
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

test("turning Multi off keeps the same personalized reflection", () => {
  for (let hue = 0; hue <= hueSpectrumMax; hue += 15) {
    const multi = settings(48, 72, hue, false, true);
    const single = settings(48, 72, hue, false, false);
    assert.deepEqual(interpretMood(single), interpretMood(multi));
  }
});

test("the result-page summary stays concise while describing form and motion", () => {
  const result = interpretMood(settings(50, 50, 180));
  assert.equal(result.summary, "Organic, uneven form with steady, flowing movement.");
  assert.ok(result.summary.length < result.explanation.length);
});

test("representative low- and high-activation results differ", () => {
  assert.deepEqual(interpretMood(settings(0, 0, 220)).words, ["Calm", "Content", "Serene"]);
  assert.deepEqual(interpretMood(settings(100, 100, 0)).words, ["Intense", "Tense", "Agitated"]);
  assert.deepEqual(interpretMood(settings(100, 100, 60)).words, [
    "Intense",
    "Tense",
    "Overstimulated",
  ]);
});
