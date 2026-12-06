# Decision Debt — Demo video script (~4 minutes, <5 min limit)

Target: YouTube PUBLIC. Narration: clear English, human voice. Show the real
installed app on the developer site from install to result — no fabricated
scores, no slides standing in for the app.

## 0:00–0:20 — Hook (board on screen, one Critical decision visible)
"Every team has a decision like this one. Written in Confluence in October.
Nobody has looked at it since. But the world moved on — and this app knows
it. This is Decision Debt."

## 0:20–1:00 — Install (installation link → Jira site)
Show the installation link, click Install, open Apps → Decision Debt.
"This is a Forge app for Jira, Confluence and Teamwork Graph. It installs
in seconds, and it works on your real data from the first minute."

## 1:00–2:00 — Track a decision (global page)
Pick the Confluence page "Migrate auth to SSO by Q1", link its Jira issues
(AUTH-14, AUTH-21), set the owner, set the decision date.
"The decision is now tracked. Score: 27 — Fresh. Two things already count
against it: the due date was pushed, +15, and it is 42 days since the last
review — 12 days past the 30-day grace period, +12. The score is
deterministic — every point will be explained."

## 2:00–3:00 — Reality moves (Jira issue)
Open AUTH-14 in Jira and reopen it (it was Done). Return to the board.
"The issue was reopened. Watch the score: 27 Fresh — now 67 Stale. And here
is why: issue reopened, +40 — the 12-point age penalty was already inside
the 27 and does not change. That is the whole model — no black box."

## 3:00–3:40 — Review (board → Confluence → reviewer)
Click the decision, open the Confluence page in one click. The app suggests
a new reviewer from the Teamwork Graph — "Maya, connected to both linked
issues" — accept her, mark the decision reviewed. The 12-point age penalty
clears, so the score drops to 55 (Aging) — the due-date slip (+15) and the
reopened issue (+40) stay until the issue itself is fixed.
"Two clicks, and the decision is owned again — by the right person, chosen
from the graph, not guessed."

## 3:40–4:00 — Close (issue panel + summary)
Show the Jira issue panel on AUTH-14: the linked decision and its score,
right where the work happens.
"Decision Debt: decisions rot — this finds the rotten ones first. Built for
Codegeist 2026, Business Teams, Best Teamwork Graph Integration. Links in
the description."

## Shot list (record in order)
1. Board with one Critical + several Fresh decisions (seeded via the demo flow).
2. Installation link page → Install → Apps menu → board.
3. "Track decision" flow: Confluence picker, issue linking, owner select.
4. Jira issue AUTH-14: Done → Reopened (show the status change).
5. Board refresh: score 27 → 67 with the signal list visible.
6. Decision detail: open Confluence page; suggested reviewer card; "Mark reviewed".
7. Issue panel on AUTH-14 showing the linked decision + score.
8. End card: repo + install + video links (overlay, not a slide).

## Recording notes
- Record at 1080p, app UI only (no facecam needed).
- Keep every number visible when it is mentioned; never narrate a number
  the screen does not show.
- Number audit (from scoring.js, 6 Dec): 27 = due-date slip +15 and review
  overdue +12 (42 days since last review, 12 past the 30-day grace period);
  67 = 27 + reopened issue +40 (the age penalty does NOT grow between the
  two shots — same recording day, same +12); after "Mark reviewed" the
  score is 55 (Aging: slip 15 + reopened 40, age penalty cleared). Seed
  the demo decision with lastReviewedAt = recording day minus 42 days, and
  re-check all three numbers (27, 67, 55) against the live board before
  narrating them — if the seed dates differ, the numbers change.
- If a step fails during recording, re-record that segment — do not edit in
  a fake result.
