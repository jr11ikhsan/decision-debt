# Decision Debt — Demo video script (~4 minutes, <5 min limit)

Target: YouTube PUBLIC. Narration: clear English, human voice. Show the real
installed app on the developer site from install to result — no fabricated
scores, no slides standing in for the app.

## Numbers in this script — REAL ONLY (e2e, 7 Des 2026 01:22–01:26 WIB, v2.2.0)
- The arc is **21 Fresh → 61 Stale → 50 Aging**.
- 21 = **+10 page-edited** (decision page edited after the decision date;
  page "Migrate auth to SSO by Q1" last modified 2026-12-06) + **+11 no
  review for 41 days** (11 days past the 30-day grace period).
- 61 = 21 + **+40 KAN-1 reopened** (KAN-1 was Done, then reopened).
  The score does **NOT** change automatically when an issue is reopened —
  the board still shows 21 until **"Re-score all"** is clicked.
- 50 = 61 − **11** after **"Mark reviewed"** (the review-overdue +11 clears;
  reopened +40 and page-edited +10 stay).
- Seed rule: **decision date = recording day − 41 days** (26 Okt → 6 Des
  = 41 days → +11).
- Reviewer: **"Suggest reviewer" produces NO suggestion on this
  single-person site** — the UI explains that no other teammates were found.
  Never claim a suggested reviewer and never show an Accept button that
  does not exist.
- The live decision is page **327681 "Migrate auth to SSO by Q1"**,
  linked issues **KAN-1, KAN-2, KAN-4**. Do NOT use placeholder keys
  (they were never real in this project).

## Recording setup — READ FIRST
The 21 → 61 → 50 arc was proven on the existing decision (7 Des 01:22–01:26
WIB). That decision now sits at **50 Aging** and MUST NOT be deleted or
re-tracked. To replay the arc live on camera, track a **SECOND decision**
before recording: a new Confluence decision page + a fresh Jira issue that
starts Done (page title + issue key: **PENDING** — create them before
recording and fill them in here). The second decision must satisfy the seed
rule: decision date = recording day − 41 days, and its page must be edited
after that decision date (that edit is what earns the +10 page-edited).
Re-check all three numbers (21, 61, 50) against the live board before
narrating them — if the seed dates differ, the numbers change.
Fallback (if no second decision is ready): show the existing board at 50
Aging with its signal list visible and narrate ONLY the numbers the screen
shows — do not narrate 21 or 61 from memory.

## 0:00–0:20 — Hook (board on screen, the tracked decision at 50 Aging)
"Every team has a decision like this one. Written in Confluence in October.
Nobody has looked at it since. But the world moved on — and this app knows
it. This is Decision Debt."

## 0:20–1:00 — Install (installation link → Jira site)
Show the installation link, click Install, open Apps → Decision Debt.
"This is a Forge app for Jira, Confluence and Teamwork Graph. It installs
in seconds, and it works on your real data from the first minute."

## 1:00–2:00 — Track a decision (global page)
Pick the Confluence decision page, link its Jira issues, set the owner,
set the decision date (recording day − 41 days).
"The decision is now tracked. Score: 21 — Fresh. Two things already count
against it: the page was edited after the decision, +10, and it is 41 days
since the last review — 11 days past the 30-day grace period, +11. The
score is deterministic — every point will be explained."

## 2:00–3:00 — Reality moves (Jira issue)
Open the linked Jira issue in Jira and reopen it (it was Done). Return to
the board — the score still reads 21. Click "Re-score all".
"The issue was reopened. But watch: the score does not move on its own —
the board still says 21. Only after Re-score all does it jump: 21 Fresh —
now 61 Stale. And here is why: issue reopened, +40 — the 11-point age
penalty was already inside the 21 and does not change. That is the whole
model — no black box."

## 3:00–3:40 — Review (board → Confluence → reviewer)
Click the decision, open the Confluence page in one click. Click "Suggest
reviewer (Teamwork Graph)" — the app checks page contributors, team
members and linked-issue assignees and finds nobody else: on this
single-person site there is no other teammate to suggest, and the app says
so instead of inventing one. Then click "Mark reviewed". The 11-point age
penalty clears, so the score drops to 50 (Aging) — the reopened issue (+40)
and the page edit (+10) stay until the issue itself is fixed.
"Two clicks, and the decision is owned again — and when there is nobody to
hand it to, the app tells you so instead of guessing."

## 3:40–4:00 — Close (issue panel + summary)
Show the Jira issue panel on KAN-1: the linked decision and its score,
right where the work happens. (The panel appears after clicking the
Decision Debt button in "View app actions" — the grid icon beside the
issue title, NOT the ••• menu, which only holds standard Jira actions — it
does not add itself; a site admin can also choose "Show for all work items".)
"Decision Debt: decisions rot — this finds the rotten ones first. Built for
Codegeist 2026, Business Teams, Best Teamwork Graph Integration. Links in
the description."

## Shot list (record in order)
1. Board with the tracked decision at 50 Aging (existing decision) — or the
   second decision's board at 21 Fresh if the replay is recorded.
2. Installation link page → Install → Apps menu → board.
3. "Track decision" flow: Confluence picker, issue linking, owner select,
   decision date = recording day − 41 days.
4. Jira issue (linked to the second decision): Done → Reopened (show the
   status change).
5. Board: score still 21 after reopen → click "Re-score all" → score 61
   with the signal list visible.
6. Decision detail: open Confluence page; "Suggest reviewer" shows the
   no-other-teammates message (PENDING: confirm the exact on-screen wording
   at recording time — never narrate a suggestion that is not on screen);
   "Mark reviewed" → score 50.
7. Issue panel on KAN-1 showing the linked decision + score (open it via
   the Decision Debt button in "View app actions", the grid icon beside the
   issue title — NOT the ••• menu).
8. End card: repo + install + video links (overlay, not a slide).

## Recording notes
- Record at 1080p, app UI only (no facecam needed).
- Keep every number visible when it is mentioned; never narrate a number
  the screen does not show.
- Number audit (from scoring.js + e2e 7 Des 01:22–01:26 WIB): 21 =
  page-edited +10 (page last modified after the decision date) and review
  overdue +11 (41 days since the decision, 11 past the 30-day grace
  period); 61 = 21 + reopened issue +40 — the score does NOT change
  automatically on reopen, it changes only after "Re-score all" is clicked
  (the age penalty does NOT grow between the two shots — same recording
  day, same +11); after "Mark reviewed" the score is 50 (Aging: reopened
  40 + page-edited 10, age penalty cleared). Seed the demo decision with
  decision date = recording day minus 41 days, and re-check all three
  numbers (21, 61, 50) against the live board before narrating them — if
  the seed dates differ, the numbers change.
- If a step fails during recording, re-record that segment — do not edit in
  a fake result.
