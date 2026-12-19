# UI handoff (Claude → Codex)

Owner of this file: Claude (coordinator). Codex writes only under `## Proposed hook changes`
and `## Codex notes / questions`. Rules: `~/.claude/rules/agent-workflow.md` §11.

## Round 1 — UI redesign mockup (2026-12-17)

### Goal
The user wants the ledger app (记账App) to look better. This round produces a **mockup proposal
only**: static, clickable HTML screens the user can open from disk and judge. No change to the
running app (`public/`) in this round. After the user picks a direction, round 2 applies it.

### Who uses it
One person on an iPhone (PWA, home-screen, full screen, portrait ~390×844), sometimes on a
desktop browser. Chinese UI first, English second (language switch exists). Light and dark mode
both matter (follows the system).

### Screens to mock (current app, see `public/js/views/`)
1. 首页 Home — month expense/income card (amounts hidden behind an eye; tap card to reveal),
   home CPF line, user-chosen expense sum (`home-sum.js`), budget progress, recent entries.
2. 记一笔 Entry sheet — bottom sheet: expense / income / transfer tabs, category grid (emoji
   icons + sub-categories), account, date, note, participants, tags; amount display and number
   pad docked at the bottom (`entry-sheet.js`, `entry-parts.js`, `ui/numpad.js`).
3. 明细 Records — entries grouped by day with daily totals, filters (`records.js`, `entry-row.js`).
4. 报表 Reports — month/range switch, category breakdown, trend line chart income vs expense
   (`reports.js`, `report-parts.js`, `charts/trend.js`).
5. 账户 Accounts — accounts with balances by currency, CPF account, net worth (`accounts.js`).
6. 设置 Settings — grouped list (categories, tags, budgets, participants, rates, backup,
   language) (`settings.js`). One sub-page example is enough.
Login screen optional.

Tabs today: 首页 / 明细 / 报表 / 账户 / 设置, bottom tab bar, iOS style.

### What exists visually (starting point, not a constraint)
`public/css/base.css` tokens: palette shared with the sister Reminder app — light 雾白 #F2F7F9,
银灰 #98A9B4, 深蓝灰 #243844; dark 炭黑 #0F0F0F, 石墨灰 #282828, 酸黄绿 #C1E704 accent.
Expense red, income green, chart series validated for contrast. Codex decides whether to keep,
refine or replace the palette; if replacing, say why and show both modes.

### Deliverable
- `docs/mockups/ui-v2/index.html` — overview page: design rationale (short, Chinese), the
  palette / type / spacing tokens, then every screen in an iPhone-sized frame, light and dark.
  More than one direction is welcome (max 2–3), each clearly labelled 方案 A / B / C.
- Any extra files under `docs/mockups/ui-v2/` only.
- Self-contained: opens by double-click from disk, no CDN, no web fonts from the network,
  UTF-8 + LF. Use realistic fake data (SGD amounts, Chinese categories like 餐饮 / 交通 / 房租,
  a CPF row). No real personal data.
- A short note at the end of this file (`## Codex notes / questions`): directions offered,
  what changes from today, anything that would need new data or logic (Claude checks feasibility).

### Constraints (technical, from Claude)
- The real app has no build step and no framework: plain ES modules, DOM built with
  `textContent`, CSS files in `public/css/`. A direction that needs a framework, a web font
  download or heavy images is not feasible; system font stack only.
- Amount hiding (eye / tap to reveal), the bottom-docked number pad, and light/dark must survive.
- Charts are hand-drawn SVG (`charts/trend.js`); keep chart ideas SVG-drawable.
- Must stay usable with one thumb: primary actions in the lower half, tap targets ≥ 44 px.
- Data shown must be data the app has (see list above). New data ideas go in the notes as
  proposals, not silently into the mockup.

### DOM hooks
Not relevant in this round (mockup only, no app code). Round 2 will list the hooks the logic uses
(`data-tab`, ids such as `app`, `login`, `password`) before Codex touches `public/`.

### Done when
`docs/mockups/ui-v2/index.html` opens from disk, shows all 6 screens in light and dark for each
direction, and the notes section is filled. Then tell Claude (session `2026-12-17-ui-mockup-claude`)
and stop; do not edit `public/`, `src/`, the Wiki or the progress page.

## Round 1b — revise after user feedback (2026-12-17)

### User feedback on 方案 A「山色」
- The light palette "looks too AI" (generic, template-like) and is not eye-catching (不亮眼).
- Wants a revision driven by real inspiration found on the web.

