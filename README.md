# Decision Debt

**Decisions rot. Decision Debt finds the rotten ones first.**

A Forge app for Jira + Confluence + Teamwork Graph (Codegeist 2026, category:
**Apps for Business Teams**, bonus: **Best Teamwork Graph Integration**).

Important decisions are written in Confluence and then forgotten. Weeks later
the assumptions behind them change — a supporting Jira issue is reopened, a
dependency slips, the decision owner leaves the team — but nobody knows the
decision is stale, so the team keeps executing a plan whose foundation has
already moved. Decision Debt tracks every decision, scores how stale it is
from real signals, and tells the team which decisions to review first.

## How it works

1. **Track a decision.** From the Decision Debt board (Jira global page),
   pick a Confluence decision page, link the Jira issues it depends on, and
   set the owner and the decision date. Only decisions a human chooses to
   track are tracked — no silent auto-scan.
2. **Watch the score.** Every decision gets a staleness score (0–100) with a
   band — Fresh / Aging / Stale / Critical — recomputed from live Jira,
   Confluence and Teamwork Graph data, on read and on a scheduled re-score.
   Every point is explained: the board lists the exact signal behind it.
3. **Review the riskiest first.** The board ranks decisions by risk. One
   click opens the Confluence page; the app suggests a new reviewer from the
   Teamwork Graph (people connected to the linked issues and the page,
   excluding the original owner); marking a decision reviewed resets its
   age-based points.
4. **See it on the issue.** The Jira issue panel shows the decisions linked
   to that issue and their scores, right where the work happens.

## Staleness scoring (deterministic, explainable)

| Signal | Points | Detected from |
|---|---|---|
| Linked issue reopened | +40 | issue changelog: status left Done |
| Linked issue due date pushed | +15 | due date moved later vs decision time |
| Linked issue priority raised | +10 | priority increased vs decision time |
| Decision owner left the team | +25 | Jira account deactivated (`GET /rest/api/3/user` → `active: false`); Teamwork Graph team membership feeds the reviewer suggestion |
| No review for a long time | +1/day past 30 days, cap +20 | days since last review |
| Linked dependency blocked | +15 | linked issue flagged / impediment |
| Decision page edited after decision | +10 | Confluence page modified after decision date |

Bands: **0–29 Fresh** · **30–59 Aging** · **60–79 Stale** · **80–100 Critical**.
Score is capped at 100. The scoring engine is pure logic in
`src/lib/scoring.js` with 11 unit tests; the Teamwork Graph helpers have
6 more (`node --test src/lib/scoring.test.js src/lib/teamwork-graph.test.js`
— 17 tests, all passing, no Forge login needed).

## Tech stack

- **Atlassian Forge** (runtime nodejs24.x, 256 MB, arm64; Forge CLI 16.0.0),
  UI Kit 2 (`@forge/react` 1.1.0)
- **Modules:** `jira:issuePanel` (per-issue decisions) +
  `jira:globalPage` (risk-ranked board) + `macro` (score on the decision page)
  + `rovo:agent` (Decision Debt Summarizer) + `action` (stored signals) +
  `scheduledTrigger` (hourly re-score)
- **Integrations:** Jira REST API (`api.asUser()`), Confluence REST API,
  Teamwork Graph API via `api.asUser().requestGraph` (curated queries only —
  page contributors, owner teams, team members), Forge storage
- **No Forge LLM** — scoring is deterministic rules, so there is no LLM cost
  and nothing to hallucinate.

## Install (for judges)

