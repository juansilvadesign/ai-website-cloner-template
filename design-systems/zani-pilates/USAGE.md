# Using the Zani Pilates design system

## Read Order

1. `DESIGN.md`: personality, color roles, type pairing and component anatomy.
2. `tokens.css`: the canonical variables. Never hand-edit it. Change
   `source/tokens.source.json` and re-run the emitter.
3. `components.html`: a token-wired fixture with buttons, badges, cards, links, icons and type.
4. `preview/colors.html`, `preview/typography.html` and `preview/spacing.html`: the scales at a
   glance.
5. `source/evidence.md`: where each value came from and how confident it is.

## Design Highlights

- One teal accent carries everything: buttons, eyebrows, numerals, and the italic emphasis word in
  every section title.
- Fraunces display serif (with a giant 600-weight hero wordmark in multiply blend) is paired with
  quiet Manrope body text.
- Warm off-white canvas, white cards and one near-black dark tier, all flat. The only shadow
  belongs to the WhatsApp button.
- A simple single-container rhythm: 1200px max width, 24px gutters, fluid 64–120px section
  padding, and two breakpoints (960 / 760).

## Do

- Open each section with an eyebrow and an H2 that has exactly one teal italic `<em>`.
- Use `--radius-pill` for every button and badge, and `--radius-md` (18px) for every card.
- Use mint `#7fd3c8` for figures and emphasis on the dark tier.
- Keep primary CTAs pointing to WhatsApp with a prefilled message.
- Replace the striped placeholders with real studio photos at the same 4:5 and 16:10 ratios.

## Avoid

- A second accent colour, gradients on surfaces, or drop shadows on cards.
- Long animations or scroll reveals. The system's motion is one 200ms hover.
- Small white text on `--accent` (4.21:1 fails AA): use `--accent-hover` (7.51:1) behind small labels.
- Publishing the placeholder testimonials ("Depoimento real de aluna…"). Use real, attributable
  Google reviews.
