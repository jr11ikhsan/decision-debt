# Decision Debt — SUBMISSION TEXT (ready to paste into the Devpost form)

> Form: https://codegeist2026.devpost.com/
> Deadline: Tuesday 22 Dec 2026, 12:00 PT = Wednesday 23 Dec 03:00 WIB.
> Category: Apps for Business Teams. Bonus: Best Teamwork Graph Integration.

## Project name

Decision Debt

## Short description (paste)

Decision Debt tracks the decisions your team has already forgotten — and
scores how stale each one is, so you review the riskiest first. A Forge app
for Jira, Confluence and Teamwork Graph: link a Confluence decision to its
Jira issues, and the score rises the moment reality moves — an issue
reopened, a due date pushed, the owner gone. Every point is explained.

## Long description (paste)

**The problem.** Every team has a Confluence page that says "we decided X"
— and a Jira board that quietly stopped being consistent with X weeks ago.
A supporting issue gets reopened. A dependency slips. The person who made
the decision leaves the team. Nobody re-reads the decision page, so the team
keeps executing a plan whose foundation has already moved. The cost is not
a missed deadline; it is weeks of work built on an assumption that is no
longer true.

**What Decision Debt does.** It turns decisions into tracked, scored objects:

1. **Track.** From the Decision Debt board (a Jira global page), pick a
   Confluence decision page, link the Jira issues it depends on, and set the
   owner and the decision date. Only decisions a human chooses to track are
   tracked.
2. **Score.** Each decision gets a staleness score (0–100) in one of four
   bands — Fresh, Aging, Stale, Critical — recomputed from live data on every
   read and on a scheduled re-score. The score is deterministic rules, not
   AI: a reopened linked issue is +40, a pushed due date +15, a raised
   priority +10, an owner who left the team +25, a blocked dependency +15, a
   decision page edited afterwards +10, and +1 per day past 30 days without
   a review (capped at +20). Every point is listed with its reason on the
   board — no black box.
3. **Review.** The board ranks decisions by risk. One click opens the
   Confluence page. The app suggests a new reviewer from the Teamwork Graph
   — the people actually connected to the decision's issues and page,
   excluding the original owner. Marking a decision reviewed resets its
   age-based points.
4. **See it where the work is.** The Jira issue panel shows the decisions
   linked to that issue and their scores, right on the issue.

**Why it matters.** A team of 20 easily carries 30+ live decisions. Review
meetings today either re-litigate everything or review nothing. Decision Debt
makes the review list short and ordered by evidence: in the demo, one
reopened issue moves a decision from 27 (Fresh) to 67 (Stale) with the reason
shown, and the review takes two clicks. The audience is any team that runs
on Jira + Confluence — which is most of Atlassian's business customers.

**How it meets the main technology requirement.** Decision Debt is a Forge
app (manifest + modules) that integrates three Atlassian capabilities:
Jira (issue panel + global page + issue changelog/due dates/priorities via
REST), Confluence (decision pages via REST), and Teamwork Graph (owner
membership and connected people for reviewer suggestions). No Forge LLM is
used — scoring is deterministic, so there is no LLM cost and nothing to
hallucinate.

## How it meets the main technology requirement (paste separately if the form asks)

Forge app with `manifest.yml` and modules `jira:issuePanel`,
`jira:globalPage` and a scheduled trigger. It integrates Jira (reads issue
status, due dates, priorities and changelogs via `api.asUser()`), Confluence
(reads decision pages and their modification history), and Teamwork Graph
(checks whether the decision owner is still on the team and finds the people
connected to the decision for reviewer suggestions). Forge storage holds the
decision records and their score snapshots.

## Category

Apps for Business Teams

## Bonus prize

Best apps with Teamwork Graph (Best Teamwork Graph Integration) — the app
connects decision data to the graph (owner membership, connected people) and
uses the Teamwork Graph API for its reviewer suggestions.

## Installation link

⏳ PENDING — created from the developer console once the developer site is
ready. The app is built and locally validated (manifest passes the Forge
CLI's own schema with 0 errors; backend + frontend bundle clean; 17/17
unit tests pass); the installation link is the only missing piece.

## Demo video

⏳ PENDING — recorded after the install works on the developer site.
Target <5 minutes, YouTube PUBLIC. Script: VIDEO-SCRIPT.md.

## Links

- GitHub (public): https://github.com/jr11ikhsan/decision-debt
- Live demo / install: (installation link — pending, see above)
- Demo video: (YouTube PUBLIC link — pending)
