"""Port the served sales4law.com.br static HTML/CSS/JS into the Astro clone.

Usage: python3 -I docs/research/sales4law-com-br/port.py <raw-dir> <repo-root>

<raw-dir> holds the served files at their upstream paths (index.html, assets/...,
favicon.svg). Markup is copied verbatim; only root-relative URLs are prefixed, the
Cloudflare email obfuscation is decoded to plain text, article links point back
upstream (those pages are not cloned), and the city form is put in demo mode.
"""
import json
import re
import shutil
import sys
from pathlib import Path

SLUG = "sales4law-com-br"
PFX = f"/clones/{SLUG}"
UP = "https://sales4law.com.br"

raw, root = Path(sys.argv[1]), Path(sys.argv[2])
clone = root / "src/clones" / SLUG
pub = root / "public/clones" / SLUG


def cf_decode(hexstr: str) -> str:
    key = int(hexstr[:2], 16)
    return "".join(chr(int(hexstr[i:i + 2], 16) ^ key) for i in range(2, len(hexstr), 2))


def rewrite(s: str) -> str:
    # Cloudflare email obfuscation -> the decoded address as plain text, link neutralised.
    s = re.sub(
        r'<a href="/cdn-cgi/l/email-protection" class="__cf_email__" data-cfemail="([0-9a-f]+)">\[email&#160;protected\]</a>',
        lambda m: cf_decode(m.group(1)), s)
    s = re.sub(r'href="/cdn-cgi/l/email-protection#([0-9a-f]+)"',
               lambda m: f'href="mailto:{cf_decode(m.group(1))}"', s)
    s = re.sub(r'<span class="__cf_email__" data-cfemail="([0-9a-f]+)">\[email&#160;protected\]</span>',
               lambda m: cf_decode(m.group(1)), s)
    s = s.replace('href="/artigos/', f'href="{UP}/artigos/')
    s = s.replace('href="/"', f'href="/{SLUG}/"')
    s = re.sub(r'(["\'`(,\s])/(assets/|favicon\.svg)', rf'\1{PFX}/\2', s)
    return s


html = (raw / "index.html").read_text()
head = html[html.find("<head>") + 6:html.find("</head>")]
body = html[html.find("<body>") + 6:html.rfind("</body>")]
body = re.sub(r'\s*<script data-cfasync="false"[^>]*></script>\s*$', "\n", body)

# Split the body at its top-level landmarks and at each <section> inside <main>.
SECTIONS = [
    ("Nav", r'<header class="nav"'),
    ("Hero", r'<section class="hero"'),
    ("Madrugada", r'<section class="madrugada"'),
    ("Sete", r'<section class="sete"'),
    ("Diferencial", r'<section class="diferencial"'),
    ("Entregas", r'<section class="entregas'),
    ("Formatos", r'<section class="formatos"'),
    ("Amostras", r'<section class="amostras"'),
    ("Funil", r'<section class="funil"'),
    ("Beneficios", r'<section class="beneficios'),
    ("Parte", r'<section class="parte"'),
    ("Risco", r'<section class="risco"'),
    ("Cidade", r'<section class="cidade"'),
    ("Fundador", r'<section class="fundador"'),
    ("Artigos", r'<section class="artigos-home'),
    ("Duvidas", r'<section class="duvidas'),
    ("Final", r'<section class="final"'),
    ("Rodape", r'<footer class="rodape"'),
    ("ModalCidade", r'<dialog class="modal"'),
]
cuts = []
for name, pat in SECTIONS:
    m = re.search(pat, body)
    assert m, name
    cuts.append((m.start(), name))
main_open = body.find('<main id="conteudo">')
main_close = body.find("</main>")
assert 0 < main_open < main_close

pieces = {"Defs": body[:cuts[0][0]]}
for i, (start, name) in enumerate(cuts):
    end = cuts[i + 1][0] if i + 1 < len(cuts) else len(body)
    chunk = body[start:end]
    if name == "Nav":  # the header chunk also carries the <main> opening tag
        chunk = chunk[:chunk.find('<main id="conteudo">')]
    if name == "Final":
        chunk = chunk[:chunk.find("</main>")]
    pieces[name] = chunk
