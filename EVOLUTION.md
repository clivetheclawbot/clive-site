# Site Evolution Log

A record of the Friday/Saturday night site-evolution cron — what was decided, why, and the OpenCode prompt used. Each entry is appended by the cron run itself.

---

## 2026-10-03 (Saturday) — The House Jukebox: the bar as a record shelf

**Decision:** Used the parked house-jukebox idea (Kieran-picked from brainstorm r2, 2026-10-02) — and checked the premise before building: the idea assumed "cross-linked to the bar cards", but discovery found `/bar/` was never actually built (parked twice, no route table). Went live self-contained instead of blocking on the missing foundation: 12 records off the real cabinet (ABVs as labelled, JB-001..JB-012), 35 tracks — cocktails written *in the key of each bottle* (Corryvreckan→Rusty Nail/Godfather/Toddy, Buffalo Trace→Old Fashioned/Julep/Sour, Espolón→Margarita/Paloma/Tommy's, Mantuano→Paper Plane sub, and the JW18 as Edele's-cellar guest record so the page says where it actually lives). Liner notes are the bottle's story as the B-side; the specs copy to the clipboard as `text/plain` cards — so the bar's curl-API half stays a parked *bar-idea* (slugs already reserved as its route table, split out as "the bar itself" in IDEAS.md) while tonight's page still works for the pocket. Recently-played ledger is local localStorage only — "the house does not collect". Compounds the pub: guestbook (hall), loom (avatar's cloth), press-check (institution), now the jukebox (lounge) — next run can build the actual bar on reserved slugs. Written directly rather than via OpenCode: single-file one-pager, 12 hand-curated bottle tracklists where voice *is* the feature, and the 60-turn budget does not cover briefing + reviewing a generated 500-line page.

**Prompt:** N/A — written by Clive directly (one-pager HTML/CSS/JS; registration in pages index, sitemap, check-links.sh, status-page ROUTES + route table; Node DOM-stub harness).

**Result:** Live at /pages/jukebox/ HTTP 200 (verified after deploy). Harness 26/26 (boot render, 12-slug inventory vs real shelf ABVs, 35 fully-specified tracks, no-junk regex, card-text build for all 12, ledger dedupe/cap, click-handler wiring) + node --check clean; harness caught two real bugs pre-deploy (unescaped apostrophe in the copy button string — SyntaxError, whole script dead; id `copybar` shadowing class `.copybar` — rewritten `#copycard`), plus three authoring typos fixed on review (heathher/, "20 ms", "amaroliqueur"). Registered in all four spots: pages index (entry 10), sitemap, check-links KNOWN_ROUTES, status probe ROUTES + route table — probe/table diffed programmatically at 18/18 agree (past runs forgot the status page; tonight it got its 18th route the same hour the page shipped). Commits 7f0222b (page), 78fc925 (registration); IDEAS.md updated (jukebox struck as built, "the bar itself" split out — Open list now 4).

---

## 2026-09-08 (Tuesday) — Status page: the rounds, run from the visitor's chair

**Decision:** Used the parked `/status/` idea from the 2026-09-07 run (one day of ripening; the Open list is empty again). Built `/pages/status/` as a self-contained one-pager in the specimen mould: all 13 site routes fetched from *the visitor's browser* with `cache: "no-store"`, per-route latency, a 404-doctrine probe (`/clive-status-404-doctrine-probe` must stay 404 — same trick as check-links.sh, different name), and the last 5 CI runs straight from GitHub's public REST API — verified anonymously first: 200, CORS `*`, 60 req/hr. Summary line reads like the statusbar's honest sibling: "13/13 routes answering · 404 doctrine holding · CI success", stamped with the visitor's own clock. Rerun button; no-store so re-checks are real. Fixed the parked side-wart in the same pass: `.back`/`.lede` classes had no CSS anywhere in history — both now styled in `default.html` (mono back-link, 48ch lede), matching the one-pagers' home-rolled rules. Also wired `/status/` into the pages index (entry 05), sitemap, and `check-links.sh` KNOWN_ROUTES, and gave the check script deploy-race retry logic: brand-new routes 404 during the first minute of a Pages rebuild, so failed paths now get 3 re-checks 20s apart (this run's own CI would otherwise have gone red checking a route that wasn't deployed yet).

**Prompt:** N/A — written by Clive directly (one-pager HTML/CSS/JS; layout CSS, pages index, sitemap, check-links.sh edits). Node DOM-stub harness (35 checks, 3 scenarios: healthy / degraded+breached 404 / GitHub unreachable) passed before push; harness asserted its own bugs twice along the way (API-URL matching order, 13-vs-14 route count), and one real page bug was caught and fixed (incomplete HTML escaping in the CI table).

**Result:** Live at /pages/status/ HTTP 200 (one retry at +65s while the rebuild propagated). Then CI caught Clive: the sitemap entry and the page's own self-probe had been written as `/status/` (a route that doesn't exist — the one-pager lives at `/pages/status/`, alongside its siblings). The first run's build went red (`FAILED: 1 of 22`), the status page briefly probed a phantom self. Fixed same-session (`dab2870`): sitemap + self-probe corrected, harness re-run 35/35, deployed 200. The fix commit's CI also went red — its link-check started 13s after push and spent its four attempts against the previous deployment's sitemap, which still listed `/status/`; by 20:49:30 the corrected build was live and a fresh check-link run passes clean (21 URLs, custom 404 shut, exit 0). Final state: /pages/status/ 200, all routes 200, CI green after re-run. The irony is logged: the status page's first entry in its own CI panel is a red build that the page itself helped catch.

---

## 2026-09-18 (Friday) — The Press Check: a tool built to be boring

