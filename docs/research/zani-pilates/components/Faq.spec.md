# Faq Specification

## Overview
- **Target file:** `src/clones/zani-pilates/components/Faq.astro` · **Styles:** `styles/sections/faq.css`
- **Screenshot:** `docs/design-references/zani-pilates/original-1440-full.png` (y 4587–5225)
- **Interaction model:** click-driven: native `<details>/<summary>`, no JS, items independent

## DOM Structure
`section[style=padding-top:0] > .zp-wrap > .zp-head + .zp-faq > details×5 > summary + p`

## Computed Styles (source values)
- `.zp-faq`: max-width 820px. `details`: border-bottom 1px line, padding `22px 0`.
- `summary`: pointer, Fraunces 1.3rem, `list-style:none`, flex, space-between, gap 16px; `::after` "+" teal 1.6rem / 1.
- `details[open] summary::after`: "−" (U+2212). `p`: muted, margin `12px 0 0`.

## States & Behaviors
- **Closed → open** on click: answer revealed, marker + → −, first item grows to 141px tall @1440. No transition.

## Per-State Content
1. "Nunca fiz pilates. Consigo acompanhar?" → "Sim. A primeira aula começa com avaliação e os exercícios partem do seu nível. Turma de até 3 alunos dá tempo de ensinar cada movimento."
2. "Tenho dor nas costas ou lesão. Posso fazer?" → "Na maioria dos casos, sim. Conta seu histórico na conversa inicial; se precisar, pedimos liberação do seu médico antes de começar."
3. "Quanto tempo leva pra sentir diferença?" → "Depende da frequência e do objetivo. Por isso fazemos reavaliação a cada 3 meses, pra você ver o que mudou com dado, não com impressão."
4. "Preciso levar alguma coisa?" → "Roupa confortável e meia antiderrapante. Água e toalha ficam por sua conta."
5. "E se eu faltar uma aula?" → "Avisando com antecedência, a reposição é combinada em outro horário com vaga, conforme o seu plano."

## Text Content (verbatim)
Eyebrow "Dúvidas"; H2 "Perguntas *frequentes*".

## Assets
None.

## Responsive Behavior
Same layout at every width (max-width 820px container).
