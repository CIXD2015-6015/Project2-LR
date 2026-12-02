export type MoodSettings = {
  shape: number;
  energy: number;
  hue: number;
  multi: boolean;
  neon: boolean;
};

export const initialSettings: MoodSettings = {
  shape: 36,
  energy: 28,
  hue: 285,
  multi: true,
  neon: true,
};
// Keep both palettes aligned to the same hue slider range.
export const hueSpectrumMax = 330;
export const neonSaturationScale = (neon: boolean) => (neon ? 0.98 : 1);
export const neonBrightnessScale = (neon: boolean) => (neon ? 1 : 2.424);
export const neonBrightnessCeiling = (neon: boolean) => (neon ? 1 : 0.9393);
export const neonPastelBlend = (neon: boolean) => (neon ? 0 : 0);
export const neonGlossScale = (neon: boolean) => (neon ? 1 : 0.3);
export const neonAccentBlendScale = (neon: boolean) => (neon ? 1 : 0.3);
export const neonMultiAccentBlendScale = (neon: boolean) => (neon ? 1 : 0.95);
export const neonAccentBlendStart = (neon: boolean) => (neon ? 0.35 : 0.18);
export const neonAccentBlendEnd = (neon: boolean) => (neon ? 1.1 : 1.25);
export const neonMultiAccentBlendStart = (neon: boolean) => (neon ? 0.35 : 0.02);
export const neonMultiAccentBlendEnd = (neon: boolean) => (neon ? 1.1 : 1.05);
export const neonSecondAccentHueOffset = (neon: boolean, multi: boolean) =>
  neon || multi ? 0.25 : 0.015;
export const neonThirdAccentHueOffset = (neon: boolean, multi: boolean) =>
  neon || multi ? 0.25 : 0.14;
export const neonAccentHueVariation = (neon: boolean) => (neon ? 0.035 : 0);
export const neonHueFlowScale = (neon: boolean, multi: boolean) =>
  neon ? (multi ? 0.085 : 0.055) : multi ? 0.03 : 0.018;
export const neonOffWarmHueDimStart = 45;
export const neonOffWarmHueDimEnd = 60;
export const neonOffHueBrightnessScale = (hueDegrees: number) => {
  const smoothProgress = (start: number, end: number) => {
    const progress = Math.min(1, Math.max(0, (hueDegrees - start) / (end - start)));
    return progress * progress * (3 - 2 * progress);
  };
  const warmHueDim = 0.01 * (1 - smoothProgress(neonOffWarmHueDimStart, neonOffWarmHueDimEnd));
  const yellowHueDim = 0.0175 * smoothProgress(35, 45) * (1 - smoothProgress(55, 75));
  const transitionHueLift = 0.015 * smoothProgress(55, 120) * (1 - smoothProgress(130, 145));
  const greenHueLift = 0.01 * smoothProgress(110, 120) * (1 - smoothProgress(130, 145));
  return 1 - warmHueDim - yellowHueDim + transitionHueLift + greenHueLift;
};
// Lift only the dark green base color without changing its hue or saturation.
export const neonOffGreenLift = { start: 100, fullStart: 110, fullEnd: 130, end: 140, amount: 0.2 } as const;
export const neonOffGreenPeak = { start: 110, center: 120, end: 130, amount: 0.036 } as const;
export const neonOffGreenBrightnessScale = (hueDegrees: number) => {
  const smooth = (start: number, end: number) => {
    const t = Math.min(1, Math.max(0, (hueDegrees - start) / (end - start)));
    return t * t * (3 - 2 * t);
  };
  const { start, fullStart, fullEnd, end, amount } = neonOffGreenLift;
  const peak = neonOffGreenPeak;
  return 1 + amount * smooth(start, fullStart) * (1 - smooth(fullEnd, end))
    + peak.amount * smooth(peak.start, peak.center) * (1 - smooth(peak.center, peak.end));
};
export const normalizeHue = (hue: number) => ((hue % 1) + 1) % 1;
export const interpolateHue = (from: number, to: number, amount: number) => {
  const delta = normalizeHue(to - from + 0.5) - 0.5;
  return normalizeHue(from + delta * amount);
};
const neonOffColorAnchors = [
  { hue: 0, color: "#800020" },
  { hue: 24, color: "#A8491A" },
  { hue: 45, color: "#B58B24" },
  { hue: 120, color: "#014421" },
  { hue: 175, color: "#006477" },
  { hue: 205, color: "#005080" },
  { hue: 230, color: "#233B8B" },
  { hue: 270, color: "#492078" },
  { hue: 330, color: "#80164D" },
] as const;
const srgbToLinear = (channel: number) =>
  channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
