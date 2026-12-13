# Nsoroma Biotech: component reference

The site is plain HTML, CSS and JS with no build step. Shared chrome (head tags, header, footer) is injected by
`node tools/sync.mjs`, and `index.html` is the reference implementation of most components below.

## Page skeleton (copy exactly)

```html
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Page Title · Nsoroma Biotech</title>
<meta name="description" content="One or two sentences, 140–160 characters.">
<meta name="keywords" content="extra words people might type into the ⌘K search">
<!-- @head:start -->
<!-- @head:end -->
<link rel="stylesheet" href="/assets/css/pages/<slug>.css">      <!-- optional, page-scoped -->
</head>
<body data-section="<section>" class="page-<slug>">
<!-- @header:start -->
<!-- @header:end -->
<main id="main">
  …sections…
</main>
<!-- @footer:start -->
<!-- @footer:end -->
<script src="/assets/js/pages/<slug>.js" defer></script>         <!-- optional -->
</body>
</html>
```

* `data-section` highlights the nav. Values: `home`, `services`, `platforms`, `how-we-work`, `about`, `insights`, `contact`, `brand`, `legal`.
* Articles may add `<meta name="nsoroma:og-type" content="article">`. To give a page its own share image, add `<meta name="nsoroma:image" content="/assets/img/…png">`.
* Use **root-absolute URLs** everywhere (`/services/hpc-cloud.html`, `/assets/img/mark.svg`).
* After editing a page, run `node tools/sync.mjs path/to/page.html` (or no args for all pages + search index + sitemap).
* Page-scoped CSS goes in `assets/css/pages/<slug>.css`, every selector prefixed with `.page-<slug>`.

## Tokens (CSS custom properties in `assets/css/main.css`)

| Token | Value | Use |
|---|---|---|
| `--navy-800` | `#0B2D58` | Deep Navy: headings, primary ink |
| `--blue-600` | `#2563EB` | Royal Blue: links, primary buttons |
| `--gold-500` | `#F4B400` | Radiant Gold: highlights, gold buttons (never body text on white) |
| `--green-500/600/700` | `#22C55E / #08B96C / #13804A` | Emerald; use 700 for text on white |
| `--mist` | `#F3F4F6` | Soft Mist Gray surfaces |
| `--grad-ribbon` | blue → emerald → gold | Signature gradient (rules, text highlights) |

Fonts: Montserrat (display), Inter (body), JetBrains Mono (eyebrows, chips, data).

Dark surfaces (`.section--dark`, `.page-hero`, `.hero`, `.cta-band`, `.card--dark`, `.on-dark`) automatically re-map
`--ink/--text/--muted/--line`, so components inside them adapt.

## Icons

```html
<svg class="icon" aria-hidden="true"><use href="/assets/img/icons.svg#i-dna"></use></svg>
```
Available ids: star, star-fill, nexus, arrow-right, arrow-left, arrow-up-right, arrow-up, chevron-down, chevron-right,
check, check-circle, plus, minus, menu, close, search, copy, download, external, info, play, quote, compass, dna,
molecule, workflow, code, server, graduation, flask, test-tube, pill, atom, cpu, database, cloud, hard-drive, terminal,
box, layers, git-branch, sparkles, chart, bar-chart, activity, mobile, sliders, grid, zap, refresh, link, users, user,
building, heart-pulse, rocket, globe, map, map-pin, mail, message, video, headset, calendar, clock, presentation,
book, file, clipboard, coins, award, target, lightbulb, shield, lock, eye, leaf, github, linkedin, orcid.
Sizes: `.icon--sm`, `.icon--lg`.

Pillar icons: 01 compass · 02 dna · 03 molecule · 04 workflow · 05 code · 06 server · 07 graduation.
Platforms: FluxLab box · GenoFlow activity · Academy book.

## Layout

* `.container` (1200px) · `.container--wide` · `.container--narrow` (820px) · `.container--prose` (720px)
* `.section` (big vertical rhythm) · `--tight` · `--flush-top` · `--mist` (soft grey) · `--dark` (night gradient; add a `<canvas class="constellation" data-constellation="drift" aria-hidden="true">` as first child for the moving network)
* `.section-head` (+ `--center`, `--split` for heading-left / lead-right)
* `.grid.grid--2|3|4` (auto-fit) · add `.grid--fixed` to lock 3/4 columns on desktop
* `.split` (two columns) · `--wide-left` · `--wide-right` · `--reverse` · `--top`
* `.bento` 12-col mosaic: children span 4; `.bento__wide` 8, `.bento__half` 6, `.bento__tall` 2 rows
* `.stack`, `.cluster`, `.sticky`

## Typography

`.eyebrow` (mono label with gradient star; `.eyebrow--plain` without star) · `h1–h4` / `.h1–.h4` · `.display` · `.lead` ·
`.text-gradient` · `.muted` · `.small` · `.mono` · `.prose` (long-form articles: styles h2/h3/lists/blockquote/pre/table/figure)

## Heroes

