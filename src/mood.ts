export type MoodSettings = {
  shape: number;
  energy: number;
  hue: number;
  invert: boolean;
  multi: boolean;
};

export const initialSettings: MoodSettings = {
  shape: 36,
  energy: 28,
  hue: 285,
  invert: false,
  multi: true,
};
// Stop at pink instead of repeating red at both ends of the spectrum.
// Invert still rotates the actual hue by 180° around the full color wheel.
export const hueSpectrumMax = 330;
export const displayedHue = (s: MoodSettings) =>
  (((s.hue + (s.invert ? 180 : 0)) % 360) + 360) % 360;
export const sliderResponse = (value: number) => {
  const normalized = Math.min(100, Math.max(0, value)) / 100;
  return normalized + 0.14 * Math.sin(Math.PI * normalized);
};
export const band = (value: number) => (value <= 33 ? 0 : value <= 66 ? 1 : 2);
export const glbPulseDurationSeconds = (energy: number) => 4 - sliderResponse(energy) * 2;

const categories = [
  [
    ["Calm", "Content"],
    ["Pensive", "Sensitive"],
    ["Withdrawn", "Uneasy"],
  ],
  [
    ["Balanced", "At ease"],
    ["Engaged", "Curious"],
    ["Restless", "Conflicted"],
  ],
  [
    ["Excited", "Playful"],
    ["Energized", "Driven"],
    ["Intense", "Tense"],
  ],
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
    words: ["Airy", "Alert", "Unanchored"],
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
  "a nearly smooth silhouette",
  "a softly rounded outline",
  "a gently varied contour",
  "subtle organic irregularity",
  "a balanced, organic contour",
  "a distinctly uneven surface",
  "noticeably angular edges",
  "a sharp, jagged outline",
  "pronounced angular points",
  "a strongly faceted silhouette",
];

export function interpretMood(settings: MoodSettings) {
  const activation = band(settings.energy);
  const tension = band(settings.shape);
  const hue = displayedHue(settings);
  const tone = tones.find((candidate) =>
    candidate.hueRanges.some(([minimum, maximum]) => hue >= minimum && hue < maximum),
  );
  if (!tone) throw new RangeError(`No hue interpretation is configured for ${hue} degrees.`);
  const intensity =
    activation === 2 && tension === 2 ? 2 : tension === 2 ? 2 : activation === 0 ? 0 : 1;
  const words = [...categories[activation][tension], tone.words[intensity]];
  const motion = ["slow, gentle movement", "steady, flowing movement", "fast, energetic movement"][
    activation
  ];
  const form = ["smooth, rounded form", "organic, uneven form", "jagged, angular form"][tension];
  const summary = `${form[0].toUpperCase()}${form.slice(1)} with ${motion}.`;
  const energyNuance = energyNuances[Math.min(9, Math.floor(settings.energy / 11))];
  const shapeNuance = shapeNuances[Math.min(9, Math.floor(settings.shape / 11))];
  return {
    words,
    hue,
    tone: tone.name,
    summary,
    explanation: `At ${settings.energy}% energy, the ${motion} has ${energyNuance}, suggesting ${["low", "moderate", "high"][activation]} activation. At ${settings.shape}% shape, the ${form} has ${shapeNuance}, carrying ${["low", "moderate", "high"][tension]} tension. The ${tone.name} hue at ${hue}° adds ${tone.meaning}.`,
  };
}
