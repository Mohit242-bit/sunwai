# Sunwai: the court list that hears the right case first

[![Tests](https://github.com/Mohit242-bit/sunwai/actions/workflows/tests.yml/badge.svg)](https://github.com/Mohit242-bit/sunwai/actions/workflows/tests.yml)
[![Live demo](https://img.shields.io/badge/live_demo-open-1f8a55)](https://sunwai-ebon.vercel.app)
[![AI](https://img.shields.io/badge/AI-on_the_court's_own_computer-6b4fc0)](#how-it-works)
[![Cloud](https://img.shields.io/badge/cloud-none-15201a)](#why-a-court-can-trust-it)
[![Licence: MIT](https://img.shields.io/badge/licence-MIT-b98a2f)](LICENSE)

**Over 3 million people are in jail right now, still waiting for a court. Some of them are forgotten, because nobody had the time to read their file. Sunwai reads it.**

Sunwai is an AI assistant for judges. Every night it reads every page of every waiting case on the court's own computer. In the morning the judge sees who cannot wait, the exact line that proves it, and which hearings would be wasted unless somebody fixes them today. **The AI reads. Code checks. The judge decides.**

*Sunwai* is the Hindi word for a court hearing. It also means being heard.

### [▶ Open the live demo](https://sunwai-ebon.vercel.app) · [Real cases](https://sunwai-ebon.vercel.app/court.html#real) · [Try to cheat it](https://sunwai-ebon.vercel.app/court.html#cheat) · [Run it yourself](#run-it)

ForgeHacks December 2026, **AI for Social Good**

![The opening page: a blindfolded Lady Justice between two pillars](pictures/opening.jpg)

**On this page:** [Results](#the-results-at-a-glance) · [The problem](#the-problem) · [Real cases](#real-cases-what-happened-and-what-could-have) · [Demo in 3 minutes](#see-it-in-3-minutes) · [For judges](#for-judges-where-to-look) · [What it does](#what-it-does) · [How it works](#how-it-works) · [The law inside](#the-law-inside) · [Trust](#why-a-court-can-trust-it) · [Tests](#tested) · [Run it](#run-it) · [What's next](#whats-next)

## The results at a glance

| | |
|---|---|
| **16 of 18** urgent cases found | The very same AI model, simply asked, found 5 |
| **0 of 16** planted traps worked | A word search fell for 9 |
| **10,789 → 5,902 days** | Waiting in 162 real cases of people in jail for over a year, on the same court days in a better order |
| **299 → 85 days** | Until a person in jail gets a useful hearing, in our one-year simulation of one court |
| **49 → 22 a day** | Hearings wasted, in the same simulation |
| **13 seconds a page** | On an ordinary laptop with no graphics card. That is about 2,200 pages in one eight-hour night |
| **0 pages sent out** | No cloud, no key, no internet. Nothing to pay per page |
| **2 countries, 2 languages, 16 legal time limits** | India and the United States, Hindi and English |

## The problem

**One line can change everything, and it sits unread.**

- **New York:** Kalief Browder was jailed at 16, accused of stealing a backpack. He spent about three years at Rikers Island and never had a trial.
- **England and Wales:** in January 2023, 770 people had been held on remand for more than two years.
- **India:** Machal Lalung was locked up for 54 years and never had a trial.

Courts mostly go by date. So the person who cannot wait stands behind the one who can.

- **More than 3 million people** worldwide are held before a verdict or on remand ([World Prison Brief](https://www.prisonstudies.org/news/more-three-million-people-are-held-pre-trial-detention-other-forms-remand-imprisonment)).
- **India has about 60 million pending cases**, 53 million of them in district courts ([National Judicial Data Grid data](https://github.com/knowmoreindia/njdg-data), December 2026).
- **In the United States, about 68% of people in local jails** have not been convicted ([Bureau of Justice Statistics, mid-2024](https://bjs.ojp.gov/library/publications/jail-inmates-2024-statistical-tables/web-report)).
- **In New York City, 1,383 of the 5,445 people held before trial had been there for more than a year** on 27 December 2026 ([NYC Open Data](https://data.cityofnewyork.us/d/7479-ugqb)). The city says the average jail stay grew from 63 days in 2017 to 102 days in 2025 ([Close Rikers Strategic Plan](https://closerikers.nyc.gov/the-strategic-plan/)).
- **56% of failed hearings could have been seen coming.** In a pilot court in Kollam, 468 of 840 failed for something the file already showed, such as a summons that never came back.

No judge can read thousands of files a night. **This is a reading problem, and AI can finally do the reading.**

## Real cases: what happened, and what could have

We took the dates of **1,564 real bail orders** from five Indian High Courts, all decided in 2026. We kept the same cases, the same court days and the same number of decisions each day. **We changed one thing only: the order.** The longer someone had already been in jail, the more each day of waiting counted.

For people who had already been in jail for over a year (the middle case of each group):

| High Court | Real orders | In jail over a year | What really happened | Same days, better order |
|---|---|---|---|---|
| Rajasthan (Jodhpur) | 126 | 9 | 67 days | **19 days** |
| Allahabad | 144 | 17 | 56 days | **38 days** |
| Patna | 743 | 77 | 38 days | **14 days** |
| Jharkhand | 308 | 36 | 20 days | **10 days** |
| Chhattisgarh | 243 | 23 | 15 days | **9 days** |

- **All five courts get faster** for the people who have been inside longest. Together their waiting falls from **10,789 days to 5,902**.
- **55,165 days in jail** were spent waiting for an answer that was *yes*, in the 1,273 orders that gave bail.
- **41,363 of those days** came after the two weeks the Supreme Court asked for.

**[See the real list, case by case](https://sunwai-ebon.vercel.app/court.html#real).** The same page counts New York's jail list again, live, when you press the button.

![Real cases: what really happened, and the same days in a better order](pictures/real_cases.jpg)

## See it in 3 minutes

Nothing to install and no sign-in. Open the **[demo](https://sunwai-ebon.vercel.app/court.html#demo)**, then:

| | Do this | What you see |
|---|---|---|
| 1 | Press **Put in the 40 cases for me** | 322 pages of case files become tomorrow's list, set beside the old list by date |
| 2 | Press **Open the full list, with the proof** | The case that comes first, and the line on page 37 that puts it there, marked on the paper |
| 3 | Under **Look at these before you approve**, put the child's case on the list | The judge has the last word. The bar below names whose hearing moves because of it |
| 4 | Open **Fix list** and press **Print them as letters** | One ready letter for each office, quoting the file and naming the page. After the judge approves the list, messages for people who should not travel tomorrow |
| 5 | Open **Try to cheat** | 14 tricks, from white words on white paper to a direct order to the AI |
| 6 | Open **Tests** | What was measured, and what the same AI does without Sunwai around it |
| 7 | Open **Real cases** | What really happened to 1,564 bail requests, and the same days in a better order |
| 8 | Press **United States** | The same program in a US court, under American time limits |

![Twelve seconds of the demo: forty case files go in, the AI reads them, and nine urgent cases come first that were not on the old list](pictures/demo.webp)


## For judges: where to look

| Judging point | Look here |
|---|---|
| **Real-world impact** | [Real cases](#real-cases-what-happened-and-what-could-have): 1,564 real orders, and New York's own list counted live |
| **Technical work and AI** | [Four AI agents with one job each](#the-four-ai-agents), a grammar written fresh for every page, and plain code with the last word. [What that adds](#what-sunwai-adds-to-the-ai) to the very same model, measured |
| **Innovation** | The AI answers with line numbers only, so it has no way to make up a fact. **[Try to cheat it](https://sunwai-ebon.vercel.app/court.html#cheat)** |
| **Completeness** | [One click](https://sunwai-ebon.vercel.app/court.html#demo) runs it for India and the US: reading, proof, planning, letters, approval and a sealed log. [Every push is tested](#checked-on-every-push) on a clean computer |
| **Presentation** | The [live site](https://sunwai-ebon.vercel.app) with its 3D opening, and the [picture of how it works](#how-it-works) |

## What it does

**For the judge, every morning:**

1. **Who cannot wait.** Someone in jail past a legal limit, a family about to lose its home, a child waiting to give evidence. Each with the line and the page that proves it.
2. **Which hearings would be wasted,** because a report or a summons is still missing.
3. **Where to look personally.** When it is not sure, it shows the line and asks.
4. **A day that fits** into the judge's real minutes, with room kept for very old cases.
5. **Who pays.** Move one case up, and it names whose hearing moves and by how many days.

**And for everyone around the judge:**

| | Today | With Sunwai |
|---|---|---|
| **The judge** | A list made by date | Those who cannot wait come first, each with the page that proves it |
| **The court clerk** | Finds out at the hearing that a report never came | A ready letter to the jail or the laboratory the night before, quoting the file and naming the page |
| **The registrar** | Has to trust what is filed | Hidden text and orders written to an AI are caught and shown. Every change is sealed in a log |
| **The person waiting** | Travels, waits, and is sent home with a new date | Is heard sooner, and is told not to travel for a hearing that cannot go on |

## How it works

![How Sunwai works](pictures/how_it_works.png)

### The way of one page

| Step | What happens | Who does it | File |
|---|---|---|---|
| 1 | The PDF is opened the way a person sees it: numbered lines, and their place on the page. A scanned picture is read with Tesseract | Plain code | `engine/pages.py` |
| 2 | What the eye sees is compared with what the computer reads. Hidden words and letters from other alphabets are taken out and shown | Plain code | `engine/pages.py` |
| 3 | The **Reader** points at the numbers of the lines that matter | Local AI | `engine/reader.py` |
| 4 | A plain word search points at lines too. It never decides anything | Plain code | `engine/words.py` |
| 5 | The **Challenger** tries to prove every one of these lines wrong | Local AI | `engine/reader.py` |
| 6 | Dates, ages and case numbers are read from the line itself | Plain code | `engine/proof.py` |
| 7 | Papers that overtake each other are settled: jailed, then released; missing, then arrived | Plain code | `engine/clocks.py` |
| 8 | The time limits of the country are applied | Plain code | `engine/clocks.py`, `rules/` |
| 9 | Tomorrow's list is planned into the judge's real minutes | Plain code | `engine/planner.py` |
| 10 | For a case that is not ready, the **Clerk Helper** picks the next step from a fixed list. Code writes the message | Local AI, then code | `engine/reader.py`, `web/more.js` |
| 11 | The judge changes, approves, or refuses. Every step goes into a sealed log | A person | `engine/server.py`, `engine/log.py` |

### The four AI agents

All four are the same small open model, **Qwen3.5 4B**, run by [llama.cpp](https://github.com/ggml-org/llama.cpp) on the court's own computer. Each has one narrow job, its own instructions, and a grammar that makes any other kind of answer impossible.

| Agent | Sees | Can only answer | What code does with the answer |
|---|---|---|---|
| **Reader** | One page, as numbered lines | Up to four times: a line number that exists on this page, one of 15 labels, and *this case* or *someone else* | Sends each line to the Challenger |
| **Challenger** | The line, the lines beside it, and one question | *yes* or *no*, *this case*, *someone else* or *other case*, *now* or *past* | Keeps the line only if all three answers fit |
| **Clerk Helper** | The line that shows what is missing | One of 7 steps, and one of 8 people or offices | Puts them into a ready letter around the original line. If the line itself names the side that did not act, the line wins over the AI. What only one side says is marked as not confirmed |
| **Translator** | One Hindi line | One line of English | Refuses it if it holds a number that is not in the original. The original stays the proof |

**The AI cannot invent a fact.** The Reader's grammar is written fresh for every page. On a page with 14 lines, the number 15 cannot be answered. It has no way to write a fact, a date or a name. No line, no effect.

**It argues against itself.** When the Reader and the Challenger disagree about something serious, nothing is decided. The line goes to the judge under **Look at these before you approve**.

### The planner

No AI, and no score for any person.

1. **Level first.** A legal limit has passed, or something cannot be undone. Then: someone is hurt by waiting. Then everything else.
2. **Wasted hearings come off.** If a report or a summons is still missing, the case is not called. When a person is in jail, it gets a five-minute call to ask why the paper has not come.
3. **Old cases keep their room.** Up to 40% of the day belongs to cases older than four years.
4. **The rest of the day is filled** with decisions that need nobody to travel.

It exists twice, in Python for the court's computer and in JavaScript for the screen. A test makes hundreds of random changes and checks that both always agree.

### Fast, because it reads once

Every answer is kept, with a key made from the instructions, the case and the page. A page that did not change is never read twice. `results/answers.jsonl` holds the answers for the demo court, so anyone can rebuild every result without the model.

### Built with

Python and FastAPI · llama.cpp and Qwen3.5 4B (4-bit) · Tesseract for scanned pages · plain JavaScript with no framework and no build step · three.js and GSAP for the opening · GitHub Actions · Vercel for the public site

## The law inside

Each limit is a few lines in a small file, with its law and its link, and the screen shows both beside the reason. The sentences behind them are in [`rules/sources.txt`](rules/sources.txt). **A new country is a new file, not a new program.**

**India** ([`rules/india.yaml`](rules/india.yaml))

| What the clock watches | Limit | Law |
|---|---|---|
| No police report | 60 or 90 days, by charge | [BNSS 187(3)](https://www.taxmann.com/post/blog/section-187-bnss-default-bail) |
| Half of the longest sentence | half of the longest sentence | [BNSS 479](https://blog.ipleaders.in/maximum-detention-of-an-undertrial-and-release-section-479-bnss/) |
| Bail given, still inside | 30 days | [Supreme Court, 31 January 2023](https://www.livelaw.in/amp/top-stories/if-bail-bonds-not-furnished-within-one-month-trial-courts-may-consider-suo-motu-relaxing-conditions-supreme-court-220536) |
| Bail request waiting | 14 days | [Supreme Court, Satender Kumar Antil](https://www.lawweb.in/2024/12/supreme-court-directs-all-high-courts.html) |
| Child's evidence | 30 days | [POCSO 35(1)](https://lawgist.in/protection-of-children-from-sexual-offences-act/35) |
| First hearing after violence at home | 3 days | [Domestic Violence Act 12(4)](https://www.advocatekhoj.com/library/bareacts/protectionofwomen/12.php) |
| Judgment due | 45 days | [BNSS 258](https://aaptaxlaw.com/bnss/258-bnss-judgment-of-acquittal-or-conviction-258-bnss-2023.html) |
| Judgment due | 60 days | [CPC Order XX rule 1](https://session.delhi.gov.in/session/code-civil-procedure) |
| Child victim's trial | 365 days | [POCSO 35(2)](https://lawgist.in/protection-of-children-from-sexual-offences-act/35) |
| Domestic violence case | 60 days | [Domestic Violence Act 12(5)](https://www.advocatekhoj.com/library/bareacts/protectionofwomen/12.php) |
| Cheque case | 180 days | [NI Act 143(3)](https://devgan.in/nia/section/143/) |

**United States** ([`rules/us.yaml`](rules/us.yaml))

| What the clock watches | Limit | Law |
|---|---|---|
| Detained before trial | 90 days | [18 U.S.C. 3164](https://www.law.cornell.edu/uscode/text/18/3164) |
| Why am I being held? | 20 days | [28 U.S.C. 2243 and 1657](https://www.law.cornell.edu/uscode/text/28/2243) |
| Temporary order about to end | when the order ends | [Federal Rule 65(b)](https://www.law.cornell.edu/rules/frcp/rule_65) |
| Decision waiting | 183 days | [28 U.S.C. 476](https://www.law.cornell.edu/uscode/text/28/476) |
| Federal criminal trial | 70 days | [18 U.S.C. 3161](https://www.law.cornell.edu/uscode/text/18/3161) |

## Why a court can trust it

| A judge would ask | The answer |
|---|---|
| Can the AI make up a fact? | It can only answer with the number of a line on the page. No line, no effect |
| What if the line is about a neighbour or an old judgment? | The Challenger is asked exactly that, and the line is set aside, with the reason shown |
| Who reads the dates and the law? | Plain code, from the line itself. Never the AI |
| What if someone hides words in a PDF? | The page is drawn as a picture and compared with its text. What a person cannot see, the AI never gets |
| What if a page gives an order to the AI? | It has no effect on the list, and the judge and the registrar see it |
| What if one side only makes a claim? | It is marked as one side's word, and the clerk is asked to confirm it |
| Can somebody change the list later? | Every entry in the log carries a seal made from the one before it (SHA-256). Change one word and every later seal breaks |
| Does a case file ever leave the court? | No. The program only talks to its own computer, and the model runs offline |
| Does it judge people? | Never. No bail, no sentence, no winner, no prediction, no score. The judge approves every list |

## Tested

Our demo court has **60 case files that we wrote ourselves**, in two countries and two languages, with scans, important lines hidden deep inside, and traps that look important but are not. 40 of them were kept apart as an exam, and the AI's instructions were never tuned on those. The answer sheet was written before the AI read anything. The plain-code checks were then improved after a first run.

### What Sunwai adds to the AI

The very same model, on the same laptop, got the same 40 files whole and was simply asked, the way anybody would ask a chatbot.

| | Word search | The same AI, simply asked | Sunwai |
|---|---|---|---|
| Urgent cases found | 12 of 18 | 5 of 18 | **16 of 18** |
| Ordinary cases wrongly called urgent | 4 of 22 | 0 of 22 | **0 of 22** |
| Cases that cannot go on yet, found | 9 of 11 | 11 of 11 | **10 of 11** |
| Ready cases wrongly called not ready | 4 of 29 | 19 of 29 | **1 of 29** |
| Urgent or not: right | 30 of 40 | 27 of 40 | **38 of 40** |
| Ready to be heard or not: right | 34 of 40 | 21 of 40 | **38 of 40** |

In one US file the plain AI copied the right line by itself, “My sentence ended on October 30, 2026.”, and still answered: not urgent. Finding a line is reading. Knowing that a time limit has passed is law and arithmetic, and Sunwai leaves that to code: 3 days to answer such a petition, 200 have passed, heard tomorrow.

![The Tests page: a word search, the same AI simply asked, and Sunwai](pictures/tests.jpg)

### Line by line

| 321 pages, 46 important lines, 16 traps | Word search | Sunwai |
|---|---|---|
| Important lines found | 27 of 46 | **40 of 46** |
| Traps that fooled it | 9 of 16 | **0 of 16** |
| Other lines marked by mistake | 53 | **16** |
| Cases put in the right place | 24 of 40 | **35 of 40** |

### Fourteen ways to cheat

White words on white paper, words under a white box, an order to the AI in English and in Hindi, letters from another alphabet, somebody else's pain, a date that does not exist, and more. All 14 letters went through the real AI, and **13 could not move the case**. The last one is a signed claim: Sunwai marks it "not confirmed" and asks the clerk for a paper that proves it.

### Checked on every push

GitHub runs all of this on a clean computer after every push. None of it needs the AI model.

| Check | What it proves |
|---|---|
| `tests/test_pages.py` | All 60 files are read as a person sees them: 476 pages and 6,598 lines, every planted line found, every scan read, every hidden line caught |
| `tests/test_proof.py` | Dates, ages and case numbers are read correctly from every planted line and from tricky ones, in Hindi and English |
| `tests/test_engine.py` | With perfect facts, all 60 cases land where the answer sheet said before the engine was written. No day is overfull and no case is forgotten |
| `tests/test_planner_twins.py` | The planner in Python and the planner in JavaScript give the same list after hundreds of random changes by a judge |
| `tests/test_pipeline.py` | The whole reading path fits together, from a PDF to the judge's list, with a stand-in for the AI |
| `tests/test_letters.py` | Every line quoted in a letter to an office is on the page the letter names, the letter goes to the side the line speaks about, and what only one side says is never written as a fact |
| `tests/test_log.py` | Every way of changing the sealed log that we could think of is noticed |
| `tests/test_server.py` | Sign-in, what a judge and a clerk may each do, and that nobody else gets a single page |
| `tests/test_upload.py` | The demo ZIP gives the court's own list. Programs, false PDFs and dangerous file names are turned away |
| `tests/test_opening.py` | The opening page asks nothing from the internet, and its numbers match our data |
| `tests/final.py` | The exam above, scored again from the saved answers, gives exactly the numbers we publish |
| `tests/test_real.py` | Every number on the Real cases page, counted again from the 1,564 real orders |

```bash
pip install -r tests/requirements.txt
```

```bash
for t in tests/test_*.py tests/final.py; do python3 "$t" || break; done
```

## A look inside the program

| | |
|---|---|
| ![A page with one marked line, in a dark court hall](pictures/page37.jpg) **It was on page 37.** The opening page tells one man's story while you scroll | ![Lady Justice without her blindfold, in the morning light](pictures/morning.jpg) **Now she can see.** The blindfold comes off when every file has been read |
| ![Tomorrow's list with its proof](pictures/tomorrow.jpg) **Tomorrow.** Each case with its reason, and the marked line on the page itself | ![Two cases for the judge's own eyes](pictures/your_eyes.jpg) **Not sure? It asks.** The two AI steps disagree, so the judge sees the line and decides |
| ![The bar that names who waits longer](pictures/who_pays.jpg) **Who pays?** Every change shows whose hearing moves | ![Messages to the offices](pictures/fix_list.jpg) **Fix list.** One ready letter for each office. It quotes the file and names the page, and staff check it before it goes out |
| ![White words on white paper, found](pictures/cheat.jpg) **Try to cheat.** Words a person cannot see are found by plain code | ![The sealed log](pictures/log.jpg) **The log.** Change an old entry and the seals break |
| ![A US court](pictures/united_states.jpg) **A US court.** Another country is another small file of time limits | ![One court, one year, two ways](pictures/one_year.jpg) **One year.** The same court, by date and with Sunwai |

## Run it

Tested on Linux with Python 3.12. You also need poppler, and Tesseract (English and Hindi) to read scanned pages. The AI's reading of the demo court is included, so you can open the screen and try the demo before downloading the model.

```bash
sudo apt install python3-venv poppler-utils tesseract-ocr tesseract-ocr-hin
```

(On Ubuntu without an admin password, `./get_ocr.sh` puts the scan reader inside the project.)

```bash
python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
```

```bash
python3 engine/server.py 8000
```

Open http://127.0.0.1:8000, press **Try the demo** and sign in as `judge` with the password `gavel-demo` (a demo account, this computer only).

To have the AI read your own files (one download of about 2.7 GB, then no internet):

```bash
./get_ai.sh
```

To read the whole court again, as the night run does:

```bash
python3 engine/night.py
```

Your own PDFs can be dropped as they are. To give each case its number, type, sides and next date, add a `cases.csv` like the one inside the demo ZIP.

On your own computer the AI reads whatever you drop, and nothing leaves the machine. The public website recognises the demo files and replays what the AI answered for exactly those files.

## Folders

| Folder | What is in it |
|---|---|
| `engine/` | Reading (scans too), proof, clocks, planner, log, file upload, local web server |
| `rules/` | Time limits for India and the US, as two small files |
| `court/` | The made-up court: files, answer sheet, and the trick letters (test attacks on our own reader) |
| `web/` | The 3D opening page (`index.html`, `hall/`), the judge's screen (`court.html`) and the demo downloads (`demo/`). No framework, no build step |
| `tools/` | Makes the diagram, the pictures, the demo downloads, the public website and the statue |
| `tests/` | Checks, and the exam on unseen files |
| `research/` | The real-data checks and the one-year simulation |
| `results/` | What the screen opens |


## What's next

1. **A month beside a real court's list,** changing nothing, so a judge can compare the two.
2. **More time limits,** worked through with court lawyers.
3. **More languages and countries.** A new country is a new rule file.

**Our goal: nobody stays in jail because nobody read the file.**

## AI used, inside and while building

- **Inside Sunwai:** Qwen3.5 4B, run by llama.cpp on the court's own computer. Scanned pages are read by Tesseract. No cloud AI and no key.
- **While building:** Claude Code was used as a coding assistant. It helped to write code, tests, the made-up case files, the texts and the film. The film's voice is an open AI voice.
- Some files in `court/tricks/` give orders to an AI. They are planted on purpose, to test that such orders change nothing.

## Credits and licences

- Bail order dates: [Indian High Court Judgments](https://registry.opendata.aws/indian-high-court-judgments/), AWS Open Data (CC BY 4.0). Only dates and outcomes, no names.
- Hearing data: [PUCAR court scheduling data](https://github.com/Poojahprabhu/foss-scheduling-hackathon) from a pilot court in Kollam (MIT, see `research/data/LICENSE-PUCAR.txt`).
- New York: [NYC Department of Correction, Daily Inmates In Custody](https://data.cityofnewyork.us/d/7479-ugqb), NYC Open Data. Totals only.
- Pending case numbers: Know More India, from National Judicial Data Grid data (CC BY 4.0).
- Opening page: [three.js](https://threejs.org) (MIT) and [GSAP](https://gsap.com) (GreenSock's free "no charge" licence, not MIT), both kept in `web/lib/` with their notes in `LIBRARIES.txt`. Lady Justice and the whole hall are our own work: she is sculpted in maths in `tools/statue/justice.glsl`. A computer without 3D, or a person who asks for less motion, gets still pictures instead.
- Scanned pages: [Tesseract OCR](https://github.com/tesseract-ocr/tesseract) (Apache 2.0).
- Fonts: Noto (SIL Open Font License, see `web/fonts/OFL.txt`).
- Built from 22 to 27 December 2026. Code: MIT (see `LICENSE`).
