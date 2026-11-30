# Hidden Content Tracker (`index.html`)

This file lists all **extra content** that is currently **hidden** (via `.extra-content-hidden` in `index.html` and `index.css`) so it does not appear on the live page, while remaining easy to **recover** or **permanently remove** later.

> **Reminder:** Every time we start work on this project, check this list to decide whether to recover or permanently remove these items.

---

## Hidden Content List

1. **Top Navigation Extras** (`index.html` & subpages)
   - `How It Works` nav link (`href="#how-it-works"`)
   - `Skin Concerns Facts` nav link (`href="#facts"`)
   - `Track Case` button (`#track-status-btn`)

2. **Hero Right-Side Card** (`index.html` — `.hero-glass-card`)
   - `Licensed Human Review` / `Real clinical judgment, not just software` / `ACTIVE`
   - Stats: `1–3 Days` (*Typical Review Turnaround*), `3 Steps` (*Take Photos, Submit, Review*), `~99%` (*5-Yr Survival Found Early*), `100%` (*Licensed Human Clinicians*)
   - `Private & Encrypted` badge

3. **4 Value Pillars Strip** (`index.html` — `.value-pillars-strip`)
   - `Guided Visual Capture`
   - `Rapid Engagement Loop`
   - `Accessible Anywhere`
   - `Built for Teams & Partners`

4. **Interactive 5-Point Visual Guide** (`index.html` — `#abcde-tool`)
   - `What Should I Notice & Track?` / `The 5-Point Visual Pattern Guide` (A–E: Asymmetry, Border, Color, Diameter, Evolving)

5. **Visual Timeline Workspace Card** (`index.html` — `.clinical-judgment-img-col`)
   - `Visual Timeline Workspace` / `SYNCED` / `Photo Quality Check` (`98% Score`) / `5-Point Visual Log` / `Engagement Status` (`#ST-9482`)

6. **3 Cards under "Cost Shouldn't Stop You from Knowing"** (`index.html` — `.affordability-grid`)
   - `Transparent, Straightforward Access`
   - `Community & Group Programs`
   - `Clear Next-Step Guidance`

7. **Partner & Specialist Network Section** (`index.html` — `.specialists-section`)
   - `Connected Engagement Ecosystem` / `Partner & Specialist Review Network` / `Interested in Partnering with Skin Triage?`

8. **Footer Extras** (`index.html` — `.site-footer`)
   - Extra links: `5-Point Visual Guide`, `Platform Features`, `Simple Access`, `Member Portal Login`, `Data Encryption`

---

## How to Recover or Remove
- **To recover an item:** Remove `extra-content-hidden` from that element's `class` attribute in `index.html`.
- **To permanently remove:** Delete the element with `extra-content-hidden` from `index.html` and remove its entry from this file.
