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
  dampedRippleResponse,
  energyAnimationRate,
  energyResponse,
  glbPulseDurationSeconds,
  hueSpectrumMax,
  interpretMood,
  shapeMotionResponse,
  shapeFormResponse,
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

test("shape response preserves endpoints and distinguishes every slider value", () => {
  const responses = Array.from({ length: 101 }, (_, value) => sliderResponse(value));
  assert.equal(responses[0], 0);
  assert.equal(responses[100], 1);
  assert.ok(responses[1] - responses[0] < responses[2] - responses[1]);
  assert.ok(responses[25] > 0.3);
  assert.ok(responses.every((response, index) => index === 0 || response > responses[index - 1]));
  assert.equal(sliderResponse(-1), 0);
  assert.equal(sliderResponse(101), 1);
});

test("energy response activates low and middle settings while preserving both endpoints", () => {
  const responses = [0, 25, 50, 75, 100].map(energyResponse);
  const increments = responses.slice(1).map((value, index) => value - responses[index]);
  assert.equal(responses[0], 0);
  assert.equal(responses[4], 1.02);
  assert.ok(responses[1] > 0.43 && responses[1] < 0.46);
  assert.ok(responses[2] > 0.68 && responses[2] < 0.7);
  assert.ok(
    increments.every((increment, index) => index === 0 || increment < increments[index - 1]),
  );
  assert.equal(energyResponse(-1), 0);
  assert.equal(energyResponse(101), 1.02);
});

test("energy animation stays gradual at low settings and accelerates at the high end", () => {
  const rates = [0, 25, 50, 75, 100].map((value) => energyAnimationRate(energyResponse(value)));
  const increments = rates.slice(1).map((value, index) => value - rates[index]);
  assert.equal(rates[0], 0.02);
  assert.ok(rates[1] > 1.1 && rates[1] < 1.14);
  assert.ok(rates[4] > 4.24 && rates[4] < 4.28);
  assert.ok(increments[3] > increments[2]);
});

test("shape form becomes more defined through the middle and extends the high end", () => {
  const responses = [0, 25, 50, 60, 80, 100].map(shapeFormResponse);
  assert.equal(responses[0], 0);
  assert.ok(responses[2] > 0.88 && responses[2] < 0.91);
  assert.ok(responses[3] > 1.05 && responses[3] < 1.08);
  assert.ok(responses[4] > 1.35 && responses[4] < 1.4);
  assert.ok(Math.abs(responses[5] - 1.68) < 1e-12);
  assert.ok(responses.every((response, index) => index === 0 || response > responses[index - 1]));
});

test("shape gates energy deformation while preserving motion at both shape endpoints", () => {
  const responses = [0, 10, 25, 50, 75, 100].map(shapeMotionResponse);
  assert.equal(responses[0], 0);
  assert.ok(responses[1] > 0.08 && responses[1] < 0.1);
  assert.ok(shapeMotionResponse(1) < (shapeMotionResponse(5) - shapeMotionResponse(1)) * 0.25);
  assert.equal(responses[5], 1.05);
  assert.ok(responses.every((response, index) => index === 0 || response > responses[index - 1]));
  assert.equal(shapeMotionResponse(-1), 0);
  assert.equal(shapeMotionResponse(101), 1.05);
});

test("ripple trough damping stays smooth while preserving stronger outward motion", () => {
  const step = 0.0001;
  const leftSlope = (dampedRippleResponse(0) - dampedRippleResponse(-step)) / step;
  const rightSlope = (dampedRippleResponse(step) - dampedRippleResponse(0)) / step;
  assert.ok(Math.abs(leftSlope - rightSlope) < 0.01);
  assert.ok(dampedRippleResponse(-0.2) > -0.2);
  assert.ok(dampedRippleResponse(0.2) > dampedRippleResponse(-0.2));
  assert.equal(dampedRippleResponse(0), 0);
});

test("GLB pulse duration slows with lower energy and stays within the intended range", () => {
  assert.equal(glbPulseDurationSeconds(0), 4);
  assert.equal(glbPulseDurationSeconds(100), 1.96);
  const durations = [0, 25, 50, 75, 100].map(glbPulseDurationSeconds);
  assert.ok(durations.every((duration, index) => index === 0 || duration < durations[index - 1]));
  assert.ok(glbPulseDurationSeconds(50) > 2.62 && glbPulseDurationSeconds(50) < 2.65);
  assert.equal(glbPulseDurationSeconds(-1), 4);
  assert.equal(glbPulseDurationSeconds(101), 1.96);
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