> Installation link (Jira + Confluence, "Sharing with anyone", valid for
> the latest production version — v2.0.0 deployed 6 Dec 2026):
> https://developer.atlassian.com/console/install/cec45a53-32da-4291-a9ea-2e98e85a051f?signature=AYABeH72IVf%2FI7bZU7yG9ccC4zcAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBu16Mrmu4Xw2VVTI6%2BPBO1wAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDOIMnjVMWv%2BjdJHr3wIBEIA7hKJHDDvMzxlFNmQFv4kK1YeJv%2BwMl2qGtA3M15k1%2B2CtDpASW%2BWhX%2FmcKvliAI%2FBCTHeLSW7uDsxIbsAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgES77eXZir22kXbxcYUC1LKAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM8yh%2FQ4FQOh7kd9fHAgEQgDsSSet%2FhPFylGUghuHHW3J28AA0hZSWXE%2FsQhT3g8Cmo4zrFz8YNyVgPQVirkAYXF0ox5th7h99w8NOAwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAU8HDT2ctJscMdpgqpMQ8nQAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy6GU8onT1GIFOEYSYCARCAO1SGVLRNuZ5CNeoVoHI%2Bjnrn8S31mOPsvg1jLuHTpNLkPow3cwo4RDSHKnTjCB%2BE2Qd04ED%2FWlQFBRPNAgAAAAAMAAAQAAAAAAAAAAAAAAAAABQytq700pEjUNVvSqkuAbv%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADIDlNRkousIQ8%2FTtPq5ipf%2Fvi0M%2FIV%2F9%2FlXCUpAC7FXVSm%2FJx0djOACEEU6BBBnWcbcwV6wFfQn3as0936%2FchJqJ%2BY%3D&product=confluence&product=jira

1. Open the installation link and click **Install** on your Jira site
   (installing the app in **both Jira and Confluence**; the Teamwork Graph
   scopes need an **organization admin** to approve them — see
   `decision-debt-forge-research.md` §3.1).
2. Open **Apps → Decision Debt** (global page) and track your first decision:
   pick a Confluence page, link its Jira issues, set the owner.
3. Change a linked issue (reopen it or push its due date) and watch the
   score rise on the board, with the reason listed.

## Develop

```bash
npm install
npm test            # 17 unit tests (scoring engine + Teamwork Graph helpers, no Forge login needed)
forge lint          # manifest + code checks — needs `forge login`
forge deploy        # needs `forge login` (Atlassian account + API token)
forge install       # install on your developer site
forge tunnel        # live development against your developer site
```

Requires: Node 22.x/24.x, Forge CLI 16+. The developer site uses a free
Atlassian Cloud Developer License (or `forge install --demo-site` for a
90-day seeded demo site).

## Project structure

```
manifest.yml            # Forge manifest: modules, permissions, 15 scopes
package.json            # @forge/api, @forge/bridge, @forge/react, @forge/resolver
resource/agent/prompts/agent-prompt.txt   # Rovo agent prompt
src/
  index.js              # backend: resolvers + hourly trigger + Rovo action
  lib/
    scoring.js          # deterministic staleness engine (pure logic)
    scoring.test.js     # 11 unit tests for the engine
    teamwork-graph.js   # Teamwork Graph curated queries + candidate builder
    teamwork-graph.test.js  # 6 unit tests
    jira-confluence.js  # Jira/Confluence REST helpers + evidence builder
  frontend/index.jsx    # UI Kit 2: issue panel + global board + macro
decision-debt-forge-research.md  # full Forge + Teamwork Graph research
DESIGN.md               # full design: data model, scoring, reviewer suggestion
VIDEO-SCRIPT.md         # 4-minute demo script
SUBMISSION-TEXT.md      # Devpost submission text (ready to paste)
```

## Honest limits

- Scores are only as fresh as the last re-score (on read + scheduled
  trigger); a decision changed seconds ago shows at the next read.
- Reviewer suggestions come from the people actually connected to the
  decision's issues and page — if a decision has no connections yet, no
  reviewer is suggested rather than a guessed one.
- The demo video shows the real installed app on a developer site; no
  fabricated scores.

## Codegeist 2026

- Hackathon: [Codegeist 2026](https://codegeist2026.devpost.com/)
- Category: Apps for Business Teams · Bonus: Best Teamwork Graph Integration
- Submission deadline: 22 Dec 2026 12:00 PT (23 Dec 03:00 WIB)
- Solo entry — Muhammad Ikhsan (jr11ikhsan), ichanjr4@gmail.com