**Inner page hero** (every page except home):
```html
<section class="page-hero" aria-labelledby="page-title">
  <canvas class="page-hero__canvas" data-constellation="drift" aria-hidden="true"></canvas>
  <div class="container">
    <nav aria-label="Breadcrumb"><ol class="breadcrumb"><li><a href="/">Home</a></li><li><a href="/services.html">Services</a></li><li aria-current="page">HPC &amp; Cloud</li></ol></nav>
    <div class="page-hero__grid">           <!-- or .page-hero__inner for text-only -->
      <div>
        <p class="eyebrow">Service 06</p>
        <h1 id="page-title">Compute that keeps up with <span class="text-gradient">your science.</span></h1>
        <p class="lead">…</p>
        <div class="page-hero__actions"><a class="btn btn--gold btn--lg" href="/contact.html?topic=hpc-cloud">Plan your cluster <svg class="icon" aria-hidden="true"><use href="/assets/img/icons.svg#i-arrow-right"></use></svg></a><a class="btn btn--ghost btn--lg" href="#approach">How we work</a></div>
      </div>
      <div>…visual (terminal, window, orbit, hero-number)…</div>
    </div>
  </div>
</section>
```
Modifiers: `.page-hero--compact`, `.page-hero--center`. `.page-hero__meta` holds chips. `.hero-number` renders a huge gradient numeral.
`data-constellation="nexus"` with `data-nexus-anchor="#id"` forms the Nsoroma star around an element (see home).

## Buttons, links, chips

`.btn` + `--primary` (blue) · `--gold` (main CTA on dark) · `--navy` · `--ghost` · `--light` · sizes `--sm` `--lg` · `--block`.
Put the arrow icon last; it nudges on hover. `.link-arrow` for text links with arrow.
`.chip` (+ `--green` `--gold` `--navy` `--outline` `--mono`) inside `ul.chip-list`. `.status` (+ `--gold` `--blue`) is a pulsing state label such as "In development".

## Cards

* `.card` (+ `.card--hover` for links, `--flat`, `--glass` on dark, `--dark`, `--ribbon` gradient top edge on hover)
* `.card__icon` (+ `--green` `--gold` `--navy`), `.card__num`, `.card__title`, `.card__text`, `.card__list`, `.card__foot`
* `.pillar` (service tile, use `<a>`), `.pillar--feature` (dark highlight), `.pillar__top/__num/__title/__text`
* `.feature` row: `.feature__icon` + `.feature__title` + `.feature__text`
* `.post-card` with `.cover` (+ `--green` `--gold` `--plain`), `.cover__label`, `.cover__glyph`, `.post-card__body/__meta/__title/__excerpt`
* `.stats` > `.stat` > `.stat__num` (use `<span data-count="7">7</span>` to animate) + `.stat__label`
* `.person` + `.portrait` (gradient-framed photo) + `.portrait__badge`
* `.pullquote` · `.notice` (+ `--gold` `--green`) · `.window` (mock app frame: `.window__bar`, `.window__url`, `.window__body`, `.progress`, `.run-row--done|run|wait`) · `.terminal`

## Lists and sequences

* `ul.checklist` (green ticks; `--2col`) · `ul.starlist` (gradient star bullets)
* `ol.steps` > `li.step` (`.step__title`, `.step__text`, `.step__meta`); add `.steps--row` with `style="--steps:4"` for a connected horizontal process
* `ol.timeline` > `li` (`.timeline__when`, `.timeline__title`)
* `ol.pipeline` with `style="--nodes:6"` > `li.pipeline__node` (`.pipeline__dot` icon, `.pipeline__label`, `.pipeline__sub`): animated flow
* `.faq` > `details` > `summary` + `div` (native accordion, no JS)
* `.table-wrap` > `table.table`

## Interactive (data-attributes, all in main.js)

| Attribute | Effect |
|---|---|
| `data-reveal` (`="fade|left|right|zoom"`, `data-reveal-delay=".2"`) | animate in on scroll |
| `data-reveal-stagger=".08"` on a parent | staggers all direct children |
| `data-count="120" data-suffix="+"` | count-up number |
| `canvas[data-constellation="drift|nexus"]` | animated star network |
| `[data-tabs]` + `role=tablist/tab/tabpanel` (`aria-controls`, `aria-selected`, `hidden`) | accessible tabs |
| `[data-filter]` + `button[data-filter-btn="all|tag"][aria-pressed]` + items `[data-tags="a b"]` (+ optional `[data-filter-count]`) | filterable grid |
| `.terminal__body[data-terminal]` (`="loop"` to repeat) with `.t-line` children; `data-type` types a line; `data-prompt="$"` | typing terminal |
| `.marquee > .marquee__track > .marquee__item` | infinite logo/tool strip |
| `[data-palette-open]` | opens ⌘K search |
| `form[data-mailto-form][data-to][data-subject]` (+ `data-endpoint` for Formspree) with `.form__status` | contact forms |
| `[data-copy="#0B2D58"]` | copy to clipboard |
| `[data-tilt="6"]` | subtle 3D tilt on hover |
| `[data-year]` | current year |

## Forms

`.form` > `.form__row(--2)` > `.field` > `.field__label` + `.input|.select|.textarea` + `.field__hint`.
Checkbox/radio cards: `.choice-grid` > `.choice` > `input` + `label`. Always add a honeypot `<input name="_gotcha" tabindex="-1" autocomplete="off" hidden>`.

## Accessibility checklist

One `h1` per page, logical heading order, `aria-labelledby` on sections, alt text on content images (`alt=""` + `aria-hidden` for decoration),
visible focus (built in), and colour contrast. Never put gold or green-500 text on white; use `.text-green` (700) if needed.
Respect `prefers-reduced-motion` (built in).