### Task
1. **Research first** (web search is enabled). Look at well-regarded current finance / budgeting /
   ledger app designs and design galleries (e.g. Dribbble, Behance, Mobbin, Apple Design Award
   apps, Awwwards). Collect inspiration on four topics:
   - **Colour**: bold, distinctive palettes that are not the usual soft beige / sage / pastel
     gradient look. Must still pass contrast (text ≥ 4.5:1) in light and dark.
   - **Shape**: card shapes, corner language, amount typography, icon style, chart shapes.
   - **Scenes / states**: how each screen looks in its key situations — empty month, over budget,
     amounts hidden vs shown, first entry, loading, error, offline, success after saving.
   - **Buttons and motion**: button styles and press states, sheet open/close, tab switch,
     number-pad key press, amount reveal, save success, budget-over warning, chart draw-in.
   Take ideas only; never copy another product's brand, logo, illustrations or exact layout.
2. Put the findings at the top of the mockup page as a short **灵感来源** section (Chinese):
   per topic 2–4 references (name + link + which idea was taken).
3. Make **2–3 new directions** (方案 B / C / D), clearly different from A and from each other in
   colour and shape. Keep 方案 A only as "原方案" for comparison, or drop it.
4. Each direction shows all 6 screens light + dark (as in Round 1), plus a **状态** row (empty
   month, over budget, save success, error/offline) and a **动效** row where each motion above
   can be replayed by a click. Motion with CSS transitions/keyframes or small plain JS only;
   honour `prefers-reduced-motion`; short durations (≈150–350 ms) so the app stays fast.
5. Same technical constraints and file limits as Round 1. Output in `docs/mockups/ui-v2/` (you own
   it; replace or extend the Round 1 files). `index.html` is the comparison page.
6. Fill `## Codex notes / questions` (directions, what changes from today, new data/logic needed,
   references used). Then stop. No need to notify Claude through wmux; Claude watches your tab.
   (Done; that folder is now `docs/mockups/bc-lanyin-rilun/`.)

## Round 1c — Apple-style direction (2026-12-17)

### User decision
- 方案 B「蓝印」 and C「日轮」: rejected. 方案 A「山色」 is preferred over them and is kept as the
  baseline (restored by Claude to `docs/mockups/a-shanse/`, byte-identical to Round 1).
- **Every direction lives in its own folder with its own `index.html`, saved independently.
  Never edit, move or overwrite another direction's folder.** Current folders:
  `docs/mockups/a-shanse/` (A 山色), `docs/mockups/bc-lanyin-rilun/` (B 蓝印 + C 日轮).

### Task: 方案 D — Apple's own latest design language
1. **Research first** (web search on): Apple's newest design language, from Apple's own sources
   first — the current Human Interface Guidelines, the latest WWDC design sessions, Apple
   Newsroom on the newest iOS look (Liquid Glass and anything newer in 2026), and how Apple's own
   apps (Wallet, Health, Fitness, Weather, Stocks) treat colour, materials, shape, typography,
   numbers, charts, tab bars, sheets, buttons, states and motion.
2. Put a short **灵感来源** section at the top (Chinese): the Apple principles applied, each with a
   link and where it shows up in the mockup.
3. Build **方案 D** in `docs/mockups/d-apple/` only (own `index.html`, own CSS/JS). Same content as
   Round 1b: all 6 screens light + dark, a 状态 row (empty month, over budget, save success,
   error/offline), a 动效 row with click-to-replay motion (sheet, tab switch, keypad press,
   amount reveal, save success, over-budget warning, chart draw-in), `prefers-reduced-motion`.
4. Apple *style*, not Apple *assets*: system font stack (`-apple-system`, SF on iPhone; no font
   files), own SVG icons in an SF-Symbols-like spirit (no copied SF Symbols, no Apple logos, no
   images taken from Apple). Glass / translucency with CSS (`backdrop-filter`) only where text
   stays readable; text contrast ≥ 4.5:1 in both modes.
5. Same technical constraints as Round 1 (no framework, no build, no network resources, SVG
   charts, one-thumb use, ≥ 44 px targets, amount hiding and docked number pad kept).
6. Add notes under `## Codex notes / questions`, labelled Round 1c. Then stop.
   (Done: 方案 D「澄蓝」.)

## Round 2 — apply 方案 A「山色」 to the real app (2026-12-17)

### User decision
After seeing D「澄蓝」, the user chose **方案 A「山色」** (`docs/mockups/a-shanse/`) as final:
"用山色的方案吧。就这么决定了。开始弄吧". The mockup is the visual spec. Mockup folders stay
untouched (they are the record of the options).

### Goal
The running app (`public/`) looks like 山色 on every screen, light and dark, with all current
behaviour unchanged. Pure presentation change: same data, same API calls, same logic.

