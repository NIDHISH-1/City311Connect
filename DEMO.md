# 60-Second Demo Script

## Walkthrough

1. **The analyst's question (0:00–0:10)**
   "For the morning 311 review, which agency desk has the biggest unresolved share right now, and how much of the difference across boroughs comes from which agency handles the request?"
   Point to the status area and Totals: **8,000 requests loaded**, **Status as of Dec 4, 2026**, data-quality notes (`257` blank closed dates, `11` negative close times, `4` unspecified boroughs, `39` status/date mismatches — `296` unresolved total), and closed-request turnaround: median **3.7 h** (`p90 308.0 h`, `n = 7,732`).

2. **Review first top rows (0:10–0:25)**
   In **Review first** (default **Group by: Agency**, **Sort by: Share unresolved**, minimum `20` requests, `3` small groups not ranked):
   - **TLC** is at the top with **76.9%** unresolved (`50` of `65` requests, oldest `121.7 d`, median `105.0 d`).
   - **DPR** is next at **33.8%** unresolved (`94` of `278` requests, oldest `122.0 d`, median `113.7 d`).
   - By contrast, **NYPD** handles `4,550` requests with **0.0%** unresolved, and **HPD** has **3.3%** (`31` of `935`).
   Switch **Group by** to **Agency + problem** (`51` ranked groups, `69` small groups) to see which specific problem types drive those agency backlogs.

3. **Click-through to the requests (0:25–0:35)**
   In **Compare boroughs**, click **STATEN ISLAND** (`5.9%` unresolved — `16` of `271`, median close **21.8 h**, `p90 180.8 h`, `closed n = 258`).
   The **Borough** dropdown updates to `STATEN ISLAND` (`271` matching requests) without clearing other filters, updating **Review first**, the charts, and the **Request log** table to Staten Island's rows. Select **All boroughs** (or click **Clear filters**) to return.

4. **Borough comparison with "Compare within" (0:35–0:48)**
   Point to the note under **Compare boroughs**: across ranked boroughs, **NYPD handles 37–64% of requests** (`36.9%` in Staten Island vs. `63.8%` in Bronx) and closes much faster than other agencies (`3.4–4.4 h` overall medians in Brooklyn, Queens, Bronx, Manhattan vs. `21.8 h` in Staten Island).
   Select **NYPD** in **Compare within**: the `NYPD share` column hides and every borough shows NYPD-only counts (`BROOKLYN 1,418`, `QUEENS 1,279`, `BRONX 1,054`, `MANHATTAN 698`, `STATEN ISLAND 100`, plus `UNSPECIFIED 1` marked `small sample`).

5. **Limits and next steps (0:48–1:00)**
   Show **What this can and can't tell you**: this file covers **4 days** (`Aug 4, 12, 21, 30`), **2,000 requests each**, only from `Aug 4 (12:00 AM–8:40 AM)`, `Aug 12 (12:00 AM–8:51 AM)`, `Aug 21 (12:00 AM–8:38 AM)`, and `Aug 30 (12:00 AM–4:33 AM)`. Next steps listed: longer date range, full-day volume, population or workload normalisation, live data from the NYC Open Data API, and comparing problem mix within a borough.

---

## Likely Judge Questions

1. **Why not just rank agencies by raw unresolved count?**
   Raw counts favor high-volume desks even when nearly everything closes quickly, and tiny groups (`< 20` requests; `3` agency groups here) produce noisy percentages. Default ranking uses **% unresolved** with a `>= 20` minimum rule (surfacing TLC `76.9%` and DPR `33.8%`); age is not used for primary ranking by default (only as a tie-breaker, or if you switch **Sort by** to **Oldest unresolved age**).

2. **Why median and p90 instead of mean close time?**
   311 close times are heavily right-skewed: half of closed requests finish within **3.7 h**, while the 90th percentile is **308.0 h** (`~12.8` days). A few long-running requests pull the mean up, whereas median + p90 report both typical speed and tail delays.

3. **What does "unresolved" mean, and why use an as-of date instead of today?**
   A row is unresolved if `Status` (trimmed, lowercased) is not `"closed"` or its `Closed Date` is blank/unparseable (`296` rows). Measuring age against the file's latest timestamp (**Dec 4, 2026**) instead of today's clock keeps historical extracts reproducible and prevents stale files from falsely aging over time.

4. **How do you handle another extract (for example, direct NYC Open Data API CSV)?**
   `csv.js` matches headers case-insensitively with NYC API aliases (`unique_key`, `created_date`, `closed_date`, `complaint_type`), `counts.js` parses both US and ISO (`YYYY-MM-DDTHH:MM:SS.sss`) timestamps without timezone offsets, and `board.js` reports missing columns or bad row counts in the status line while keeping previously loaded data visible.

5. **What is not covered by this dataset or dashboard?**
   The sample only captures the first `2,000` early-morning requests on `4` days in August 2026 (`12:00 AM–8:51 AM`), has no population or staff-capacity denominator, and **Compare within** only adjusts for **agency** (not problem mix within an agency, though you can combine it with the **Problem** dropdown). Close-time stats exclude `257` blank closed dates and `11` rows with `Closed Date < Created Date`.
