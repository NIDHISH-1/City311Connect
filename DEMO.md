# 60-Second Demo Script

## Walkthrough

1. **Open the page (0:00–0:08)**
   Serve with `python -m http.server 8000 --bind 127.0.0.1` and open `http://127.0.0.1:8000/`.
   The header reports **8,000 requests loaded**, **Latest date in this file: Dec 4, 2026. Unresolved = status not Closed, or no closed date.**, and data-quality notes (`257` blank closed dates, `11` negative close times, `4` unspecified boroughs, `39` status/date mismatches). **Totals** shows `8,000` matching requests and closed median **3.7 h** (`p90 308.0 h`, `n = 7,732`).

2. **Review first shows TLC and DPR on top (0:08–0:18)**
   In **Review first** (default **Group by: Agency**, **Sort by: Share unresolved**, minimum `20` requests, `3` small groups not ranked):
   - **TLC** is first at **76.9%** unresolved (`50` of `65` requests, oldest `121.7 d`, median `105.0 d`).
   - **DPR** is second at **33.8%** unresolved (`94` of `278` requests, oldest `122.0 d`, median `113.7 d`).
   - By contrast, **HPD** is **3.3%** (`31` of `935`) and **NYPD** is **0.0%** (`0` of `4,550`).

3. **Click DPR to show the 94 requests, oldest first (0:18–0:28)**
   Click **DPR** in **Review first**. The page scrolls to **Request log**, focuses the banner (`Showing 94 unresolved requests: DPR` with a **Clear** button), and sorts the log by **Age (days)** descending (oldest first), showing `Age (days)` on each unresolved row. **Download CSV** exports all `94` rows as `city311-dpr-2026-12-04.csv`.

4. **Copy the handoff sentence (0:28–0:35)**
   Under the focus banner, click **Copy** (shows `Copied` for 2 seconds) to copy the handoff sentence:
   > `DPR: 94 of 278 requests (33.8%) unresolved as of Dec 4, 2026 (latest date in file). Based on the first requests of 4 sampled days; not adjusted for population or full-day volume. Source: NYC Open Data 311.`
   Click **Clear** on the banner when ready to return to the full log.

5. **Compare boroughs with "Compare within" (0:35–0:45)**
   In **Compare boroughs**, note that across ranked boroughs **NYPD handles 37–64% of requests** (`36.9%` in Staten Island vs. `63.8%` in Bronx) and closes much faster than other agencies (`3.4–4.4 h` medians in Brooklyn, Queens, Bronx, Manhattan vs. `21.8 h` in Staten Island).
   Select **NYPD** in **Compare within**: the `NYPD share` column hides and every borough shows NYPD-only counts (`BROOKLYN 1,418`, `QUEENS 1,279`, `BRONX 1,054`, `MANHATTAN 698`, `STATEN ISLAND 100`, `UNSPECIFIED 1` tagged `small sample`).

6. **The limits section (0:45–0:53)**
   Expand/point to **What this can and can't tell you**: `4` days (`Aug 4, 12, 21, 30`), `2,000` requests each, `Aug 4 (12:00 AM–8:40 AM)`, `Aug 12 (12:00 AM–8:51 AM)`, `Aug 21 (12:00 AM–8:38 AM)`, `Aug 30 (12:00 AM–4:33 AM)`, fixed caveats, and **Next steps**.

7. **Load `tests/fixtures/shifted-35d.csv` (0:53–1:00)**
   Click **Open CSV** and load `tests/fixtures/shifted-35d.csv` (generate fixtures first via `node tests/make-fixtures.mjs`). The focus resets, **Latest date in this file** updates to **Jan 8, 2027**, the `4` days shift 35 days forward (`Sep 8, 16, 25, Oct 4`, same `12:00 AM` morning windows), and unresolved count remains `296`.

---

## Likely Judge Questions

1. **Why not just rank agencies by raw unresolved count?**
   Raw counts favor high-volume desks even when nearly everything closes quickly, and tiny groups (`< 20` requests; `3` agency groups here) produce noisy percentages. Default ranking uses **% unresolved** with a `>= 20` minimum rule (surfacing TLC `76.9%` and DPR `33.8%`); age is not used for primary default ranking (only as a tie-breaker, or if you switch **Sort by** to **Oldest unresolved age**).

2. **Why median and p90 instead of mean close time?**
   311 close times are heavily right-skewed: half of closed requests finish within **3.7 h**, while the 90th percentile is **308.0 h**. A few long-running requests pull the mean up, whereas median + p90 report both typical speed and tail delays.

3. **What does "unresolved" mean, and why use the file's latest date instead of today?**
   A row is unresolved if `Status` (trimmed, lowercased) is not `"closed"` or its `Closed Date` is blank/unparseable (`296` rows). Measuring age against the file's latest timestamp (**Dec 4, 2026**) instead of today's clock keeps historical extracts reproducible and prevents stale files from falsely aging over time.

4. **How do you handle another extract (for example, direct NYC Open Data API CSV)?**
   `csv.js` matches headers case-insensitively with NYC API aliases (`unique_key`, `created_date`, `closed_date`, `complaint_type`), `counts.js` parses both US and ISO (`YYYY-MM-DDTHH:MM:SS.sss` with optional trailing `Z`) timestamps without numeric offsets, and `board.js` flags unreadable dates or reports missing columns / bad row counts in the status line while keeping previously loaded data visible.

5. **What is not covered by this dataset or dashboard?**
   The sample only captures the first `2,000` early-morning requests on `4` days in August 2026 (`12:00 AM–8:51 AM`), has no population or staff-capacity denominator, and **Compare within** only adjusts for **agency** (not problem mix within an agency, though you can combine it with the **Problem** dropdown). Close-time stats exclude `257` blank closed dates and `11` rows with `Closed Date < Created Date`.