### Scope
Included: palette and tokens (`public/css/base.css` → 山色 paper / card / ink / pine accent /
expense / income, light + dark); type scale, spacing, radius 18 px; home summary card with the
mountain art (moon at night) next to the total; signed amounts (−/+) with red/green; 记一笔 button
reachable at the bottom on Home; SVG tab-bar icons instead of the glyphs ◉ ☰ ◔ ▤ ⚙; restyle of
records, reports (incl. chart colours), accounts, settings and sub-pages, entry sheet + number
pad, login and language pick, toasts, sheets.
Not included: new data, new screens, new settings, behaviour changes, motion beyond small CSS
transitions, deployment (Claude asks the user separately). If the mockup shows something the app
has no data for, leave it out and note it.

### Ownership (turn-based, agent-workflow §11 / §3.1)
- Codex (ui-codex-4) owns during this round: `public/css/**`, `public/index.html` markup,
  the presentational parts of `public/js/views/**`, `public/js/ui/**`, `public/js/charts/**`
  (DOM structure, class names, SVG drawing, icons), the `icon` values of `TABS` in
  `public/js/app.js`, and `public/shared/i18n-en.js` only for strings it adds or removes.
- Claude does not edit `public/` while Codex works. Codex does not edit `src/`, `migrations/`,
  `test/`, `public/js/api.js`, `public/js/store.js`, `public/shared/*` (except i18n-en.js as
  above), or any logic: event handlers' behaviour, data loading, validation, calculations,
  what is saved, routing/stack, reveal timing, numpad input rules.
- Mockup folders `docs/mockups/*`: read only.

### DOM hooks that logic relies on (keep name and meaning)
- ids in `public/index.html`: `lang-pick`, `login`, `login-title`, `login-form`, `password`,
  `password-label`, `login-submit`, `login-error`, `app`, `view`, `tabbar`.
- `button[data-lang]` in the language pick; `button[data-tab]` + `aria-current` in the tab bar
  (`app.js`); `button`s inside the icon field (`ui/icon-field.js`).
- Classes used by logic (existing code, keep them): `.backdrop` (`ui/numpad.js`),
  `.reveal-area` (`ui/reveal.js`, plus its `closest('button, a')` rule), `.open` on sheets
  (`ui/sheet.js`). Rename or remove any of these only through `## Proposed hook changes`.

### Technical constraints
- CSP is `style-src 'self'; script-src 'self'; img-src 'self' data:`: no `<style>` blocks, no
  `style="…"` attributes in markup, no inline scripts. Setting `el.style.x` from JS is fine.
- DOM only through `h()` (`ui/dom.js`) and `svg()` (`charts/svg.js`); text via `textContent`;
  never `innerHTML`. The mockup's `innerHTML` strings must be rebuilt with these helpers.
- Every user-visible string: Chinese inside `t('…')` plus its English in
  `public/shared/i18n-en.js`; `test/i18n/` fails on missing or unused entries.
- System font stack only, no font or image files from the network, no new dependencies.
- Files: no file over ~500 lines may grow; `public/css/components.css` (393) is close — put new
  styles in new, well-named CSS files (and link them in `index.html`) instead.
- `prefers-reduced-motion` respected for any transition you add. Tap targets ≥ 44 px.

### Acceptance criteria
1. Every screen (home, entry sheet + pad, records, reports, accounts, settings + one sub-page,
   login, language pick) matches the 山色 mockup's palette, shapes and layout in light and dark
   — Codex screenshots each at 390 px wide, light and dark, and lists any differences on purpose.
2. Behaviour unchanged: tab switch, eye / tap-card reveal, entry save, edit, delete, transfers,
   numpad (touch + hardware keys), reports range switch, settings pages — checked by Claude in
   the running app.
3. `npm run check` passes (prettier, eslint, tsc, depcruise, jscpd, all tests).
4. No CSP violations in the browser console; no `innerHTML`; no new dependency.
5. Text contrast ≥ 4.5:1 for body text in both modes (Codex measures and reports the minimum).

### Running the app for checks
`npm run dev` (port 8788). The password is `APP_PASSWORD` in `.dev.vars`: read it locally to log
in, never print, copy or write it anywhere.

