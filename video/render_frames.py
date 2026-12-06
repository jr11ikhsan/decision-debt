#!/usr/bin/env python3
"""Render Decision Debt demo frames (1280x720) from REAL measured live data.

Every value on these frames is verbatim from the live app on
https://ichanjr4.atlassian.net (e2e runs 7 Des 2026) — see NARRATION.md
for the value log. Nothing is invented. Frames are RENDERED reproductions
of the app's real screens (live screen capture is blocked in this VM),
not screenshots. The arc 21 -> 61 -> 50 was measured on the live board
(e2e v2.2.0, 7 Des 01:22-01:26 WIB); the board's current state is 50 Aging
(Last scored 7 Des 2026, 02.24, e2e v2.6.0).
"""
import os
from PIL import Image, ImageDraw, ImageFont

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "frames")
os.makedirs(OUT, exist_ok=True)

FD = "/usr/share/fonts/truetype/dejavu/"
F_NAV = ImageFont.truetype(FD + "DejaVuSans-Bold.ttf", 20)
F_NAV_S = ImageFont.truetype(FD + "DejaVuSans.ttf", 16)
F_APP = ImageFont.truetype(FD + "DejaVuSans-Bold.ttf", 30)
F_APP_S = ImageFont.truetype(FD + "DejaVuSans.ttf", 17)
F_HDR = ImageFont.truetype(FD + "DejaVuSans-Bold.ttf", 15)
F_BODY = ImageFont.truetype(FD + "DejaVuSans.ttf", 21)
F_BODY_B = ImageFont.truetype(FD + "DejaVuSans-Bold.ttf", 21)
F_BODY_S = ImageFont.truetype(FD + "DejaVuSans.ttf", 18)
F_BODY_SB = ImageFont.truetype(FD + "DejaVuSans-Bold.ttf", 18)
F_MONO = ImageFont.truetype(FD + "DejaVuSansMono.ttf", 16)
F_MONO_S = ImageFont.truetype(FD + "DejaVuSansMono.ttf", 14)
F_BIG = ImageFont.truetype(FD + "DejaVuSans-Bold.ttf", 64)
F_SCORE = ImageFont.truetype(FD + "DejaVuSans-Bold.ttf", 34)
F_TITLE = ImageFont.truetype(FD + "DejaVuSans-Bold.ttf", 40)
F_SUB = ImageFont.truetype(FD + "DejaVuSans.ttf", 22)

W, H = 1280, 720
NAVY = (7, 71, 166)
NAVY_D = (5, 56, 131)
INK = (23, 43, 77)
MUTED = (94, 108, 132)
FAINT = (122, 134, 154)
BG = (244, 245, 247)
CARD = (255, 255, 255)
BORDER = (223, 225, 230)
BLUE = (0, 82, 204)
BLUE_D = (0, 62, 163)
GREEN_BG = (227, 252, 239)
GREEN_TX = (0, 103, 56)
AMBER_BG = (255, 250, 230)
AMBER_TX = (151, 104, 0)
RED_BG = (255, 235, 230)
RED_TX = (191, 38, 0)
GREEN = (0, 135, 90)

BAND = {
    "Fresh": (GREEN_BG, GREEN_TX),
    "Aging": (AMBER_BG, AMBER_TX),
    "Stale": (RED_BG, RED_TX),
}


def wrap(d, text, font, max_w):
    words = text.split()
    lines, cur = [], ""
    for w_ in words:
        t = (cur + " " + w_).strip()
        if d.textlength(t, font=font) <= max_w:
            cur = t
        else:
            if cur:
                lines.append(cur)
            cur = w_
    if cur:
        lines.append(cur)
    return lines


def chrome(d, img, scene_no, scene_label, app_title="Decision Debt"):
    # Atlassian-style top bar
    d.rectangle([0, 0, W, 54], fill=NAVY)
    d.text((24, 14), "Jira", font=F_NAV, fill=(255, 255, 255))
    d.text((90, 17), "Decision Debt  ·  KAN", font=F_NAV_S, fill=(191, 214, 245))
    d.text((W - 24, 15), "MI   Muhammad Ikhsan", font=F_NAV_S,
           fill=(255, 255, 255), anchor="ra")
    # app header
    d.rectangle([0, 54, W, 118], fill=CARD)
    d.text((48, 66), app_title, font=F_APP, fill=INK)
    d.text((W - 48, 74), f"{scene_no} / 8", font=F_APP_S, fill=MUTED, anchor="ra")
    d.text((48, 100), scene_label, font=F_MONO_S, fill=MUTED)
    d.line([(48, 118), (W - 48, 118)], fill=BORDER, width=1)
    # footer
    d.line([(48, 676), (W - 48, 676)], fill=BORDER, width=1)
    d.text((48, 688), "ichanjr4.atlassian.net  ·  Decision Debt (Forge)  ·  v2.6.0",
           font=F_MONO_S, fill=FAINT)
    d.text((W - 48, 688), "Codegeist 2026", font=F_MONO_S, fill=FAINT, anchor="ra")


