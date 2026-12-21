# Graph Report - CEW  (2026-12-21)

## Corpus Check
- 107 files · ~162,170 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 18 file(s) not represented in the graph (top: .css 12, .ttf 3, (none) 2)

## Summary
- 893 nodes · 2313 edges · 54 communities (43 shown, 11 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 13 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `10902a75`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- getSql
- ExpensesPage
- icons.js
- next
- AllEntriesAuditPage
- BillEntryPage
- Home
- package.json
- quotation-generator/page.js
- app_bill_entry_entry
- StaffAttendanceV2Page
- design-md.md
- db.js
- Design System: Alpine Peak
- Generate screens
- Turn code into a Stitch project
- Manage design systems
- Design mappings and descriptors
- Extract DESIGN.md from source code
- Example: enhanced prompt
- UI and UX prompt keywords
- Upload screens and design systems
- Flow Playbook: Design System Authoring & Cloud Sync (`design`)
- Flow Playbook: Local Design Review
- Capture screens
- Angular extraction patterns
- Plain CSS, Sass, and Less extraction patterns
- Stitch
- quotation-generator/layout.js
- compilerOptions
- next.config.mjs
- vercel.json
- work-orders/page.js
- next
- cash-book/page.js
- expenses/route.js
- entries/route.js
- WorkOrdersPage
- XIcon
- pdfExport.js
- bill-entry/recycle-bin/route.js
- bill-entry/route.js
- The 7 Specialized Perspectives
- stock/route.js
- AI Worker Orchestration (Architect + Workers Pattern)
- AI Worker Orchestration Skill
- cloak/route.js
- cash-book/layout.js

## God Nodes (most connected - your core abstractions)
1. `getSql()` - 79 edges
2. `initPg()` - 71 edges
3. `ExpensesPage()` - 71 edges
4. `BillEntryPage()` - 56 edges
5. `AllEntriesAuditPage()` - 53 edges
6. `Home()` - 53 edges
7. `StaffAttendanceV2Page()` - 51 edges
8. `isStealthCloaked()` - 48 edges
9. `next` - 43 edges
10. `getAuthUser()` - 37 edges

## Surprising Connections (you probably didn't know these)
- `GET()` --calls--> `getAuthUser()`  [EXTRACTED]
  app/api/auth/me/route.js → lib/serverAuth.js
- `CashBookPage()` --calls--> `DownloadIcon()`  [EXTRACTED]
  app/cash-book/page.js → lib/icons.js
- `CashBookPage()` --calls--> `HomeIcon()`  [EXTRACTED]
  app/cash-book/page.js → lib/icons.js
- `CashBookPage()` --calls--> `SearchIcon()`  [EXTRACTED]
  app/cash-book/page.js → lib/icons.js
- `CashBookPage()` --calls--> `XIcon()`  [EXTRACTED]
  app/cash-book/page.js → lib/icons.js

## Import Cycles
- None detected.

## Communities (54 total, 11 thin omitted)

### Community 0 - "getSql"
Cohesion: 0.16
Nodes (31): DELETE(), GET(), POST(), DELETE(), GET(), POST(), createUser(), createWorkOrder() (+23 more)

### Community 1 - "ExpensesPage"
Cohesion: 0.06
Nodes (82): executeExportPdf(), executeDownloadAllSuppliersPdf(), executeTopSheetPdf(), executeExportCustomerDetailedExcel(), executeExportExcel(), ymd(), handleExportPdf(), addDays() (+74 more)

### Community 2 - "icons.js"
Cohesion: 0.19
Nodes (19): ArrowRightIcon(), BarChartIcon(), BuildingIcon(), ClockIcon(), CrownIcon(), FileTextIcon(), FolderIcon(), IconBase() (+11 more)

### Community 3 - "next"
Cohesion: 0.09
Nodes (44): DELETE(), dynamic, forbidden(), GET(), PATCH(), POST(), requireAdmin(), DELETE() (+36 more)

### Community 4 - "AllEntriesAuditPage"
Cohesion: 0.06
Nodes (40): AllEntriesAuditPage(), addCustomStaff(), handleAddCustomStaffToExpenseModal(), handleBulkApprove(), handleBulkDelete(), handleDelete(), handleDeleteFromCustomerModal(), handleDeleteFromExpenseModal() (+32 more)

### Community 5 - "BillEntryPage"
Cohesion: 0.09
Nodes (41): MobileInvoicesList(), addDays(), BillEntryPage(), askConfirm(), handleConfirmCancelBill(), handleCreateWorkOrderFromBill(), handleDelete(), handleDeleteCustomer() (+33 more)

### Community 6 - "Home"
Cohesion: 0.07
Nodes (33): BuildingIcon(), CheckIcon(), CrossIcon(), detectUnitByName(), DownloadIcon(), EditIcon(), emptyForm(), emptyItem() (+25 more)

### Community 7 - "package.json"
Cohesion: 0.06
Nodes (37): buildExcelBackupBuffer(), dynamic, GET(), serializeCell(), todayStr(), metadata, RootLayout(), NavigationProgress() (+29 more)

### Community 8 - "quotation-generator/page.js"
Cohesion: 0.11
Nodes (29): downloadPdf(), autoNo(), getSeq(), Home(), readSeq(), REGARDS_PRESETS, today(), ymd() (+21 more)

### Community 9 - "app_bill_entry_entry"
Cohesion: 0.07
Nodes (13): metadata, metadata, metadata, metadata, ADMIN_CARD, Icon(), PAGES, RootDashboardPage() (+5 more)

### Community 10 - "StaffAttendanceV2Page"
Cohesion: 0.09
Nodes (28): BN_DIGITS, CalendarIcon(), DEFAULT_STAFF, formatNum(), getDaysInMonth(), getInitials(), getLocalTodayStr(), MonitorIcon() (+20 more)

### Community 11 - "design-md.md"
Cohesion: 0.15
Nodes (10): Component archetypes to inspect, Component library overrides, File discovery order, React, Next.js, and Tailwind extraction patterns, Component library overrides, File discovery order, Svelte and SvelteKit extraction patterns, Component library overrides (+2 more)

### Community 12 - "db.js"
Cohesion: 0.16
Nodes (21): PATCH(), POST(), DELETE(), PUT(), POST(), cancelCustomerBill(), createExpensesBulk(), deleteCustomerBill() (+13 more)

### Community 13 - "Design System: Alpine Peak"
Cohesion: 0.18
Nodes (11): 1. Visual Theme & Atmosphere, 2. Color Palette & Roles, 3. Typography Rules, 4. Component Stylings, 5. Layout Principles, 6. Design System Notes for Stitch Generation, Accent & Interactive, Design System: Alpine Peak (+3 more)

### Community 15 - "Generate screens"
Cohesion: 0.20
Nodes (10): 1. Select or create a project, 2. Check design system context, 3. Refine the prompt, 4. Generate a new screen, 5. Generate from an image or mockup, 6. Edit an existing screen, 7. Generate variants of a screen, 8. Inspect and open screens (+2 more)

### Community 16 - "Turn code into a Stitch project"
Cohesion: 0.29
Nodes (7): 1. Check local flow state, 2. Link a Stitch project, 3. Discover application routes, 4. Capture and upload each core view, 5. Extract and upload `DESIGN.md`, 6. Report the Canvas URL, Turn code into a Stitch project

### Community 17 - "Manage design systems"
Cohesion: 0.29
Nodes (7): 1. List and inspect design systems, 2. Inspect the schema and map tokens, 3. Create a design system, 4. Update a design system, 5. Apply a design system to a screen, Design systems and `DESIGN.md`, Manage design systems

### Community 18 - "Design mappings and descriptors"
Cohesion: 0.40
Nodes (5): Atmosphere and mood descriptors, Depth and elevation, Design mappings and descriptors, Geometry and shape translation, UI and UX keyword refinement

### Community 19 - "Extract DESIGN.md from source code"
Cohesion: 0.40
Nodes (5): 1. Check design flow status, 2. Detect the framework and styling stack, 3. Write DESIGN.md across six sections, 4. Upload to Stitch Canvas, Extract DESIGN.md from source code

### Community 20 - "Example: enhanced prompt"
Cohesion: 0.40
Nodes (4): CLI invocation, Enhanced prompt, Example: enhanced prompt, User input

### Community 21 - "UI and UX prompt keywords"
Cohesion: 0.40
Nodes (5): Adjective palettes, Component keywords, Interaction and behavior keywords, Shape descriptions, UI and UX prompt keywords

### Community 22 - "Upload screens and design systems"
Cohesion: 0.40
Nodes (5): 1. Check project binding, 2. Upload a screen, 3. Upload `DESIGN.md`, 4. Verify on Canvas, Upload screens and design systems

### Community 23 - "Flow Playbook: Design System Authoring & Cloud Sync (`design`)"
Cohesion: 0.50
Nodes (4): 1. Evaluate design flow state, 2. Author `DESIGN.md`, 3. Synchronize to Stitch Canvas, Flow Playbook: Design System Authoring & Cloud Sync (`design`)

### Community 24 - "Flow Playbook: Local Design Review"
Cohesion: 0.50
Nodes (4): 1. Probe local state, 2. Capture the page to review, 3. Review against `DESIGN.md`, Flow Playbook: Local Design Review

### Community 25 - "Capture screens"
Cohesion: 0.50
Nodes (4): 1. Discover routes and running server, 2. Capture a view, 3. Verify `.stitch/verify-capture.png` and handle auth gates, Capture screens

### Community 26 - "Angular extraction patterns"
Cohesion: 0.50
Nodes (3): Angular extraction patterns, Component library and theme locations, File discovery order

### Community 27 - "Plain CSS, Sass, and Less extraction patterns"
Cohesion: 0.50
Nodes (3): File discovery order, Plain CSS, Sass, and Less extraction patterns, Static sites, CMS themes, and un-tokenized CSS

### Community 28 - "Stitch"
Cohesion: 0.67
Nodes (3): Operational rules, Route by intent, Stitch

### Community 37 - "work-orders/page.js"
Cohesion: 0.17
Nodes (18): StockInventoryPage(), handleDeleteAdjustment(), handleSaveAdjustment(), loadData(), fmt(), PRIORITY_OPTIONS, STATUS_OPTIONS, BoxIcon() (+10 more)

### Community 38 - "next"
Cohesion: 0.27
Nodes (16): DELETE(), DELETE(), GET(), POST(), DELETE(), PUT(), GET(), POST() (+8 more)

### Community 39 - "cash-book/page.js"
Cohesion: 0.17
Nodes (11): CashBookPage(), handleExportExcel(), formatNum(), getEndOfWeek(), getStartOfWeek(), getTodayStr(), ChevronLeftIcon(), ChevronRightIcon() (+3 more)

### Community 40 - "expenses/route.js"
Cohesion: 0.19
Nodes (14): DELETE(), GET(), POST(), DELETE(), GET(), POST(), PUT(), createExpense() (+6 more)

### Community 41 - "entries/route.js"
Cohesion: 0.19
Nodes (13): DELETE(), dynamic, GET(), POST(), DELETE(), dynamic, GET(), POST() (+5 more)

### Community 42 - "WorkOrdersPage"
Cohesion: 0.19
Nodes (10): todayStr(), WorkOrdersPage(), exportToExcel(), handleDelete(), handleQuickStatusChange(), handleSaveOrder(), loadWorkOrders(), openCreateModal() (+2 more)

### Community 43 - "XIcon"
Cohesion: 0.17
Nodes (10): AdminPanelPage(), handleCreateUser(), handleDeleteUser(), handleSaveEdit(), handleToggleActive(), loadCloak(), loadData(), CheckIcon() (+2 more)

### Community 44 - "pdfExport.js"
Cohesion: 0.21
Nodes (13): CHAR_MAP, CONJUNCT_KEYS, CONJUNCTS, hasBangla(), POST_KAR, PRE_KAR, splitBanglaRuns(), unicodeToBijoy() (+5 more)

### Community 45 - "bill-entry/recycle-bin/route.js"
Cohesion: 0.18
Nodes (18): dynamic, GET(), getAuth(), POST(), DELETE(), POST(), emptyAllRecycleBin(), emptyRecycleBin() (+10 more)

### Community 46 - "bill-entry/route.js"
Cohesion: 0.26
Nodes (12): GET(), GET(), POST(), PUT(), parseNonNegativeMoney(), round2(), validateAndComputeBillTotals(), createCustomerBill() (+4 more)

### Community 47 - "The 7 Specialized Perspectives"
Cohesion: 0.18
Nodes (10): 1. 👷 Staff Perspective (Field / Counter Operator), 2. 💼 Business Owner Perspective (Managing Director / Investor), 360° Multi-Perspective Project Audit Skill, 3. 💻 Senior Developer Perspective (Software Architect), 4. 🛡️ Cyber Security Expert Perspective (InfoSec / Penetration Tester), 5. 🔍 Debugger Perspective (QA & Edge-Case Specialist), 6. 📊 Accountant Expert Perspective (Financial Controller / Chartered Accountant), 7. 🎨 UI/UX Expert Perspective (Product Designer) (+2 more)

### Community 48 - "stock/route.js"
Cohesion: 0.22
Nodes (15): DELETE(), GET(), POST(), ensureTranslationCacheTable(), fetchWithTimeout(), parseJsonObject(), POST(), translateWithGemini() (+7 more)

### Community 51 - "AI Worker Orchestration (Architect + Workers Pattern)"
Cohesion: 0.50
Nodes (3): 1. Hierarchy & Roles:, 2. Standard Execution Flow:, AI Worker Orchestration (Architect + Workers Pattern)

### Community 52 - "AI Worker Orchestration Skill"
Cohesion: 0.50
Nodes (3): AI Worker Orchestration Skill, Execution Pattern:, How it works:

### Community 53 - "cloak/route.js"
Cohesion: 0.39
Nodes (8): dynamic, GET(), POST(), requireAdmin(), getSystemSetting(), invalidateLockCache(), isDatabaseStealthLocked(), setSystemSetting()

## Knowledge Gaps
- **11 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `XIcon` to `getSql`, `ExpensesPage`, `next`, `AllEntriesAuditPage`, `BillEntryPage`, `Home`, `package.json`, `quotation-generator/page.js`, `app_bill_entry_entry`, `StaffAttendanceV2Page`, `db.js`, `work-orders/page.js`, `next`, `cash-book/page.js`, `expenses/route.js`, `entries/route.js`, `bill-entry/recycle-bin/route.js`, `bill-entry/route.js`, `stock/route.js`, `cloak/route.js`?**
  _High betweenness centrality (0.306) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `BillEntryPage()` (e.g. with `handleClickOutside()` and `handleEscClose()`) actually correct?**
  _`BillEntryPage()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Should `ExpensesPage` be split into smaller, more focused modules?**
  _Cohesion score 0.05986842105263158 - nodes in this community are weakly interconnected._
- **Why does `ExpensesPage()` connect `ExpensesPage` to `icons.js`, `work-orders/page.js`, `Home`, `cash-book/page.js`, `XIcon`?**
  _High betweenness centrality (0.056) - this node is a cross-community bridge._
- **Should `next` be split into smaller, more focused modules?**
  _Cohesion score 0.08708272859216255 - nodes in this community are weakly interconnected._
- **Why does `AllEntriesAuditPage()` connect `AllEntriesAuditPage` to `ExpensesPage`, `icons.js`, `work-orders/page.js`, `cash-book/page.js`, `XIcon`?**
  _High betweenness centrality (0.052) - this node is a cross-community bridge._
- **Should `AllEntriesAuditPage` be split into smaller, more focused modules?**
  _Cohesion score 0.06127946127946128 - nodes in this community are weakly interconnected._