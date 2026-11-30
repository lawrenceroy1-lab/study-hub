# Maths Midterm handoff (Issie, Grade 6 Inter, GO MATH! Vol 2, Ch 7 to 9)

Exam dates (school overview): 8, 9 and 11 December 2026. The maths day is not given, so there is no maths countdown.

## Where it lives (no new site)
- Built into Issie's existing page as everyday day-plan activities (Lawrence, 30 Nov 2026: "integrate into everyday learning", class days same weight as homework days).
- Data: `site/data/issie/midterm-maths.json` (20 topics, 121 original questions). Built by `mm_build.py` (scratchpad); every answer is computed or asserted in Python, every wrong option has a reason (EN + 中文, same numbers).
- Activities in `site/data/issie/2026-11-30.json`: `mm-7-1` ... `mm-9-5` (type `mmtopic`), `mm-diag` (type `mmdiag`), `mm-mix` (type `mmmix`).
- App code: `site/assets/app.js`, block "MATHS MIDTERM" (mmLoad, mmState, mmAsk, mmRun, mmLesson, mmDiag, mmMix, mmCover, ACT.mmtopic/mmdiag/mmmix). Student flag `mathsMidterm: "midterm-maths"` in `site/data/issie/student.json`.
- Teacher coverage page: `#/mm/cover` on Issie's link while logged in as LAWRENCE (not in the menu). `#/mm` is a topic overview (also not in the menu).

## Day plan (3 topics a day, 4 on the weekend; class days carry the same load)
| Day | Maths |
|---|---|
| Tue 1 Dec | Diagnostic: one question from each of the 20 topics (pause/resume on the device) |
| Wed 2 | 7.1, 7.2, 7.3 |
| Thu 3 | 7.5, 7.7, 7.8 |
| Fri 4 (class) | 7.9, 8.1, 8.4 |
| Sat 5 | 8.5, 8.6, 8.7, 8.8 |
| Sun 6 | 8.9, 8.10, 9.1, 9.2 |
| Mon 7 (class) | 9.3, 9.4, 9.5 |
| Tue 8, Wed 9, Thu 10 | Mixed revision (20 questions, more from topics not mastered) |

## Source-of-truth crosswalk (20 exam topics)
| Exam topic | Lesson | Page |
|---|---|---|
| Exponents | 7.1 | 357 |
| Evaluate Expressions Involving Exponents | 7.2 | 363 |
| Write Algebraic Expressions | 7.3 | 369 |
| Evaluate Algebraic Expressions and Formulas | 7.5 | 381 |
| Combine Like Terms | 7.7 | 395 |
| Generate Equivalent Expressions | 7.8 | 401 |
| Identify Equivalent Expressions | 7.9 | 407 |
| Solutions of Equations | 8.1 | 421 |
| Solve Addition and Subtraction Equations | 8.4 | 439 |
| Model and Solve Multiplication Equations | 8.5 | 445 |
| Solve Multiplication and Division Equations | 8.6 | 451 |
| Equations with Fractions | 8.7 | 457 |
| Solutions of Inequalities | 8.8 | 465 |
| Write Inequalities | 8.9 | 471 |
| Graph Inequalities | 8.10 | 477 |
| Independent and Dependent Variables | 9.1 | 491 |
| Equations and Tables | 9.2 | 497 |
| Analyze Relationships | 9.3 | 503 |
| Graph Relations | 9.4 | 511 |
| Equations and Graphs | 9.5 | 517 |
Supporting only (not on the checklist): 7.4 (p375), 7.6 (p389), 8.2 (p427), 8.3 (p433). Chapter reviews start p413, p483, p523; no access to their questions.

## Lesson flow (every topic)
Goal → quick prerequisite check (from the previous topic) → words to know → picture → worked example one step at a time with "why" → guided question with 2 graduated hints → practice (all 6+ questions, new order each try, colours and reasons only after answering) → 3-question exit check → recommendation (3/3 move on, 2/3 practise more, 0-1 revisit the earlier topic).

## Mastery and progress
- Mastered = at least 3 of the last 4 INDEPENDENT answers correct (hinted answers are saved but do not count). Configurable in `mastery` in the JSON.
- Progress is stored on the device only (localStorage key `mm`). It does not sync across devices. Finished practice, exit checks, diagnostic and mixed revision are also sent to the score sheet (activity names start "Maths Midterm").
- Questions are labelled as original practice aligned to the school overview, not official or predicted exam questions. No exam duration, marks or pass marks are invented.

## Checks
- `python3 checks/run_checks.py` now also checks this file: exactly 7/8/5 topics, unique ids and lessons, ≥ 6 questions per topic, pictures exist, every wrong option has a reason, sums written in reasons are re-calculated, Chinese keeps the English numbers. Result 30 Nov 2026: PASS.
- No lint/type/test/build tooling exists in this repo (plain HTML/CSS/JS, no build). Browser check in the local preview: lesson flow end to end (quick check, steps, hint, practice, exit), number-line figure, no console errors.

## Known gaps / next steps
- Answers are multiple choice only (no free typing), so no fraction/algebra input parsing was needed. Typed answers could be added later with a safe parser.
- Weekend days have 4 topics; watch whether that is too much.
- Coordinate grid and number line pictures are drawn by the app; other pictures reuse Main Book drawings.
