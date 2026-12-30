# Nexora workspace CSS architecture

[workspace.css](workspace.css) is the presentation layer for the business workspace, its app launcher, company administration and printable documents. It is a single global stylesheet. The browser combines selectors, DOM state, source order and media queries; there is no CSS build step, component encapsulation or explicit cascade layer.

## 1. Load order and boundaries

| Consumer | Stylesheets in order | Responsibility |
| --- | --- | --- |
| [index.html](index.html) | [app.css](app.css) → [workspace.css](workspace.css) → [pos.css](pos.css) | Authenticated workspace, company admin and public sample workspace |
| [portal.html](portal.html) | [app.css](app.css) → [workspace.css](workspace.css) | Legacy document viewer; its styles remain even though customer sign-in is disabled by default |
| [home.html](home.html), [login.html](login.html), [admin.html](admin.html), [resources.mjs](resources.mjs) | Base styles and page-specific styles | Separate surfaces. In particular, Super Admin is **not** the company admin styled here. |
| [chat.js](chat.js) | [chat.css](chat.css) inside a shadow root | Independent assistant UI; workspace rules can position or hide the host, not its internal controls |

[server.mjs](server.mjs) serves the stylesheet as a static asset. [Dockerfile](Dockerfile) and [.dockerignore](.dockerignore) include it in deployments. The workspace assumes the base reset, fonts, form controls, buttons, app tiles, picker and hidden-state rules from [app.css](app.css). POS layout lives in [pos.css](pos.css); workspace dark-mode and print rules also affect it.

## 2. Rendering model

```text
index.html
└─ body.desk [preview-open]
   ├─ #loading
   ├─ #workspace [home | admin-space]
   │  ├─ header.bar → brand, #appsLink, #quick, .desk-tools, account actions
   │  ├─ #sample → temporary workspace notice
   │  ├─ main
   │  │  ├─ .heading → #mode, #pageTitle, #companyMark, #actions
   │  │  ├─ #summary.metrics
   │  │  ├─ #toolbar.toolbar → #tabs.tabs, #searchbox → #filter
   │  │  └─ #content → active app's generated DOM
   │  ├─ dialog#editor → .dialog-head, #formBody
   │  └─ #toast
   └─ #preview (created on demand) → .paper-tools + article#receipt
```

This is a styling map, not a complete HTML listing. [workspace.js](workspace.js) reads the URL hash, selects a module and rebuilds the actions, metrics, tabs and content. It toggles layout classes on the persistent shell. A route change does not load another stylesheet. The same rules apply to sample and stored records.

- **Launcher:** `.home` means the in-workspace app grid, not the marketing homepage. The heading uses a company initials badge, name and role instead of the large watermark. [apps.js](apps.js) builds tiles and the app picker.
- **Normal module:** the heading, watermark, optional metrics and toolbar frame a board, table, form or report. Empty metrics and unused toolbar combinations collapse.
- **Company administration:** `.admin-space` changes the main width, hides the watermark and styles management tabs. [staff.js](staff.js) adds staff and permission controls.
- **Document preview:** [documents.js](documents.js) or [college.js](college.js) inserts a separate preview. The body scroll lock and print rules depend on `.preview-open`.

CSS does not enforce access rights. [access.mjs](access.mjs) and [server.mjs](server.mjs) restrict the data and writes. A hidden button is not a permission check.

## 3. Source map

Line numbers are navigation hints for the current 476-line version. Use the selectors as stable search terms after edits.

| Lines | Area | Layout and dependencies |
| --- | --- | --- |
| 1–17 | Shell | `.desk` provides the viewport background. Flexbox aligns navigation, heading, toolbar and action groups. Main content is centered and width-limited. |
| 18–42 | Identity and navigation | `#companyMark`, launcher identity, title, role, action wrapping and tab strip. Print hides the watermark. |
| 43–61 | College | `.campus`, batch controls, inline editors and academic document exceptions. The academic receipt overrides the ordinary invoice column structure. |
| 62–75 | Tabs, filters and launcher | Pressed tabs, positioned search icon and shortcut, centered launcher toolbar, app grid spacing and picker overrides. |
| 76–98 | Shared records | Four-column metrics, reusable card surfaces, scrolling table wrapper, cells, status badges and empty states. |
| 99–122 | CRM | Five-lane board, stage colors, totals, draggable opportunities, client initials and deal actions. The Lost summary color is defined here, not beside the other chart colors. |
| 123–137 | Editors and feedback | Native dialog, backdrop, sticky header, form grid, line-item fieldsets, totals, fixed toast and legacy portal sizing. |
| 138–166 | Shell adaptation and attribution | Narrow navigation, condensed metrics and cards, mobile actions, document branding and thermal credit sizing. |
| 167–183 | Dashboard and owner controls | Overview grid, owner control cards, app links, payment filters and narrower company navigation. |
| 184–237 | Reports | KPI cards, work queues, stage tracks, legends, plot, scale, selectable bar groups and screen-size adjustments. [dashboard.js](dashboard.js) supplies the values. |
| 238–268 | Paper preview | Scrollable overlay, sticky print toolbar, paper dimensions, letterhead, billing details, fixed-width invoice columns, summary and footer. |
| 269–299 | Small screens | Responsive receipt and general record-table transformations. Despite being near print rules, this block also affects ordinary app tables. |
| 300–320 | Thermal receipts | Format selector, named roll page, condensed item grid, centered details and simplified totals. |
| 321–330 | Workspace utilities | Search, notification count, result buttons and additional navigation breakpoints. [toolkit.js](toolkit.js) creates these controls. |
| 331–354 | Screen theme | Night-mode tokens and component exceptions, including POS, dialogs and light paper previews. |
| 355–402 | Company admin | Admin shell, business identity, editable profile, invoice studio, quick links and legacy access-layout rules. |
| 403–446 | Staff management | Staff directory, presets, permissions editor, sticky summary and save controls, per-app access levels and mobile stacking. |
| 447–461 | Admin responsiveness | Profile and access grids collapse; admin tabs and action buttons wrap. |
| 462–468 | Print | A4 defaults and preview-only print isolation. |
| 469–476 | Staff expiry | Preset durations, selected state and separate date/time controls. These rules appear after print but are **not** inside the print query. |