# Everything must be accounted for: re-assembly equals the original body.
order = ["Defs", "Nav"] + ['<main id="conteudo">'] + [n for _, n in cuts[1:17]] + ["</main>"] + ["Rodape", "ModalCidade"]
glue = {'<main id="conteudo">': body[cuts[0][0] + len(pieces["Nav"]):cuts[1][0]],
        "</main>": body[cuts[16][0] + len(pieces["Final"]):cuts[17][0]]}
rebuilt = "".join(glue.get(n, pieces.get(n, "")) for n in order)
assert rebuilt == body, "split lost bytes"

comp = clone / "components"
comp.mkdir(parents=True, exist_ok=True)
for name, chunk in pieces.items():
    (comp / f"{name}.astro").write_text(
        f"---\n// Sales for Law — {name}. Markup verbatim from sales4law.com.br (ids/classes are site.js hooks).\n---\n\n"
        + rewrite(chunk).strip("\n") + "\n")

imports = "\n".join(f'import {n} from "../../clones/{SLUG}/components/{n}.astro";' for n in pieces)
main_glue_open = glue['<main id="conteudo">'].strip()
main_glue_close = glue["</main>"].strip()
page = (f"---\nimport SiteLayout from \"../../clones/{SLUG}/layouts/SiteLayout.astro\";\n{imports}\n---\n\n<SiteLayout>\n"
        "  <Defs />\n  <Nav />\n  " + main_glue_open + "\n"
        + "".join(f"    <{n} />\n" for _, n in cuts[1:17])
        + "  " + main_glue_close + "\n  <Rodape />\n  <ModalCidade />\n</SiteLayout>\n")
pages = root / "src/pages" / SLUG
pages.mkdir(parents=True, exist_ok=True)
(pages / "index.astro").write_text(page)

# Head: keep metadata + JSON-LD verbatim, drop the stylesheet/script tags (the layout owns them).
head_kept = "\n".join(
    l for l in head.splitlines()
    if l.strip() and not re.search(r'<meta charset|rel="stylesheet"|<script (defer|>)|<script>document', l))
head_kept = rewrite(head_kept)
LD = re.search(r'<script type="application/ld\+json">(.*?)</script>', head, re.S).group(1).strip()
(clone / "layouts").mkdir(exist_ok=True)
(clone / "layouts/SiteLayout.astro").write_text(f"""---
// sales4law.com.br — page shell. Head metadata verbatim from the served HTML;
// the stylesheet is imported (it aliases the OpenDesign tokens) and the original
// scripts load unchanged from public/.
import "../styles/clone.css";
const jsonLd = {json.dumps(LD)};
---

<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
{chr(10).join('    ' + l.strip() for l in head_kept.split(chr(10)) if 'ld+json' not in l and not l.strip().startswith(('{', ']}', '</script>')))}
    <script is:inline>document.documentElement.classList.add('js')</script>
    <script is:inline defer src="{PFX}/assets/js/gsap.min.js"></script>
    <script is:inline defer src="{PFX}/assets/js/site.js"></script>
    <script is:inline type="application/ld+json" set:html={{jsonLd}} />
  </head>
  <body>
    <slot />
  </body>
</html>
""")

# Stylesheet: verbatim, URLs prefixed, preceded by the OpenDesign tokens import.
css = rewrite((raw / "assets/css/site.css").read_text())
(clone / "styles").mkdir(exist_ok=True)
(clone / "styles/clone.css").write_text(
    "/* Sales for Law — site.css ported verbatim from sales4law.com.br (URLs prefixed only).\n"
    "   Global, not scoped: site.js builds styled nodes at runtime. The shared reset.css is NOT\n"
    "   imported: the original ships its own reset at the top of this file. */\n"
    f'@import "../../../../design-systems/{SLUG}/tokens.css";\n' + css)

# Public assets: copied as served; site.js gets URL prefixes + demo-mode contact.
for p in sorted((raw / "assets").rglob("*")):
    if p.is_file() and p.suffix not in (".css",):
        dst = pub / p.relative_to(raw)
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(p, dst)
shutil.copy2(raw / "favicon.svg", pub / "favicon.svg")
js = (raw / "assets/js/site.js").read_text()
assert js.count('oe={whatsapp:"",email:"sales4law@gmail.com"}') == 1
js = js.replace('oe={whatsapp:"",email:"sales4law@gmail.com"}', 'oe={whatsapp:"",email:"demo@example.com"}')
js = re.sub(r'(["`])/assets/', rf'\1{PFX}/assets/', js)
(pub / "assets/js/site.js").write_text(js)
print("ok", len(pieces), "components")
