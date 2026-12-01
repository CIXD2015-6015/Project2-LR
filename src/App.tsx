import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Orb, type OrbHandle } from "./Orb";
import { ModelPreview } from "./ModelPreview";
import {
  hueSpectrumMax,
  initialSettings,
  interpretMood,
  neonOffPaletteStops,
  tones,
  type MoodSettings,
} from "./mood";

type Screen = "welcome" | "create" | "result" | "about";
const assetPathPrefix = `${import.meta.env.BASE_URL}assets`;
const neonOffSpectrum = `linear-gradient(to right, ${neonOffPaletteStops
  .map(({ hue, color }) => `${color} ${(hue / hueSpectrumMax) * 100}%`)
  .join(", ")})`;
const emotionSteps = Array.from({ length: 10 }, (_, index) => {
  const value = index * 10;
  return {
    value,
    range: value === 90 ? "90-100" : `${value}-${value + 9}`,
  };
});
const paletteModes = [
  { neon: true, multi: true, label: "Neon ON · Multi ON" },
  { neon: true, multi: false, label: "Neon ON · Multi OFF" },
  { neon: false, multi: true, label: "Neon OFF · Multi ON" },
  { neon: false, multi: false, label: "Neon OFF · Multi OFF" },
];

function Arrow({ back = false }: { back?: boolean }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d={back ? "M19 12H5m7-7-7 7 7 7" : "M5 12h14m-7-7 7 7-7 7"}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function BreathingLogo() {
  return (
    <svg className="logo-art" viewBox="0 0 450 450" role="img" aria-label="Moodprint">
      <defs>
        <filter id="letter-wave" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".012 0"
            numOctaves="1"
            seed="8"
            result="wave"
          >
            <animate
              attributeName="baseFrequency"
              values=".012 0;.019 0;.012 0"
              dur="8s"
              repeatCount="indefinite"
            />
          </feTurbulence>
          <feDisplacementMap
            in="SourceGraphic"
            in2="wave"
            scale="15"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
      <image
        href={`${assetPathPrefix}/1ed3b.png`}
        width="450"
        height="450"
        filter="url(#letter-wave)"
      />
    </svg>
  );
}

function downloadBlob(blob: Blob, extension: string) {
  const date = new Date();
  const dateStamp = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `moodprint-${dateStamp}.${extension}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function Slider({
  name,
  value,
  max = 100,
  onChange,
}: {
  name: string;
  value: number;
  max?: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="slider-group">
      <div className="slider-title">
        <label htmlFor={name}>{name}</label>
        <output htmlFor={name}>
          {value}
          {name === "Hue" ? "°" : ""}
        </output>
      </div>
      <input
        id={name}
        type="range"
        min="0"
        max={max}
        value={value}
        className={name === "Hue" ? "hue-slider" : ""}
        aria-valuetext={`${value}${name === "Hue" ? " degrees" : ""}`}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}

export default function App() {
  const [screen, setScreen] = useState<Screen>("welcome");
  const [settings, setSettings] = useState<MoodSettings>(initialSettings);
  const [completed, setCompleted] = useState<MoodSettings>(initialSettings);
  const [lightMode, setLightMode] = useState(false);
  const [saveStatus, setSaveStatus] = useState("");
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exporting, setExporting] = useState<"png" | "stl" | "glb" | "gif" | null>(null);
  const [modelPreview, setModelPreview] = useState<Blob | null>(null);
  const orb = useRef<OrbHandle>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const saveButton = useRef<HTMLButtonElement>(null);
  const closeExportButton = useRef<HTMLButtonElement>(null);
  const active = screen === "result" ? completed : settings;
  const mood = interpretMood(completed);

  useEffect(() => {
    if (!exportMenuOpen) return;
    closeExportButton.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || exporting !== null) return;
      setExportMenuOpen(false);
      requestAnimationFrame(() => saveButton.current?.focus({ preventScroll: true }));
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [exportMenuOpen, exporting]);

  const update = (key: keyof MoodSettings, value: number | boolean) => {
    setSettings((previous) => ({ ...previous, [key]: value }));
  };
  const navigate = (next: Screen) => {
    setExportMenuOpen(false);
    setSaveStatus("");
    setScreen(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  };
  const done = () => {
    setCompleted({ ...settings });
    navigate("result");
  };
  const closeExportMenu = () => {
    if (exporting !== null) return;
    setExportMenuOpen(false);
    requestAnimationFrame(() => saveButton.current?.focus({ preventScroll: true }));
  };
  const finishExport = (status: string) => {
    setSaveStatus(status);
    setExportMenuOpen(false);
    requestAnimationFrame(() => saveButton.current?.focus({ preventScroll: true }));
  };
  const savePng = async () => {
    setExporting("png");
    setSaveStatus("Preparing PNG image…");
    try {
      const source = orb.current?.capture();
      if (!source) throw new Error("The 3D canvas is not available.");
      const snapshot = document.createElement("canvas");
      snapshot.width = source.width;
      snapshot.height = source.height;
      const snapshotContext = snapshot.getContext("2d");
      if (!snapshotContext) throw new Error("Could not prepare the PNG canvas.");
      snapshotContext.drawImage(source, 0, 0);
      await document.fonts.ready;
      const image = document.createElement("canvas");
      image.width = 1200;
      image.height = 1500;
      const ctx = image.getContext("2d");
      if (!ctx) throw new Error("Could not draw the PNG image.");
      ctx.fillStyle = "#0d0d0c";
      ctx.fillRect(0, 0, 1200, 1500);
      ctx.textAlign = "center";
      ctx.fillStyle = "#f2f1ef";
      ctx.font = '48px "Satoshi", sans-serif';
      ctx.fillText("Your Moodprint", 600, 145);
      const size = 1040;
      const ratio = Math.min(size / snapshot.width, 800 / snapshot.height);
      const width = snapshot.width * ratio;
      const height = snapshot.height * ratio;
      ctx.drawImage(snapshot, (1200 - width) / 2, 220 + (800 - height) / 2, width, height);
      ctx.font = '44px "Satoshi", sans-serif';
      ctx.fillText(mood.words.join(", "), 600, 1110, 1080);
      ctx.fillStyle = "#aaa9a7";
      ctx.font = '24px "Satoshi", sans-serif';
      ctx.fillText(`${completed.shape}  ·  ${completed.energy}  ·  ${mood.hue}°`, 600, 1200);
      ctx.fillText("A personal reflection, not a diagnosis.", 600, 1350);
      const blob = await new Promise<Blob>((resolve, reject) =>
        image.toBlob(
          (value) => (value ? resolve(value) : reject(new Error("PNG export failed."))),
          "image/png",
        ),
      );
      downloadBlob(blob, "png");
      finishExport("PNG image saved.");
    } catch (error) {
      console.error("Could not export Moodprint as PNG.", error);
      setSaveStatus("Could not create the PNG image. Please try again.");
    } finally {
      setExporting(null);
    }
  };
  const saveStl = async () => {
    setExporting("stl");
    setSaveStatus("Preparing 3D model…");
    try {
      const blob = await orb.current?.exportStl(completed);
      if (!blob) throw new Error("The orb geometry is not available.");
      downloadBlob(blob, "stl");
      finishExport("3D model saved. STL includes shape and energy, not hue colors.");
    } catch (error) {
      console.error("Could not export Moodprint STL.", error);
      setSaveStatus("Could not create the STL file. Please try again.");
    } finally {
      setExporting(null);
    }
  };
  const saveGlb = async () => {
    setExporting("glb");
    setSaveStatus("Preparing animated color model…");
    try {
      const blob = await orb.current?.exportGlb(completed);
      if (!blob) throw new Error("The orb geometry is not available.");
      downloadBlob(blob, "glb");
      setModelPreview(blob);
      finishExport(
        "GLB saved. Shape and pulse reflect your settings; playback and looping depend on the viewer.",
      );
    } catch (error) {
      console.error("Could not export Moodprint as an animated GLB.", error);
      setSaveStatus("Could not create the animated 3D model. Please try again.");
    } finally {
      setExporting(null);
    }
  };
  const saveGif = async () => {
    setExporting("gif");
    setSaveStatus("Capturing a three-second looping GIF…");
    try {
      const blob = await orb.current?.exportGif(3000, 12);
      if (!blob) throw new Error("The 3D canvas is not available.");
      downloadBlob(blob, "gif");
      finishExport("Three-second looping GIF saved.");
    } catch (error) {
      console.error("Could not export Moodprint as a GIF.", error);
      setSaveStatus("Could not create the looping GIF. Please try again.");
    } finally {
      setExporting(null);
    }
  };
  const closeModelPreview = () => {
    setModelPreview(null);
    requestAnimationFrame(() => saveButton.current?.focus({ preventScroll: true }));
  };

  return (
    <main
      className={`experience screen-${screen}${lightMode ? " theme-light" : ""}`}
      style={!settings.neon ? ({ "--spectrum": neonOffSpectrum } as CSSProperties) : undefined}
    >
      <header className="screen-header" key={`header-${screen}`}>
        <nav className="top-navigation" aria-label="Moodprint navigation">
          {screen !== "welcome" ? (
            <button
              className="nav-arrow"
              aria-label={screen === "result" ? "Edit your Moodprint" : "Back to welcome"}
              onClick={() => navigate(screen === "result" ? "create" : "welcome")}
            >
              <Arrow back />
            </button>
          ) : (
            <span />
          )}
          {screen !== "welcome" && (
            <button
              className="nav-arrow"
              aria-label={
                screen === "create"
                  ? "View your Moodprint results"
                  : screen === "result"
                    ? "Back to start"
                    : "Start creating"
              }
              onClick={() => {
                if (screen === "create") done();
                else navigate(screen === "result" ? "welcome" : "create");
              }}
            >
              <Arrow />
            </button>
          )}
        </nav>
        {screen === "welcome" ? (
          <h1 className="logo" ref={heading} tabIndex={-1}>
            <BreathingLogo />
          </h1>
        ) : screen === "create" ? (
          <h1 className="question" ref={heading} tabIndex={-1}>
            How are you feeling?
          </h1>
        ) : screen === "result" ? (
          <h1 className="result-heading" ref={heading} tabIndex={-1}>
            Your Moodprint <br />
            suggests...
          </h1>
        ) : (
          <h1 className="question" ref={heading} tabIndex={-1}>
            How it works
          </h1>
        )}
      </header>

      <section className="orb-stage" aria-label="Your live Moodprint">
        <Orb ref={orb} settings={active} />
      </section>

      {screen === "welcome" && (
        <div className="welcome-actions enter" key="welcome">
          <button className="pill start-button" onClick={() => navigate("create")}>
            Start
          </button>
          <button className="how-it-works-link" onClick={() => navigate("about")}>
            How it works
          </button>
          <button
            className="theme-toggle"
            type="button"
            aria-label={lightMode ? "Switch to dark mode" : "Switch to light mode"}
            aria-pressed={lightMode}
            onClick={() => setLightMode((previous) => !previous)}
          >
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              {lightMode ? (
                <path
                  d="M20.2 15.1A8.3 8.3 0 0 1 8.9 3.8 8.5 8.5 0 1 0 20.2 15.1Z"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
              ) : (
                <>
                  <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.6" />
                  <path
                    d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </>
              )}
            </svg>
            <span>{lightMode ? "Dark mode" : "Light mode"}</span>
          </button>
        </div>
      )}

      {screen === "create" && (
        <section className="controls enter" aria-label="Customize your Moodprint" key="create">
          <div className="controls-inner">
            <Slider
              name="Shape"
              value={settings.shape}
              onChange={(value) => update("shape", value)}
            />
            <Slider
              name="Energy"
              value={settings.energy}
              onChange={(value) => update("energy", value)}
            />
            <Slider
              name="Hue"
              value={settings.hue}
              max={hueSpectrumMax}
              onChange={(value) => update("hue", value)}
            />
            <div className="controls-footer">
              <div className="toggle-options">
                <div className="setting-control">
                  <span id="multi-label">Multi</span>
                  <button
                    className={`toggle ${settings.multi ? "is-on" : ""}`}
                    role="switch"
                    aria-checked={settings.multi}
                    aria-labelledby="multi-label"
                    onClick={() => update("multi", !settings.multi)}
                  >
                    <span>{settings.multi ? "ON" : "OFF"}</span>
                  </button>
                </div>
                <div className="setting-control">
                  <span id="neon-label">Neon</span>
                  <button
                    className={`toggle ${settings.neon ? "is-on" : ""}`}
                    role="switch"
                    aria-checked={settings.neon}
                    aria-labelledby="neon-label"
                    onClick={() => update("neon", !settings.neon)}
                  >
                    <span>{settings.neon ? "ON" : "OFF"}</span>
                  </button>
                </div>
              </div>
              <button className="pill done-button" onClick={done}>
                Done
              </button>
            </div>
          </div>
        </section>
      )}

      {screen === "result" && (
        <section className="result-content enter" key="result">
          <p className="mood-words">{mood.words.join(", ")}</p>
          <p className="explanation">{mood.summary}</p>
          <p
            className="result-values"
            aria-label={`Shape ${completed.shape}, Energy ${completed.energy}, Hue ${mood.hue} degrees`}
          >
            {completed.shape} · {completed.energy} · {mood.hue}°
          </p>
          <p className="disclaimer">A personal reflection, not a diagnosis.</p>
          <div className="result-actions">
            <button
              className="pill save-button"
              ref={saveButton}
              onClick={() => {
                setSaveStatus("");
                setExportMenuOpen(true);
              }}
              disabled={exporting !== null}
            >
              Save Moodprint
            </button>
            <button className="another-button" onClick={() => navigate("create")}>
              Create Another <Arrow />
            </button>
          </div>
          {!exportMenuOpen && (
            <p className="save-status" role="status">
              {saveStatus}
            </p>
          )}
        </section>
      )}

      {screen === "about" && (
        <section className="about-content enter" aria-label="How Moodprint works" key="about">
          <p className="guide-overview">
            Energy and Shape each choose a reflection word that shifts in 10-point steps. Hue adds a
            color association. Neon and Multi also nuance the existing words and palette; the result
            always has three words. Read them as a personal prompt, not a diagnosis.
          </p>

          <details className="about-panel about-disclosure guide-settings" open>
            <summary>
              <span className="about-summary-copy">
                <strong>1. Shape, energy, hue and Neon</strong>
              </span>
              <span className="about-disclosure-icon" aria-hidden="true" />
            </summary>
            <div className="about-disclosure-body about-levels">
              <article className="guide-shape">
                <p>
                  Adds rounded spikes, then increases their number and definition. Its reflection
                  word shifts every 10 points as the form changes; Multi gives it a more layered or
                  unified reading.
                </p>
              </article>
              <article className="guide-energy">
                <p>
                  Sets the pace of the orb’s movement. Surface motion becomes more visible as Shape
                  increases; its reflection word shifts every 10 points as Energy rises. Neon gives
                  that word a more vivid reading.
                </p>
              </article>
              <article className="guide-hue">
                <p>
                  Sets the orb’s main color and adds a hue-family word. Multi adds a third color;
                  with it off, the second accent remains. Multi also lets the Hue association range
                  further from the Shape and Energy words.
                </p>
              </article>
              <article className="guide-neon">
                <p>
                  Neon off maps Hue across a saturated jewel-tone palette. Neon on restores brighter
                  electric colors; it also changes the Energy word. It never adds a fourth word.
                </p>
              </article>
            </div>
          </details>

          <details className="about-panel about-disclosure guide-combinations">
            <summary>
              <span className="about-summary-copy">
                <strong>2. Combine shape + energy</strong>
              </span>
              <span className="about-disclosure-icon" aria-hidden="true" />
            </summary>
            <div className="about-disclosure-body">
              <p>
                Energy and Shape create 100 word pairs in ten-point steps. Neon changes the Energy
                wording, Multi changes the Shape wording, and both tune the Hue-family word. The
                result always stays at three words. Compare all four toggle combinations below; the
                examples use the red Hue family.
              </p>
              <div
                className="about-results"
                role="region"
                aria-label="Shape, Energy, Neon, and Multi three-word reflections"
                tabIndex={0}
              >
                <table className="about-matrix">
                  <caption className="sr-only">
                    Three-word reflections across Shape, Energy, Neon, and Multi ranges
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Shape / Palette</th>
                      {emotionSteps.map((energy) => (
                        <th scope="col" key={energy.value}>
                          {energy.range}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {emotionSteps.flatMap((shape) =>
                      paletteModes.map(({ neon, multi, label }) => (
                        <tr key={`${shape.value}-${label}`}>
                          <th scope="row">
                            {shape.range} · {label}
                          </th>
                          {emotionSteps.map((energy) => {
                            const words = interpretMood({
                              shape: shape.value,
                              energy: energy.value,
                              hue: 0,
                              multi,
                              neon,
                            }).words;
                            return <td key={energy.value}>{words.join(" · ")}</td>;
                          })}
                        </tr>
                      )),
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </details>

          <details className="about-panel about-disclosure guide-hues">
            <summary>
              <span className="about-summary-copy">
                <strong>3. Add hue’s association</strong>
              </span>
              <span className="about-disclosure-icon" aria-hidden="true" />
            </summary>
            <div className="about-disclosure-body">
              <p>
                Hue contributes a word from its color family. Shape and Energy set its starting
                tone; Neon and Multi adjust that association, while also changing the Energy and
                Shape wording respectively.
              </p>
              <div className="about-tones">
                {tones.map((tone) => (
                  <article className="about-tone" key={tone.name}>
                    <h3>
                      {tone.name.charAt(0).toUpperCase() + tone.name.slice(1)}
                      <span>{tone.range}</span>
                    </h3>
                    <p>{tone.words.join(" · ")}</p>
                  </article>
                ))}
              </div>
            </div>
          </details>
          <p className="about-disclaimer">
            Read the three words together as a starting point for reflection. Their meaning is
            personal; only you know how you really feel.
          </p>
        </section>
      )}

      {exportMenuOpen && screen === "result" && (
        <div className="export-overlay">
          <section
            className="export-menu"
            role="dialog"
            aria-modal="true"
            aria-labelledby="export-menu-title"
          >
            <header className="export-menu-header">
              <div>
                <p className="guide-eyebrow">KEEP A COPY</p>
                <h2 id="export-menu-title">Save Moodprint</h2>
                <p>Choose a still, looping animation, or 3D model.</p>
              </div>
              <button
                className="export-close"
                ref={closeExportButton}
                type="button"
                aria-label="Close save menu"
                onClick={closeExportMenu}
                disabled={exporting !== null}
              >
                <span aria-hidden="true">×</span>
              </button>
            </header>
            <div className="export-options">
              <button
                className="export-option"
                type="button"
                onClick={() => void savePng()}
                disabled={exporting !== null}
              >
                <span className="export-option-copy">
                  <strong>{exporting === "png" ? "Saving PNG…" : "PNG image"}</strong>
                  <span>High-quality still with the orb’s visible colors.</span>
                </span>
                <span className="export-format">PNG</span>
              </button>
              <button
                className="export-option"
                type="button"
                onClick={() => void saveGif()}
                disabled={exporting !== null}
              >
                <span className="export-option-copy">
                  <strong>{exporting === "gif" ? "Recording GIF…" : "Looping animation"}</strong>
                  <span>
                    A repeating 2D capture of the orb’s colors and shape; playback depends on the
                    app.
                  </span>
                </span>
                <span className="export-format">GIF</span>
              </button>
              <button
                className="export-option"
                type="button"
                onClick={() => void saveStl()}
                disabled={exporting !== null}
              >
                <span className="export-option-copy">
                  <strong>{exporting === "stl" ? "Preparing model…" : "3D model"}</strong>
                  <span>Static STL geometry. This format does not preserve color.</span>
                </span>
                <span className="export-format">STL</span>
              </button>
              <button
                className="export-option"
                type="button"
                onClick={() => void saveGlb()}
                disabled={exporting !== null}
              >
                <span className="export-option-copy">
                  <strong>
                    {exporting === "glb" ? "Preparing model…" : "Animated color model"}
                  </strong>
                  <span>
                    Full-color model; shape and pulse reflect your settings, while viewers control
                    playback and looping.
                  </span>
                </span>
                <span className="export-format">GLB</span>
              </button>
            </div>
            <p className="export-status" role="status">
              {saveStatus}
            </p>
          </section>
        </div>
      )}
      {modelPreview && (
        <ModelPreview
          blob={modelPreview}
          onClose={closeModelPreview}
          onDownload={() => downloadBlob(modelPreview, "glb")}
          suggestion={mood}
        />
      )}
    </main>
  );
}
