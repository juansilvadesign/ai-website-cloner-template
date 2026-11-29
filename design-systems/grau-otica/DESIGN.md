# Grau Ótica — Design System

## Personality
A dark optical stage. The page is a single WebGL scene — a tortoiseshell frame, its case, a spotlight — and the copy is written *on* that stage, blurred everywhere except where the lens passes. The brand promise ("Tudo em foco", "Óculos prontos em até 7 dias") is acted out as a focus pull. Quiet, monochrome UI; all warmth lives in the 3D materials.

## Color roles
- `--bg` #050505 (breu) — the stage. Never pure black, never a gradient in CSS.
- `--fg` #f1f1ef (osso) — every UI word, outline and rule.
- `--muted` #8d8d88 (cinza) — secondary copy, form labels.
- `--border` #f1f1ef3d (fio) — hairlines and input underlines.
- `--surface-warm` #f6f3ec (papel) + `--meta` #6f6b63 — the paper of lens cards and the eye chart.
- `--accent` #b8742f (mel) — tortoiseshell honey; used in imagery/3D, almost never as a UI fill.
- `--danger` #ff7a5c — form-error underline and label only.

## Typography
Satoshi (400/500/700/900, self-hosted woff2) carries everything. Display is Satoshi 900 at viewport-bound sizes (`min(18.5vw, 32vh)`) with `-0.045em` tracking and ~0.64–0.95 leading. UI text is Satoshi 500 at 12.5/14/15/18px. "Optician Sans" (Optiker) is reserved for the 20/20 acuity readouts — eye-chart lettering.

## Spacing & layout
Full-bleed. The only horizontal constraint is `--gutter: clamp(20px, 4.4vw, 64px)`. The nav is `--nav-h: clamp(72px, 9.4vh, 104px)` tall. The story is a 29,130px scroll track of six pinned scenes (abertura, armações, lentes, sol, dias, fecho) behind a fixed canvas, then flow sections (agendar form, rodapé).

## Components & states
- **Outlined pill button** — 1px osso border, radius 999px, 44px (hero) / 54px (submit) tall, padding 0 34–40px; hover fills osso with breu text via `transform .5s cubic-bezier(.22,1,.36,1)`.
- **Underlined field** (`.campo`) — transparent input, 18px, 8px 0 10px padding, fio underline; focus draws an osso line (scaleX); error turns line + label `#ff7a5c` with a `refoca` shake-blur.
- **Choice chips** — day (Seg–Sáb) and period (Manhã/Tarde) radios as pills.
- **Nav** — wordmark "Grau" 28px/700, links 15px/500.
- **Acuity readout** — Optician Sans "20/20", the loading counter counts 20/200 → 20/20.
- **Scrollbar** — native hidden; a custom thin `.barra` thumb on the right.

## Motion
Lenis smooth scroll drives a three.js scene; scroll position maps to the camera/lens path across the pinned scenes. CSS uses `--ease-foco` cubic-bezier(.16,.84,.3,1) for blur/opacity "focus" transitions at .35–.7s. A loader blurs into focus while assets load. Respect `prefers-reduced-motion`.

## Accessibility
The canvas is `aria-hidden`; the readable copy exists in the DOM (`.placa`) and the WebGL redraws it. Contrast osso on breu ≈ 18:1; cinza on breu ≈ 6:1 (AA for small text). Error state relies on colour *and* a message.

## Anti-patterns
- Adding coloured CSS fills or gradients — colour comes from the 3D materials.
- Filled buttons at rest — buttons are outlined until hover.
- Using the coral `#ff7a5c` for anything but errors.
- Rebuilding the scene with DOM images — the clone reuses the original bundle.
