# WordPress

Read this when `npm run platform` answers WordPress. WordPress only delivers the
page; the theme and the page builder decide how it is made. The tool prints which
of the bold entries below are on the page. The rest of the skill still applies.

## Where the truth is

- **Which stylesheet counts.** A page loads the CSS of the theme and of every
  plugin, and most of it matches nothing here. Work from `getComputedStyle()`, and
  open a stylesheet only to learn a rule, a state or a width.
- **Widths are not standard.** Every theme and plugin brings its own, and they
  overlap: 980 next to 767, 889 next to 781. Use the ones the tool lists; it
  counts only rules that something on the page uses.
- **Tokens.** Look on `:root` and `body` for `--wp--preset--color-*`, `-font-size-*`
  and `-spacing-*` (block editor), `--e-global-color-*` and `--e-global-typography-*`
  (Elementor). Every site carries presets it never uses, so take only what the page
  resolves to. Elementor's names say nothing: `primary` can be a leftover default.
- **Pictures** in `/wp-content/uploads/` have copies named `-300x200`, `-1024x683`,
  and `-scaled` for a reduced giant. The original is the name without that ending.
  Check that it answers before using it, and keep the crop: `-175x175` is cut square.
- **Language, date and visitor** can change the page: translation plugins, "recent
  posts", cookie notices. Note which state was cloned.

## Who built the page

- **Elementor** (`.elementor-element`): exact widths are in
  `elementorFrontendConfig.responsive.activeBreakpoints`; the tool uses them.
  Each part has its own file, `/uploads/elementor/css/post-<id>.css`: one for the
  site, one for the header, footer and page. `data-settings` on an element is JSON
  with its motion, sticky and slider options.
- **Divi** (`.et_pb_section`): section, row, column, module. Steps at 980 and 767.
  Widths are percentages of the row, so copy the row's `max-width` too.
- **WPBakery** (`.wpb_row`): full-width rows get `left` and `width` from a script
  after loading. Build a full-bleed section instead of copying those numbers.
- **Beaver Builder** (`.fl-builder-content`): rows, columns and modules, with one
  generated stylesheet per page.
- **Block theme** (`.wp-site-blocks`): the column widths are
  `--wp--style--global--content-size` and `-wide-size`, the space between blocks is
  `--wp--style--block-gap`. `alignwide` and `alignfull` break out of the column.

## What to look out for

- **Entrance animations** (`.elementor-invisible`): the server sends the element
  hidden. The script takes the class away and adds `animated <name>`, after the
  `_animation_delay` in `data-settings`. Never bring the class over: without
  Elementor's script the element stays hidden for good.
- **Popups** (`data-elementor-type=popup`): in the HTML, shown on a click, after a
  delay or on leaving. Find what opens each one before deciding it is hidden.
- **Delayed scripts** (`type="text/rocketlazyloadscript"`): nothing runs until the
  visitor moves, scrolls or touches. Menus and sliders look dead before that. Move
  the mouse and scroll before reading or photographing anything.
- **Lazy pictures** (`data-src`, `data-lazy-src`, `data-bg`): `src` is a placeholder
  until it is scrolled into view. Take the address from the `data-*` attribute, and
  do not copy the attribute: the clone has no script to read it.
- **Sliders** (`.swiper`): some versions repeat slides to loop. Count the real ones,
  in the server's HTML or without `.swiper-slide-duplicate`.
- **Menu**: the phone menu is often a second copy in the HTML, with its own
  entries and submenus. Open it at a phone width and take it from there.
- **Forms** (Contact Form 7, Elementor, WPForms): sent by a script to
  `admin-ajax.php` or `/wp-json/` of the original. Give the clone's form a demo
  handler, and leave out the hidden fields and tokens.
- **WooCommerce**: prices, stock and the cart belong to the shop. Clone them as
  example data and disconnect "add to cart".

## Before calling it done

- `npm run compare` with the `--widths` that `npm run platform` printed.
- `npm run platform -- --original <url> --clone <url>`: nothing may still come from
  `/wp-content/`, and no form may send to the original.
- Leave the original's analytics and chat out. The same check finds those too.