const hexToHsv = (hex: string): [number, number, number] => {
  const red = srgbToLinear(Number.parseInt(hex.slice(1, 3), 16) / 255);
  const green = srgbToLinear(Number.parseInt(hex.slice(3, 5), 16) / 255);
  const blue = srgbToLinear(Number.parseInt(hex.slice(5, 7), 16) / 255);
  const maximum = Math.max(red, green, blue);
  const minimum = Math.min(red, green, blue);
  const delta = maximum - minimum;
  let hue = 0;
  if (delta !== 0) {
    if (maximum === red) hue = 60 * (((green - blue) / delta) % 6);
    else if (maximum === green) hue = 60 * ((blue - red) / delta + 2);
    else hue = 60 * ((red - green) / delta + 4);
    if (hue < 0) hue += 360;
  }
  return [hue / 360, maximum === 0 ? 0 : delta / maximum, maximum];
};
let previousPaletteHue = 0;
export const neonOffPaletteStops = neonOffColorAnchors.map(({ hue, color }) => {
  const [rawHue, saturation, value] = hexToHsv(color);
  let unwrappedHue = rawHue;
  while (unwrappedHue < previousPaletteHue) unwrappedHue += 1;
  previousPaletteHue = unwrappedHue;
  return { hue, color, hsv: [unwrappedHue, saturation, value] as const };
});
export const neonOffPaletteHsv = (hueDegrees: number): [number, number, number] => {
  const boundedHue = Math.min(hueSpectrumMax, Math.max(0, hueDegrees));
  for (let index = 1; index < neonOffPaletteStops.length; index += 1) {
    const upper = neonOffPaletteStops[index];
    if (boundedHue <= upper.hue) {
      const lower = neonOffPaletteStops[index - 1];
      const progress = (boundedHue - lower.hue) / (upper.hue - lower.hue);
      const hue = interpolateHue(lower.hsv[0], upper.hsv[0], progress);
      const saturation = lower.hsv[1] + (upper.hsv[1] - lower.hsv[1]) * progress;
      const value = lower.hsv[2] + (upper.hsv[2] - lower.hsv[2]) * progress;
      return [normalizeHue(hue), saturation, value];
    }
  }
  const last = neonOffPaletteStops[neonOffPaletteStops.length - 1].hsv;
  return [normalizeHue(last[0]), last[1], last[2]];
};
export const wrapNeonOffHue = (hueDegrees: number) =>
  ((hueDegrees % hueSpectrumMax) + hueSpectrumMax) % hueSpectrumMax;
export const neonPaletteHue = (hue: number, neon: boolean) => {
  const normalizedHue = normalizeHue(hue);
  return neon ? normalizedHue : neonOffPaletteHsv(Math.min(hueSpectrumMax, normalizedHue * 360))[0];
};
export const sliderResponse = (value: number) => {
  const normalized = Math.min(100, Math.max(0, value)) / 100;
  const eased = normalized - 0.25 * normalized * (1 - normalized);
  return eased + 0.14 * Math.sin(Math.PI * normalized);
};
export const shapeFormResponse = (value: number) => {
  const response = sliderResponse(value);
  return response * (1.3 + response * 0.3) * 1.05;
};
export const shapeSharpnessResponse = (value: number) => {
  const normalized = (Math.min(100, Math.max(0, value)) - 65) / 35;
  const sharpness = Math.min(1, Math.max(0, normalized));
  return sharpness * sharpness * (3 - 2 * sharpness);
};
export const shapeMotionResponse = (value: number) => Math.pow(sliderResponse(value), 1.15) * 1.05;
export const largeSpikeResponse = (energy: number) => {
  const normalized = Math.min(0.75, Math.max(0, energy)) / 0.75;
  const eased = normalized * normalized * (3 - 2 * normalized);
  return 0.6 + eased * 0.4;
};
const maxFramingShape = shapeFormResponse(100);
export const shapeBaseExpansion = 0.36;
export const shapeBaseRadius = (shape: number) =>
  1 + Math.min(maxFramingShape, Math.max(0, shape)) * shapeBaseExpansion;
