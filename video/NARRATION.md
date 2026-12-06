# Decision Debt — Demo Video Narration (~3:14, 8 scenes)

File: `video/decision-debt-demo.mp4` — 1280×720, 30 fps, H.264 + AAC.
Duration: ~3:14 (189.16 s narration + 0.6 s tail per scene; exact ffprobe
figure in the build log below). Narration: English TTS, single voice
(`/opt/hatch/bin/tts`, default voice). App version shown: **v2.6.0** (live).
Repo: https://github.com/jr11ikhsan/decision-debt

## How it was made — READ FIRST (honest disclosure)

Live screen capture is blocked in this build environment, so this video is
**NOT a screen recording**. Each frame is a rendered reproduction of the
app's real screens, built from the actual live app state on
https://ichanjr4.atlassian.net: every decision title, page id, issue key,
score, signal, timestamp and message on screen is **verbatim from the live
site**, measured in end-to-end runs on 7 Dec 2026 (see the value log
below). The 21 → 61 → 50 arc is a **reconstruction of the measured
verification run** (e2e v2.2.0, 7 Dec 01:22–01:26 WIB): the live decision
now sits at 50 Aging and must not be deleted or re-tracked, so no second
decision was created and **no live data was changed for this video**.
Re-record against the live site with this script if a screen recording is
preferred — the words and numbers stay the same.

### Disclosure text for the YouTube description (paste verbatim)

> Decision Debt — a Forge app for Jira, Confluence and Teamwork Graph. It
> scores how stale each tracked decision is, so you review the riskiest
> first. Every value in this demo is real: one decision moves 21 Fresh →
> 61 Stale → 50 Aging on the live board, each point explained.
>
> Links:
> - GitHub (public): https://github.com/jr11ikhsan/decision-debt
> - Install (Jira + Confluence, "Sharing with anyone", serves the latest
>   production version): https://developer.atlassian.com/console/install/cec45a53-32da-4291-a9ea-2e98e85a051f?signature=AYABeH72IVf%2FI7bZU7yG9ccC4zcAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBu16Mrmu4Xw2VVTI6%2BPBO1wAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDOIMnjVMWv%2BjdJHr3wIBEIA7hKJHDDvMzxlFNmQFv4kK1YeJv%2BwMl2qGtA3M15k1%2B2CtDpASW%2BWhX%2FmcKvliAI%2FBCTHeLSW7uDsxIbsAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgES77eXZir22kXbxcYUC1LKAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM8yh%2FQ4FQOh7kd9fHAgEQgDsSSet%2FhPFylGUghuHHW3J28AA0hZSWXE%2FsQhT3g8Cmo4zrFz8YNyVgPQVirkAYXF0ox5th7h99w8NOAwAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAU8HDT2ctJscMdpgqpMQ8nQAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAy6GU8onT1GIFOEYSYCARCAO1SGVLRNuZ5CNeoVoHI%2Bjnrn8S31mOPsvg1jLuHTpNLkPow3cwo4RDSHKnTjCB%2BE2Qd04ED%2FWlQFBRPNAgAAAAAMAAAQAAAAAAAAAAAAAAAAABQytq700pEjUNVvSqkuAbv%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADIDlNRkousIQ8%2FTtPq5ipf%2Fvi0M%2FIV%2F9%2FlXCUpAC7FXVSm%2FJx0djOACEEU6BBBnWcbcwV6wFfQn3as0936%2FchJqJ%2BY%3D&product=confluence&product=jira
> - Codegeist 2026 · Business Teams · Best Teamwork Graph Integration
>
> How this video was made: live screen capture is blocked in this build
> environment, so the video shows the app's real screens rendered as
> frames from the actual live app state — every decision, score, signal
> and message on screen is verbatim from the live site
> (ichanjr4.atlassian.net, app v2.6.0), measured in end-to-end runs on
> 7 Dec 2026. This is NOT a screen recording. The 21 → 61 → 50 arc
> reconstructs the measured verification run of 7 Dec 01:22–01:26 WIB;
> the live decision now sits at 50 Aging and was not re-tracked for this
> video. Re-record against the live site with the same script if a
> screen recording is preferred — the words and numbers stay the same.

## Narration (verbatim, per scene — files in narration/)

### Scene 1 — Hook / board at 50 Aging (13.04 s)
"Every team has a decision like this one. Written in Confluence in
October. Nobody has looked at it since. But the world moved on — and
this app knows it. This is Decision Debt."

### Scene 2 — Install (30.36 s)
"This is a Forge app for Jira, Confluence and Teamwork Graph. It installs
in seconds from a link — Jira and Confluence together — and it works on
your real data from the first minute. No setup, no migration. Fifteen
scopes, nothing more: Jira issues and changelogs, Confluence content, and
the Teamwork Graph. No Forge LLM, no AI cost, nothing to hallucinate.
Open Apps, open Decision Debt, and there is your board."

### Scene 3 — Track a decision → 21 Fresh (46.88 s)
"Pick a Confluence decision page, link the Jira issues it depends on, set
the owner and the decision date. The decision is now tracked. Score: 21 —
Fresh. Two things already count against it: the page was edited after the
decision, plus 10, and it is 41 days since the last review — 11 days past
the 30-day grace period, plus 11. The same rules cover the rest of
reality: a pushed due date, plus 15; a raised priority, plus 10; a
blocked dependency, plus 15; an owner who left the team, plus 25; and one
point per day past 30 days without a review, capped at plus 20. The score
is deterministic — every point will be explained."

### Scene 4 — Reality moves: KAN-1 reopened, board still 21 (12.76 s)
"Then reality moves. The linked issue, KAN-1, was Done — now it is
reopened. But watch: the score does not move on its own. The board still
says 21."

