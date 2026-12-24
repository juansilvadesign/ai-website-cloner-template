# Zani Pilates — Design System

Extracted 2026-12-24 from <https://zani-pilates.vercel.app/>, a one-page sales preview for a small
pilates studio in Nonoai (south Porto Alegre). The source is one hand-written HTML file whose
inline stylesheet declares its own palette, so almost every value here is a literal from source.

## Personality

Calm, editorial and local. The page reads like a small studio's brochure: a warm off-white canvas,
deep green-black ink and a single teal accent. The hero carries one bold gesture, a giant
multiply-blended serif wordmark ("Zani") laid over the photo. Everything after that is quiet,
evenly spaced cards and hairlines. The tone is trustworthy rather than energetic: no gradients
on surfaces, no shadows on cards, and no motion beyond button hovers.

## Color roles

| Role | Token | Value | Use |
|---|---|---|---|
| Canvas | `--bg` | `#f5f3ee` | Page background, and the colour the hero photo fades into |
| Surface | `--surface` | `#fff` | Class and plan cards, the white studio section |
| Dark tier | `--surface-warm` | `#0f1a19` | Stats band, free-class banner, contact section |
| Ink | `--fg` | `#14211f` | Body text, ghost-button stroke and its hover fill |
| Muted | `--muted` | `#5d6b68` | Ledes, card copy, plan bullets, footer |
| Hairline | `--border` | `#dcd8cf` | Step dividers, FAQ rows, dashed testimonial cards |
| Accent | `--accent` | `#1e8a7e` | Primary buttons, eyebrows, italic emphasis, wordmark, numerals |
| Accent hover | `--accent-hover` | `#0f5f57` | Primary button hover |
| On accent | `--accent-on` | `#fff` | Text on teal |
| Success | `--success` | `#25d366` | The floating WhatsApp button only |

Three values outside the schema stay clone-local literals: `#7fd3c8` mint (the accent re-tuned for
dark grounds: stats figures, the contact eyebrow and its `<em>`), `#e9efed` text on dark, and
`#e4e0d6` for the photo placeholder.

## Typography

- **Display: Fraunces** (variable optical size 9–144). Weight 400 for every heading, 600 only for
  the hero wordmark, and 400 italic for the teal emphasis word in each H2. Headings use
  `line-height: 1.05`; H2s track `-0.02em`, and the wordmark tracks `-0.05em` at `line-height: .8`.
- **Body: Manrope** 400 / 500 / 700 at `16px / 1.6`. Buttons are 700 at `.92rem` with `.02em`
  tracking. Eyebrows are 700 at `.75rem`, uppercase, with `.16em` tracking.
- **Scale:** wordmark `clamp(7rem, 24vw, 22rem)` · numerals `3rem` · section H2
  `clamp(2rem, 4.6vw, 3.6rem)` · stats `2rem` · card H3 `1.3–1.6rem` · body `1rem` · small copy
  `.8–.92rem` · labels `.7–.75rem`.
- The semantic H1 is deliberately small: a `1.05rem` sans lede with a bold first sentence. The
  wordmark does the visual H1's job and is `aria-hidden`.

## Spacing & layout

- One container: `max-width: 1200px`, a `24px` gutter at every width.
- Section rhythm `clamp(64px, 10vw, 120px)`. Continuation sections drop their top padding.
- Section head: eyebrow and H2 on the left, an optional `420px` lede on the right, `48px` above the
  content.
- Grid gaps: `20px` for cards, `14px` for the gallery and lists, `56px` between two-column splits.
- Breakpoints: **960px** (4 → 2 columns, splits → 1) and **760px** (nav links hidden, the hero
  becomes a stacked 4:5 photo with the wordmark overlapping its bottom edge, everything → 1 column).

## Components & states

- **Button:** a solid teal pill (`999px`, padding `.95em 1.5em`). Hover changes the background to
  `--accent-hover` over `.2s`.
- **Ghost button:** transparent with a `1.5px` ink stroke. Hover fills it with ink and turns the
  text white.
- **Chip:** translucent white pill with `blur(6px)`, used for the Google rating.
- **Card:** white, `18px` radius, no shadow. The featured plan gets a teal stroke plus a "Mais
  escolhido" pill badge sitting on its top edge.
- **Testimonial:** `1.5px` dashed hairline card, quote set in Fraunces `1.15rem`.
- **Photo placeholder:** `#e4e0d6` with 135° hairline stripes and a small uppercase label tag.
- **Step:** numeral, title and copy, divided by `1px` vertical hairlines.
- **FAQ:** native `<details>` rows with hairline separators and a teal `+` / `−` marker.
- **Checklist:** a `14×2px` teal dash instead of a bullet.
- **WhatsApp FAB:** fixed `58px` green circle with the only shadow in the system.

## Motion

Light. The only transition is the button background (`200ms`, default `ease`). Nav links switch
opacity `.8 → 1` instantly, the FAQ opens instantly, and anchor links scroll smoothly
(`scroll-behavior: smooth`, turned off under `prefers-reduced-motion`). There are no scroll
reveals and no JavaScript.

## Accessibility

- Ink `#14211f` on `#f5f3ee` is 14.95:1. Muted `#5d6b68` is 5.03:1 on the canvas and 5.57:1 on
  white, so it passes AA for body text.
- **White on teal `#1e8a7e` is 4.21:1, which fails AA (4.5:1) for the buttons.** At
  `.92rem` / 700 they sit below the large-text threshold (18.66px bold). The original ships it
  this way, and the clone keeps it. When extending, put small white text on `--accent-hover`
  `#0f5f57` (7.51:1).
- The wordmark is `aria-hidden`; the real H1 carries the meaning. The nav has
  `aria-label="Principal"`, and the FAB has an `aria-label`.
- The original declares no focus style, so it relies on the UA outline. Keep a visible focus ring
  (`--focus-ring`) when extending.

## Anti-patterns

- Don't add a second accent hue. Emphasis is always the teal italic word.
- Don't put shadows on cards or sections. Elevation is reserved for the floating WhatsApp button.
- Don't set body copy in Fraunces, or headings in Manrope (the small sans H1 is the one exception).
- Don't use the light teal on light grounds. Mint `#7fd3c8` exists only for dark fields.
- Don't ship the placeholder testimonials or striped photo tiles to production. They are
  stand-ins in the source too.
