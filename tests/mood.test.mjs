import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/mood.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext },
}).outputText;
const {
  advanceShapePhase,
  animationDeltaSeconds,
  band,
  dampToward,
  dampedRippleResponse,
  energyAnimationRate,
  energyMovementResponse,
  energyResponse,
  energyRotationRate,
  glbPulseDurationSeconds,
  hueSpectrumMax,
  initialSettings,
  interpretMood,
  orderReflectionWords,
  largeSpikeResponse,
  neonAccentHueVariation,
  neonAccentBlendEnd,
  neonAccentBlendScale,
  neonAccentBlendStart,
  neonBrightnessCeiling,
  neonBrightnessScale,
  neonGlossScale,
  neonHueFlowScale,
  neonMultiAccentBlendEnd,
  neonMultiAccentBlendScale,
  neonMultiAccentBlendStart,
  neonOffPaletteHsv,
  neonOffGreenBrightnessScale,
  neonOffHueBrightnessScale,
  neonOffPaletteStops,
  neonPaletteHue,
  interpolateHue,
  neonSecondAccentHueOffset,
  neonThirdAccentHueOffset,
  neonPastelBlend,
  neonSaturationScale,
  normalizeHue,
  wrapNeonOffHue,
  orbFramingRadius,
  shapeBaseRadius,
  shapeMotionResponse,
  shapeFormResponse,
  shapeSharpnessResponse,
  sliderResponse,
} = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`);
const settings = (shape, energy, hue, overrides = {}) => ({
  ...initialSettings,
  neon: true,
  shape,
  energy,
  hue,
  ...overrides,
});

test("new Moodprints default to Neon and Multi on", () => {
  assert.equal(initialSettings.neon, true);
  assert.equal(initialSettings.multi, true);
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

test("emotion words and explanations respond to each ten-point energy and shape step", () => {
  const energyWords = new Set();
  const shapeWords = new Set();
  const energyExplanations = new Set();
  const shapeExplanations = new Set();
  for (let value = 0; value <= 90; value += 10) {
    const energyResult = interpretMood(settings(50, value, 180));
    const shapeResult = interpretMood(settings(value, 50, 180));
    energyWords.add(energyResult.words[0]);
    shapeWords.add(shapeResult.words[1]);
    energyExplanations.add(energyResult.explanation);
    shapeExplanations.add(shapeResult.explanation);
  }
  assert.equal(energyWords.size, 10);
  assert.equal(shapeWords.size, 10);
  assert.equal(energyExplanations.size, 10);
  assert.equal(shapeExplanations.size, 10);

  const shape70 = interpretMood(settings(70, 85, 180));
  const shape100 = interpretMood(settings(100, 85, 180));
  assert.notEqual(shape70.words[1], shape100.words[1]);
  assert.equal(shape70.words[0], shape100.words[0]);
  assert.equal(shape70.words[2], shape100.words[2]);
  assert.notEqual(
    interpretMood(settings(70, 70, 180)).words[0],
    interpretMood(settings(70, 100, 180)).words[0],
  );
});

test("the ten-by-ten energy and shape grid contains 100 distinct word pairs", () => {
  const pairs = new Set();
  for (let energy = 0; energy <= 90; energy += 10) {
    for (let shape = 0; shape <= 90; shape += 10) {
      pairs.add(
        interpretMood(settings(shape, energy, 180))
          .words.slice(0, 2)
          .join(" · "),
      );
    }
  }
  assert.equal(pairs.size, 100);
});

test("Neon and Multi change wording and Multi controls word count", () => {
  const palettes = [
    { neon: false, multi: false },
    { neon: false, multi: true },
    { neon: true, multi: false },
    { neon: true, multi: true },
  ].map((palette) => interpretMood(settings(50, 50, 180, palette)));
  assert.ok(neonSaturationScale(true) < 1 && neonSaturationScale(true) > 0.97);
  assert.ok(neonSaturationScale(false) > neonSaturationScale(true));
  assert.equal(neonSaturationScale(false), 1);
  assert.equal(neonBrightnessScale(true), 1);
  assert.ok(neonBrightnessScale(false) > 1 && neonBrightnessScale(false) < 2.5);
  assert.ok(neonBrightnessCeiling(false) === 0.9393);
  assert.equal(neonPastelBlend(true), 0);
  assert.equal(neonPastelBlend(false), 0);
  assert.ok(neonGlossScale(false) < neonGlossScale(true));
  assert.ok(neonAccentBlendScale(false) < neonAccentBlendScale(true));
  assert.ok(neonMultiAccentBlendScale(false) > 0.9);
  assert.ok(neonMultiAccentBlendScale(false) > neonAccentBlendScale(false));
  assert.ok(neonMultiAccentBlendScale(false) < neonMultiAccentBlendScale(true));
  assert.ok(neonMultiAccentBlendStart(false) < neonAccentBlendStart(false));
  assert.ok(neonMultiAccentBlendEnd(false) < neonAccentBlendEnd(false));
  assert.ok(neonSecondAccentHueOffset(false, false) < neonThirdAccentHueOffset(false, false));
  assert.equal(neonSecondAccentHueOffset(false, true), 0.25);
  assert.equal(neonThirdAccentHueOffset(false, true), 0.25);
  assert.equal(neonSecondAccentHueOffset(true, false), 0.25);
  assert.equal(neonThirdAccentHueOffset(true, false), 0.25);
  assert.ok(neonAccentHueVariation(false) < neonAccentHueVariation(true));
  assert.ok(neonHueFlowScale(false, false) < neonHueFlowScale(false, true));
  assert.ok(neonHueFlowScale(false, true) < neonHueFlowScale(true, false));
  assert.ok(neonAccentBlendStart(false) < neonAccentBlendStart(true));
  assert.ok(neonAccentBlendEnd(false) > neonAccentBlendEnd(true));
  assert.deepEqual(palettes.map(({ words }) => words.length), [2, 3, 2, 3]);
  assert.deepEqual(
    palettes.map(({ words }) => words),
    [
      ["Curious", "Expressive"],
      ["Curious", "Intentional", "Alert"],
      ["Keen", "Expressive"],
      ["Keen", "Intentional", "Uncertain"],
    ],
  );
  assert.equal(new Set(palettes.map(({ words }) => words.join(" · "))).size, 4);
});

test("Neon off uses the jewel-tone swatches and keeps the hue slider ordered", () => {
  const hues = Array.from({ length: hueSpectrumMax + 1 }, (_, hue) => hue / 360);
  const mappedOffHues = hues.map((hue) => neonPaletteHue(hue, false));
  assert.deepEqual(
    neonOffPaletteStops.map(({ hue, color }) => [hue, color]),
    [
      [0, "#800020"],
      [24, "#A8491A"],
      [45, "#B58B24"],
      [120, "#014421"],
      [175, "#006477"],
      [205, "#005080"],
      [230, "#233B8B"],
      [270, "#492078"],
      [330, "#80164D"],
    ],
  );
  assert.deepEqual(
    [0, 24, 45, 120, 175, 205, 230, 270, 330].map((hue) => {
      const paletteHue = neonOffPaletteHsv(hue)[0];
      return Math.round(paletteHue * 360);
    }),
    [356, 9, 32, 136, 199, 218, 233, 258, 341],
  );
  assert.deepEqual(
    neonOffPaletteStops.map(({ hue }) =>
      neonOffPaletteHsv(hue)
        .slice(1)
        .map((channel) => Number(channel.toFixed(3))),
    ),
    [
      [1, 0.216],
      [0.974, 0.392],
      [0.962, 0.462],
      [0.995, 0.058],
      [1, 0.184],
      [1, 0.216],
      [0.935, 0.258],
      [0.923, 0.188],
      [0.963, 0.216],
    ],
  );
  assert.equal(wrapNeonOffHue(-10), 320);
  assert.equal(wrapNeonOffHue(335), 5);
  const circularDistance = (first, second) => {
    const difference = Math.abs(first - second);
    return Math.min(difference, 1 - difference);
  };
  assert.ok(
    mappedOffHues.every(
      (hue, index) =>
        index === 0 || circularDistance(hue, mappedOffHues[index - 1]) <= 1.6 / 360 + 1e-12,
    ),
  );
  assert.ok(hues.every((hue) => Math.abs(neonPaletteHue(hue, true) - hue) < 1e-12));
  assert.equal(neonSaturationScale(false), 1);
  assert.equal(neonBrightnessScale(false), 2.424);
  assert.ok(neonGlossScale(false) < neonGlossScale(true));
  assert.ok(neonAccentBlendScale(false) < neonAccentBlendScale(true));
});

test("hue transitions take the short path across the red seam", () => {
  const transition = Array.from({ length: 5 }, (_, index) =>
    Math.round(interpolateHue(0, 356 / 360, index / 4) * 360),
  );
  assert.deepEqual(transition, [0, 359, 358, 357, 356]);
});

test("the tiny Neon-off warm-hue brightness trim fades out smoothly", () => {
  assert.equal(neonOffHueBrightnessScale(0), 0.99);
  assert.equal(neonOffHueBrightnessScale(24), 0.99);
  assert.equal(neonOffHueBrightnessScale(45), 0.9725);
  assert.ok(neonOffHueBrightnessScale(60) > 0.98);
  assert.ok(neonOffHueBrightnessScale(80) > 1);
  assert.ok(neonOffHueBrightnessScale(100) > neonOffHueBrightnessScale(80));
  assert.ok(Math.abs(neonOffHueBrightnessScale(120) - 1.025) < 1e-12);
  assert.ok(Math.abs(neonOffHueBrightnessScale(130) - 1.025) < 1e-12);
  assert.equal(neonOffHueBrightnessScale(145), 1);
  assert.equal(neonOffHueBrightnessScale(52.5), 0.9775);
  assert.ok(neonOffHueBrightnessScale(65) > 0.99);
  assert.ok(neonOffHueBrightnessScale(65) < 1);
});

test("Neon-off palette hue remains smooth across the hue slider", () => {
  const circularDistance = (first, second) => {
    const difference = Math.abs(first - second);
    return Math.min(difference, 1 - difference);
  };
  for (let hue = 0; hue < hueSpectrumMax; hue += 1) {
    const currentHue = neonPaletteHue(hue / 360, false);
    const nextHue = neonPaletteHue((hue + 1) / 360, false);
    assert.ok(circularDistance(currentHue, nextHue) <= 1.6 / 360 + 1e-12);
  }
});

test("the full grid yields distinct two- and three-word readings", () => {
  const combinations = new Set();
  for (const neon of [false, true]) {
    for (const multi of [false, true]) {
      for (let energy = 0; energy <= 90; energy += 10) {
        for (let shape = 0; shape <= 90; shape += 10) {
          for (let hue = 0; hue <= hueSpectrumMax; hue += 30) {
            const words = interpretMood(settings(shape, energy, hue, { neon, multi })).words;
            assert.equal(words.length, multi ? 3 : 2);
            assert.equal(new Set(words).size, words.length);
            combinations.add(words.join(" · "));
          }
        }
      }
    }
  }
  assert.equal(combinations.size, 2600);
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

test("energy movement speeds rise smoothly and proportionally toward the high end", () => {
  const rates = [0, 25, 50, 75, 92, 100].map((value) =>
    energyAnimationRate(energyMovementResponse(energyResponse(value))),
  );
  const rotationRates = [0, 25, 50, 75, 92, 100].map((value) =>
    energyRotationRate(energyMovementResponse(energyResponse(value))),
  );
  const previousFullEnergy = energyResponse(100);
  const previousFullAnimationRate =
    0.02 + previousFullEnergy * (1 + 1.7 * previousFullEnergy + 0.3 * previousFullEnergy ** 2);
  const previousFullRotationRate =
    0.04 + previousFullEnergy * (0.55 + 0.08 * previousFullEnergy ** 2);
  assert.equal(rates[0], 0.02);
  assert.ok(rates[1] > 0.91 && rates[1] < 0.94);
  assert.ok(Math.abs(rates[4] - previousFullAnimationRate) < 1e-12);
  assert.ok(rates[5] > rates[4]);
  assert.ok(rates.every((rate, index) => index === 0 || rate > rates[index - 1]));
  assert.ok(rotationRates.every((rate, index) => index === 0 || rate > rotationRates[index - 1]));
  assert.ok(Math.abs(rotationRates[4] - previousFullRotationRate) < 1e-12);
  assert.ok(rotationRates[5] > rotationRates[4]);
  assert.ok(rates[4] * animationDeltaSeconds(60_000) < 0.11);
});

test("Energy increases and reversals transition without overshooting", () => {
  const delta = animationDeltaSeconds(16);
  const targetEnergy = energyResponse(100);
  let energy = 0;
  let rate = energyAnimationRate(energyMovementResponse(energy));
  const risingEnergy = [];
  const risingRate = [];
  for (let frame = 0; frame < 120; frame += 1) {
    energy = dampToward(energy, targetEnergy, 8, delta);
    rate = dampToward(rate, energyAnimationRate(energyMovementResponse(energy)), 8, delta);
    risingEnergy.push(energy);
    risingRate.push(rate);
  }
  assert.ok(risingEnergy.every((value, index) => index === 0 || value > risingEnergy[index - 1]));
  assert.ok(risingRate.every((value, index) => index === 0 || value > risingRate[index - 1]));
  assert.ok(risingRate[0] - energyAnimationRate(0) < 0.1);
  assert.ok(
    Math.abs(risingRate.at(-1) - energyAnimationRate(energyMovementResponse(targetEnergy))) < 0.001,
  );

  const fallingEnergy = [];
  const fallingRate = [];
  for (let frame = 0; frame < 120; frame += 1) {
    energy = dampToward(energy, 0, 8, delta);
    rate = dampToward(rate, energyAnimationRate(energyMovementResponse(energy)), 8, delta);
    fallingEnergy.push(energy);
    fallingRate.push(rate);
  }
  assert.ok(fallingEnergy.every((value, index) => index === 0 || value < fallingEnergy[index - 1]));
  assert.ok(fallingRate.every((value, index) => index === 0 || value < fallingRate[index - 1]));
  assert.ok(Math.abs(fallingRate.at(-1) - energyAnimationRate(energyMovementResponse(0))) < 0.001);
});

test("large spikes remain visible at rest and grow with energy", () => {
  assert.equal(largeSpikeResponse(0), 0.6);
  assert.ok(largeSpikeResponse(0.25) > 0.6 && largeSpikeResponse(0.25) < 1);
  assert.equal(largeSpikeResponse(0.75), 1);
  assert.equal(largeSpikeResponse(1), 1);
});

test("orb framing grows monotonically with Shape and accounts for Energy motion", () => {
  const minShapeRadius = orbFramingRadius(shapeFormResponse(0));
  const shapeRadii = [0, 25, 50, 75, 100].map((shape) =>
    orbFramingRadius(shapeFormResponse(shape)),
  );
  const maximumEnergyRadii = [0, 25, 50, 75, 100].map((shape) =>
    orbFramingRadius(shapeFormResponse(shape), 1.02),
  );
  const highEnergyApparentSizes = Array.from({ length: 21 }, (_, index) => {
    const response = shapeFormResponse(index * 5);
    return shapeBaseRadius(response) / orbFramingRadius(response, 1.02);
  });
  assert.equal(minShapeRadius, 2.33);
  assert.ok(
    highEnergyApparentSizes.every(
      (radius, index) => index === 0 || radius > highEnergyApparentSizes[index - 1],
    ),
  );
  assert.ok(shapeRadii.every((radius, index) => index === 0 || radius > shapeRadii[index - 1]));
  assert.ok(shapeRadii[1] > 2.6);
  assert.ok(shapeRadii[4] > 3.6 && shapeRadii[4] < 3.8);
  assert.ok(shapeRadii[4] - shapeRadii[2] < 0.85);
  assert.ok(
    maximumEnergyRadii.every(
      (radius, index) => index === 0 || radius > maximumEnergyRadii[index - 1],
    ),
  );
  const shape70HighEnergyRadius = orbFramingRadius(shapeFormResponse(70), 1.02);
  assert.ok(maximumEnergyRadii[4] / shape70HighEnergyRadius < 1.18);
  assert.equal(orbFramingRadius(shapeFormResponse(0), 1.02), minShapeRadius);
  assert.ok(Math.abs(maximumEnergyRadii[1] - shapeRadii[1]) < 0.01);
  assert.ok(maximumEnergyRadii[4] > 3.7 && maximumEnergyRadii[4] < 3.72);
});

test("the orb base grows gradually on screen as Shape increases", () => {
  const apparentBaseRadii = [0, 25, 50, 75, 100].map((shape) => {
    const response = shapeFormResponse(shape);
    return shapeBaseRadius(response) / orbFramingRadius(response);
  });
  assert.ok(
    apparentBaseRadii.every(
      (radius, index) => index === 0 || radius > apparentBaseRadii[index - 1],
    ),
  );
  const totalGrowth = apparentBaseRadii[4] / apparentBaseRadii[0];
  assert.ok(totalGrowth > 1.01 && totalGrowth < 1.02);
});

test("energy framing stays linked to Shape while limiting low-energy zoom", () => {
  const maximumShape = shapeFormResponse(100);
  const lowEnergyRadius = orbFramingRadius(maximumShape, 0);
  const highEnergyRadius = orbFramingRadius(maximumShape, 1.02);
  assert.ok(lowEnergyRadius > 3.6 && lowEnergyRadius < 3.75);
  assert.ok(highEnergyRadius > 3.7 && highEnergyRadius < 3.72);
  assert.ok(highEnergyRadius - lowEnergyRadius > 0.01);
  assert.ok(highEnergyRadius - lowEnergyRadius < 0.03);
  assert.equal(
    orbFramingRadius(shapeFormResponse(0), 0),
    orbFramingRadius(shapeFormResponse(0), 1.02),
  );
});

test("shape motion phase stops without rewinding when Energy reaches zero", () => {
  let phase = 2;
  for (let frame = 0; frame < 300; frame += 1) {
    phase = advanceShapePhase(phase, 0, 4, 1 / 60);
  }
  assert.equal(phase, 2);
  assert.equal(advanceShapePhase(phase, 0, 4, 1 / 60), phase);
  assert.ok(advanceShapePhase(phase, 0.5, 2, 1 / 60) > phase);
  assert.ok(advanceShapePhase(phase, 0.5, 2, 1 / 60) - phase < 0.02);
});

test("resuming animation after an inactive window cannot apply a large frame jump", () => {
  assert.equal(animationDeltaSeconds(16), 0.016);
  assert.equal(animationDeltaSeconds(60000), 1 / 30);
  assert.equal(animationDeltaSeconds(-1), 0);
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

test("extra shape sharpness ramps in only near the high end", () => {
  const sharpness = [0, 65, 75, 90, 100].map(shapeSharpnessResponse);
  assert.equal(sharpness[0], 0);
  assert.equal(sharpness[1], 0);
  assert.ok(sharpness[2] > 0 && sharpness[2] < 0.25);
  assert.ok(sharpness[3] > 0.75 && sharpness[3] < 0.85);
  assert.equal(sharpness[4], 1);
  assert.ok(sharpness.every((value, index) => index === 0 || value >= sharpness[index - 1]));
  assert.equal(shapeSharpnessResponse(-1), 0);
  assert.equal(shapeSharpnessResponse(101), 1);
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

test("108 representative Energy, Shape, and Hue settings have distinct three-word reflections", () => {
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

test("Multi changes the Shape word and adds a Hue word", () => {
  for (let hue = 0; hue <= hueSpectrumMax; hue += 15) {
    const multi = settings(48, 72, hue, { multi: true });
    const single = settings(48, 72, hue, { multi: false });
    const multiMood = interpretMood(multi);
    const singleMood = interpretMood(single);
    assert.equal(multiMood.words.length, 3);
    assert.equal(singleMood.words.length, 2);
    assert.notEqual(singleMood.words[1], multiMood.words[1]);
    assert.equal(singleMood.words[2], undefined);
  }
});

test("the result-page summary stays concise while describing form and motion", () => {
  const result = interpretMood(settings(50, 50, 180));
  assert.equal(result.summary, "A keen, intentional mood.");
  assert.ok(result.summary.length < result.explanation.length);
});

test("representative low- and high-activation results differ", () => {
  assert.deepEqual(interpretMood(settings(0, 0, 220)).words, ["Reserved", "Unified", "Trusting"]);
  assert.deepEqual(interpretMood(settings(100, 100, 0)).words, [
    "Charged",
    "Nuanced",
    "Agitated",
  ]);
  assert.deepEqual(interpretMood(settings(100, 100, 60)).words, [
    "Charged",
    "Nuanced",
    "Overstimulated",
  ]);
});

test("result display prioritizes new words while preserving the canonical table order", () => {
  assert.deepEqual(orderReflectionWords(["Calm", "Soft", "Open"], null), ["Open", "Calm", "Soft"]);
  assert.deepEqual(orderReflectionWords(["Calm", "Bold", "Open"], ["Open", "Calm", "Soft"]), ["Bold", "Open", "Calm"]);
  assert.deepEqual(orderReflectionWords(["Calm", "Bold", "Open"], ["Bold", "Open", "Calm"]), ["Bold", "Open", "Calm"]);
  assert.deepEqual(orderReflectionWords(["Calm", "Soft"], ["Open", "Calm", "Bold"]), ["Soft", "Calm"]);
});


test("Neon-off green brightness lift is local and smoothly tapered", () => {
  for (const hue of [0, 45, 99, 100, 140, 141, 175, 330]) {
    assert.equal(neonOffGreenBrightnessScale(hue), 1);
  }
  for (const hue of [110, 130]) {
    assert.equal(neonOffGreenBrightnessScale(hue), 1.2);
  }
  assert.ok(Math.abs(neonOffGreenBrightnessScale(120) - 1.236) < 1e-12);
  for (const hue of [115, 125]) {
    assert.ok(Math.abs(neonOffGreenBrightnessScale(hue) - 1.218) < 1e-12);
  }
  for (const hue of [105, 135]) {
    assert.equal(neonOffGreenBrightnessScale(hue), 1.1);
  }
});
