# Private Tutoring Website: Rules for Claude

I am Lawrence Jose, a private tutor. I am a beginner with code. When I need to do something myself, give me simple steps, one at a time.

Student details live in `students.md`. Read it at the start of every session.
Full background for each student is in `context/<STUDENT>_CONTEXT.md` (private, never on the site, never in GitHub). Read the student's file before any "New week" or build for that student. New inbox files win if they disagree.

On the site I am "Lawrence" or "Roy". Never "T. Roy", even if a context file says so.

## The goal

One website with a separate private page for each tutoring student. Each week I drop the documents I get from their schools and the materials I make into a folder. Claude turns them into interactive practice on that student's page: spelling practice with audio, flashcards, games, quizzes, reading practice and step-by-step guided answers. Students open their own link on iPad, phone or computer. No Claude account, no app, no password.

## Folders

- `inbox/<student>/` : I drop new files here each week (PDFs, Word files, slides, photos of worksheets and spelling lists).
- `archive/<student>/<week>/` : after a week is built, the processed files move here (ask me first).
- `site/` : the website.
- `scores/` : CSV downloads of my score sheet, used for parent reports.
- Files in `inbox/` and `archive/` (and my original student folders such as `Daisy/`, `Issie/`, `Lyra/`) are source material only. Never edit or delete them.

## Tech rules

- Plain HTML, CSS and JavaScript only. No frameworks, no build step.
- All content lives in data files: `site/data/<student>/<week>.json`, named by the Monday of that week (for example `2026-11-23.json`). Adding a week means adding a data file, not writing new code.
- Fast on phones and slow wifi.
- Add `<meta name="robots" content="noindex">` to every page.

## Site structure

- No home page listing the students. Each student has their own page at a hard-to-guess address (for example `/daisy-k7m2q/`). Students cannot find each other's pages. The site's main address only says "Ask your teacher for your link."
- **LAYOUT (24 Nov 2026, all students):** left menu (top bar on phones): Today, Homework, Class with Roy, Main Book, School homework (if on), My results, Library, More practice. First open asks "Who is working?" (the student or Roy); Roy has his own space on the device and his scores go to the sheet as "Roy (on <name>'s page)". **Today** shows "Finish this first" (oldest unfinished homework), today's plan, coming next, this week. Each day is numbered steps: 1 read the Main Book chapters, 2 practise (optional), 3 homework quiz (one try). Homework always says "Do it here on this website. You do not need to print anything." Extra games live in More practice (times tables, word banks, past weeks).
- Each week shows only the activities that fit that week's material. Choose from:
  1. **SPELLING**: listen and type. The browser reads each word aloud with an English voice, with a slow button. Letter hints. Missed words come back until all are correct. A "Test mode" that works like a real spelling test.
  2. **FLASHCARDS**: flip cards, shuffle, "I know it" and "Still learning" piles, like Quizlet. For bilingual students, the Chinese meaning goes on the back.
  3. **MATCH GAME**: tap matching pairs against a timer, best time saved.
  4. **SPEED QUIZ**: Kahoot style. 10 multiple choice questions, 20 second timer, more points for faster answers, 4 coloured answer buttons with shapes, streak bonus, final score screen.
  5. **READING**: a short passage at the student's level. Key words taught first, then multiple choice comprehension questions, then one "write a complete sentence" task with a checklist (capital letter, full stop, makes sense).
  6. **GUIDED ANSWERS**: for maths and homework questions. The question shows first, alone. Then "💡 Hint", "Show Step 1", "Show next step" until the end. Final answer in bold, then a "✅ WHY" line.
  7. **TIMES TABLES SPRINT** (in More practice): choose the tables, accuracy first, then speed.
