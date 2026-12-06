# Decision Debt — Design

## Problem
Important decisions are written in Confluence and then forgotten. Weeks later
the assumptions behind them change — a supporting Jira issue is reopened, a
dependency slips, the decision owner leaves the team — but nobody knows the
decision is stale, so the team keeps executing a plan whose foundation has
already moved.

## Product
A Forge app (Jira + Confluence + Teamwork Graph) that tracks decisions and
scores how stale each one is, so the team reviews the riskiest decisions first.

### Surfaces
1. **Jira issue panel** (`jira:issuePanel`) — on any issue, shows the decisions
   linked to that issue with their staleness score and band. One click opens
   the Confluence decision page; one click marks a decision reviewed.
2. **Jira global page** (`jira:globalPage`) — the Decision Debt board: all
   tracked decisions ranked by risk, with filters (band, owner, project) and a
   "track a Confluence page" flow.
3. **Rovo agent (stretch)** — "Decision Debt Reviewer": summarises *what
   changed since this decision was made* for a review meeting. Only shipped
   if the action is genuinely functional (same data path as the panel).

### Data model (Forge storage)
- **Decision**: `{ id, confluencePageId, title, spaceKey, decidedAt,
  ownerAccountId, linkedIssueKeys[], status: open | under-review | resolved |
  superseded, lastReviewedAt, createdBy }`
- **Snapshot** (per decision, refreshed on read + scheduled trigger):
  `{ score, band, signals: [{type, detail, points, at}], suggestedReviewer,
  updatedAt }`
- Decisions are registered explicitly (user picks a Confluence page + links
  Jira issues + sets owner). No silent auto-scan: every tracked decision is
  something a human chose to track.

### Staleness scoring (0–100, deterministic, explainable)
Each signal contributes points; the score is the sum, capped at 100. Every
point is shown with its reason — no black box.

| Signal | Points | How it is detected |
|---|---|---|
| Linked issue reopened | +40 | issue status moved out of Done back to To Do / In Progress (changelog) |
| Linked issue due date pushed | +15 | due date moved later vs the value at decision time |
| Linked issue priority raised | +10 | priority increased vs the value at decision time |
| Decision owner no longer on the team | +25 | Teamwork Graph: owner not in the project team / account deactivated |
| No review for a long time | +1/day, cap +20 | days since `lastReviewedAt` (or `decidedAt`) over 30 days |
| Linked dependency blocked | +15 | a linked issue flagged/blocked or impediment added |
| Decision page edited after decision | +10 | Confluence page version/last-modified after `decidedAt` |

Bands: **0–29 Fresh** (green) · **30–59 Aging** (amber) · **60–79 Stale**
(orange) · **80–100 Critical** (red). Risk rank = score, tie-break by age
(oldest first).

### Suggested reviewer (Teamwork Graph)
Candidates = people connected to the decision in the graph: assignees and
reporters of linked issues, watchers, and recent editors of the Confluence
page — excluding the original owner. Ranked by number of connections to the
decision's issues + pages. The top candidate is suggested as the new reviewer.
If the Teamwork Graph API cannot supply a connection, the same candidate set
is built from Jira/Confluence REST data and the graph call is still used for
the owner-membership check (so the graph is genuinely in the loop, not a
label).

### What "done" looks like (demo flow, 4 min)
1. Create a decision in Confluence ("Migrate auth to SSO by Q1") and track
   it from the Decision Debt board (link Jira issues, set owner).
2. Change a linked Jira issue (reopen it / push its due date).
3. The decision's score rises on the board (e.g. 12 Fresh → 67 Stale) with
   the reopen signal listed.
4. Review it: open the Confluence page in one click, accept the suggested
   reviewer from the graph, mark reviewed → score resets to the age-only
   baseline.

### Non-goals
- No Forge LLM (billed, no Codegeist credits). Scoring is deterministic rules.
- No auto-tracking of every Confluence page. Explicit registration only.
- No fake data in the demo: every score comes from real issue/page states.

## Tech notes (CONFIRMED 6 Dec 2026 — Forge research + installed-package audit)
- Forge runtime **nodejs24.x**, 256 MB, arm64; app id `cec45a53-32da-4291-a9ea-2e98e85a051f` (didaftarkan 6 Des 2026 23:38 WIB via `forge create` ke Developer Space "Decision Debt" e94ea4a2-3e63-4330-906d-87756f48e4d7; UUID lama 30645ff8-… tidak pernah terdaftar dan sudah diganti);
  Forge CLI 16.0.0; @forge/api 4.3.0, @forge/bridge 4.5.3, @forge/react 1.1.0, @forge/resolver 1.8.0.
- UI Kit 2 (`@forge/react`): panel (`jira:issuePanel`) + board (`jira:globalPage`) + macro.
  Context via `view.getContext()` (@forge/bridge) — there is NO `useProductContext` hook in
  @forge/react 1.1.0. Button takes a `text` prop (no children); Table uses Head/Row/Cell;
  fields are uncontrolled (read from formData); Form renders its own submit button
  (`submitButtonText`); band shown with StatusLozenge; no Stack/Inline/Lozenge/Spinner/Label.
- Backend resolvers via `@forge/resolver`; `api.asUser()` for Jira/Confluence REST;
  classic Forge storage for decisions/snapshots; scheduled trigger (`hour`) for re-scoring.
- Teamwork Graph (Preview): queried server-side via `api.asUser().requestGraph(query, vars)`
  — curated queries only. There is NO `requestTeamworkGraph` in @forge/bridge 4.5.3.
  Reviewer suggestion = page contributors ∪ owner's team members ∪ linked-issue assignees.
- Rovo agent `debt-summarizer` + one GET action reading stored signals. There is NO
  `rovo.open()` in @forge/bridge 4.5.3, so the UI does not fake a button — the agent is
  reached from Rovo Chat (hint text in the detail view).
- Permissions/scopes (14, all validated against the CLI's own scope lists):
  `storage:app`, `read:jira-work`, `read:jira-user`, `read:page:confluence`,
  `read:graph:page:confluence`, `read:graph:issue:jira`, `read:graph:issue-status:jira`,
  `read:graph:issue-comment:jira`, `read:graph:user:atlassian`, `read:graph:team:atlassian`,
  `read:graph:goal:atlassian`, `read:graph:project:jira`, `read:graph:project:atlassian`,
  `read:graph:space:confluence`.
- `forge lint` in CLI 16.0.0 REQUIRES login (the research's claim that it works without
  login is wrong). Local validation done instead: manifest validated against the CLI's own
  `manifest-schema.json` (0 errors); both sources bundle clean with esbuild; 17/17 unit tests pass.
- `forge package` is unverified — do not rely on it; `forge deploy` compiles + uploads.
