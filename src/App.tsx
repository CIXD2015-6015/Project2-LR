import { useRef, useState } from "react";
import { Orb, type OrbHandle } from "./Orb";
import { hueSpectrumMax, initialSettings, interpretMood, tones, type MoodSettings } from "./mood";

type Screen = "welcome" | "create" | "result" | "about";
const assetPathPrefix = `${import.meta.env.BASE_URL}assets`;
const energyBands = [
  { label: "Low", range: "0-33", value: 0 },
  { label: "Moderate", range: "34-66", value: 50 },
  { label: "High", range: "67-100", value: 100 },
];
const shapeBands = [
  { label: "Smooth", range: "0-33", value: 0 },
  { label: "Organic", range: "34-66", value: 50 },
  { label: "Jagged", range: "67-100", value: 100 },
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

function Slider({
  name,
  value,
  max = 100,
  left,
  right,
  onChange,
}: {
  name: string;
  value: number;
  max?: number;
  left: string;
  right: string;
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
        aria-valuetext={`${value}${name === "Hue" ? " degrees" : `, ${left} to ${right}`}`}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <div className="range-labels">
        <span>{left}</span>
        <span>{right}</span>
      </div>
    </div>
  );
}

export default function App() {
  const [screen, setScreen] = useState<Screen>("welcome");
  const [settings, setSettings] = useState<MoodSettings>(initialSettings);
  const [completed, setCompleted] = useState<MoodSettings>(initialSettings);
  const [saveStatus, setSaveStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const orb = useRef<OrbHandle>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const active = screen === "result" ? completed : settings;
  const mood = interpretMood(completed);
  const update = (key: keyof MoodSettings, value: number | boolean) => {
    setSettings((previous) => ({ ...previous, [key]: value }));
  };
  const navigate = (next: Screen) => {
    setSaveStatus("");
    setScreen(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  };
  const done = () => {
    setCompleted({ ...settings });
    navigate("result");
  };
  const save = async () => {
    setSaving(true);
    setSaveStatus("");
    try {
      const source = orb.current?.capture();
      if (!source) throw new Error("The 3D canvas is not available.");
      // Copy immediately so this exact animation frame survives async font loading.
      const snapshot = document.createElement("canvas");
      snapshot.width = source.width;
      snapshot.height = source.height;
      snapshot.getContext("2d")!.drawImage(source, 0, 0);
      await document.fonts.ready;
      const image = document.createElement("canvas");
      image.width = 1200;
      image.height = 1500;
      const ctx = image.getContext("2d")!;
      ctx.fillStyle = "#0d0d0c";
      ctx.fillRect(0, 0, 1200, 1500);
      ctx.textAlign = "center";
      ctx.fillStyle = "#f2f1ef";
      ctx.font = '48px "Inter:Regular", sans-serif';
      ctx.fillText("Your Moodprint", 600, 145);
      const size = 1040;
      const ratio = Math.min(size / snapshot.width, 800 / snapshot.height);
      const width = snapshot.width * ratio;
      const height = snapshot.height * ratio;
      ctx.drawImage(snapshot, (1200 - width) / 2, 220 + (800 - height) / 2, width, height);
      ctx.font = '44px "Inter:Regular", sans-serif';
      ctx.fillText(mood.words.join(", "), 600, 1110, 1080);
      ctx.fillStyle = "#aaa9a7";
      ctx.font = '24px "Inter:Regular", sans-serif';
      ctx.fillText(
        `Shape ${completed.shape}  ·  Energy ${completed.energy}  ·  Hue ${mood.hue}°  ·  Invert ${completed.invert ? "on" : "off"}`,
        600,
        1200,
      );
      ctx.fillText("A personal reflection, not a diagnosis.", 600, 1350);
      const blob = await new Promise<Blob>((resolve, reject) =>
        image.toBlob(
          (value) => (value ? resolve(value) : reject(new Error("PNG export failed."))),
          "image/png",
        ),
      );
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `moodprint-${mood.words[0].toLowerCase()}-${Date.now()}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setSaveStatus("Your Moodprint PNG is ready. Check your downloads.");
    } catch {
      setSaveStatus("Could not save your orb. Please try again in a WebGL-enabled browser.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className={`experience screen-${screen}`}>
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
          <button
            className="nav-arrow"
            aria-label={
              screen === "welcome"
                ? "Start creating"
                : screen === "create"
                  ? "View your Moodprint results"
                  : screen === "result"
                    ? "Create another Moodprint"
                    : "Start creating"
            }
            onClick={() => (screen === "create" ? done() : navigate("create"))}
          >
            <Arrow />
          </button>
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
            Your Moodprint
            <br />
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
        </div>
      )}

      {screen === "create" && (
        <section className="controls enter" aria-label="Customize your Moodprint" key="create">
          <div className="controls-inner">
            <Slider
              name="Shape"
              value={settings.shape}
              left="Smooth"
              right="Jagged"
              onChange={(value) => update("shape", value)}
            />
            <Slider
              name="Energy"
              value={settings.energy}
              left="Calm"
              right="Erratic"
              onChange={(value) => update("energy", value)}
            />
            <Slider
              name="Hue"
              value={settings.hue}
              max={hueSpectrumMax}
              left="Red → Pink"
              right={`${interpretMood(settings).tone}${settings.invert ? " · inverted" : ""}`}
              onChange={(value) => update("hue", value)}
            />
            <div className="controls-footer">
              <div className="invert-control">
                <span id="invert-label">Invert</span>
                <button
                  className={`toggle ${settings.invert ? "is-on" : ""}`}
                  role="switch"
                  aria-checked={settings.invert}
                  aria-labelledby="invert-label"
                  onClick={() => update("invert", !settings.invert)}
                >
                  <span>{settings.invert ? "ON" : "OFF"}</span>
                </button>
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
          <h2>You are feeling:</h2>
          <p className="mood-words">{mood.words.join(", ")}</p>
          <p className="explanation">{mood.explanation}</p>
          <p className="disclaimer">
            A little reflection, not a diagnosis.
            <br />
            Only you know how you really feel.
          </p>
          <div className="result-actions">
            <button className="pill save-button" onClick={save} disabled={saving}>
              {saving ? "Saving…" : "Save Moodprint"}
            </button>
            <button className="another-button" onClick={() => navigate("create")}>
              Create Another <Arrow />
            </button>
          </div>
          <p className="save-status" role="status">
            {saveStatus}
          </p>
        </section>
      )}

      {screen === "about" && (
        <section className="about-content enter" aria-label="How Moodprint works" key="about">
          <header className="guide-intro">
            <p className="guide-eyebrow">MOODPRINT GUIDE</p>
            <p>
              Moodprint turns your choices for shape, energy, and hue into an abstract 3D form and a
              few words to reflect on. The words are suggestions, not a diagnosis or a definitive
              reading of how you feel.
            </p>
          </header>

          <details className="about-panel about-disclosure" open>
            <summary>
              <span className="about-summary-copy">
                <strong>Read the orb</strong>
                <span>Shape, energy, and hue</span>
              </span>
              <span className="about-disclosure-icon" aria-hidden="true" />
            </summary>
            <div className="about-disclosure-body about-levels">
              <article>
                <h3>Shape · tension</h3>
                <p>
                  <strong>0-33 Smooth:</strong> low tension; a rounded form.
                </p>
                <p>
                  <strong>34-66 Organic:</strong> moderate tension; an uneven form.
                </p>
                <p>
                  <strong>67-100 Jagged:</strong> high tension; an angular form.
                </p>
              </article>
              <article>
                <h3>Energy · activation</h3>
                <p>
                  Energy changes how much the surface liquifies and morphs. The orb rotates only a
                  little faster at higher energy.
                </p>
              </article>
              <article>
                <h3>Hue · tone</h3>
                <p>
                  Hue adds a color-related word to your result. Invert uses the complementary hue.
                </p>
              </article>
            </div>
          </details>

          <details className="about-panel about-disclosure">
            <summary>
              <span className="about-summary-copy">
                <strong>Shape and energy results</strong>
                <span>See how the nine combinations map to words</span>
              </span>
              <span className="about-disclosure-icon" aria-hidden="true" />
            </summary>
            <div className="about-disclosure-body">
              <p>
                These are the two core words for each combination. Your hue adds one more
                descriptive word.
              </p>
              <div className="about-results">
                {energyBands.map((energy) => (
                  <article className="about-energy" key={energy.label}>
                    <h3>
                      {energy.label} energy <span>{energy.range}</span>
                    </h3>
                    {shapeBands.map((shape) => {
                      const words = interpretMood({
                        shape: shape.value,
                        energy: energy.value,
                        hue: 0,
                        invert: false,
                      }).words.slice(0, 2);
                      return (
                        <div className="about-result" key={shape.label}>
                          <span>{shape.label}</span>
                          <strong>{words.join(" · ")}</strong>
                        </div>
                      );
                    })}
                  </article>
                ))}
              </div>
            </div>
          </details>

          <details className="about-panel about-disclosure">
            <summary>
              <span className="about-summary-copy">
                <strong>Hue families and words</strong>
                <span>Color ranges and the words they add</span>
              </span>
              <span className="about-disclosure-icon" aria-hidden="true" />
            </summary>
            <div className="about-disclosure-body">
              <p>
                Jagged shape uses the last word; otherwise, Calm energy uses the first and Moderate
                or High energy uses the middle word.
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
            Moodprint is a personal reflection tool. Only you know how you really feel.
          </p>
        </section>
      )}
    </main>
  );
}
