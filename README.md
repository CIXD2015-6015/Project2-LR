# Moodprint

An interactive artistic reflection experience by Leo Ritter for CIXD 2015 User Interface Digital Design, George Washington University, Fall 2026. Instructor Ricky Graham.

## Artistic intention

Moodprint translates personal feelings into a moving, colorful 3D orb and a short verbal reflection. Its abstract forms invite exploration and self-expression. It is an artistic experience, not a diagnostic mental health tool.

## Design process

The project moved from a FigJam Cover Story Canvas to the Figma Design interface and color system, then to Figma Make for interaction development. The source was refined in VS Code for publication on GitHub Pages.

- [FigJam Cover Story Canvas](https://www.figma.com/board/bxCoMAE0AF6iwhQvMLQXDT/Project-2-x-Sprint-1?node-id=95-564&t=WGdJGjcziL9yOIqP-4)
- [Figma Design](https://www.figma.com/design/CtfbTEWZ0yLg4p3aVUIw5n/Moodprint)
- [Figma Make](https://www.figma.com/make/raaD2avO6Dr9NfJZkaZ6eo/Build-Interactive-Moodprint-Prototype--Copy-?t=2jiAH9hHyH00qV3e-1)
- [GitHub repository](https://github.com/CIXD2015-6015/Project2-LR)
- [Live website](https://cixd2015-6015.github.io/Project2-LR/)

## Experience

Start on the welcome screen, adjust Shape, Energy and Hue, and toggle Multi and Neon. The animated orb responds to these settings. Select Done to see suggested reflection words and an explanation. Save a PNG, looping GIF, static STL or animated color GLB. The GLB includes an interactive preview. How it works explains the controls and associations. Light and dark modes are available from the welcome screen.

## Technology

React 19 and TypeScript provide the interface and state. Vite handles development and production builds, with Tailwind CSS v4 and global CSS for styling. Three.js renders the WebGL orb and exports 3D models. gifenc encodes GIFs, and the Canvas API creates PNGs.

## Color system

The Figma variables are defined in `src/index.css` with the `--color-` prefix.

| Figma variable | CSS property | Value |
| --- | --- | --- |
| surface/canvas | `--color-surface-canvas` | `#0D0D0C` |
| surface/panel-light | `--color-surface-panel-light` | `#414144` |
| surface/panel-dark | `--color-surface-panel-dark` | `#2C2C30` |
| text/primary | `--color-text-primary` | `#F5F5F4` |
| text/secondary | `--color-text-secondary` | `#BCBABF` |
| text/muted | `--color-text-muted` | `#949098` |
| text/control-value | `--color-text-control-value` | `#D2CFD8` |
| focus/ring | `--color-focus-ring` | `#B8F4FF` |
| spectrum/red | `--color-spectrum-red` | `#FF354D` |
| spectrum/orange | `--color-spectrum-orange` | `#FF8D2C` |
| spectrum/yellow | `--color-spectrum-yellow` | `#FFE84A` |
| spectrum/green | `--color-spectrum-green` | `#39E66E` |
| spectrum/cyan | `--color-spectrum-cyan` | `#38E5EF` |
| spectrum/blue | `--color-spectrum-blue` | `#4267FF` |
| spectrum/purple | `--color-spectrum-purple` | `#AA47F2` |
| spectrum/pink | `--color-spectrum-pink` | `#FF64CD` |

Fourteen properties are used in the interface for the canvas, text, focus and spectrum. The two panel properties are available as design tokens. Existing panel gradients retain their original shades.

## Responsive design and accessibility

Layouts adapt to phone and desktop widths. Controls include accessible labels, visible keyboard focus and native range inputs. The SVG logo is named Moodprint for assistive technology. Export and preview dialogs contain keyboard focus, support Escape when available and restore focus on closing. Reduced motion preferences are supported in CSS.

Browser checks covered the welcome, creation, result and export flow at 375, 390, 1280 and 1440 pixels. No horizontal overflow was observed in those checks. Dialog focus and light mode were also checked in the browser. These checks do not constitute a comprehensive assistive technology audit.

## Local development

Use Node.js 22 and pnpm 10.34.3, as specified in `.mise.toml`.

```sh
pnpm install
pnpm dev
```

Open the local URL printed by Vite, typically `http://localhost:8443`.

```sh
pnpm build
pnpm preview
pnpm exec tsc --noEmit
```

The production output is in `dist`. The build, TypeScript check and `git diff --check` passed during the final audit. The repository includes `tests/mood.test.mjs` for the mood logic.

## Artwork credits

The original Moodprint logo and artwork were created by Leo Ritter in Procreate. The interface displays the logo as an image inside an animated SVG. The interactive orb is generated procedurally with Three.js.
