# 60-Second Demo Script

## Walkthrough

1. **The analyst's question (0:00–0:10)**
   "For the morning 311 review, which agency desk has the biggest unresolved backlog right now, and are borough differences real or just different problem mixes?"
   Point to the status header: **8,000 requests loaded**, **Status as of Dec 4, 2026** (`296` unresolved across the file, `257` blank closed dates, `11` negative close times, `39` status/date mismatches, `4` unspecified boroughs), and overall closed median **3.7 h** (`p90 308.0 h`, `n = 7,732`).

2. **Review first top rows (0:10–0:25)**
   In **Review first** (Agency view, minimum 20 requests, `3` small groups omitted):
   - **TLC** is at the top with **76.9%** unresolved (`50` of `65` requests, oldest `121.7 d`, median `105.0 d`).
   - **DPR** is next at **33.8%** unresolved (`94` of `278` requests, oldest `122.0 d`, median `113.7 d`).
   - By contrast, **NYPD** handles `4,550` requests with **0.0%** unresolved, and **HPD** has **3.3%** (`31` of `935`).
   Switch **Group by** to **Agency + problem** (`51` ranked groups, `69` small groups) to see which specific problem types drive those agency backlogs.

3. **Click-through to the requests (0:25–0:35)**
   In **Compare boroughs**, click **STATEN ISLAND** (`5.9%` unresolved — `16` of `271`, median close **21.8 h**, `p90 180.8 h`, `closed n = 258`).
   The **Borough** filter updates to `STATEN ISLAND` (`271` matching requests) without clearing other controls, narrowing **Review first**, the charts, and the **Request log** table to Staten Island's rows. Reset Borough back to **All boroughs**.

4. **Borough comparison with "Compare within" (0:35–0:48)**
   Point out why raw borough comparisons mislead: across ranked boroughs, **NYPD handles 37–64% of requests** (`36.9%` in Staten Island vs. `63.8%` in Bronx) and closes much faster than other agencies (`3.4–4.4 h` overall medians in Brooklyn, Queens, Bronx, Manhattan vs. `21.8 h` in Staten Island).
   Select **NYPD** in **Compare within**: the `NYPD share` column hides and every borough compares like-with-like (`BROOKLYN 1,418`, `QUEENS 1,279`, `BRONX 1,054`, `MANHATTAN 698`, `STATEN ISLAND 100`).

5. **Limits and next steps (0:48–1:00)**
   Show **What this can and can't tell you**: this file covers **4 days** (`Aug 4, 12, 21, 30`), **2,000 requests each**, only from **12:00 AM–8:40 AM** (`8:51 AM` Aug 12, `8:38 AM` Aug 21, `4:33 AM` Aug 30). Next steps: pull a longer, full-day extract from the NYC Open Data API, normalize by population/workload, and compare problem mix within each borough.

---

## Likely Judge Questions

1. **Why not just rank agencies by raw unresolved count?**
   Raw counts favor high-volume agencies even when almost everything closes quickly, and small desks with fewer than `20` requests (`3` agency groups here) produce noisy percentages. Ranking by `% unresolved` with a `>= 20` minimum surfaces desks like TLC (`76.9%`, `50/65`) and DPR (`33.8%`, `94/278`) while keeping ties broken by oldest age.

2. **Why median and p90 instead of mean close time?**
   311 close times are heavily right-skewed: half of closed requests finish within **3.7 h**, while the 90th percentile is **308.0 h** (`~12.8` days). A few multi-month requests pull the mean up and distort typical turnaround, whereas median + p90 describe both typical speed and tail delays.

3. **What does "unresolved" mean, and why use an as-of date instead of today?**
   A row is unresolved if `Status` is not `Closed` or its `Closed Date` is blank (`296` rows). Measuring age against the file's latest timestamp (**Dec 4, 2026**) instead of today's clock keeps historical extracts reproducible and prevents stale files from falsely aging over time.

4. **How do you handle another extract (for example, direct NYC Open Data API CSV)?**
   `csv.js` matches headers case-insensitively with NYC API aliases (`unique_key`, `created_date`, `closed_date`, `complaint_type`), `counts.js` parses both US and ISO-8601 timestamps, and `tests/make-fixtures.mjs` + `tests/fixtures.test.mjs` verify reordered columns, BOM/LF files, quoted newlines, and clear errors on missing columns or empty files without blanking the page.

5. **What is not covered by this dataset or dashboard?**
   The sample only captures the first `2,000` early-morning requests on `4` days in August 2026 (`12:00 AM–8:51 AM`), has no population or staff-capacity denominator, and excludes `11` rows with `Closed Date < Created Date` from close-time stats (`39` status/date mismatches remain flagged in data-quality notes).