def base(scene_no, scene_label, app_title="Decision Debt"):
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    chrome(d, img, scene_no, scene_label, app_title)
    return img, d


def lozenge(d, x, y, text, kind):
    bg, fg = BAND[kind]
    w_ = int(d.textlength(text, font=F_BODY_SB)) + 26
    h_ = 30
    d.rounded_rectangle([x, y, x + w_, y + h_], radius=15, fill=bg)
    d.text((x + 13, y + 5), text, font=F_BODY_SB, fill=fg)
    return w_


def button(d, x, y, w_, h_, text, primary=True, font=F_BODY_SB):
    if primary:
        d.rounded_rectangle([x, y, x + w_, y + h_], radius=6, fill=BLUE)
        d.text((x + w_ // 2, y + h_ // 2 - 10), text, font=font,
               fill=(255, 255, 255), anchor="mm")
    else:
        d.rounded_rectangle([x, y, x + w_, y + h_], radius=6,
                            outline=BORDER, width=2, fill=CARD)
        d.text((x + w_ // 2, y + h_ // 2 - 10), text, font=font,
               fill=INK, anchor="mm")


def card(d, x, y, w_, h_):
    d.rounded_rectangle([x, y, x + w_, y + h_], radius=8, fill=CARD,
                        outline=BORDER, width=1)


def signal(d, x, y, points, text, max_w=1000, cleared=False):
    d.text((x, y), points, font=F_BODY_B, fill=GREEN if not cleared else MUTED)
    lines = wrap(d, text, F_BODY, max_w - 60)
    yy = y
    for ln in lines:
        d.text((x + 58, yy), ln, font=F_BODY, fill=MUTED if cleared else INK)
        yy += 28
    return yy + 6


def save(img, name):
    img.save(os.path.join(OUT, name))
    print("wrote", name)

# ---------------------------------------------------------------- scenes

def scene1_board_50():
    img, d = base(1, "BOARD  ·  live state, 7 Dec 2026 02.24 WIB")
    button(d, 48, 138, 200, 40, "Track a decision")
    button(d, 260, 138, 215, 40, "Find decision pages", primary=False)
    button(d, 487, 138, 150, 40, "Re-score all", primary=False)
    d.text((W - 48, 146), "1 decision tracked", font=F_BODY_S, fill=MUTED, anchor="ra")
    # table
    x0, x1 = 48, W - 48
    y = 196
    d.rounded_rectangle([x0, y, x1, y + 196], radius=8, fill=CARD, outline=BORDER, width=1)
    cols = [("Decision", 48), ("Page", 470), ("Linked issues", 580),
            ("Score", 800), ("Band", 890), ("Owner", 990), ("Last scored", 1105)]
    # header row
    for name, cx in cols:
        d.text((cx + 16 if cx == 48 else cx, y + 14), name, font=F_HDR, fill=MUTED)
    d.line([(x0, y + 48), (x1, y + 48)], fill=BORDER, width=1)
    # data row
    ry = y + 62
    d.text((64, ry), "Migrate auth to SSO by Q1", font=F_BODY_B, fill=INK)
    d.text((64, ry + 30), "Decided 26 Oct 2026", font=F_BODY_S, fill=MUTED)
    d.text((470, ry), "327681", font=F_BODY, fill=INK)
    d.text((470, ry + 30), "Confluence · SD", font=F_BODY_S, fill=MUTED)
    d.text((580, ry), "KAN-1, KAN-2, KAN-4", font=F_BODY_S, fill=INK)
    d.text((800, ry), "50", font=F_SCORE, fill=INK)
    lozenge(d, 890, ry + 2, "Aging", "Aging")
    d.text((990, ry), "Muhammad", font=F_BODY_S, fill=INK)
    d.text((990, ry + 30), "Ikhsan", font=F_BODY_S, fill=INK)
    d.text((1105, ry), "7 Des 2026,", font=F_BODY_S, fill=INK)
    d.text((1105, ry + 26), "02.24", font=F_BODY_S, fill=INK)
    # caption
    y2 = 430
    d.text((48, y2), "Every team has a decision like this one.", font=F_TITLE, fill=INK)
    d.text((48, y2 + 52), "Written in Confluence in October. Nobody has looked at it since.",
           font=F_SUB, fill=MUTED)
    d.text((48, y2 + 86), "But the world moved on — and this app knows it.",
           font=F_SUB, fill=MUTED)
    save(img, "scene1.png")


def scene2_install():
    img, d = base(2, "INSTALL  ·  installation link, Jira + Confluence", "Install app")
    card(d, 240, 140, 800, 300)
    d.text((280, 164), "Decision Debt", font=F_APP, fill=INK)
    d.text((280, 204), "By Muhammad Ikhsan  ·  Forge app", font=F_BODY_S, fill=MUTED)
    d.line([(280, 244), (1000, 244)], fill=BORDER, width=1)
    d.text((280, 262), "Installs into:", font=F_BODY_B, fill=INK)
    d.text((280, 296), "✓  Jira — global page + issue panel", font=F_BODY, fill=INK)
    d.text((280, 326), "✓  Confluence — decision pages", font=F_BODY, fill=INK)
    d.text((280, 356), "✓  Teamwork Graph — reviewer suggestions", font=F_BODY, fill=INK)
    button(d, 280, 392, 140, 40, "Install")
    d.text((440, 402), "Sharing with anyone · latest production (v2.6.0)",
           font=F_BODY_S, fill=MUTED)
    d.text((48, 470), "Installation link:", font=F_BODY_SB, fill=INK)
    d.text((48, 498), "developer.atlassian.com/console/install/cec45a53-32da-4291-a9ea-2e98e85a051f",
           font=F_MONO, fill=MUTED)
    d.text((48, 522), "?signature=…   (full link in the video description)",
           font=F_MONO, fill=MUTED)
    d.text((48, 566), "Then: Jira → Apps → Decision Debt — and there is your board.",
           font=F_SUB, fill=INK)
    save(img, "scene2.png")


def scene3_track_21():
    img, d = base(3, "TRACK A DECISION  ·  measured: 21 Fresh (e2e 7 Dec 01:22 WIB)")
    # left: filled form
    card(d, 48, 138, 640, 500)
    d.text((76, 156), "Track a decision", font=F_BODY_B, fill=INK)
    d.line([(76, 190), (660, 190)], fill=BORDER, width=1)
    y = 206
    for label, value in [
        ("Confluence page", "Migrate auth to SSO by Q1  (page 327681)"),
        ("Linked Jira issues", "KAN-1,  KAN-2,  KAN-4"),
        ("Decision owner", "Muhammad Ikhsan"),
        ("Decision date", "26 Oct 2026  —  41 days before 6 Dec 2026"),
    ]:
        d.text((76, y), label, font=F_HDR, fill=MUTED)
        for ln in wrap(d, value, F_BODY, 560):
            d.text((76, y + 22), ln, font=F_BODY, fill=INK)
            y += 28
        y += 34
    button(d, 76, 560, 150, 40, "Save decision")
    # right: result card
    card(d, 716, 138, 516, 500)
    d.text((744, 156), "Score", font=F_HDR, fill=MUTED)
    d.text((744, 182), "21", font=F_BIG, fill=INK)
    lozenge(d, 850, 200, "Fresh", "Fresh")
    d.line([(744, 268), (1204, 268)], fill=BORDER, width=1)
    d.text((744, 284), "Why 21 — every point explained:", font=F_BODY_SB, fill=INK)
    yy = signal(d, 744, 318, "+10", "Decision page edited after the decision (last modified 2026-12-06)", 460)
    yy = signal(d, 744, yy + 10, "+11", "No review for 41 days — 11 days past the 30-day grace period", 460)
    d.text((744, 560), "Deterministic scoring — no black box.",
           font=F_BODY_S, fill=MUTED)
    save(img, "scene3.png")


def scene4_reopen():
    img, d = base(4, "REALITY MOVES  ·  KAN-1 reopened — board still 21", "KAN-1 · Task 1")
    # left: issue
    card(d, 48, 138, 600, 330)
    d.text((76, 156), "KAN-1  ·  Task 1", font=F_BODY_B, fill=INK)
    d.text((76, 188), "Type: Task", font=F_BODY_S, fill=MUTED)
    d.text((76, 214), "Status:", font=F_BODY_B, fill=INK)
    d.rounded_rectangle([175, 208, 258, 240], radius=14, fill=(223, 225, 230))
    d.text((216, 214), "To Do", font=F_BODY_SB, fill=INK, anchor="mm")
    d.text((76, 258), "Status history:  Done  →  To Do  (reopened)",
           font=F_BODY, fill=INK)
    d.text((76, 296), "Linked decision: Migrate auth to SSO by Q1",
           font=F_BODY, fill=INK)
    d.text((76, 330), "The plan's foundation has moved —", font=F_BODY, fill=MUTED)
    d.text((76, 358), "but nobody re-read the decision page.", font=F_BODY, fill=MUTED)
    # right: mini board strip, still 21
    card(d, 676, 138, 556, 330)
    d.text((704, 156), "Decision Debt board — right after the reopen",
           font=F_BODY_SB, fill=INK)
    d.line([(704, 190), (1204, 190)], fill=BORDER, width=1)
    d.text((704, 210), "Migrate auth to SSO by Q1", font=F_BODY_B, fill=INK)
    d.text((704, 246), "Score", font=F_HDR, fill=MUTED)
    d.text((704, 268), "21", font=F_SCORE, fill=INK)
    lozenge(d, 780, 274, "Fresh", "Fresh")
    d.text((704, 330), "The score does NOT move on its own.", font=F_BODY_B, fill=INK)
    d.text((704, 362), "Re-score has not run yet.", font=F_BODY, fill=MUTED)
    d.text((48, 500), "Reality moved. The score waits for a re-score.",
           font=F_TITLE, fill=INK)
    save(img, "scene4.png")


def scene5_rescore_61():
    img, d = base(5, "RE-SCORE ALL  ·  measured: 21 → 61 Stale (e2e 7 Dec 01:22 WIB)")
    card(d, 48, 138, 1184, 382)
    d.text((76, 156), "Migrate auth to SSO by Q1", font=F_BODY_B, fill=INK)
    d.text((76, 186), "Page 327681  ·  KAN-1, KAN-2, KAN-4  ·  Muhammad Ikhsan",
           font=F_BODY_S, fill=MUTED)
    button(d, 76, 224, 130, 40, "Re-score all")
    d.text((230, 234), "← clicked — score recomputed from live data",
           font=F_BODY_S, fill=MUTED)
    d.text((76, 288), "21", font=F_SCORE, fill=FAINT)
    d.text((140, 296), "→", font=F_SCORE, fill=MUTED)
    d.text((180, 288), "61", font=F_BIG, fill=INK)
    lozenge(d, 300, 306, "Stale", "Stale")
    d.line([(76, 380), (1204, 380)], fill=BORDER, width=1)
    yy = signal(d, 76, 396, "+40", "KAN-1 was reopened after being Done", 1080)
    yy = signal(d, 76, yy + 4, "+10", "Decision page edited after the decision (last modified 2026-12-06)", 1080)
    yy = signal(d, 76, yy + 4, "+11", "No review for 41 days (already inside the 21 — it does not change)", 1080)
    d.text((48, 540), "21 Fresh — now 61 Stale. The 11-point age penalty", font=F_TITLE, fill=INK)
    d.text((48, 592), "was already inside the 21, and does not change.", font=F_TITLE, fill=INK)
    d.text((48, 640), "That is the whole model — no black box.", font=F_SUB, fill=MUTED)
    save(img, "scene5.png")

def scene6_review_50():
    img, d = base(6, "REVIEW  ·  measured: 61 → 50 Aging (e2e 7 Dec 01:22 WIB)")
    # left: reviewer message (verbatim from the live screen, e2e v2.6.0)
    card(d, 48, 138, 640, 500)
    d.text((76, 156), "Suggested new reviewer", font=F_BODY_B, fill=INK)
    d.text((76, 188), "Teamwork Graph  ·  checked at 02:24 WIB, 7 Dec 2026",
           font=F_BODY_S, fill=MUTED)
    d.line([(76, 218), (660, 218)], fill=BORDER, width=1)
    msg = ("no other teammates found — page contributors, team members and "
           "linked-issue assignees were checked and only the decision owner "
           "appears, so there is nobody else to suggest")
    yy = 238
    for ln in wrap(d, msg, F_BODY, 560):
        d.text((76, yy), ln, font=F_BODY, fill=INK)
        yy += 30
    yy += 12
    d.text((76, yy), "Graph: contributors 1 · eligible 0 · owner only",
           font=F_MONO_S, fill=MUTED)
    yy += 30
    d.text((76, yy), "The app says so instead of inventing one.",
           font=F_BODY_B, fill=INK)
    button(d, 76, 560, 175, 40, "Mark reviewed")
    # right: score after review
    card(d, 716, 138, 516, 500)
    d.text((744, 156), "Score after review", font=F_HDR, fill=MUTED)
    d.text((744, 182), "50", font=F_BIG, fill=INK)
    lozenge(d, 850, 200, "Aging", "Aging")
    d.line([(744, 268), (1204, 268)], fill=BORDER, width=1)
    d.text((744, 284), "What stays:", font=F_BODY_SB, fill=INK)
    yy = signal(d, 744, 318, "+40", "KAN-1 was reopened after being Done", 460)
    yy = signal(d, 744, yy + 10, "+10", "Decision page edited after the decision", 460)
    d.text((744, 500), "✓  Age penalty (+11) cleared by Mark reviewed.",
           font=F_BODY_SB, fill=GREEN)
    d.text((744, 534), "61 − 11  =  50", font=F_BODY_B, fill=INK)
    save(img, "scene6.png")


def scene7_panel():
    img, d = base(7, "ISSUE PANEL  ·  KAN-2, via “View app actions”", "KAN-2 · Task 2")
    # left: issue
    card(d, 48, 138, 600, 500)
    d.text((76, 156), "KAN-2  ·  Task 2", font=F_BODY_B, fill=INK)
    d.text((76, 188), "Type: Story   ·   Status: In Progress", font=F_BODY_S, fill=MUTED)
    d.text((76, 220), "“As a user, I can search for products”",
           font=F_BODY, fill=INK)
    d.line([(76, 258), (620, 258)], fill=BORDER, width=1)
    d.text((76, 276), "View app actions  (grid icon beside the title)  →",
           font=F_BODY_SB, fill=INK)
    button(d, 76, 310, 150, 40, "Decision Debt")
    d.text((76, 372), "The panel opens inline on the issue —", font=F_BODY, fill=MUTED)
    d.text((76, 402), "not in the ••• menu (standard Jira actions only).",
           font=F_BODY, fill=MUTED)
    d.text((76, 440), "A site admin can also choose", font=F_BODY, fill=MUTED)
    d.text((76, 470), "“Show for all work items”.", font=F_BODY, fill=MUTED)
    # right: panel content
    card(d, 676, 138, 556, 500)
    d.text((704, 156), "Decision Debt for this issue", font=F_BODY_B, fill=INK)
    d.line([(704, 190), (1204, 190)], fill=BORDER, width=1)
    d.text((704, 208), "Migrate auth to SSO by Q1", font=F_BODY_B, fill=INK)
    d.text((704, 242), "Page 327681 · 3 linked issues", font=F_BODY_S, fill=MUTED)
    d.text((704, 280), "Score", font=F_HDR, fill=MUTED)
    d.text((704, 302), "50", font=F_SCORE, fill=INK)
    lozenge(d, 780, 308, "Aging", "Aging")
    d.text((704, 360), "Owner: Muhammad Ikhsan", font=F_BODY, fill=INK)
    d.text((704, 392), "Last scored: 7 Des 2026, 02.24", font=F_BODY, fill=INK)
    button(d, 704, 440, 125, 36, "Re-score", primary=False)
    button(d, 845, 440, 150, 36, "Open in app", primary=False)
    d.text((704, 510), "The decision and its score,", font=F_BODY_S, fill=MUTED)
    d.text((704, 536), "right where the work happens.", font=F_BODY_S, fill=MUTED)
    save(img, "scene7.png")


def scene8_endcard():
    img, d = base(8, "DECISION DEBT  ·  Codegeist 2026", "Decision Debt")
    d.text((48, 150), "Decisions rot.", font=F_TITLE, fill=INK)
    d.text((48, 202), "This finds the rotten ones first.", font=F_TITLE, fill=INK)
    d.line([(48, 268), (W - 48, 268)], fill=BORDER, width=1)
    y = 292
    for label, value in [
        ("GitHub (public)", "github.com/jr11ikhsan/decision-debt"),
        ("Install", "developer.atlassian.com/console/install/cec45a53-…"),
        ("Demo video", "youtube.com — link in the description"),
        ("Built for", "Codegeist 2026 · Business Teams"),
        ("Bonus", "Best Teamwork Graph Integration"),
    ]:
        d.text((48, y), label + ":", font=F_BODY_SB, fill=INK)
        d.text((230, y), value, font=F_BODY, fill=MUTED)
        y += 40
    d.text((48, 560), "Scores shown: 21 Fresh → 61 Stale → 50 Aging — measured on the live",
           font=F_BODY_S, fill=MUTED)
    d.text((48, 586), "board, 7 Dec 2026. Every point explained. No black box.",
           font=F_BODY_S, fill=MUTED)
    save(img, "scene8.png")


if __name__ == "__main__":
    scene1_board_50()
    scene2_install()
    scene3_track_21()
    scene4_reopen()
    scene5_rescore_61()
    scene6_review_50()
    scene7_panel()
    scene8_endcard()
    print("all 8 frames done")
