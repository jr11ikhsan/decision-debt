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

> Elevator pitch Devpost (maks 200 karakter, 180 karakter — versi padat dari
> teks di atas, dipakai 7 Des 2026 karena kolom Devpost menolak 363 karakter):
> "Decision Debt scores how stale your team's forgotten decisions are, so you
> review the riskiest first. A Forge app for Jira, Confluence and Teamwork
> Graph. Every point is explained."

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
reopened issue moves a decision from 21 (Fresh) to 61 (Stale) with the reason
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

https://developer.atlassian.com/console/install/cec45a53-32da-4291-a9ea-2e98e85a051f?signature=AYABeH72IVf%2FI7bZU7yG9ccC4zcAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBu16Mrmu4Xw2VVTI6%2BPBO1wAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDOIMnjVMWv%2BjdJHr3wIBEIA7hKJHDDvMzxlFNmQFv4kK1YeJv%2BwMl2qGtA3M15k1%2B2CtDpASW%2BWhX%2FmcKvliAI%2FBCTHeLSW7uDsxIbsAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgES77eXZir22kXbxcYUC1LKAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM8yh%2FQ4FQOh7kd9fHAgEQgDsSSet%2FhPFylGUghuHHW3J28AA0hZSWXE%2FsQhT3g8Cmo4zrFz8YNyVgPQVirkAYXF0ox5th7h99w8NOAwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAU8HDT2ctJscMdpgqpMQ8nQAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy6GU8onT1GIFOEYSYCARCAO1SGVLRNuZ5CNeoVoHI%2Bjnrn8S31mOPsvg1jLuHTpNLkPow3cwo4RDSHKnTjCB%2BE2Qd04ED%2FWlQFBRPNAgAAAAAMAAAQAAAAAAAAAAAAAAAAABQytq700pEjUNVvSqkuAbv%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADIDlNRkousIQ8%2FTtPq5ipf%2Fvi0M%2FIV%2F9%2FlXCUpAC7FXVSm%2FJx0djOACEEU6BBBnWcbcwV6wFfQn3as0936%2FchJqJ%2BY%3D&product=confluence&product=jira

Jira + Confluence, "Sharing with anyone", valid for the latest production version (v2.6.0 deployed 7 Dec 2026). The link always serves the newest production deploy.

## Demo video

https://youtu.be/lbVYiSGV104 — PUBLIC, 3:14, uploaded 7 Dec 2026.
Target <5 minutes, YouTube PUBLIC. Script: VIDEO-SCRIPT.md.

## Links

- GitHub (public): https://github.com/jr11ikhsan/decision-debt
- Live demo / install: https://developer.atlassian.com/console/install/cec45a53-32da-4291-a9ea-2e98e85a051f?signature=AYABeH72IVf%2FI7bZU7yG9ccC4zcAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBu16Mrmu4Xw2VVTI6%2BPBO1wAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDOIMnjVMWv%2BjdJHr3wIBEIA7hKJHDDvMzxlFNmQFv4kK1YeJv%2BwMl2qGtA3M15k1%2B2CtDpASW%2BWhX%2FmcKvliAI%2FBCTHeLSW7uDsxIbsAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgES77eXZir22kXbxcYUC1LKAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM8yh%2FQ4FQOh7kd9fHAgEQgDsSSet%2FhPFylGUghuHHW3J28AA0hZSWXE%2FsQhT3g8Cmo4zrFz8YNyVgPQVirkAYXF0ox5th7h99w8NOAwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAU8HDT2ctJscMdpgqpMQ8nQAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy6GU8onT1GIFOEYSYCARCAO1SGVLRNuZ5CNeoVoHI%2Bjnrn8S31mOPsvg1jLuHTpNLkPow3cwo4RDSHKnTjCB%2BE2Qd04ED%2FWlQFBRPNAgAAAAAMAAAQAAAAAAAAAAAAAAAAABQytq700pEjUNVvSqkuAbv%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADIDlNRkousIQ8%2FTtPq5ipf%2Fvi0M%2FIV%2F9%2FlXCUpAC7FXVSm%2FJx0djOACEEU6BBBnWcbcwV6wFfQn3as0936%2FchJqJ%2BY%3D&product=confluence&product=jira
- Demo video: https://youtu.be/lbVYiSGV104

## Additional info (Devpost) — jawaban resmi, dipakai 7 Des 2026

- Submitter Type: Individual
- Country of Residence: Indonesia
- Province (Canada): N/A - I do not reside in Canada
- Organization Name: N/A
- Project start date: December 6, 2026
- Developed before/after hackathon start (Oct 27, 2026): Project is new
- Testing instructions: "Install the app on your own Jira + Confluence site from the installation link in this submission (Sharing with anyone, serves the latest production version, v2.6.0). Then open Jira, Apps, Decision Debt. To see scoring: track a Confluence decision page (label it 'decision'), link its Jira issues, set the owner and decision date — the score appears with every point explained. Change a linked issue (for example reopen it) and click 'Re-score all' to see the score move. No credentials are needed and none are provided: the app installs on your own Atlassian site. The demo video shows the same flow on our live developer site."
- App ID (Developer Console): cec45a53-32da-4291-a9ea-2e98e85a051f (UUID yang sama dengan installation link; manifest UUID lama 30645ff8 tidak pernah didaftarkan)
- Why this track: "I chose Apps for Business Teams because Decision Debt is a tool for the daily work of a business team: decisions are written in Confluence and executed in Jira, and the app tracks those decisions across both, scoring how stale each one is so the team reviews the riskiest first. Its users are any team that runs on Jira and Confluence."
- Experience building with Forge: Medium (dropdown); bila teks bebas: "What worked well: Forge's module system (issue panel, global page, scheduled trigger, Rovo agent) and fast deploys. What I struggled with: @forge/react 12.6.0 drift (useForm lost setValue, TextField renamed) silently unmounting the app; Teamwork Graph's requestGraph posting to the wrong schema (Stargate) — fixed with requestTeamworkGraph, union inline fragments, field names (name not displayName) and [company]_[operation] operation names. Each fix proven by a regression test failing on old code first."
- AI tools: "AI coding agents — Muse (Meta's AI agent, Muse Spark) built the app code, the tests and the demo video under my direction, with the official Atlassian Forge documentation and the Teamwork Graph schema for the platform specifics."
- Skills developed: Significantly
- Use Forge again: Very likely
- Eligibility (3 pernyataan): dicentang — Indonesia eligible, usia dewasa, bukan karyawan Atlassian/Devpost (bekerja di iBox/Erajaya).
- Terms & conditions (halaman Submit): dicentang.