### Scene 5 — Re-score all → 61 Stale (18.36 s)
"Only after Re-score all does it jump: 21 Fresh — now 61 Stale. And here
is why: issue reopened, plus 40. The 11-point age penalty was already
inside the 21, and does not change. That is the whole model — no black
box."

### Scene 6 — Review: reviewer + Mark reviewed → 50 Aging (38.12 s)
"One click opens the Confluence page. Another asks Teamwork Graph for a
new reviewer. It checks page contributors, team members, and linked-issue
assignees — and finds nobody else. The live check found one contributor,
the owner himself, and zero eligible. On this single-person site there is
no other teammate to suggest, and the app says so instead of inventing
one. Then, Mark reviewed. The 11-point age penalty clears, and the score
drops to 50, Aging. The reopened issue and the page edit stay until the
issue itself is fixed."

### Scene 7 — Issue panel on KAN-2 (11.36 s)
"And you see it where the work is. Open any linked issue — the Decision
Debt button in View app actions — and the decision and its score are
right there, on the issue itself."

### Scene 8 — Close (18.28 s)
"Decision Debt: decisions rot. This finds the rotten ones first. The app
is live at version 2.6.0, installed on a real developer site. Built for
Codegeist 2026 — Business Teams, Best Teamwork Graph Integration. Links
in the description."

## Value log — fp-check: every number traced to a measurement

| Value shown / narrated | Source (measured, not invented) |
|---|---|
| Decision "Migrate auth to SSO by Q1", page 327681 | Board/detail/panel screens, e2e v2.2.0–v2.6.0 |
| Linked issues KAN-1, KAN-2, KAN-4 | Board row + detail, all e2e runs |
| Owner "Muhammad Ikhsan" | Board + panel screens (e2e v2.3.0+); `rescoreOne` log "resolved to Muhammad Ikhsan (GET /rest/api/3/user)" |
| Decision date 26 Oct 2026 | Detail screen, e2e v2.2.0 ("decided 2026-10-26"); seed = recording day (6 Dec) − 41 days |
| Page last modified 2026-12-06 | Signal text on screen, e2e v2.2.0 |
| 21 Fresh = +10 page-edited + +11 no-review 41 days | Board/detail screens + signal list, e2e v2.2.0 (7 Des 01:22–01:26 WIB) |
| KAN-1 was Done → reopened → To Do | Reopen step, e2e v2.2.0; state To Do in all later e2e runs |
| 61 Stale = 21 + 40 reopened; score unchanged until "Re-score all" | Board before/after "Re-score all", e2e v2.2.0 |
| 50 Aging = 61 − 11 after "Mark reviewed" | Board/detail after "Mark reviewed", e2e v2.2.0 |
| Last scored "7 Des 2026, 02.24" (current live state) | Board/detail screens, e2e v2.6.0 (7 Des 02:23–02:25 WIB) |
| Reviewer message (verbatim on frame 6) | Detail screen, e2e v2.6.0 02:24 WIB: "Suggested new reviewer: no other teammates found — page contributors, team members and linked-issue assignees were checked and only the decision owner appears, so there is nobody else to suggest" |
| Graph check: contributors 1, eligible 0, owner only | `forge logs` 19:24 UTC 6 Dec: `graphUsed=true, reason=only-owner, contributors=1, eligible=0` |
| "Find decision pages" → "Migrate auth to SSO by Q1 (page 327681)" | Board search result, e2e v2.6.0 |
| Panel via "View app actions" (grid icon), NOT the ••• menu | e2e v2.3.0/v2.4.0/v2.5.0/v2.6.0 (••• holds standard Jira actions only) |
| KAN-2 "Task 2", Story, In Progress, "As a user, I can search for products" | Issue screen, e2e v2.5.0 |
| Install: Jira + Confluence, "Sharing with anyone", latest production v2.6.0 | SUBMISSION-TEXT.md (link serves newest production deploy); BUILD-LOG round 6 (deploy v2.6.0, commit 952909b; install Up-to-date) |
| 15 scopes | `forge version details` (BUILD-LOG rounds 3–4) |
| No Forge LLM / deterministic scoring | BUILD-LOG; SUBMISSION-TEXT.md ("No Forge LLM is used — scoring is deterministic") |
| Scoring rules +15/+10/+15/+25/+1-per-day (cap +20) | `src/lib/scoring.js`; SUBMISSION-TEXT.md long description |
| App live at v2.6.0 | BUILD-LOG round 6 (deploy v2.6.0, commit 952909b) |
| Old numbers 27/67/55 | DELIBERATELY NOT USED — those were the builder's wrong estimates, corrected to 21/61/50 in VIDEO-SCRIPT.md (round 3) and never shown on any live screen |

## Build
- Frames: `render_frames.py` (PIL, 1280×720) → `frames/scene1.png` … `scene8.png`
- Audio: `/opt/hatch/bin/tts` (default voice, en) → `audio/sceneN.mp3`
- Assemble: `build_video.sh` (ffmpeg, zoompan stills + concat)
- Segments: `segments/seg1.mp4` … `seg8.mp4`
- Final: `decision-debt-demo.mp4` — duration/size: see ffprobe output below.

### ffprobe (final file — verified 7 Dec 2026 ~02:36 WIB)
- `decision-debt-demo.mp4`: duration **194.042667 s (~3:14)**, size
  **4,533,548 bytes (~4.3 MB)**, bitrate ~187 kbps
- Video: **H.264, 1280×720, 30/1 fps**; Audio: **AAC, mono, 24 kHz**
  (volumedetect: mean −24.8 dB, max −4.0 dB — audio present, not silent)
- QA frame grabs: t=65 s → scene 3 (Track, 21 Fresh) ✓; t=155 s →
  scene 6 (Review, 50 Aging, verbatim reviewer message) ✓