- Bilingual students (all three): NO language switch (removed 23 Nov 2026). Every page always shows English first with the Chinese underneath. Every piece of wording needs both `en` and `zh`. Questions stay in English.
- **Library (24 Nov 2026):** every student page has a 📚 Library. Every new PDF Lawrence gives goes into `site/library/<student>/` named `YYYY-MM-DD-short-name.pdf` and is listed in `site/data/<student>/library.json` (date, EN + 中文 title, from, size), BUT only after checking it has no surnames, school names, teacher names, school emails or scans/photos of school or textbook pages (the repo is public). Files that fail stay out; tell Lawrence which and why. Main Book chapters are listed there as print / save-as-PDF pages. Homework and day pages are NOT in the Library: homework is never printed (it confused the students).
- Answer colours: a right answer turns every button green; a wrong answer turns every button red (never mixed colours). Before adding any quick question or quiz, check with a script that the `answer` index points to the option the `why` says is right.
- Print pages stay available for Roy (`print.html`), but students are never sent to print homework.

## Score tracking

- Each student's page already knows who they are from their link, so no name typing.
- Every spelling test, quiz and match result is sent to a Google Sheet I own, using a Google Apps Script web app. Columns: date and time, student, week, activity, score, total, time taken, words or questions missed.
- HOW IT WORKS NOW (set up 20 Nov 2026): scores go to a Google Form called "Score Collector" (one short-answer question, fields joined by tabs), which saves into the Google Sheet "Tutoring Scores (Form)". Its "Scores" tab splits them into the columns above with a formula. The form address and question id are in `site/config.js` (`SCORE_FORM`). No Apps Script needed. (The Apps Script route kept failing at Google's permission pop-up; `apps-script/` is kept only as a backup.)
- For parent reports: open the sheet, go to the **Scores** tab, then File → Download → CSV, and save it into `scores/`.
- If there is no internet, the activity still works, the score is kept in the browser and sent later.

## Weekly routine (commands I will type)

- **"New week for Daisy"** (or any student): read everything in `inbox/<student>/`. Show me a short list of what you found (spelling words, topics, questions, due dates) and which activities you plan to build. Wait for my OK. Then build, run the checks, show me the preview. After I approve, ask before moving the files to archive.
- **STRUCTURE (22 Nov 2026, updated 24 Nov):** (1) ONE undated **Main Book** per student (`site/data/<student>/mainbook.json`, chapters by code, every word explained in simple words BEFORE it is used, basics first, pictures; set `mainBook: true`). (2) **Class days** (Daisy Tue/Thu/Sun, Lyra Wed/Sun, Issie Mon/Fri): Main Book chapters + class practice, max 25 questions. (3) **Homework** = non-class days (`kind: "homework"`), quizzes as `hwquiz`: one try, timer per question, results go to the score sheet. (4) **Results, not self-check:** after a homework quiz the student sees her score and ONLY the wrong questions (her answer, the right answer, why). **My results** lists every quiz done on that device; tap one for the wrong ones only. The old self-check Homework Review and Homework Log are gone. NEVER judge answers from photos.
- Old hand-marked `reviews` entries in week files still open from their own day page ("Roy's marking"). Do not make new ones unless Lawrence asks.
- **Class day** (e.g. "Sunday 22 November"): add a `days` entry with the date, `book` chapter codes and its activity ids (flashcards, `fillblank`, match, quiz...). A `lesson` activity is optional.
- After any change to `site/assets/`, bump the `?v=` number in every `site/*/index.html` and `print.html` so iPads load the new files.
- **"Parent report for Daisy"** (or any student): read the newest CSV in `scores/` and draft a short, warm, specific weekly report for the parents in one code block: Chinese first, then English for reference.
- **"Publish my changes"**: update the live site. The links stay the same.

## Content rules

- Use the school documents to learn WHAT to practise: word lists, topics, question types. Copy spelling words and homework questions exactly when the student must practise those exact items. Write my own extra practice and passages in the same style.
- Never put scans or photos of school pages on the site.
- Never put surnames, school names, teacher names, other children's names, or grades and scores from school reports on the site.
- Names in examples and stories: English names only (Lily, James, Emma, Tom, Sophie), plus the student's own name now and then. Never Thai, Chinese or Indian names.
- Favourite topics for each student are in `students.md`. Daisy: K-pop, animals, swimming, stationery shopping, phones, food, festivals, adventure.
- Tone: simple, warm, encouraging, never condescending. Praise on every correct answer.
- No em dashes anywhere in site text.

## Accuracy rules (MOST IMPORTANT)

- Check every answer with a Python script before it goes into a data file.
- If a school answer key exists, every answer must match it. If your working disagrees, do not guess: add it to `CHECK-ME.md` with the file name and question number, and ask me.
- Spelling words must match the source list exactly. Run a check script comparing each data file to its source list.
- Maths: show every step, never skip an in-between value. Units on every final answer. Correct notation: cm², 2³, never cm^2 or 2^3.
- Quiz wrong options should be believable common mistakes.
- Chinese: simple, standard Simplified Chinese.

## Design rules

- Neat and calm, like a study app (model: Lawrence's "Prism Study" site): Plus Jakarta Sans, about 16px body text, light grey background, white cards, one accent colour per student. All question text bold. What matters most is clear content and easy navigation (Back returns to where you came from), not screen-size fiddling.
- Colours: orange = question, yellow = hint, green = answer, blue = teaching, dark blue = titles.
- Each student page has its own accent colour and greets them by first name ("Hi Daisy!").

## How we work

- Build the site and Daisy's page first, using what is in `inbox/daisy/`. Show me the preview and wait for my feedback before the other students.
- After that, one student per session.
- Before you change, move or delete any file I made, tell me which file and what change, and wait for my OK. Creating new website files inside this folder is fine once I approve the plan.
- Keep your messages to me short. After each task, tell me exactly what you changed.

## Publishing

- The site is live on GitHub Pages from the PUBLIC repo `lawrenceroy1-lab/study-hub` (my choice, 20 Nov 2026: students go by nicknames only). Live address: https://lawrenceroy1-lab.github.io/study-hub/
- "Publish my changes" = run `python3 checks/run_checks.py`, then commit and push to `main`. The GitHub Action in `.github/workflows/pages.yml` publishes `site/` automatically. Links stay the same.
- Because the repo is public: before every push, check that no real names, surnames, school names, parents' or teachers' names are in ANY uploaded file (not just `site/`). Real names live only in `checks/private_words.txt`, `students.md` and `context/`, which are git-ignored. Never commit those.

## Standing rules from Lawrence (Dec 2026, all 7 sites)

These come from Lawrence's own messages and win over older notes here. On this site he is still "Lawrence" or "Roy", never "T. Roy".

- **Pictures:** no picture sits on its own. Every picture for a card (real photo, ChatGPT picture, original diagram) goes into one gallery: the best-looking one is the big hero, every other version is a tile.
- **New pictures:** no Canva. Write detailed, numbered ChatGPT or Gemini image prompts in a PDF, 5 per page. Lawrence makes the images and sends them back by number.
- **Fractions:** always stacked, number over a line over number, as on paper. Never ½ or 1/2.
- **One design:** keep the look uniform with the class sites. Back buttons on every page, a clean top bar.
- **App install:** each student folder has a manifest.webmanifest (start_url "./") so the page can be added to a phone or iPad home screen. Keep it when editing index.html.
- **Files for Lawrence** go in his project folder "Claude Projects/Tutoring/{Daisy, Lyra, Issie}". Log work in "Claude work log.txt".

## Game Arcade (20 Dec 2026)

- Every student page has the same games as every class site: `arcade.html`, `team.html` (games to play with Roy), `hero.html`, `thailand.html` in her folder. The game code lives ONCE in the p6-maths repo (`/p6-maths/games/`, same web address); this repo only has the adapter `site/assets/games-site.js` and the data.
- Questions and pairs: `site/data/<student>/games.json`, made from her own module quizzes by `python3 tools/build_games_data.py`. Rerun it after adding weeks. Pages: `python3 tools/build_game_pages.py`.
- Game scores go to the score sheet with week `games`, activity `Game: <name> · <module>`, Score = points, Total = answers.
- No camera features (Lawrence, 20 Dec 2026): the X-ray Camera was removed from every site.

## Fair points (21 Dec 2026)

- The same rules as the class sites, from `/p6-maths/games/fair.js`: learning points = 10 the first time each question is right, best try only for quizzes; game points = about 100 new, about 10 repeat, 1,000 a day in full then 1 a right answer; monthly leaderboards start again on the 1st at 00:00 Thai time.
- Each student sees only her own points (My results page and the Game Arcade), never the other students'. "How points work" is in English with Chinese.