// Keep some room for protrusions while letting the orb's base grow with Shape.
const orbFramingStops = [
  { shape: shapeFormResponse(0), energyRadius: 0 },
  { shape: shapeFormResponse(25), energyRadius: 0.09 },
  { shape: shapeFormResponse(50), energyRadius: 0.18 },
  { shape: shapeFormResponse(75), energyRadius: 0.27 },
  { shape: maxFramingShape, energyRadius: 0.36 },
];
export const orbFramingRadius = (shape: number, energy = 0) => {
  const clampedShape = Math.min(maxFramingShape, Math.max(0, shape));
  const normalizedShape = clampedShape / maxFramingShape;
  const stopPosition = normalizedShape * (orbFramingStops.length - 1);
  const lowerIndex = Math.min(orbFramingStops.length - 2, Math.floor(stopPosition));
  const lower = orbFramingStops[lowerIndex];
  const upper = orbFramingStops[lowerIndex + 1];
  const segment = stopPosition - lowerIndex;
  const lowEnergyFrameAdjustment = normalizedShape * 0.34;
  const baseRadius = 2.33 + normalizedShape * 1.36;
  const energyRadius =
    lower.energyRadius +
    (upper.energyRadius - lower.energyRadius) * segment -
    lowEnergyFrameAdjustment;
  const normalizedEnergy = Math.min(1, Math.max(0, energy / 1.02));
  return baseRadius + energyRadius * normalizedEnergy;
};
export const dampedRippleResponse = (ripple: number) => {
  const softness = 0.01;
  return 0.65 * ripple + 0.35 * (Math.sqrt(ripple * ripple + softness * softness) - softness);
};
export const energyResponse = (value: number) =>
  Math.pow(Math.min(100, Math.max(0, value)) / 100, 0.58) * 1.02;
// Move the current full-speed response to about 92 on the slider, leaving headroom at 100.
export const energyMovementResponse = (energy: number) =>
  energy * (energyResponse(100) / energyResponse(92));
export const energyAnimationRate = (energy: number) =>
  0.02 + energy * (1 + 1.7 * energy + 0.3 * energy * energy);
export const energyRotationRate = (energy: number) =>
  0.04 + energy * (0.55 + 0.08 * energy * energy);
export const dampToward = (current: number, target: number, rate: number, deltaSeconds: number) =>
  current + (target - current) * (1 - Math.exp(-Math.max(0, rate) * Math.max(0, deltaSeconds)));
export const advanceShapePhase = (
  phase: number,
  energy: number,
  animationRate: number,
  deltaSeconds: number,
) => {
  const phaseEnergy = Math.min(1, Math.max(0, energy));
  return phase + Math.max(0, deltaSeconds) * phaseEnergy * animationRate;
};
export const animationDeltaSeconds = (elapsedMilliseconds: number) =>
  Math.min(Math.max(elapsedMilliseconds / 1000, 0), 1 / 30);
export const band = (value: number) => (value <= 33 ? 0 : value <= 66 ? 1 : 2);
export const glbPulseDurationSeconds = (energy: number) => 4 - energyResponse(energy) * 2;

