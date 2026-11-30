export type MoodSettings = {
  shape: number;
  energy: number;
  hue: number;
  invert: boolean;
};

export const initialSettings: MoodSettings = { shape: 36, energy: 28, hue: 285, invert: false };
// Stop at pink instead of repeating red at both ends of the spectrum.
// Invert still rotates the actual hue by 180° around the full color wheel.
export const hueSpectrumMax = 330;
export const displayedHue = (s: MoodSettings) =>
  (((s.hue + (s.invert ? 180 : 0)) % 360) + 360) % 360;
export const band = (value: number) => (value <= 33 ? 0 : value <= 66 ? 1 : 2);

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
    meaning: "intensity and passion",
  },
  {
    name: "orange",
    range: "15-44°",
    hueRanges: [[15, 45]],
    words: ["Warm", "Enthusiastic", "Impassioned"],
    meaning: "warmth and enthusiasm",
  },
  {
    name: "yellow",
    range: "45-74°",
    hueRanges: [[45, 75]],
    words: ["Optimistic", "Hopeful", "Overstimulated"],
    meaning: "optimism and positivity",
  },
  {
    name: "green",
    range: "75-164°",
    hueRanges: [[75, 165]],
    words: ["Grounded", "Centered", "Seeking balance"],
    meaning: "balance and groundedness",
  },
  {
    name: "cyan",
    range: "165-194°",
    hueRanges: [[165, 195]],
    words: ["Open", "Clear-minded", "Searching"],
    meaning: "openness and clarity",
  },
  {
    name: "blue",
    range: "195-254°",
    hueRanges: [[195, 255]],
    words: ["Peaceful", "Reflective", "Introspective"],
    meaning: "reflection and quietness",
  },
  {
    name: "purple",
    range: "255-299°",
    hueRanges: [[255, 300]],
    words: ["Creative", "Imaginative", "Deep-thinking"],
    meaning: "introspection and creativity",
  },
  {
    name: "pink",
    range: "300-344°",
    hueRanges: [[300, 345]],
    words: ["Tender", "Affectionate", "Vulnerable"],
    meaning: "affection and softness",
  },
] as const;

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
  return {
    words,
    hue,
    tone: tone.name,
    explanation: `Your ${motion} suggests ${["low", "moderate", "high"][activation]} activation, while the ${form} suggests ${["low", "moderate", "high"][tension]} tension. Your ${tone.name} palette adds a sense of ${tone.meaning}.`,
  };
}
