# Sales for Law — Design System

## Personality
A night-shift legal sales machine: confident, direct and a little cinematic. The page sells "an INSS contract signed on WhatsApp while you sleep" to Brazilian social-security lawyers. It is dark by default, broken up by warm paper sections, and has one red that shouts.

## Color roles
- `--bg` #111111 ink: the dark ground of most sections and the nav glass.
- `--surface` #F2EFEA paper: the `.claro` sections (Entregas, Benefícios, Artigos, Dúvidas). Inside them, ink becomes the text color.
- `--fg` paper text on ink; `--fg-2` / `--muted` are paper at 68% and 56%.
- `--accent` #E3170A red: the only chromatic color. Used for CTAs, emphasis words, focus and the hero WebGL glow. `--danger` #9B0D0D is its deep shade.
- `--border-soft` paper at 12% for hairlines. Gray #6B6B6B for neutral edges.

## Typography
A single variable family, Plus Jakarta Sans (self-hosted as `PJS`, weights 200–800, roman and italic), with a metric-matched Arial fallback (`PJS-fb`, size-adjust 103%).
- Display: 800 italic, tracked tight (-.045em to -.052em). Hero `clamp(2.75rem,5.5vw,6.6rem)/.93`, section titles `clamp(2.3rem,5.4vw,5.6rem)/.98`, with `text-wrap:balance`.
- Subtitles: 700, `clamp(1.25rem,1.8vw,1.6rem)/1.2`.
- Body: 17px/1.6. UI text: .7–.95rem.

## Spacing & layout
`.wrap` is max 1320px with a gutter of `clamp(16px,5vw,88px)`. Sections breathe with `clamp(100px,14vw,200px)` vertical padding. The main breakpoint is 900px (11 rules), with steps at 980, 820, 760, 700, 560 and 480.

## Components & states
- **Buttons:** pill (999px), 700 weight, 14px 24px padding (18px 30px for `--lg`). `.btn--red` has a red glow shadow plus inner highlights. On hover it translates and its shadow grows, with transform .5s on `--ease`.
- **Glass panels** (`.vidro`): translucent surfaces with an inset 1px white keyline (`inset 0 0 0 1px #ffffff24`).
- **Cards:** 20px and 28px radii.
- **Chat mockups:** WhatsApp-style bubbles that site.js builds at runtime.
- **Modal** (`<dialog>`): the city request form, with inline error text.
- **FAQ:** native `<details>` accordions.

## Motion
The ease is `cubic-bezier(.22,1,.36,1)`, used everywhere. GSAP drives the pinned scroll scenes (Madrugada chat, Entregas, Funil). The hero is a WebGL canvas (`#fx`) with a static `.hero__fallback`. Reveals use opacity/transform .6s, and a video plays in a phone frame. `interpolate-size:allow-keywords` animates the accordions.

## Accessibility
- There is a skip link to `#conteudo`.
- Focus is a 2px red outline with a 3–4px offset.
- Decorative layers are `aria-hidden`.
- `color-scheme` switches per section.
- The red #E3170A on ink passes for large text only, so keep red body copy on paper.

## Anti-patterns
- Don't add a second accent hue.
- Don't set display type upright or with loose tracking.
- Don't use square buttons.
- Don't put dim paper text on paper sections; `.claro` redefines `--txt-dim` for this.
- Don't animate without the shared ease.
