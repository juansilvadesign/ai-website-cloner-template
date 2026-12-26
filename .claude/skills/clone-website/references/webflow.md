# Webflow

Read this when `npm run platform` answers Webflow. It prints which of the bold
entries below are on the page and at which widths the layout changes. The rest
of the skill still applies: this only says where a Webflow page misleads.

## Where the truth is

- **One stylesheet per site**, linked from `cdn.prod.website-files.com`, with
  the author's own class names. Read it there instead of guessing: it holds every
  state and width. It also carries `w-*` rules for widgets the page may not use.
- **Widths are cascading and desktop-first:** the base has no media query, then
  `max-width` 991, 767 and 479. A change at 991 also holds at 390 unless undone.
  Larger steps (1280, 1440, 1920) are `min-width` and exist only if the author
  added them. Do not round these to 1024, 768 and 480: the page is then wrong in
  the gap, which 1440px and 390px never show.
- **Sizes may follow the window.** Look for a `font-size` in `vw` or `calc()` on
  `html` or `body`, in the stylesheet and in inline `<style>` blocks. Then every
  `rem` or `em` scales; copy the formula, not the pixels measured at one width.
- **Variables and variants.** `:root` and `body` hold the design tokens as CSS
  variables, sometimes changed again inside a media query or under a
  `w-variant-<id>` class. Map those to the OpenDesign slots.
- **Pictures** come as `name-p-500.avif`, `-p-800`, `-p-1080` and so on in the
  `srcset`. The original is the address without `-p-<number>`; keep the `sizes`.

## What to look out for

- **Menu** (`.w-nav`): `data-collapse` says up to which width it is a button:
  `medium` 991, `small` 767, `tiny` 479, `all` always. `data-animation`,
  `data-duration` and `data-easing` describe the opening. When open, the menu is
  moved into a `.w-nav-overlay`, so its place in the HTML and the CSS that
  matches it change: extract it open, at a width where it is a button.
- **Dropdowns** (`.w-dropdown`): `data-hover` true or false decides hover or
  click, `data-delay` how long it stays. Open is the class `w--open` on both the
  toggle and the list.
- **Tabs** (`.w-tabs`): `data-current` is the open one, `data-duration-in` and
  `-out` the fade. The closed panes are in the HTML; take each one's content.
- **Sliders** (`.w-slider`): read the `data-*` attributes for animation, duration,
  autoplay and loop. The dots are made by the script. Many sites use Swiper
  instead, set up in a `<script>` at the end of the body.
- **Lightboxes** (`.w-lightbox`): the large pictures or videos are only listed in
  a JSON `<script class="w-json">` inside the link. Download those too.
- **Background videos** (`.w-background-video`): one autoplaying muted video with
  a poster. Take the files and keep `playsinline`.
- **Classic interactions** (`data-w-id`): the timeline is inside the site's script,
  not in the HTML. Watch each trigger and measure before, after, duration and
  easing. The state before may be an inline `style` that hides the element: do
  not copy it unless your own script also takes it away.
- **GSAP interactions**: hidden at first by `html.w-mod-js:not(.w-mod-ix3) …
  {visibility:hidden}` in a `<style>` of the head. That rule is only right with
  their script. Install GSAP from npm if the scene needs it; never load their copy.
- **Forms** (`.w-form`): the messages `.w-form-done` and `.w-form-fail` are in the
  HTML, hidden, and are part of the text. **Never keep `data-wf-site` together with
  Webflow's script:** it sends every form to that site's owner. Give the clone's
  form a demo handler.
- **CMS lists** (`.w-dyn-list`): one template repeated, so build one component and
  a data file. `.w-dyn-empty` is the text for an empty list.
- **Paged lists** (`.w-pagination-next`): the next page is `?<id>_page=2`, a state of
  the same page. Filters and "load more" are often Finsweet scripts (`fs-*`
  attributes): click until nothing more comes.
- **Hidden by a condition** (`.w-condition-invisible`, `.w-dyn-bind-empty`): in the
  HTML but shown to nobody, such as an icon for a network the person does not have.
  Leave it out of the clone, and compare the text with
  `--hide ".w-condition-invisible, .w-dyn-bind-empty"`.
- **Badge** (`a.w-webflow-badge`): "Made in Webflow", only on free sites and added by
  a script. Leave it out and compare with `--hide ".w-webflow-badge"`.

## Before calling it done

- `npm run compare` with the `--widths` that `npm run platform` printed.
- `npm run platform -- --original <url> --clone <url>`: nothing may still come from
  `website-files.com`, and no form may send to Webflow.