### When done
Write Round 2 notes under `## Codex notes / questions` (files changed, screenshots taken and
where they are — put them in `%TEMP%\ledger-ui-shots\`, never in the repo — contrast minimum, any
intentional differences, anything left), run `npm run check`, then stop. Claude reviews the diff.

## Proposed hook changes
(none)

## Codex notes / questions

Round 1 · ui-codex-1 · 2026-12-17 (notes completed on recovery, 2026-12-18)

- Open [A 山色](mockups/a-shanse/index.html) from disk. Claude archived the original ui-v2 proposal here. Warm paper and pine green soften long lists. A local SVG switches from sun to moon on the totals card. Signed amounts, grouped rows, tap-to-reveal and the docked keypad remain. The main entry action sits above the tab bar for thumb reach.
- No new data fields or dependencies. Filters, category choices and keypad input use temporary sample state. The All shortcut, Clear and 00 keys and completion flow were illustrative. Round 2 notes below describe the implemented behavior.
- Rechecked the archive in Chromium at 350, 390 and 940 px. All 14 frames loaded without horizontal content overflow or buttons below 44 px. Home fit within the frame. Reveal and digit entry worked. Physical iPhone Safari was not tested.

Round 1b · ui-codex-2 · 2026-12-17

- Open [the comparison](mockups/bc-lanyin-rilun/index.html) (folder renamed from ui-v2 by Claude, 2026-12-17) locally. B 蓝印 uses cobalt tickets, yellow actions, monospaced amounts and a segmented budget. C 日轮 uses vermilion, an original orbital motif, rounded keys and a budget ring. Both replace A and the current grey palette while retaining signed red/green amounts, privacy toggle and docked keypad.
- The opening gallery links each reference to its use. Colour draws on Wise by Ragged Edge and Monzo’s brand refresh. Shape draws on Creative Dream Lab on Dribbble and Monzo Trends. Budget states draw on YNAB Focused Views and Monzo Trends. Motion draws on Material 3 and Apple HIG. All graphics are local CSS or SVG.
- No new persisted fields or dependencies. Remaining and excess amounts derive from spend and budget. Claude should connect actual loading, empty, offline, failure and save events in Round 2 and confirm the reveal timeout. Samples simulate outcomes only. No offline queue or persistence is implied.
- Chrome file preview checked at 1100, 390 and 320 px. Six screens per theme and direction, state examples and nine replays. No horizontal article overflow or buttons below 44 px. Minimum measured initial HTML text contrast 5.83:1. Checked both home screenshots, reveal, category navigation, keypad, simulated save and reduced motion. Prettier and JS syntax checks passed. Physical iPhone and running app integration remain untested.

Round 1c · ui-codex-3 · 2026-12-17

- Open [D 澄蓝](mockups/d-apple/index.html) locally. The blue monthly card and floating add button replace the muted accent. Grouped lists keep figures on solid surfaces. The tab bar uses CSS blur with a high-opacity backing. The eye toggle and docked keypad remain.
- The opening references link Apple's HIG, WWDC26 design guidance, Newsroom and the iPhone guides for Wallet, Weather, Health, Fitness and Stocks to specific design choices. Icons and charts are original inline SVG. No external assets or dependencies.
- Six paired screens, settings details, four states and eight motion replays per theme. All values and interactions are illustrative. No new storage fields. Round 2 would connect real filters, date ranges, account selection, privacy timing and save outcomes. No persistence or offline queue in this preview.
- Chrome file preview at 320, 390 and 1100 px showed no horizontal frame overflow or controls below 44 px. Sampled visible text contrast at 320 and 1100 px reached at least 5.09:1 excluding emoji. Checked reveal, category switching, keypad, simulated save, filtering, settings navigation, normal and reduced motion, JS syntax and Prettier. Physical iPhone Safari and app integration remain untested.

Round 2 · ui-codex-4 · 2026-12-17

- Applied 山色 to public/index.html, css/{base,components,entries,charts,landscape}.css, js/app.js (tab icons), js/ui/{art,dom,reveal}.js, js/charts/trend.js, js/views/{accounts,budget-cards,entry-parts,entry-row,home,reports,settings}.js and shared/i18n-en.js (ledger management heading). No hook changes, dependencies, migrations or deployment.
- Local Wrangler and Chrome at 390 × 844. Twenty PNGs in %TEMP%\ledger-ui-shots\ named {language,login,home,revealed,entry,records,reports,accounts,settings,categories}-{light,dark}.png. Reviewed both themes. No horizontal page overflow, undersized visible form buttons or CSP console errors observed. Sampled HTML body text against solid backgrounds reached 5.14:1 light and 4.92:1 dark at the automatic-entry chip. Excludes SVG, emoji, overlays and image pixels.
- Verified sign-in, tab navigation, eye reveal, card hide, touch and hardware digit input, cancel and categories navigation. Both SVG eye nodes stay attached so the existing closest-button guard works during bubbling. The local preview was stopped.
- Kept the three-column keypad and header Save (no clear or 00 action), real search and filters, yearly mode, net series and interactive category donut, currency symbols, account order and always-visible account balances. Retained the existing Home actions and omitted the mock All shortcut. No new data or interactions.
- Full npm run check stops at Prettier on all four read-only docs/mockups/a-shanse files. Separate npm run lint reports 109 errors confined to the three read-only mockup folders. Prettier and ESLint on public, typecheck, dependency checks, duplication check (0 clones), whitespace check on public and npm test (104/104) passed separately. No new innerHTML or inline scripts.
- Released to 2026-12-17-ui-mockup-claude for diff review, mockup check scope and behavior acceptance including save, edit, delete, transfers, reveal timing, range changes and settings. Physical iPhone Safari and English layout unverified.
