# 1KA First Look / 1KA na prvi pogled

An unofficial, static bilingual showcase of seven 1KA elements. The examples form a fictional survey about a slow morning. Your answers stay on this page only and are gone when you close it. **Nothing is saved or sent, and no cookies are used.**

## Run locally

Serve this directory with a local web server and open its address in your browser. The JSON files cannot be loaded by opening `index.html` directly from the file system. No package installation or build step is required.

The language follows the browser by default. Use `#en` or `#sl` for a language link and `#sl/grid` to link directly to a specimen. Omega is the default theme; add `/midnight` (for example `#sl/midnight` or `#en/grid/midnight`) to open the Midnight theme. The old `/omega` segment still works. If the browser does not support `backdrop-filter`, a link without a theme segment opens Midnight.

## Disclaimer and credit

Unofficial beta demo, provided as is, without guarantees. For real surveys, use [1KA](https://www.1ka.si) or [1KA Arnes](https://1ka.arnes.si/index.php?lang_id=2).

Elements as implemented in [1KA](https://www.1ka.si), developed at the [University of Ljubljana](https://www.uni-lj.si/en), [Faculty of Social Sciences](https://www.fdv.uni-lj.si/en), [Centre for Social Informatics](https://www.fdv.uni-lj.si/en/research/research-centres/department-of-sociology/centre-for-social-informatics).

Neuradna beta različica, na voljo takšna, kot je, brez jamstev. Za prave ankete uporabite [1KA](https://www.1ka.si) ali [1KA Arnes](https://1ka.arnes.si).

Elementi, kot so izvedeni v orodju [1KA](https://www.1ka.si), razvitem na [Univerzi v Ljubljani](https://www.uni-lj.si/), [Fakulteti za družbene vede](https://www.fdv.uni-lj.si/), [Centru za družboslovno informatiko](https://www.fdv.uni-lj.si/raziskovanje/raziskovalni-centri/oddelek-za-sociologijo/center-za-druzboslovno-informatiko).

## Tests

`tests/e2e.mjs` is a click-through suite for both themes (not part of the site, no build step). Serve the repository, then run it with Node and [playwright-core](https://www.npmjs.com/package/playwright-core) plus a Chrome install: `CHROME=/usr/bin/google-chrome node tests/e2e.mjs [id,id,...]`. Set `BASELINE_URL` to a server running the previous version to include the Midnight parity check (O7).

## Licenses

Code: MIT, see `LICENSE`. Text: CC BY 4.0, see `LICENSE-content.md`. Fraunces, Source Sans 3 and Space Grotesk: SIL Open Font License 1.1, see `assets/fonts/OFL.txt`.