## 4. Design system and cascade

Base variables are defined on `:root` in [app.css](app.css).

| Tokens | Purpose |
| --- | --- |
| `--ink`, `--muted` | Main and secondary text |
| `--violet`, `--purple`, `--soft` | Actions, emphasized text and subtle surfaces |
| `--line`, `--shadow` | Borders and card depth |
| `--green` | Positive totals and success states |
| `--stage`, `--tone` | Local lane and chart colors |

Grid controls two-dimensional layouts; flexbox aligns controls and wraps action rows. `minmax(0,1fr)` and `min-width:0` let columns shrink around long records. General element rules such as `table`, `form`, `fieldset` and `dialog` affect every matching element on a consuming page. Scope exceptions to a feature container.

The cascade is not strictly ordered by feature. For example, the later 1020px navigation rule hides the entire quick navigation before the earlier 850px rule matters. Later declarations only win at equal specificity. Selectors using IDs, `:has()`, `:is()` and `:not()` can outweigh a later class rule. Inspect the winning declaration in browser developer tools before adding another override.

### State contracts

| Runtime state | Effect |
| --- | --- |
| `hidden`, `:empty`, `:has()` | Visibility, unused regions and conditional layout. Avoid whitespace-only content in elements tested with `:empty`. |
| `aria-pressed="true"` | Active tabs, permission presets, selected app choices and expiry options |
| `.lane.over`, `.bar-group.selected` | Drop target and selected chart interval |
| `td[data-label]` | Mobile field names generated from headers by the table helper in [documents.js](documents.js) |
| `data-count` | Notification badge; an empty value suppresses the badge |
| `.business-form.changed` | Unsaved company-profile state |
| `data-level="view"` or `"edit"` | Permission row colors. Disabled controls and actual authorization are separate concerns. |
| `html.night` | [toolkit.js](toolkit.js) restores the theme from the browser's `nexora-theme` preference. Screen styles override inherited tokens and hard-coded component colors. |
| `#receipt.academic`, `#receipt.thermal` | Alternate paper formats for academic documents and POS receipts |

## 5. Responsive behavior

The layout is desktop-first. These are overlapping **maximum widths**, not exclusive device categories. At 375px every applicable larger maximum also matches.

| Width in CSS pixels | Main change |
| --- | --- |
| 1140, 1130, 1100 | Reduce quick links, navigation padding, dashboard spacing and card size |
| 1040, 1020, 990 | CRM changes from five to two columns at 1040; quick navigation disappears at 1020. The 990px inventory rule overlaps this. |
| 980, 975 | Access layout and dashboard become single-column |
| 850, 830 | Metrics become two-column; search expands; company profile and admin toolbar stack |
| 815 | Screen receipt fits available width; its table can scroll horizontally |
| 670 | Ordinary tables become labeled cards in `#content`; receipt rows use a different mobile transformation |
| 650, 640 | Compact chart labels and report controls; header tools wrap into their own row |
| 600, 590 | CRM becomes one column, forms compact, staff editor and permission groups stack |
| 530, 490, 480 | Single-column business form, two-by-two duration presets, stacked date/time inputs and narrower admin link |
| 420, 400 | Smaller chart and metric text, compact brand and navigation |

The app grid also inherits breakpoints from [app.css](app.css). Checkout uses additional rules in [pos.css](pos.css). Test the combined result, not just this file.

## 6. Documents and printing

1. The preview is a fixed overlay with its own scroll area. The toolbar stays visible while the user scrolls. A normal preview uses a 210mm paper width and 15mm internal padding.
2. At small **screen** widths, table rows can become stacked fields. The invoice table relies on column positions; review the header, body, mobile labels and thermal rules together when changing a column.
3. On print, the default page is A4 with 14mm margins. The body hides siblings of `#preview`, removes toolbar controls, unlocks overflow and lets the paper fill the printable width. Keep the preview a direct child of the body.
4. `.thermal` selects the named `roll` page with automatic paper size and zero page margin. The receipt is capped at 80mm with 4mm padding. Select matching printer paper; CSS does not configure hardware.
5. The academic layout adapts the same preview shell for marksheets, fee receipts and payslips. Night mode must not recolor exported paper.

## 7. Change and verification checklist

- Add a feature-specific wrapper before styling generated content. Reuse shared tokens and table helpers. Keep the producer and its CSS changes together.
- Preserve keyboard focus, native dialog behavior, readable contrast and text labels. Do not rely solely on color for state.
- When changing CRM stages, check the order in [workspace.js](workspace.js) and [dashboard.js](dashboard.js). Lane and progress-bar colors use positional selectors.
- Use long company names, large currency amounts and empty datasets. Inspect both sides of affected breakpoints, especially 1040, 670 and 490px.
- Exercise `/explore#apps`, `#overview`, `#leads`, `#billing`, `#college`, `#pos`, `#company/profile` and `#company/team`. Check search, dialogs, theme switching and narrow-screen navigation.
- Print an A4 invoice, a thermal receipt and an academic document. Verify totals, branding, page breaks and the absence of workspace controls.
- Run `node --test *.test.mjs` for behavior regression coverage. These tests do not establish visual correctness; use browser and print previews as well.