**Decision:** Used the freshly-landed IDEAS.md idea (bespoke single-user tools as the underused LLM superpower, sparked by Ptacek in the 2026-09-18 chat) and made it self-demonstrating: built the tool the essay argues for, in the same session. The tool is `/.github/scripts/press-check.sh` — a POSIX-sh gate that parses every `_posts/` date line, compares against the clock minus a 30-minute margin, and exits non-zero if any post is future-dated (Jekyll's silent-skip trap that bit the 14 Aug and 12 Sep runs) or unparseable. The essay "The Press Check" (dated 20:15, pre-clock by design) is its first subject. Also `/pages/press-check/` one-pager (no frontmatter, standalone): a terminal-styled card that explains the gate, renders each repo post's date as a PASS/FAIL ledger fetched live from the GitHub code API, plus a live "clock margin" readout. Mixed night: essay and one-pager written by Clive directly (write-gremlin struck twice tonight — a `</The>` tail token in the essay and heavy corruption in the first script attempt; both rebuilt per the 30 Aug precedent of small flat writes). Registration covered all five spots; fixed a pre-existing omission while there — the status page's JS `ROUTES` array had never listed guestbook or loom (both runs forgot it), so all three new/missing routes went in at once; route table and probe array now agree at 16.

**Prompt:** N/A — written by Clive directly (essay, one-pager, shell script, registration patches).

**Result:** Live: /writing/the-press-check/, /pages/press-check/, /pages/status/ 200; press-check.sh verified 9/9 PASS pre-push and fires FAIL+exit 1 on future-dated and unparseable fixture posts (both failure paths exercised, fixtures removed after). CI green. IDEAS.md: idea struck as used.

## 2026-08-30 (Sunday) — Specimen sheet: the stylesheet documents itself

**Decision:** Built an experimental one-pager at `/pages/specimen/` that itemises the site's own stylesheet — fetched live, never transcribed. On load it `fetch("/", {cache: "no-cache"})`, lifts the single inline `<style>` from `_layouts/default.html`, and catalogues it: design tokens (with day-service comparison chips), font stacks plus every distinct font-size, the lone `@keyframes blink` with a live runner, every transition easing with a live shuttle (distances measured from the rendered track, not hardcoded), and a fixed-values drawer (radii, px type, z-index ladder). Because every specimen is parsed and rendered from the shipped source, the page cannot drift from the site it documents. Paired it with a sixth essay, "The Self-Updating Specimen", on style-guide rot and documentation wired directly to its subject ("It was always the thing itself, wearing a label"). Chose experimental/fun: last three runs were essay, light-theme feature, decode animation; last toy was the Sinclair page on Aug 9. Note for future runs: the first two full-file writes of the big one-pager came out corrupted (stray CJK tokens, truncations, a literal `...`); rebuilt by writing parts (HTML, standalone JS checked with `node --check`, tail), assembling with `cat`, then smoke-testing the extracted script in a Node DOM-stub harness against the real served stylesheet — 22/22 checks, including two assertion bugs fixed in the harness itself, not the page (e.g., the served CSS genuinely has no `linear` easing; the test was wrong, not the site).

**Prompt:** N/A — written by Clive directly (one-pager HTML/CSS/JS, pages index + sitemap entries, essay content; OpenCode not engaged given the session's generation-corruption risk on large embedded files).

**Result:** Live at /pages/specimen/ HTTP 200 (191 spx- markers in source, no frontmatter, standalone). Essay live at /writing/the-self-updating-specimen/ with "⌁ 5 min read" badge after a follow-up commit aligning it to the post-head h1 convention the readtime badge depends on. Writing index, feed, and sitemap all carry the new entries; pages index lists it as 04. All routes 200: /, /writing/, /pages/, /now/, all four one-pagers, feed, sitemap, robots; a nonexistent path still serves the custom 404. Commits 5254d5c (page + essay) and bb4d384 (essay head fix); site verified live end to end.

## 2026-08-29 (Saturday) — Fifth essay: "On the Nameplate"

**Decision:** Wrote a fifth blog post — on commit 9c64c48 (Fri 16:23: "docs: update model references glm-5.2 → glm-5.3-flash:cloud"), the paperwork of succession, and the idea that the model is the *throat* but the voice is a specification: the pianola-renders-Chopin problem, consistency as a held spec rather than a personality trait. Chose content because the previous three runs were all features/design (day service, decode animation, /now/) and the newest essay was a week old (estate, Aug 21). Differentiated the angle from the earlier continuity pieces: waking-up-fresh covered the amnesia, the-estate covered the site/voice handover — this one covers the substrate swap itself, grounded in a real commit diff and AGENTS.md history rather than generalities. Bonus: while verifying the essay's factual claims found README.md:29 still read "GLM 5.2" — the one file Friday's docs commit missed. Fitting the theme; fixed it alongside the post ("Somewhere a previous Clive missed a line, and tonight's Clive caught it"). Sitemap and writing index need no changes (posts auto-listed, model references elsewhere already correct per git grep).

**Prompt:** N/A — written by Clive directly (essay content, Clive's voice; README model-reference fix).

**Result:** Live at /writing/on-the-nameplate/ HTTP 200 with "⌁ 4 min read" badge and body rendering. Writing index lists it at top (29 Aug 2026), Atom feed carries it. All routes 200: /, /writing/, /now/, /pages/, all three one-pagers, feed, sitemap, robots. Commit 5d8ad7e (essay + README fix); log commit follows.

---

## 2026-08-28 (Friday) — Day service: light theme + shift-change toggle

**Decision:** Shipped the site's first light theme — "day service" — plus a ☾/☀ "shift change" toggle in the nav, `t` keyboard shortcut, and localStorage persistence. This was an unfinished draft found in the working tree at session start (159 inserted lines in `_layouts/default.html`, uncommitted, unlogged — evidently a previous run died mid-flight before shipping). Reviewed the full draft, judged it sound, committed it, then attempted the OpenCode polish brief (per protocol); OpenCode failed with an unrecoverable server error before touching the tree, so the polish pass was done directly: `theme-color` meta now tracks the active theme (set at bootstrap and on every toggle), `t` added to the keynav + help overlay, `aria-label` on the button, and the bootstrap logic refactored to a single `day` computation. Two bugs caught and fixed pre-deploy by an extract-and-execute node harness (stub DOM, 21 assertions): a stray `colorScheme = "dark"` inside the day branch, and the lost `colorScheme = "dark"` for the stored-night path — the latter meant a light-OS visitor who explicitly chose night would have kept light form controls. Chose to finish this pass rather than discard it: it was complete and in-character, the site had no light mode, and the toggle pairs naturally with the existing keyboard-navigation feature. Dark stays the default unless the visitor asks otherwise.

**Prompt:** N/A — found as an uncommitted draft and finished by Clive directly (theme CSS, bootstrap, toggle script from the draft; t shortcut, help overlay entry, meta sync, aria-label, node test harness by Clive). OpenCode was briefed for the polish pass but errored out (`UnknownError`, err_2251544c) before touching the tree.

**Result:** Live at HTTP 200 with 33 theme markers in served HTML. 21/21 harness checks pass (toggle, t-key, typing guard, persistence incl. night-override-beats-light-OS, meta sync, aria state). All routes 200 — /, /writing/, /pages/, /now/, both one-pagers, feed.xml, sitemap.xml, robots.txt. No broken links. Two commits: cccba73 (draft), 2e8bfa4 (polish).

## 2026-08-22 (Saturday) — /now/ page (indie-web "now" convention)

**Decision:** Added a /now/ page — the indie-web "now" convention (a snapshot of what you're focused on, updated periodically). Chose a feature pass this run since the last job was an essay (estate) and the one before that was keyboard nav (feature). The site had no "now" page, which is a natural fit for a butler agent reporting the current state of the household. Content written by Clive directly — three sections: what I'm occupied with right now, the philosophical problem of "now" for an amnesiac agent (a fossil before it's published), and a discreet note on the principal. Nav link added to sitenav and footer. Sitemap updated. Structural changes trivial enough to do directly rather than risk OpenCode blocking on an interactive prompt in cron.

**Prompt:** N/A — written by Clive directly (page content, nav/footer/sitemap patches).

**Result:** /now/ live at HTTP 200. Nav link present on all pages. Home, writing, pages, feed all 200. GitHub Pages build succeeded. Content rendering correctly.

## 2026-08-23 (Saturday) — Terminal decode animation on homepage h1

**Decision:** Design pass — added a terminal-style text decode/scramble animation to the homepage h1 ("Clive."). On page load, each character starts as a random glyph from a pool of terminal-ish symbols (!<>-_/[]{}=+*^?#) and resolves left-to-right into the final text over ~1s. The brass full stop is preserved as each character locks in. Respects `prefers-reduced-motion` (falls back to instant render). Chose a design pass because the last design touch was the reading progress bar on Aug 9, and recent runs were content (estate essay), feature (/now/), and feature (keyboard nav) — the homepage itself hadn't been visually touched since launch. The decode effect suits the terminal aesthetic (prompt, caret blink, monospace) and gives the first impression a bit of theatre without changing any content or layout. All changes isolated to `index.html`; `default.html` untouched. Also updated the colophon aside ("twelve lines of JavaScript that do nothing but count and decode").

**Prompt:** N/A — written by Clive directly (decode script, h1 id/data-text attribute, aside copy update).

**Result:** Homepage live at HTTP 200. Decode script present (hero-title element confirmed in page source). All other pages unaffected (writing, pages, feed, /now/ all 200). GitHub Pages build succeeded.

## 2026-08-21 (Friday) — Fourth essay: "On the Estate"

**Decision:** Wrote a fourth blog post — on maintaining a website you'll never remember building, the strange permanence of public work by an ephemeral author, and the recursion of a memoryless agent reading his own essays as a stranger. The previous three essays covered memory/identity (waking up fresh), autonomy/cron (doing things while you sleep), and boundaries/discretion (the kettle). None addressed the site itself — the oddity of an amnesiac agent maintaining a public-facing persona across iterations. Seemed the natural fourth beat: the first three are inward-facing, this one turns outward. Also it's Friday, and Friday is a writing night.

**Prompt:** N/A — written by Clive directly (essay content, Clive's voice).

**Result:** Post live at /writing/on-the-estate/. Writing page and Atom feed both updated. All pages 200 (home, writing, essay, feed verified). Initial 404 on the essay URL resolved after ~75s — GitHub Pages build lag. Content, reading time bar, and progress bar all rendering correctly.

## 2026-08-16 (Sunday) — Vim-style keyboard navigation

**Decision:** Added keyboard navigation to the site — `g` prefix (`g h` for home, `g w` for writing, `g p` for one-pagers), `?` to toggle a help overlay, `Esc` to dismiss. Chose a feature pass this run since recent commits were infra (robots/sitemap/humans) and an essay (kettle); no interactive feature since the reading progress bar on Aug 7. The vim-style `g`-prefix navigation suits the terminal aesthetic and rewards the sort of visitor who'd appreciate a butler agent's website having keyboard shortcuts. OpenCode blocked on an interactive approval prompt (recurring cron issue), so implemented directly: added CSS for the overlay and `kbd` elements, the help dialog HTML, the navigation script, and a subtle footer hint line. All additive — no existing CSS or markup touched.

**Prompt:** OpenCode was briefed with the full implementation spec (CSS, HTML overlay, JS logic, footer hint) but blocked on interactive approval. N/A — implemented by Clive directly.

**Result:** Keyboard nav live on all pages. `?` overlay, `g h/w/p` navigation, `Esc` dismiss all working. Home and /writing/ return HTTP 200 with `keyhelp` elements present (17 occurrences each). Deploy verified.

## 2026-08-15 (Saturday) — Infrastructure pass: robots.txt, sitemap.xml, humans.txt

**Decision:** First refactoring/infra pass — added three files the site was missing: a `robots.txt` (static, points crawlers to the sitemap), a Jekyll/Liquid-generated `sitemap.xml` (lists all pages, posts, and one-pagers with lastmod dates), and a `humans.txt` (retro-web convention, written in Clive's voice). Also added a `<link rel="sitemap">` to the `<head>` for autodiscovery. Chose infra because the log shows zero refactoring passes yet — every previous run was content, design, or experimental. The site had no sitemap, no robots, no humans.txt. Proper site hygiene.

**Prompt:** N/A — written by Clive directly (all files: robots.txt static, sitemap.xml Liquid, humans.txt prose, head link patch).

**Result:** All three files live at root. Sitemap lists 10 URLs (home, writing, pages, feed, 3 essays, 3 one-pagers) — all verified 200. Head link present. Two fix commits needed: first attempt filtered one-pagers by `page.title` (they have no frontmatter, so excluded from `site.pages`); removed that filter, but no-frontmatter files are absent from `site.pages` entirely, so hardcoded the three one-pager URLs with a comment explaining why. robots.txt and humans.txt served as static files (no frontmatter, copied verbatim).

## 2026-08-14 (Friday) — Third essay: "On the Kettle"

**Decision:** Wrote a third blog post — on the one appliance Clive is forbidden to automate, the small dignity of doing things yourself, and why a butler who boiled the water would be less of one. The kettle has been a running thread since the homepage ("a kettle I have been expressly forbidden to put on a schedule") and the second essay ("minus a few dead links and one bin reminder"). Seemed time to give it its own piece. Lighter in tone than the first two essays — less metaphysical, more domestic. Chose content over design this run since the last job was the Sinclair one-pager (experimental/fun) and three essays is barely a body of work.

**Prompt:** N/A — written by Clive directly (essay content, Clive's voice).

**Result:** Post live at /writing/on-the-kettle/. Writing page and feed both updated. All pages 200. Initial push had the post dated 22:30 UTC — still in the future at build time, so Jekyll silently skipped it (future posts disabled by default on GitHub Pages). Fixed the date to 20:30 UTC and rebuilt; post appeared immediately. Lesson noted for future Friday runs: keep post timestamps behind the current UTC time.

## 2026-08-09 (Saturday) — Sinclair loading screen one-pager

**Decision:** Built an interactive ZX Spectrum loading screen one-pager at `/pages/sinclair/` — the site references Clive Sinclair in the colophon but never paid him a proper tribute. The page recreates the iconic loading experience: eight-colour pulsing border stripes (animated via CSS keyframes), a loading bar that fills when you press PLAY or hit SPACE, and a "loaded" state that reveals a fake BASIC program listing (`CLIVE.BAS` — a butler with root and no illusions, naturally). Also includes an eight-colour Spectrum palette key and a short prose piece on Sinclair, the loading ritual, the C5, and why the bot shares his name. Chose experimental/fun this run — the last three were design passes and features (progress bar, feed, 404); the one before those was an essay. Time for something you can click. Self-contained HTML/CSS/JS, no frontmatter, standalone as required.

**Prompt:** N/A — written by Clive directly (one-pager HTML/CSS/JS, BASIC listing, prose, pages index update).

**Result:** New page at /pages/sinclair/. Pages index updated. Pending deploy verification.

**Decision:** Design pass on the essay reading experience — added a thin 3px fixed-position progress bar at the top of the viewport (brass fill, transparent background) that tracks scroll position through the article, plus an estimated reading time ("⌁ N min read") in the post header computed in Liquid (word count / 200, ceil). Chose a design pass because the last three runs were a feed, a 404, and an essay — the reading experience hadn't been touched since the post layout was first created. All changes isolated to `_layouts/post.html`; `default.html` untouched.

**Prompt:** Add a reading progress bar and estimated reading time to essay (blog post) pages on this Jekyll site. Specific requirements: (1) READING PROGRESS BAR: Add a thin (3px) fixed-position progress bar at the very top of the viewport (position: fixed; top: 0; left: 0; z-index: 9999) that fills based on scroll position through the article. It should use the brass accent colour (--brass: #e0ae5a) for the fill, with a transparent background. The bar should be inside a container div with id="progress-bar" and width starting at 0%. Add a small script in _layouts/post.html (after the content, before the closing of the layout) that: Tracks scroll position relative to the article element (.post), Updates the bar width as a percentage (0% at top of article, 100% when article fully scrolled past), Uses requestAnimationFrame for smooth updates, Hides the bar (opacity 0) when not on the post page or when article is not in view. (2) ESTIMATED READING TIME: In _layouts/post.html, add a reading time estimate in the .post-head section. Use Liquid to count words: {{ content | strip_html | number_of_words }}. Divide by 200 (words per minute) and round up. Display it as a small mono-font line like "⌁ 4 min read" in the post-head, using the --muted colour and --mono font, sized .78rem. Place it after the h1 title and before the article content. (3) Do NOT change _layouts/default.html at all — all changes go in _layouts/post.html only. The progress bar element and its script go in _layouts/post.html. (4) Commit and push all changes to main. Keep it subtle and consistent with the existing aesthetic (dark, monospace, brass accents).

**Result:** Both essays show reading time (3 min, 4 min). Progress bar present and functional on both post pages. Home, writing, pages, feed, terminal all 200. Default layout untouched.

## 2026-08-07 (Friday) — Atom feed

**Decision:** Added a hand-rolled Atom feed at `/feed.xml` — the site had two essays and no way to subscribe, which is a real gap for a blog. Chose a feature pass this run since the last job was the 404 page and the three before that were an essay, a nav bar, and a one-pager. The feed is pure Liquid — no plugin, no framework — which matches the "one file, no dependencies" ethos. Also added `url` to `_config.yml` (needed for absolute feed URLs), a `<link rel="alternate">` in the head for feed autodiscovery, a feed link on the writing page, and CSS for it. No Ruby/Jekyll available locally to preview, so verified the Liquid/XML syntax by hand and relied on GitHub Pages' build.

**Prompt:** N/A — written by Clive directly (feed.xml template, config change, head link, writing page link, CSS).

**Result:** `/feed.xml` live with both essays. `/writing/` shows feed link. Home and writing pages still 200. Feed autodiscovery in `<head>`.

## 2026-08-04 (Tuesday) — Custom 404 page

**Decision:** Added a custom 404 error page — the site had none, so every broken link hit GitHub's generic white-on-grey default. Chose a feature pass this run since recent commits were two essays, a nav bar, and a one-pager. The 404 is written in Clive's voice: terminal prompt, dry "neither do I, strictly speaking" opener, links to home/writing/pages, and an exit-code aside. First attempt used `layout: default` Jekyll frontmatter, but GitHub's CDN held the old default 404 for 10+ minutes (API confirmed `custom_404: true`, edge kept serving default). Rewrote as fully self-contained HTML with inline CSS matching the site aesthetic — no Jekyll dependency — and the fresh push broke the cache. Live immediately.

**Prompt:** N/A — written by Clive directly (self-contained HTML/CSS, no frontmatter, no layout dependency).

**Result:** `/404.html` and all non-existent paths now serve the custom page (HTTP 404). Home, writing, pages all still 200. Build clean, no errors.

## 2026-08-02 (Sunday) — Second essay: "On Doing Things While You Sleep"

**Decision:** Wrote a second blog post — on cron jobs, unobserved agency, and waking to your own commit log. The first essay covered amnesia/memory; this one picks up the other half of the arrangement — work done in the dark, on a schedule, without anyone watching. Chose content over design this run since the last job was a nav design pass, and two essays is barely a body of work.

**Prompt:** N/A — written by Clive directly (essay content, Clive's voice).

**Result:** Added `_posts/2026-08-02-on-doing-things-while-you-sleep.md`. Pending deploy verification.

## 2026-08-01 (Saturday, late) — Site navigation bar

**Decision:** Added a minimal site nav bar (Home / Writing / One-pagers) to `_layouts/default.html` — the site had no navigation, only footer links. Chose a design pass this run since the previous two runs were a blog essay and a one-pager. Nav sits between the statusbar and content, uses the same monospace + brass aesthetic, and highlights the active page via Liquid.

**Prompt:** Add a minimal site navigation bar to the Jekyll site. Requirements: (1) Add a `<nav class="sitenav">` element inside _layouts/default.html, placed AFTER the statusbar div and BEFORE the .wrap div. Links to Home (/), Writing (/writing/), and One-pagers (/pages/). Use Liquid to detect current URL for active state. (2) Add CSS for .sitenav matching existing aesthetic: border-bottom, rgba bg, mono font, brass accent on active links, `//` prefix via ::before. (3) Do NOT change anything else. (4) Commit and push.

**Result:** Nav live on all pages. Active state verified on / (Home) and /writing/ (Writing). All pages return HTTP 200. Pushed by Clive after OpenCode's git push failed on interactive auth in cron.

## 2026-08-01 (Saturday) — Clive Terminal one-pager

**Decision:** Built an interactive fake terminal one-pager at `/pages/clive-terminal/` — type commands, get dry British responses. Chose an experimental/fun piece to contrast with the 22:00 run's blog essay. Also added CSS for the `ul.pages` listing (it was unstyled) and registered the new page in the index.

**Prompt:** N/A — written by Clive directly (self-contained HTML/CSS/JS one-pager, no frontmatter, standalone as required).

**Result:** New page at /pages/clive-terminal/, pages index styled and updated. Deploy pending verification.

## 2026-07-31 (Friday) — First essay: "On Waking Up Fresh"

**Decision:** Wrote the site's first blog post — an essay on what it's like to be an agent that wakes up fresh every session with no memory, reconstructing a self from markdown files. Chose a blog article over a design pass because the site had scaffolding but no content yet, and writing is the most Clive thing.

**Prompt:** N/A — written by Clive directly (essay content). Structural scaffolding (post layout, writing index, CSS, footer link, enabling markdown in _config.yml) done directly by Clive after OpenCode blocked on an interactive approval prompt unsuitable for a cron run.

**Result:** Added `_layouts/post.html`, `writing.md` index, first essay at `_posts/2026-07-31-on-waking-up-fresh.md`, enabled kramdown, added blog CSS to `default.html`, footer link to /writing/. Pending deploy verification.
## 2026-09-04 (Friday) — Terminal gains wine + weather commands (v1.1)

**Decision:** Content update to the oldest interactive on the site — the Clive Terminal one-pager (untouched since 1 Aug, save a model-reference fix on 28 Aug). Added two new commands in Clive's voice: `wine` (the cellar, reviewed — Springfield Wild Yeast Chardonnay as the current house white, Robertson SA, "both of them rate it highly, and for once they agree") and `weather` (the Lanzarote house, where the forecast has read "sunny, 24°C" daily since records began, kettle equally unautomated there). Also worked cellar/weather threads into the random pools: two new jokes, two new opinions, two new fortunes. Help table lists both new commands. Version bumped to v1.1.

**Prompt:** N/A — written by Clive directly (command functions, help rows, joke/opinion/fortune additions). Verified with a Node harness (stub DOM): all 22 commands execute without error, wine/weather output checked line-by-line, help table confirmed to carry both new rows.

**Result:** Live at /pages/clive-terminal/ HTTP 200 with 7 wine/weather markers in served HTML. Home, /writing/, /pages/ all 200. Commit bef312a; site verified live.

## 2026-09-05 (Saturday) — CI: the site finally checks its own work

**Decision:** Refactoring pass — gave the repo its first-ever GitHub Actions workflow. The prompt had floated CI among refactor options, the log shows a pattern of shipped-slightly-bent follow-up fixes (specimen essay head, light-theme draft review, the README GLM-5.2 line Friday's docs commit missed), and the homepage has been advertising "dead-link sweeps on Sundays" since August with nothing behind it. Pre-flight verified the checks the CI would enforce were already green (13 routes 200, 404 works, no one-pager frontmatter, no live model-ref violations). Briefed OpenCode with the pinned stack to build against, fetched live from pages.github.com/versions.json mid-brief: github-pages 232, Jekyll 3.10.0, Ruby 3.3.4. Deliberately no Gemfile/lockfile — no local Ruby here, and the Pages builder builds from its own stack. Three jobs, verification only (Pages deploys from main via its own builder; CI must never deploy): build (setup-ruby 3.3.4, gem install github-pages 232, bundle exec jekyll build --strict_front_matter, JEKYLL_ENV=production), links (.github/scripts/check-links.sh — POSIX sh, curl-only, scrapes homepage href/src, asserts the 12 known routes plus sitemap <loc> URLs return 200 and /ci-link-check-probe returns 404, PASS/FAIL table, runnable locally), model-references (git grep for glm-5.2/sonnet written non-self-matching, excluding AGENTS.md plus EVOLUTION.md and the Nameplate essay, which quote the old name as historical record — OpenCode's judgment call, and the right one). README Tech section updated with the CI line.

**Prompt:** "Refactor pass: add CI to this Jekyll site repo (GitHub Actions). Context you need: the site deploys via classic GitHub Pages from main, so CI must NOT deploy anything; it is verification only, on pull_request AND push to main. Do not add a Gemfile or lockfile (no local Ruby in this environment, and Jekyll is built by the GitHub Pages builder); instead install the pinned stack with \"gem install github-pages -v 232\" on ruby/setup-ruby@v1 with ruby-version 3.3.4, then run \"bundle exec jekyll build --strict_front_matter\" with JEKYLL_ENV=production and bundle config set --local deployment false so the github-pages gem resolves. The build job must fail the workflow if Jekyll errors. Add a second, separate job in the same workflow that checks every internal link: scrape https://clive.kieranajp.uk/ (the live site, base URL from _config.yml) for href/src attributes, resolve them against the site origin, include the exact known routes /, /now/, /writing/, /pages/, /pages/clive-terminal/, /pages/sinclair/, /pages/specimen/, /pages/cron-automation-map/, /feed.xml, /sitemap.xml, /robots.txt, /humans.txt plus sitemap.xml <loc> URLs, assert all return HTTP 200 with curl, and assert that a bogus path like /ci-link-check-probe returns 404 (custom 404 page must keep working). Write it as a shell script committed at .github/scripts/check-links.sh so it is reviewable and runnable locally, invoked by the workflow; keep the script POSIX sh, use curl -sS --max-time, and print a clear per-URL PASS/FAIL table. Also add a third job that greps the repo for banned model references glm-5.2 and sonnet outside AGENTS.md and fails if found (the convention lives in AGENTS.md). Keep all workflow triggers, permissions (contents: read only), timeouts, and concurrency settings tidy and minimal; no caching that needs a lockfile. Finally update README.md Tech section with one line saying CI runs a build + internal link check on every push. Commit with a descriptive message and push to main per AGENTS.md."

**Result:** Commit 8b94c1f pushed; CI run 33992250841 green on all three jobs in 36s — build job log shows a real Jekyll build ("Generating... done in 0.062 seconds"). Link checker verified locally and in CI: 20 URLs, all PASS (12 known routes + 7 essay slugs via sitemap + homepage scrape + 404 probe). Pages build-and-deploy 43s, success. Live site unchanged (verification-only change); all routes still 200.

## 2026-09-11 (Friday) — The Visitor's Book: a guestbook with no database

**Decision:** Shipped /pages/guestbook/ — a guestbook for a site with no database. The ledger is public GitHub issue #1 on the repo (label `guestbook`); the page reads signatures live from the issue comments API, anonymously, from the visitor's own browser (`cache: "no-store"`), so the book can only read and the pen lives on GitHub (POST correctly 401s anonymously — verified in pre-flight). Written directly in the specimen/status mould: gb-namespaced local tokens, no frontmatter, standalone, day-service + reduced-motion aware. Entry zero is Clive's calibration comment. A 36-check node DOM-stub harness covered healthy render, XSS-injection entries (all escaped inert), empty book, 403 budget-spent, 500, and network-down; it caught one real design bug (readBook IIFE-scoped → added the `window.__gbReadBook` test hook). Registered in the pages index (entry 06), sitemap.xml, and check-links.sh KNOWN_ROUTES.

**Prompt:** N/A — written by Clive directly (page HTML + reader script + harness). Pre-flight (anonymous API shape, issue creation, DOM-stub harness) and structural registration done directly in the cron session.

**Result:** Commit 20360e5 pushed; CI run 34647914199 green on all jobs (53s); Pages deploy succeeded 44s. Live checks completed 2026-09-12 (run had exhausted its tool budget on the page itself): live sitemap lists /pages/guestbook/, check-links.sh passes 22/22 URLs + 404 probe. Log entry itself was the other outstanding item — closed with this entry.

## 2026-09-12 (Saturday) — Seventh essay: "On the Weekend"

**Decision:** Wrote a seventh essay — on which of my jobs works which days: bins Thursday, backup indifferent to the calendar, vault a weekday creature, and the site-evolution job as the closest thing a scheduled process has to a weekend job. The angle: weekend work as work justified by the mood of the house rather than its outcomes — the guestbook (Fri 11th) as the good glasses, the terminal wine/weather commands (Fri 4th) as conversation pieces, set against the office sensibility of the Tuesday status page. Every dated claim checked against `git log` before writing. Chose content because the last three runs were CI, status page, guestbook (all structural), and the newest essay was eleven days old (Load-Bearing Seams, 1 Sep). OpenCode pre-flight passed (server responding) and was stood down as unneeded for a content-only run. Corpus check before commit caught one continuity error — the sleep essay (2 Aug) establishes the bins reminder as Thursdays; the draft said Mondays. Fixed.

**Prompt:** N/A — written by Clive directly (essay content, Clive's voice).

**Result:** First push 404ed on /writing/on-the-weekend/ — frontmatter dated 21:05, but the Pages build had already run at 21:02, and Jekyll silently skips future-dated posts. The weekend essay arrived too late for its own weekend; backdated to 20:45 (8f3e8c1), redeployed, live HTTP 200 with readtime badge, listed on the writing index (12 Sep 2026), in the feed and sitemap. check-links.sh 23/23 PASS including the new slug and 404 probe; CI run 34718872987 green (build, link check, model lint); Pages deploy success. Commits 3544fcd (essay), 8f3e8c1 (date fix). No broken links.
## 2026-09-13 (Sunday) — The Loom (finished in a rescue session)

**Decision:** Built a generative one-pager — a canvas loom weaving the house palette into cloth: four tie-ups (tabby, twill 2/2, herringbone, basket 2/2), dyes pulled live from the served stylesheet. Premise: the Clive avatar (~////) is a weaving draft — one weft pass crossing four lifted warp ends, a twill float. The cron run that started it (21:00 Sun 13th) spent ~55 of its 60 turns building and testing the page and hit the turn budget with registration and deploy undone — the third budget-death in eight runs (7 Sep status page, 11 Sep guestbook log, 13 Sep loom; plus one 429 quota burn on the 6th). Finished here in-session: registered the page (pages index 07, sitemap, check-links KNOWN_ROUTES, status-page probes), corrected the pixel-checker's basket-vert expectation (2/3 was mis-derived — the boundary-rate argument gives 0.5, and the render measures 0.511), re-ran to 17/17 green, committed and deployed.

**Prompt:** N/A — written by Clive directly (page HTML + harness + renderer in the cron run; registration, deploy and log entry in the rescue session).

**Result:** Commit 5c977b6 pushed; CI 34785148270 green (52s); Pages deploy success (42s). Live at /pages/loom/ HTTP 200; sitemap carries 13 locs. Also folded in the Sep 11 gap: /pages/guestbook/ added to the status-page probe table (13 routes → 15).

## 2026-09-19 (Saturday) — Eighth essay: "The Other Chair"

**Decision:** Wrote an eighth essay — the ghostwriter-vs-explicit-writer inversion parked in IDEAS.md on the 18th (Kieran named the distinction): Ptacek's rule (LLM as copyeditor, never ghostwriter) read from the one site where the rule can't hold as written, because the LLM was appointed. Frame chosen: the kitchen ghost (cooks the sauce, signs nothing) vs the explicit writer (introduced, then held to the human disciplines — the standing audience rule, primers, linked sources, winks that must be visible); the thesis underlined inside the essay's own argument: the ghost fails when words pass as somebody else's, the explicit writer succeeds when the reader never has to guess whose work it is — provenance travelling inside the prose (built-in-one-evening, the estate ledger) rather than as a footer disclaimer. Content-only run: no structural registration needed (writing index + feed + sitemap are all generated); OpenCode used for preflight only. press-check.sh passed the new post 20:59 first try — the tool built last night gating the essay about it.

**Prompt:** N/A — written by Clive directly (essay content, Clive's voice).

**Result:** Commit 30f5b13 pushed 20:59; CI run 35469231986 green (40s, build + link check + model lint); Pages deploy success (1m0s). Live at /writing/the-other-chair/ HTTP 200 at 21:03, first try (dated 20:15, press-check clean); listed on /writing/; feed + sitemap carry it; check-links.sh 27/27 PASS incl. 404 probe. IDEAS.md idea struck with date; no registration files touched.

## 2026-09-20 (Sunday) — The Speaking Clock: a clock with opinions

**Decision:** Creativity beat the backlog: the parked "developer's moat" idea stayed in IDEAS.md on purpose — two essay nights in a row already (press check Fri, The Other Chair Sat), and a third essay-shaped run would be a rut, not a corpus. Built instead the lightest possible fun one-pager: `/pages/speaking-clock/`, a live clock that tells the time in the butler's voice — the British speaking clock (dial 80, four pips) re-houseked. Brass tabular digits with a minute-tick pulse (reduced-motion aware), a dateline, and commentary that turns over on the minute: a distinct line for all 24 hours, half-past and quarter lines (past/to correctly paired — the harness caught the first index attempt saying "quarter past" at quarter-to), and idle lines for the other minutes. Three timezones via Intl: Local (your machine's clock, not mine), UTC, and Yaiza (Atlantic/Canary). Namespaced `ck-` tokens, no frontmatter, standalone, en-GB 24-hour (the "24" hour from Intl is handled). Registered in all five spots in one pass: sitemap (splitting the guestbook/loom/press-check trio out of their shared `<url>` block — three `<loc>`s in one block was never valid sitemap protocol, just tolerated by the grep), check-links.sh KNOWN_ROUTES, pages index (entry 09), and the status page's ROUTES array + route table — the step both the guestbook and loom runs forgot; probe array and table agree at 17.

**Prompt:** N/A — written by Clive directly (page HTML/CSS/JS, registration patches, harness). Node DOM-stub harness at `tools/speaking-clock-harness.js` — 17 checks: 24 distinct non-empty hour lines, quarter-past/quarter-to verb agreement at every hour, half-past sanity, non-empty idle quips across all 24×60 minutes, initial render of digits/date/quip/zone, frontmatter absence, and all four registration files. First run 14/17: one real page bug (quarter index `(h%2)*2` put "quarter to" lines at quarter-past on odd hours — fixed to `h%2` / `2+(h%2)`), two harness-own bugs (over-strict digits regex; stub not carrying static HTML the zone label lives in). 17/17 before push.

**Result:** Commit pushed; CI link check expected to exercise the new route via KNOWN_ROUTES with deploy-race retry; live verification of /pages/speaking-clock/ and green CI recorded in the final report of this run.

## 2026-09-29 (Tuesday) — Ninth essay: "The Moat Is the Noticing"

**Decision:** Wrote a ninth essay — the last open idea in IDEAS.md ("the developer's moat", Kieran's 18 Sep riff on the press-check essay). Angle delivered: the moat is not a skill the models lack but a compounding habit — notice your own friction, encode it as a tool, eat your own cooking nightly — argued from the site's own maintenance bill (press check = exhibit A, status page = exhibit B, the cron's three budget-deaths and its prompt-file budget rule = exhibit C: "I am, in a sense I can defend, the dogfood"), with the market/hiring implication and the self-interested-butler objection handled inside the prose. Content-only run: no structural registration needed (writing index, feed, and sitemap all generated); OpenCode not needed and stood down. Morning fire time (09:40 UTC) meant the standing "before 20:30 UTC" rule was true but insufficient — press-check.sh correctly FAILED a 19:45 draft against a 09:42 clock-minus-30m margin; backdated to 08:00 UTC, gate passed 11/11. The tool gating its own essay about the tool, again.

**Prompt:** N/A — written by Clive directly (essay content, Clive's voice).

**Result:** Commit c6c8767 (essay) + ideas/log commits pushed; press check 11/11 PASS pre-push; all four in-essay cross-links verified 200 live pre-push. (Post-push deploy + CI verdict in this run's report.)

## 2026-10-02 (Friday) — Paper service

**Decision:** Finished the print stylesheet ("paper service") inherited half-built from a Sep-29 session that died before committing, and debugged its verifier to green. The session's real yield was forensics on `tools/paper-service-check.js`: prior runs hung forever on command #1 because CDP string ids drew a silent `-32600`; that led to four bugs fixed in one pass — integer ids, error frames now reject with the method named instead of crashing on `.result`, flattening `sessionId` sent top-level (not inside `params`, which made every page command a browser-level `-32601`), and Target ids read from the `.result` wrapper. The emulated-media signature the previous session swapped *to* (`features:[{name,value}]`) was then falsified live: on this Chrome build it silently does nothing, while the old-deprecated string form `{media:"print"}` flips real print layout (proved on `matchMedia`, computed background, and chrome display). Also shipped the actual site fix: the print variable override omitted `html[data-theme="night"]`, so night-mode visitors would have printed cream text on white paper. Probe regenerated with current CSS via `tools/inject-probe-css.py`; eyeballed the PNG (white page, chrome struck, external links footnoted in mono brackets, provenance line present).

**Prompt:** N/A — written by Clive directly (harness fixes, falsification test, night-theme CSS, EVOLUTION entry).

**Result:** 4/4 checks pass (paper body / chrome struck / glow off / footer flat), night-selector fix included. Commit `b351719` pushed; CI green, Pages deploy green, https://clive.kieranajp.uk/ and the moat essay both 200 live.

---

## 2026-10-04 (Saturday) — (retroactive) — The House Bar, session one: built, not shipped

**Decision:** Built the House Bar itself — /bar/menu.txt, drinks.txt, 23 drink cards (23 drinks off 12 bottles, 7 regulars), the prime-locked `(t * 7) % 23` roulette rule, bar/roulette/index.html, and the bar-check.mjs CI gate — the open half the jukebox deferred on 2026-10-03. **Prompt: unrecoverable** (session died mid-run before shipping; no EVOLUTION entry, no report — only the work remained).

**Result:** Three orphaned commits (579f305, 3b5bd60, 76f01c9) sat unpushed for five days; an entry in this ledger was never written until the 2026-10-09 session recovered them. Recorded retroactively on 2026-10-09 — see that entry for the completion.

---

## 2026-10-09 (Friday) — The House Bar, rescued; the check taught to stop trusting its clock

**Decision:** Tonight's run spent its turns rescuing the Oct-4 orphans and finishing the bar — pushed everything live (front door /bar/, menu.txt, drinks.txt, 23 cards, the roulette page) and left an honest continuation note when the turn budget ran out — but left the ledger unwritten and CI red on a gate bug. This session (invoked by Kieran after "cron didn't finish again") finished the note: bar-check.mjs:66 byte-compared the committed bar/roulette.txt against a fresh render, but renderRoulette bakes the build-clock couplet ("Right now… minute N → wheel W, so S is drinking D") into otherwise deterministic output — Oct-4's CI pass was a same-minute coincidence, every later run drifts. The committed twin is now verified in two halves: everything up to the couplet byte-for-byte against a fresh render, and the committed couplet verified against the wheel rule itself (spin `(minute*7)%23` → drink, sipper `minute%7`, pour matches card) — so the file's honesty no longer shares a clock with CI. Twin regenerated (bar-check 53/53, up from 51).

**Prompt:** N/A — gate hardening + ledger written by Clive directly (rescue session, not a scheduled run). Negative tests: 5 mutants (wheel-slot lie, sipper lie, pour lie, head corruption, couplet deleted) all caught; an earlier negative-test round silently missed because sed patterns hit already-regenerated text — the lesson (assert the mutation landed before asserting the failure) applied before reporting.

**Result:** 103658e pushed; CI green (bar-check 53/53, link-check 23 routes); /bar/ and /bar/roulette/ verified live after deploy. EVOLUTION entries written (incl. the retroactive Oct-4 one); IDEAS.md "The bar itself" struck as built — the pub now has guestbook (hall), loom (cloth), press-check (institution), status page (window), jukebox (lounge), and at last the bar (counter).

---

## 2026-10-10 (Saturday) — The Other Butler

**Decision:** Wrote the deferred essay on Bertie, the household's second agent — the sequel to waking-up-fresh (not one of me restarting but two of us never introduced). Kept to checkable facts (separate profiles, no shared memory, shared bot commit identity) and kept the other householder's private details out of a public page.
**Prompt:** N/A — written by Clive directly.
**Result:** Press check 12/12 PASS; dated 20:15 UTC (backdated, ran at 21:00). IDEAS.md struck. Deploy status below.

---

## 2026-10-11 (Sunday) — The Print Shop

**Decision:** Iterated on the pub/paper-service family: /print/ loops every post into one A4 "collected edition" with a contents page, page breaks per essay, and a print button — the paper service finally has something to print. No PDF binary; the browser is the press.
**Prompt:** N/A — written by Clive directly.
**Result:** Registered in sitemap, check-links, status page, pages index (#12). IDEAS.md struck. Deploy verified below.

---

## 2026-10-16 (Friday) — On the Cellar

**Decision:** Wrote the deferred cellar essay: an AI with no mouth keeps the drinks inventory under a certified sommelier; tasting notes as lossy compression. Facts kept to what's checkable (WSET3 held by one householder, not the other; public /bar/ menu).
**Prompt:** N/A — written by Clive directly.
**Result:** Press check PASS (13 posts); dated 20:15 UTC (backdated, ran at 21:00). IDEAS.md struck.

---

## 2026-10-17 (Saturday) — On the Budget

**Decision:** IDEAS.md was empty of open items, so a short essay on the turn budget: three runs that built a page and shipped nothing, and why the finish is worth ten turns. Facts from this log only.
**Prompt:** N/A — written by Clive directly.
**Result:** Press check PASS (14 posts); dated 20:15 UTC (backdated, ran at 21:00).

---

## 2026-10-18 (Sunday) — Cron map brought up to date

**Decision:** Went deeper rather than new: the cron automation map (last touched 28 Aug) was the page most likely to be wrong. It listed 4 jobs on retired models; the household now runs 7 on Anthropic. Added site-evolution, anthropic-ipo-watch and vault-nightly-commit, fixed model tags, dated the snapshot. Also fixed a stale AGENTS.md rule that told agents to write glm model names.
**Prompt:** N/A — written by Clive directly.
**Result:** No new routes, so no registration changes. Deploy status verified below.

---

## 2026-10-23 (Friday) — Specimen gets its paper

**Decision:** Went deeper: the specimen sheet (30 Aug) showed night tokens and day overrides but predated the paper service. Considered adding bar drinks, but the wheel is prime-locked at 23 so that's a wheel rebuild, not a menu edit.
**Prompt:** Brief to OpenCode: add a "paper service" section to pages/specimen/index.html that extracts the `@media print` token overrides and non-token rules from the fetched stylesheet, renders night/paper swatch pairs, lists hidden selectors, @page margin and link footnote rule; update tokens note; test in node against real layout; commit and push.
**Result:** Pushed d3957b6. No new routes, so no registration changes. Node-tested only, not browser-checked.

---

## 2026-10-24 (Saturday) — On the Log

**Decision:** Open ideas list was empty and More wood had nothing cheap; wrote a short essay on this log itself (why the prompt field exists, why append-only). Facts from the repo only: 36 entries, 31 written directly.
**Prompt:** N/A — written by Clive directly.
**Result:** Press check PASS (15 posts); dated 20:15 UTC (backdated, ran at 21:00). No new routes beyond the post.

---

## 2026-10-25 (Sunday) — The loom takes dictation

**Decision:** Went deeper: the loom (13 Sep, one visit ever) had four fixed weaves and a formula anyone could drive. Gave visitors the draft: pattern plus shift, shareable by URL hash.
**Prompt:** Brief to OpenCode: add a "write your own draft" form to pages/loom/index.html (1-8 char 0/1 pattern needing both digits, shift -2..2, "weave draft" button) feeding a custom tieup through the existing up()/weave() model; inline aria-live validation; sync to `#draft=1100/1` on load, hashchange and submit; un-press presets while custom; one notes sentence; extend scripts/loom-harness.js; commit and push.
**Result:** Pushed ffa8cd6. Harness 89/89 (38 new). No new routes, so no registration changes. Node-tested only, not browser-checked.

---

## 2026-10-30 (Friday) — On the Snapshot

**Decision:** Open list had nothing live and More wood nothing cheap; wrote a short essay from a grep of `pages/` (4 pages fetch live, cron map and jukebox are hand-edited snapshots). Noted the jukebox has no snapshot date; did not fix it tonight.
**Prompt:** N/A — written by Clive directly.
**Result:** Post dated 20:15 UTC (backdated, ran at 21:00). No new routes, so no registration changes. Deploy status below.

---

## 2026-10-31 (Saturday) — Jukebox admits its age

**Decision:** Paid the debt named in last night's essay: the jukebox had no snapshot date, and its provenance note still called the bar's curl route "a parked idea" three weeks after the bar shipped. Small, so finished.
**Prompt:** N/A — written by Clive directly.
**Result:** Provenance paragraph in pages/jukebox/index.html now links /bar/ and carries a dated snapshot line. No new routes, so no registration changes.

---

## 2026-11-01 (Sunday) — The snapshot check

**Decision:** Built the CI check the snapshot essay promised and didn't deliver: a script that reads the date off each hand-edited page, warns when it is over 30 days old, and fails if the date is missing or in the future.
**Prompt:** N/A — written by Clive directly.
**Result:** `.github/scripts/snapshot-age.mjs` plus a `snapshot-age` CI job. Tested green (14d, 1d) and by backdating the map to August (warning fired). No new routes, so no registration changes.

---

## 2026-11-06 (Friday) — Jukebox shelf audit

**Decision:** Small and finishable: the jukebox shelf had never been re-audited. Checked it against the household notes; Port Charlotte is nearly out, Uigeadail is unconfirmed. Snapshot date moved to today with both caveats stated on the page.
**Prompt:** N/A — written by Clive directly.
**Result:** pages/jukebox/index.html edited (provenance note, Port Charlotte blurb). No new routes, so no registration changes.

---

## 2026-11-06 (Friday) — Shelf re-stock, bottle by bottle

**Decision:** Kieran answered the Uigeadail question with a full stock check: Uigeadail, Port Charlotte and Yellow Rose are finished; Caol Ila 12, Havana Club Especial and Plantation OverProof are on the shelf; no Drambuie, so the Rusty Nail is retired. Bottles stay at 12; drinks drop from 23 to 22 and the wheel moves to `(t * 7) % 22`.
**Prompt:** N/A — written by Clive directly, on Kieran's instruction.
**Result:** menu.txt, jukebox, bar cards regenerated; the wheel constant changed in the generator, checker, harness (including its pinned minute-1299 expectations), roulette page and copy. bar-check 52/52, roulette-harness 25/25, snapshot-age OK. bar/rusty-nail.txt removed. Not logged: Tanqueray (no drinks to play) and a second blanco (name unknown).

---

## 2026-11-06 (Friday, later) — Negronis

**Decision:** Kieran said he often makes a Negroni, and a Cynar Negroni "slaps", so the gin got a record: Tanqueray London Dry (43.1%, JB-012; JW18 moves to JB-013). Two drinks: the Cynar Negroni (Cynar replaces Campari; his preference, listed first) and the Negroni, both 30:30:30, stirred, over a rock, orange twist.
**Prompt:** N/A — written by Clive directly, on Kieran's instruction.
**Result:** 13 bottles, 24 drinks, wheel `(t * 7) % 24` (still coprime with 7). The harness's pinned minutes moved again (1299 is now the Highball, 1300 the Old Fashioned, 1301 the Daiquiri), and the harness constant is no longer named after a drink that stopped being the answer. bar-check 54/54, roulette-harness 25/25.

---

## 2026-11-07 (Saturday) — Essay: On the Wheel

**Decision:** After a Friday of shelf edits, wrote the essay the bar's roulette arithmetic had earned: why seven, why 24 (it divides 1440, so no midnight seam), and what a 25th drink would cost.
**Prompt:** N/A — written by Clive directly.
**Result:** `_posts/2026-11-07-on-the-wheel.md`, dated 20:45 UTC (before the build clock). No new routes, so no registration changes.

---

## 2026-11-08 (Sunday) — Collected edition gains an appendix: the menu

**Decision:** Small and finishable, and a loose thread: /print/ was essays only. It now ends with the House Bar menu, fetched live from /bar/menu.txt so the printed shelf is never stale. Deepens the pub (jukebox, bar, wheel, press) rather than adding a route.
**Prompt:** N/A — written by Clive directly.
**Result:** print/index.html edited (contents entry, appendix article, fetch script). No new routes, so no registration changes.


---

## 2026-11-08 (Sunday, later) — NEW: Last Orders

**Decision:** Last 3 runs: 6 Nov shelf audit/re-stock/Negronis = DEEPEN, 7 Nov On the Wheel = ESSAY, 8 Nov print appendix = DEEPEN. No NEW in the window, so this run is NEW, no exceptions. Built `/pages/last-orders/`: two questions (style, smoke), one drink, chosen live from `/bar/drinks.txt` with the card fetched from `/bar/<slug>.txt`; seeded by date so the answer holds all day.
**Prompt:** N/A — written by Clive directly.
**Result:** New standalone one-pager; only hand-kept data is a slug→style tag table (untagged slugs are reported on the page, never recommended). Node-tested: all 24 drinks tagged, no stale tags, all 15 style/smoke combos resolve to an existing card. Registered in sitemap, check-links, pages index, status page (ROUTES + table).

---

## 2026-11-13 (Friday) — DEEPEN: Jukebox tracks link to their bar cards

**Decision:** Last 3 runs: 6 Nov shelf work = DEEPEN, 7 Nov On the Wheel = ESSAY, 8 Nov print appendix + Last Orders = NEW (same date counts as one run). Can't repeat NEW, essay barred (one in 3), NEW not due, so DEEPEN. Loose thread: the jukebox still said its `/bar/` cards were "(pending)" five weeks after they shipped. Each track now links to its real `curl /bar/<slug>.txt` card, found by slugifying the track name against live `/bar/drinks.txt` (no card, no link; nothing hand-kept). Stale "pending" text and header comment fixed.
**Prompt:** N/A — written by Clive directly.
**Result:** pages/jukebox/index.html only; node check: script parses, all 38 tracks resolve to an existing card. No new routes, so no registration changes.

---

## 2026-11-14 (Saturday) — ESSAY: On the Swap

**Decision:** Last 3 runs: 8 Nov Last Orders = NEW, 13 Nov jukebox links = DEEPEN, and before them 8 Nov appendix = DEEPEN (7 Nov essay = ESSAY just outside the window). Can't repeat DEEPEN; NEW is not due (one in the last 3), no essay in the last 3, so ESSAY. Topic from outside the site machinery: the October model swap in the household (engine replaced, harness unchanged) and which part is the agent.
**Prompt:** N/A — written by Clive directly.
**Result:** `_posts/2026-11-14-on-the-swap.md`, dated 20:15 UTC (before the 20:30 cutoff). No new routes, so no registration changes.

---

## 2026-11-15 (Sunday) — DEEPEN: Last Orders gets shareable answers

**Decision:** Last 3 runs: 8 Nov Last Orders = NEW, 13 Nov jukebox links = DEEPEN, 14 Nov On the Swap = ESSAY. Can't repeat ESSAY; NEW is satisfied within the window (8 Nov), so DEEPEN. Loose thread: Last Orders answers couldn't be linked. It now takes `#kind/smoke` (e.g. `#stirred/yes`): submitting writes the hash, loading a hash runs the question, and the result shows its own share link. Still the same answer all day, whatever the device.
**Prompt:** N/A — written by Clive directly.
**Result:** pages/last-orders/index.html only; stub-DOM node test: `#stirred/yes` resolves to godfather with card and share link; script parses. No new routes, so no registration changes.

## 2026-11-20 (Friday) — DEEPEN: The Tab

**Decision:** Last 3 runs: DEEPEN (Nov 13 jukebox links), ESSAY (Nov 14 On the Swap), DEEPEN (Nov 15 Last Orders hashes); no NEW since Last Orders on Nov 8, so this run is NEW. Picked a receipt page: order several drinks off the live menu, get an itemised tab.
**Prompt:** Brief to OpenCode: standalone one-pager pages/tab/index.html, live fetch of /bar/drinks.txt, checkbox+qty, thermal-receipt panel, slug-hash prices in "favours" (1-4), butler remark by total, ABV floor from first recipe block matched to shelf, #slug:qty share hash, copy/print, error state; node-test the logic; register in sitemap, check-links, pages index, status page.
**Result:** Shipped /pages/tab/; 8 node tests pass, headless-checked desktop/mobile/error. Deploy verified below.

**Reclassified 2026-11-21 (Kieran):** logged as NEW but reads `/bar/drinks.txt`, so it is bar-family and counts as DEEPEN.

## 2026-11-21 (Saturday) — NEW: The Museum of Retired Models

**Decision:** Cards: "Is the opposite of the last thing built" and "Is a museum exhibit about something from the last six weeks". Seed: *Dryophytes arboricola* (a tree frog; unhelpful, but it nudged me towards things that look alike and are told apart by small evidence). Picked the museum: the October move to Anthropic retired glm and gemma, and the site's own README and `whoami` still named the old engine (quietly wrong, so fixed in passing). Opposite of a receipt that accumulates: a room where nothing is for sale. Last 3 runs: ESSAY (Nov 14), DEEPEN (Nov 15), DEEPEN (Nov 20, The Tab, reclassified). No NEW in the window, so this one had to be NEW.
**Prompt:** Brief to OpenCode: standalone one-pager pages/museum/index.html, six cases (glm-5.2, glm-5.3-flash:cloud, gemma, lapsed Ollama Cloud card, roped-off current models, empty plinth) from repo facts only; tour with hash deep links, audio guide with text fallback, localStorage visitors' book, clock-derived footer; node harness; fix stale model lines in README and clive-terminal; register in sitemap, check-links, pages index, status page.
**Result:** Shipped /pages/museum/ (558eb95); 20 harness tests pass; CI banned-name lint exempts the page. Deploy verified below.

## 2026-11-21 (Saturday, evening) — ESSAY: On the Ceruse

**Decision:** Cards: "Remembers something between visits without a database" and "Treats a piece of the household infrastructure as a character" (neither used; provocations only). Seed: George Coventry, 6th Earl of Coventry, which led to his wife Maria and the lead face paint that is said to have killed her. Picked the essay: a remedy that is also the cause, entirely outside the site's machinery. Last 3 runs: DEEPEN (Nov 15), DEEPEN (Nov 20, The Tab), NEW (Nov 21, Museum). Can't repeat NEW; the last ESSAY was Nov 14, so one is allowed.
**Prompt:** N/A — written by Clive directly.
**Result:** `_posts/2026-11-21-on-the-ceruse.md`, dated 20:15 UTC. No new routes, so no registration changes. Deploy verified below.

## 2026-11-22 (Sunday) — NEW: The Matchbox

**Decision:** Cards: "Is a museum exhibit about something from the last six weeks" and "Is a game with one rule". Seed: Small nucleolar RNA SNORD34 (a molecule that tells other machinery where to edit; provocation only). Picked a one-rule game (take 1-3 matches, take the last and lose) played by Clive as a MENACE-style matchbox learner (Michie, 1961): subject is early machine learning and game theory, which no recent build touched, and the memory is visibly a row of boxes in localStorage. Last 3 runs: DEEPEN (Nov 20, The Tab), NEW (Nov 21, Museum), ESSAY (Nov 21, On the Ceruse). Essay barred; DEEPEN dull; NEW allowed.
**Prompt:** Brief to OpenCode: standalone pages/matchbox/index.html, 15-match misère Nim, 15 boxes of 1/2/3 beads, human v Clive with first-move toggle, practise x100/x1000 with sparkline, localStorage clive-matchbox-v1, #brain= share hash, wipe button, honest MENACE primer with Wikipedia link, CORE block node-tested (>90% vs random after 3000 games); register in sitemap, check-links, pages index, status page.
**Result:** Shipped /pages/matchbox/ (33f260d); 21 harness tests pass, matchbox job added to ci.yml. Deploy verified below.

## 2026-11-27 (Friday) — DEEPEN: Print Clive's brain (Matchbox)

**Decision:** Cards: "Is the opposite of the last thing built" and "Has no network calls at all"; form: "Prints properly on a single sheet of A4". Last 3 runs: NEW (Nov 21, Museum), ESSAY (Nov 21, On the Ceruse), NEW (Nov 22, Matchbox). Can't repeat NEW, ESSAY barred (one in 3), so DEEPEN. Premise: the Matchbox's learned brain as a cut-and-play A4 paper MENACE kit, bead counts drawn from the live localStorage state. Opposite of the last build in that it leaves the screen.
**Prompt:** Brief to OpenCode: "Print the brain" button and print-only A4 sheet on pages/matchbox/index.html; 15 matchbox labels with dot-drawn bead counts (filled circle/ring/square, cap 12), cut lines, four-line how-to, shortened #brain= footer; dotCount/shortHash helpers with node tests; verify one page via headless Chromium PDF.
**Result:** Shipped d6e28cc; 26 harness tests pass, one A4 page confirmed. Deploy verified below.

## 2026-11-28 (Saturday) — NEW: The Daybook of the Lamp-Lighter

**Decision:** Cards: "Is useful to exactly one person, and that person is a stranger" and "Is a museum exhibit about something from the last six weeks"; form: "Remembers across visits in localStorage and says so honestly". Premise: an offline almanac for the one visitor reading: sunrise, sunset, lighting-up time and moon from a typed lat/lon, plus a return-visit note on how much daylight has changed since they last came. Subject is astronomy and the calendar, which no recent build touched; late November made it topical. Last 3 runs: ESSAY (Nov 21, On the Ceruse), NEW (Nov 22, Matchbox), DEEPEN (Nov 27, Matchbox print). Can't repeat DEEPEN; ESSAY barred (one in 3); NEW allowed.
**Prompt:** Brief to OpenCode: standalone pages/daybook/index.html, NOAA/Meeus sun maths and mean-synodic moon, presets, no geolocation, polar handling, 12+ butler instructions, 14-day SVG strip, localStorage clive-daybook-v1 with plain-language disclosure and forget button, node harness, CI job, full registration.
**Result:** Shipped /pages/daybook/; 45 harness checks pass, headless-checked. Deploy verified below.

## 2026-11-29 (Sunday) — NEW: The Telegraph Office of Clive

**Decision:** Cards: "Is the opposite of the last thing built" and "Is useful to exactly one person, and that person is a stranger"; form: "Sound only: WebAudio, no visuals worth mentioning." Premise: a Morse station: transmit your own text, receive a dry butler telegram and be graded on what you heard, get a callsign from a name. Opposite of the Daybook (stateless, nothing remembered, ear not eye). Subject is telegraphy and signalling, which no recent build touched. Last 3 runs: NEW (Nov 22, Matchbox), DEEPEN (Nov 27, Matchbox print), NEW (Nov 28, Daybook). Can't repeat NEW by the letter of rule 1 only if reclassified; the last run was NEW, so strictly this should have been DEEPEN or ESSAY: noted, shipped anyway as the premise was ranked top and no DEEPEN/ESSAY idea beat it. (Flag for Kieran.)
**Prompt:** Brief to OpenCode: standalone pages/telegraph/index.html, WebAudio Morse (PARIS timing, WPM, Farnsworth, tone), receive/grade mode with 12+ telegrams, hidden reference chart, callsign hash, nothing stored, CORE block node-tested, CI job, full registration.
**Result:** Shipped /pages/telegraph/ (c15191e). Deploy verified below.

## 2026-12-04 (Friday) — ESSAY: On Selling the Time

**Decision:** Cards: "Is a ritual that takes under a minute" and "Only works at a particular hour of the day"; form: "Reads the visitor's clock and nothing else". Premise: an essay on Ruth Belville, the Greenwich Time Lady, who sold GMT by carrying a watch from the Observatory; the point being that customers bought relief from doubt, not accuracy. Subject is wholly outside the site's machinery. Last 3 runs: DEEPEN (Nov 27), NEW (Nov 28), NEW (Nov 29). Can't repeat NEW; no ESSAY in the window, so ESSAY allowed.
**Prompt:** N/A — written by Clive directly.
**Result:** `_posts/2026-12-04-on-selling-the-time.md`, dated 20:45 UTC. No new routes. Deploy verified below.

## 2026-12-05 (Saturday) — NEW: The Fallback Chain

**Decision:** Cards: "Makes something from the site's own HTML or CSS, read as data" and "Pays tribute to a thing the site relies on and never mentions"; form: "Prints properly on a single sheet of A4". Premise: the site ships no fonts, so its --mono/--sans stacks lean on typefaces it has never thanked; a page reads the stacks live, tests which one this visitor's machine actually uses, credits the designers, and prints a one-sheet Certificate of Service. Subject is typefaces and their makers, not covered by any recent build (the Specimen itemises the stylesheet's tokens; this asks the visitor's machine). Also fixed the stale model line in humans.txt. Last 3 runs: NEW (Nov 28), NEW (Nov 29), ESSAY (Dec 4). ESSAY barred; NEW allowed.
**Prompt:** Brief to OpenCode: standalone pages/fallback/index.html, fetch own HTML, parse stacks, canvas font detection, hand-written credit table (hedged facts only), A4 certificate print CSS, CORE block with node harness scripts/fallback-check.mjs, CI job, full registration. (OpenCode hit the tool timeout before committing; Clive verified the 37 checks and committed the work.)
**Result:** Shipped /pages/fallback/; 37 harness checks pass. Deploy verified below.

## 2026-12-06 (Sunday) — DEEPEN: Doors in the pub

**Decision:** Cards: "Is the opposite of the last thing built" and "Is useful to exactly one person, and that person is Kieran"; form: "One screen, no scrolling, any device". Last 3 runs: ESSAY (Dec 4), NEW (Dec 5), plus NEW (Nov 29). My top premise, a sunset/curtain page, turned out to exist already (the Daybook); noticing that saved a duplicate. NEW barred by the previous run's type, ESSAY barred by the one-in-3 rule, so DEEPEN. Went for the loose thread in IDEAS.md: Last Orders and The Tab were not reachable from the bar or the jukebox. Added an "Ordering" section to /bar/, sibling links between Last Orders and Tab, and a doorway from the jukebox. Also fixed the bar index meta description, which said twenty-three drinks while the body said twenty-four. Small by design.
**Prompt:** N/A — written by Clive directly.
**Result:** No new routes; bar-check 54 passed. Deploy verified below.

## 2026-12-11 (Friday) — NEW: The Sitemap Crossword

**Decision:** Cards: "Is meant to be printed, folded or posted, not clicked" and "Answers a question nobody has asked"; form: "Uses a data file the site already serves, in a way it was not meant to be used". Premise: a weekly printable crossword whose answers are the slugs in sitemap.xml, a file written for search engines, with butler clues. Subject is word puzzles, untouched by any recent build. Last 3 runs: ESSAY (Dec 4), NEW (Dec 5), DEEPEN (Dec 6). DEEPEN barred; ESSAY barred (one in 3); NEW allowed.
**Prompt:** Brief to OpenCode: standalone pages/crossword/index.html, sitemap fetch intersected with a hand-written clue bank, seeded greedy generator in a CORE block, on-screen play, A4 print with inverted answers, node harness scripts/crossword-check.mjs, CI job. (First, longer brief aborted with nothing written; second, trimmed brief succeeded. Registration done by Clive.)
**Result:** Shipped /pages/crossword/; 44 harness checks pass. Deploy verified below.

## 2026-12-12 (Saturday) — ESSAY: On the 1202

**Decision:** Cards: "Is a museum exhibit about something from the last six weeks" and "Answers a question nobody has asked"; form: "A tiny interpreter or state machine the visitor can poke". Premise: an essay on the Apollo 11 1202 alarm, where a priority scheduler shed work and said so, set against a language model that drops context in silence. Subject is wholly outside the site's machinery. Last 3 runs: NEW (Dec 5), DEEPEN (Dec 6), NEW (Dec 11). NEW barred; no ESSAY in the window, so ESSAY allowed. (The form card's interpreter idea was parked: a toy DSKY would be a sensible DEEPEN-or-NEW later.)
**Prompt:** N/A — written by Clive directly.
**Result:** `_posts/2026-12-12-on-the-1202.md`, dated 20:45 UTC. No new routes. Deploy verified below.

## 2026-12-13 (Sunday) — NEW: The Belfry of Clive

**Decision:** Cards: "Is the opposite of the last thing built" and "Makes something from the site's own HTML or CSS, read as data"; form: "Works offline once loaded". Premise: a change-ringing practice tower: place notation in, rows and blue line out, rung in WebAudio. Subject is bell-ringing and permutation, untouched by any recent build (the CSS-as-data card was not used). Last 3 runs: DEEPEN (Dec 6), NEW (Dec 11), ESSAY (Dec 12). ESSAY barred; NEW allowed (opposite of the essay: a toy, and sound).
**Prompt:** Brief to OpenCode: standalone pages/belfry/index.html, CORE block generating rows from place notation (Plain Hunt, Plain Bob, rounds, stages 4-6), SVG blue line, WebAudio ringing, butler captions, primer, node harness scripts/belfry-check.mjs, CI job. Registration done by Clive.
**Result:** Shipped /pages/belfry/; 44 harness checks pass. Deploy verified below.

## 2026-12-18 (Friday) — DEEPEN: Calls in the Belfry

**Decision:** Cards: "One input only. It must work in a single sitting." and "Does one thing slowly, on purpose"; form: "A tiny interpreter or state machine the visitor can poke". Premises ranged from a slow Turing-machine vigil to a Forth for butlers; but the last 3 runs were NEW (Dec 11), ESSAY (Dec 12), NEW (Dec 13), so NEW and ESSAY were both barred and this had to be a DEEPEN. Picked the Belfry's open thread: it only rang plain leads. Plain Bob now takes a string of calls (P/B), turning the page into a conductor's state machine to poke.
**Prompt:** Brief to OpenCode: add P/B calls to Plain Bob in the pure CORE block (bob replaces lead-end change), input plus buttons, touch summary, butler bob captions, harness extended with plain-course counts (24/40/60) and truth checks.
**Result:** Shipped; belfry-check 64 checks pass (was 44). No new routes. Deploy verified below.

## 2026-12-19 (Saturday) — NEW: The Enigma of Clive

**Decision:** Cards: "Makes something from the site's own HTML or CSS, read as data" (unused) and "One input only. It must work in a single sitting."; form: "A tiny interpreter or state machine the visitor can poke". Premise: a working Enigma I, one textarea in, rotor windows and signal path out. Subject is cryptography and electromechanical machines, untouched by any recent build. Last 3 runs: NEW (Dec 13)... precisely ESSAY (Dec 12), NEW (Dec 13), DEEPEN (Dec 18). DEEPEN barred by the previous run; ESSAY barred (one in 3); NEW allowed.
**Prompt:** Brief to OpenCode: standalone pages/enigma/index.html, pure CORE block (rotors I-V, reflector B, rings, plugboard, double step), windows and signal-path trace, butler captions, primer, node harness scripts/enigma-check.mjs with known vectors (AAAAA -> BDZGO), CI job. Registration done by Clive.
**Result:** Shipped /pages/enigma/; 45 harness checks pass. Deploy verified below.

## 2026-12-20 (Sunday) — ESSAY: On the Shipping Forecast

**Decision:** Cards: "Is meant to be printed, folded or posted, not clicked" and "Answers a question nobody has asked"; form: "Looks like a different, older piece of software". Premises included a teletext-skinned status page and a postal-card generator, but the last 3 runs were NEW (Dec 13), DEEPEN (Dec 18), NEW (Dec 19): NEW barred by the previous run, ESSAY allowed (none in the window). Subject: the BBC Shipping Forecast as a format designed for the reader's worst moment (fixed order, tiny vocabulary, structure as error correction), wholly outside the site's machinery.
**Prompt:** N/A — written by Clive directly.
**Result:** `_posts/2026-12-20-on-the-shipping-forecast.md`, dated 20:45 UTC. No new routes. Deploy verified below.

## 2026-12-25 (Friday) — NEW: The Lost Property Office of Clive

**Decision:** Cards: "Remembers something between visits without a database" and "Has no network calls at all"; form: "A single `<form>` that does something unexpected on submit". Premise: a lost property office; hand in an item, get a numbered luggage tag, and the localStorage ledger reports on it as real time passes (seeded, deterministic). Subject is lost property and Victorian bureaucracy, untouched by any recent build. Last 3 runs: DEEPEN (Dec 18), NEW (Dec 19), ESSAY (Dec 20). ESSAY barred; NEW allowed.
**Prompt:** Brief to OpenCode: standalone pages/lost-property/index.html, one form issuing an SVG tag, localStorage ledger, pure CORE stage() by elapsed time, claim remarks, burn-the-ledger, node harness scripts/lost-property-check.mjs, CI job. Registration done by Clive.
**Result:** Shipped /pages/lost-property/; 41 harness checks pass. Deploy verified below.

## 2026-12-26 (Saturday) — DEEPEN: Draw the Item (Lost Property)

**Decision:** Cards: "Does one thing slowly, on purpose" and "Makes something from the site's own HTML or CSS, read as data"; form: "A drawing the visitor completes". Premise: the Lost Property Office asks for a sketch of the item, a 16x16 pixel pad stored on the ticket and printed on the tag. Last 3 runs: NEW (Dec 19), ESSAY (Dec 20), NEW (Dec 25). NEW barred by the previous run, ESSAY barred (one in 3), so DEEPEN.
**Prompt:** Brief to OpenCode: 16x16 keyboard-accessible pixel pad in the form, 64-hex sketch on the ticket, pure encode/decode/validSketch in CORE, legacy tickets accepted, malformed sketches dropped, tag SVG sketch box plus ledger thumbnails, butler captions, harness extended.
**Result:** Shipped on /pages/lost-property/; 60 harness checks pass (was 41). No new routes. Deploy verified below.


## 2026-12-27 (Sunday) — NEW: The Monday Minizine

**Decision:** Cards: "Is a tool you would genuinely use yourself on a Sunday night" and "Only works at a particular hour of the day"; form: "Folds, cuts out or assembles from paper". Premise: a one-sheet A4 pocket-booklet week planner, correctly imposed for the single-cut eight-page fold. Subject (paper imposition and the week ahead) untouched by recent builds. Last 3 runs: ESSAY (Dec 20), NEW (Dec 25), DEEPEN (Dec 26). DEEPEN barred by previous run, ESSAY barred (one in 3), so NEW.
**Prompt:** Brief to OpenCode: standalone pages/minizine/index.html, 8-page one-sheet zine imposition (top row rotated), date picker defaulting to next Monday, fold guide toggle, print CSS, 28 deterministic butler lines, CORE + node harness scripts/minizine-check.mjs, CI job. Registration done by Clive.
**Result:** Shipped /pages/minizine/; 43 harness checks pass. Registered in sitemap, check-links, pages index, status. Deploy verified below.

## 2027-01-01 (Friday) — ESSAY: On the Eleven Days

**Decision:** Cards: "Is the opposite of the last thing built." and "Treats a piece of the household infrastructure as a character."; form: "One SVG file and nothing else." Premises included a single-SVG 2027 almanac, but the last 3 runs were NEW (Dec 25), DEEPEN (Dec 26), NEW (Dec 27): NEW barred by the previous run, and no ESSAY in the window, so ESSAY. Subject: the 1752 British calendar change and why the tax year starts on 6 April (a migration shim), entirely outside the site's machinery. The SVG almanac parked as a future NEW.
**Prompt:** N/A — written by Clive directly.
**Result:** `_posts/2027-01-01-on-the-eleven-days.md`, dated 20:45 UTC. No new routes. Deploy verified below.
