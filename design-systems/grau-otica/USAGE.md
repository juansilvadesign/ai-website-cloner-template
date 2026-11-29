# Using the Grau Ótica package

## Read Order
1. `DESIGN.md` — personality and roles.
2. `tokens.css` — the variables.
3. `components.html` — buttons, fields, chips, typography wired to tokens.
4. `source/evidence.md` — what was measured vs derived.

## Design Highlights
- Dark stage (`--bg` #050505) with bone-white UI (`--fg` #f1f1ef).
- Satoshi 900 display at viewport-bound sizes, `-0.045em` tracking.
- Outlined pill CTAs, underline-only form fields.
- Focus-pull motion on `--ease-standard` cubic-bezier(.16,.84,.3,1).

## Do
- Keep UI monochrome; let imagery carry colour.
- Use `--muted` for labels and secondary copy.
- Animate blur + opacity together for reveals.

## Avoid
- Solid coloured buttons or cards on the dark stage.
- `--danger` outside validation feedback.
- Body text below 12.5px.