const energyWords = [
  "Quiet",
  "Settled",
  "Calm",
  "Measured",
  "Receptive",
  "Curious",
  "Engaged",
  "Lively",
  "Driven",
  "Intense",
];
const neonEnergyWords = [
  "Reserved",
  "Composed",
  "Luminous",
  "Focused",
  "Responsive",
  "Keen",
  "Present",
  "Vibrant",
  "Dynamic",
  "Charged",
];
const energyTraits = [
  "still",
  "settled",
  "calm",
  "measured",
  "receptive",
  "curious",
  "engaged",
  "lively",
  "driven",
  "intense",
];
const neonEnergyTraits = [
  "reserved",
  "composed",
  "luminous",
  "focused",
  "responsive",
  "keen",
  "present",
  "vibrant",
  "dynamic",
  "charged",
];
const shapeWords = [
  "Steady",
  "Soft",
  "Gentle",
  "Pensive",
  "Fluid",
  "Expressive",
  "Seeking",
  "Restless",
  "Bold",
  "Fierce",
];
const multiShapeWords = [
  "Unified",
  "Cushioned",
  "Rounded",
  "Thoughtful",
  "Flowing",
  "Intentional",
  "Exploring",
  "Irregular",
  "Confident",
  "Nuanced",
];
const shapeTraits = [
  "steady",
  "soft",
  "gentle",
  "pensive",
  "fluid",
  "expressive",
  "searching",
  "restless",
  "bold",
  "fierce",
];
const multiShapeTraits = [
  "unified",
  "cushioned",
  "rounded",
  "thoughtful",
  "flowing",
  "intentional",
  "exploring",
  "irregular",
  "confident",
  "nuanced",
];
export const tones = [
  {
    name: "red",
    range: "0-14°, 345-359°",
    hueRanges: [
      [0, 15],
      [345, 360],
    ],
    words: ["Passionate", "Fervent", "Agitated"],
    meaning: "heat and intensity",
  },
  {
    name: "orange",
    range: "15-44°",
    hueRanges: [[15, 45]],
    words: ["Sociable", "Enthusiastic", "Impassioned"],
    meaning: "warmth and outgoing energy",
  },
  {
    name: "yellow",
    range: "45-74°",
    hueRanges: [[45, 75]],
    words: ["Optimistic", "Hopeful", "Overstimulated"],
    meaning: "lightness and possibility",
  },
  {
    name: "lime",
    range: "75-104°",
    hueRanges: [[75, 105]],
    words: ["Renewed", "Inquisitive", "Unsettled"],
    meaning: "freshness and change",
  },
  {
    name: "green",
    range: "105-134°",
    hueRanges: [[105, 135]],
    words: ["Grounded", "Centered", "Seeking balance"],
    meaning: "stability and balance",
  },
  {
    name: "teal",
    range: "135-164°",
    hueRanges: [[135, 165]],
    words: ["Open", "Clear-minded", "Searching"],
    meaning: "clarity and exploration",
  },
  {
    name: "cyan",
    range: "165-194°",
    hueRanges: [[165, 195]],
    words: ["Airy", "Alert", "Uncertain"],
    meaning: "lightness and alertness",
  },
  {
    name: "azure",
    range: "195-224°",
    hueRanges: [[195, 225]],
    words: ["Serene", "Trusting", "Longing"],
    meaning: "calm and openness",
  },
  {
    name: "blue",
    range: "225-254°",
    hueRanges: [[225, 255]],
    words: ["Peaceful", "Reflective", "Introspective"],
    meaning: "quietness and reflection",
  },
  {
    name: "indigo",
    range: "255-284°",
    hueRanges: [[255, 285]],
    words: ["Contemplative", "Perceptive", "Brooding"],
    meaning: "depth and careful attention",
  },
  {
    name: "violet",
    range: "285-314°",
    hueRanges: [[285, 315]],
    words: ["Creative", "Imaginative", "Deep-thinking"],
    meaning: "imagination and possibility",
  },
  {
    name: "pink",
    range: "315-344°",
    hueRanges: [[315, 345]],
    words: ["Tender", "Affectionate", "Vulnerable"],
    meaning: "affection and softness",
  },
] as const;

const energyNuances = [
  "a barely perceptible pulse",
  "a soft, settled pulse",
  "a gentle, quiet rhythm",
  "a steady, measured rhythm",
  "a flowing, engaged rhythm",
  "a lively, quickening rhythm",
  "an active, restless rhythm",
  "a brisk, high-energy rhythm",
  "a fast, vivid rhythm",
  "a rapid, propulsive rhythm",
];
const shapeNuances = [
  "an almost perfectly round outline",
  "a softly rounded silhouette",
  "a lightly rippled contour",
  "subtle organic lobes",
  "a gently sculpted outline",
  "a clearly lobed silhouette",
  "four defined organic points",
  "deeper curves between broader lobes",
  "sharp, tapered points",
  "a strongly pointed silhouette",
];

export function interpretMood(settings: MoodSettings) {
  const activation = band(settings.energy);
  const tension = band(settings.shape);
  const energyLevel = Math.min(9, Math.floor(Math.min(100, Math.max(0, settings.energy)) / 10));
  const shapeLevel = Math.min(9, Math.floor(Math.min(100, Math.max(0, settings.shape)) / 10));
  const hue = settings.hue;
  const tone = tones.find((candidate) =>
    candidate.hueRanges.some(([minimum, maximum]) => hue >= minimum && hue < maximum),
  );
  if (!tone) throw new RangeError(`No hue interpretation is configured for ${hue} degrees.`);
  const intensity =
    activation === 2 && tension === 2 ? 2 : tension === 2 ? 2 : activation === 0 ? 0 : 1;
  const paletteShift = Number(settings.neon) + Number(settings.multi) - 1;
  const hueIntensity = Math.min(2, Math.max(0, intensity + paletteShift));
  const energyMood = (settings.neon ? neonEnergyWords : energyWords)[energyLevel];
  const shapeMood = (settings.multi ? multiShapeWords : shapeWords)[shapeLevel];
  const hueMood = [0, 1, 2]
    .map((offset) => tone.words[(hueIntensity + offset) % 3])
    .find((word) => word !== energyMood && word !== shapeMood);
  if (!hueMood)
    throw new RangeError(`No distinct hue interpretation is configured for ${tone.name}.`);
  const words = settings.multi ? [energyMood, shapeMood, hueMood] : [energyMood, shapeMood];
  const energyNuance = energyNuances[energyLevel];
  const shapeNuance = shapeNuances[shapeLevel];
  const energyTrait = (settings.neon ? neonEnergyTraits : energyTraits)[energyLevel];
  const shapeTrait = (settings.multi ? multiShapeTraits : shapeTraits)[shapeLevel];
  const paletteMeaning = `${settings.neon ? "Neon gives the Energy word a vivid reading." : "Neon off softens the Energy reading."} ${settings.multi ? "Multi gives the Shape word a more layered reading." : "Multi off keeps the Shape reading more unified."} When Multi is on, both settings also shift the Hue association.`;
  const summary = `A ${energyTrait}, ${shapeTrait} mood.`;
  return {
    words,
    hue,
    tone: tone.name,
    summary,
    explanation: `At ${settings.energy}% energy, the orb feels ${energyTrait} with ${energyNuance}. At ${settings.shape}% shape, it becomes ${shapeTrait} with ${shapeNuance}. The ${tone.name} hue at ${hue}° adds ${tone.meaning}. ${paletteMeaning}`,
  };
}

// Prioritize newly introduced words on the result screen without changing table order.
export function orderReflectionWords(words: string[], previous: string[] | null): string[] {
  const preferred = words.length === 3 ? [words[2], words[0], words[1]] : [words[1], words[0]];
  if (!previous) return preferred;
  const fresh = preferred.filter((word) => !previous.includes(word));
  if (!fresh.length) {
    return [...previous.filter((word) => words.includes(word))];
  }
  return [...fresh, ...preferred.filter((word) => previous.includes(word))];
}
