# Sunwai: the court list that hears the right case first

[![Tests](https://github.com/Mohit242-bit/sunwai/actions/workflows/tests.yml/badge.svg)](https://github.com/Mohit242-bit/sunwai/actions/workflows/tests.yml)
[![Live demo](https://img.shields.io/badge/live_demo-open-1f8a55)](https://sunwai-ebon.vercel.app)
[![AI](https://img.shields.io/badge/AI-on_the_court's_own_computer-6b4fc0)](#how-it-works)
[![Cloud](https://img.shields.io/badge/cloud-none-15201a)](ARCHITECTURE.md)
[![Licence: MIT](https://img.shields.io/badge/licence-MIT-b98a2f)](LICENSE)

**A court's files go in. Tomorrow's list comes out, with the page that proves every line of it.**

Sunwai is a local AI for judges and court staff. It reads every waiting case file on the court's own computer and shows who cannot wait, which line on which page proves it, and which hearings will be wasted unless somebody fixes them first. The judge decides.

*Sunwai* is the Hindi word for a court hearing. It also means being heard.

**[Open the live demo](https://sunwai-ebon.vercel.app)** · [How it is built](ARCHITECTURE.md) · [How it is tested](TESTING.md) · [Run it yourself](#run-it) · ForgeHacks December 2026, **AI for Social Good**

![The opening page: a blindfolded Lady Justice between two pillars](pictures/opening.jpg)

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
| 7 | Press **United States** | The same program in a US court, under American time limits |

![Twelve seconds of the demo: forty case files go in, the AI reads them, and nine urgent cases come first that were not on the old list](pictures/demo.webp)

## For judges: where to look

| Judging point | Look here |
|---|---|
| **Real-world impact** | [Why it matters](#why-it-matters). We also measured real data: 1,564 bail orders and 840 failed hearings ([`research/`](research)) |
| **Technical work and AI** | [Four AI agents with one job each](#how-it-works). One of them only argues back, and plain code has the last word. [What that adds](#tested) to the very same AI model, measured |
| **Innovation** | The AI answers with line numbers only, so it cannot make up a fact. **[Try to cheat](https://sunwai-ebon.vercel.app/court.html#cheat)**: hide words, give the AI an order, and the case does not move |
| **Execution** | [One click](https://sunwai-ebon.vercel.app/court.html#demo) runs the demo, for India and for the US. [Every push is tested](TESTING.md) on a clean computer |
| **Presentation** | The [live site](https://sunwai-ebon.vercel.app), the [picture of how it works](#how-it-works) and [the way of one page](ARCHITECTURE.md) |

## Why it matters

- More than 3 million people worldwide are held before a verdict or on remand ([World Prison Brief](https://www.prisonstudies.org/news/more-three-million-people-are-held-pre-trial-detention-other-forms-remand-imprisonment)).
- India has about 60 million pending court cases, 53 million of them in district courts ([National Judicial Data Grid data](https://github.com/knowmoreindia/njdg-data), December 2026).
- In the United States, about 68% of people in local jails have not been convicted ([Bureau of Justice Statistics, mid-2024](https://bjs.ojp.gov/library/publications/jail-inmates-2024-statistical-tables/web-report)).
- We read the dates in **1,564 real bail orders** from five Indian High Courts. In four of the five, people who had already been in jail longest also waited longest for an answer.
- We then took the **same real cases, on the same court days, and changed only the order**. In the 162 cases where the person had already been in jail for over a year, the waiting falls from **10,789 days to 5,902**, and it falls in all five courts. See [Real cases](https://sunwai-ebon.vercel.app/court.html#real).
- In the 1,273 orders that gave bail, people spent **55,165 days in jail waiting for that yes**. 41,363 of those days came after the two weeks the Supreme Court asked for.
- In New York City, **1,383 of the 5,445 people held before trial had been there for more than a year** on 27 December 2026 ([NYC Open Data](https://data.cityofnewyork.us/d/7479-ugqb)).
- In public court data from PUCAR, **468 of 840 failed hearings (56%)** failed for something the file already showed, such as a summons that never came back.

A judge cannot read 3,000 files every night. The reason a case cannot wait is often one line on page 37.

## What AI changes for a court

| | Today | With Sunwai |
|---|---|---|
| **The judge** | A list made by date | Those who cannot wait come first, each with the page that proves it |
| **The court clerk** | Finds out at the hearing that a report never came | A ready message to the jail or the laboratory the night before |
| **The registrar** | Has to trust what is filed | Hidden text and orders written to an AI are caught and shown; every change is sealed in a log |
| **The person waiting** | Travels, waits, and is sent home with a new date | Is heard sooner, and is told not to travel for a hearing that cannot go on |

In our one-year simulation of one court, **a person in jail gets a useful hearing after 85 days instead of 299, even when the AI misses 3 in 10 urgent cases.** Wasted hearings fall from 49 a day to 22.

## How it works

![How Sunwai works](pictures/how_it_works.png)

1. **Reads** every page of every file, in Hindi and English. A page that is only a scanned picture is read too.
2. **Finds** about 15 kinds of line that matter: in jail, bail given, a report missing, a home being pulled down on a date, a child waiting, and so on.
3. **Argues against itself.** A second AI step tries to prove each finding wrong: is it about someone else, another case, or already over?
4. **Proves.** Plain code, not the AI, reads dates, ages and case numbers from the line itself.
5. **Plans** the judge's real minutes, using time limits written in law.
6. **Asks the judge** to look wherever it is not sure, with the line on the screen.
7. **Fixes** what would be wasted: one letter for each office, ready to check, print and sign.

### More than one call to a model

- **Four AI agents, one job each:** the Reader finds lines, the Challenger tries to prove the Reader wrong, the Clerk Helper picks the next step from a fixed list, and the Translator puts Hindi into English. The original line stays the proof.
- **The AI cannot invent a fact.** It can only point at a numbered line. A grammar, written fresh for every page, makes any other answer impossible. No line, no effect.
- **Plain code** does the proof check, the dates, the legal clocks and the planner. The planner exists twice, in Python and in JavaScript, and tests check that they agree.
- **A small model on an ordinary laptop:** Qwen3.5 4B, 4-bit (Apache 2.0), run by [llama.cpp](https://github.com/ggml-org/llama.cpp). No graphics card, no cloud, no internet, so no case file ever leaves the court.

### Built to be trusted with a court

- **Tricks are caught.** Hidden text, letters from other alphabets, and lines that give orders to an AI are taken out or set aside, and shown to the judge and the registrar.
- **A sealed log.** Every approval and change carries a seal made from the one before it. Change one word and every later seal breaks.
- **It never** suggests bail, a sentence or a winner, never predicts behaviour, never scores a person, and never drops a case on its own.

[ARCHITECTURE.md](ARCHITECTURE.md) follows one page of paper through the program, step by step, and lists what could go wrong and what stops it.

## Tested

40 made-up files that the AI's instructions were never tuned on: 321 pages, Hindi and English.

**What Sunwai adds to the AI.** The same files, three ways: a plain word search, the very same AI model given each whole file and simply asked, and Sunwai.

| | Word search | The same AI, simply asked | Sunwai |
|---|---|---|---|
| Urgent cases found | 12 of 18 | 5 of 18 | **16 of 18** |
| Urgent or not: right | 30 of 40 | 27 of 40 | **38 of 40** |
| Ready to be heard or not: right | 34 of 40 | 21 of 40 | **38 of 40** |

![The Tests page: a word search, the same AI simply asked, and Sunwai](pictures/tests.jpg)

In one US file the plain AI copied the right line itself, “My sentence ended on October 30, 2026.”, and still answered: not urgent. It can read, but law and arithmetic are not its job. In Sunwai, plain code does those.

**Line by line:**

| | Word search | Sunwai |
|---|---|---|
| Important lines found | 27 of 46 | **40 of 46** |
| Planted lines that fooled it | 9 of 16 | **0 of 16** |
| Other lines marked by mistake | 53 | **16** |
| Cases put in the right place | 24 of 40 | **35 of 40** |

Also, 13 of 14 trick letters could not move their case, and one page takes 13 seconds on a laptop with no graphics card.

GitHub runs all checks on a clean computer after every push, and scores the exam again from the saved answers. [TESTING.md](TESTING.md) has the method, the exact question the plain AI got, and every command.

## A look inside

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

Every person and file in the demo is made up.

## AI used, inside and while building

- **Inside Sunwai:** Qwen3.5 4B, run by llama.cpp on the court's own computer. Scanned pages are read by Tesseract. No cloud AI and no key.
- **While building:** Claude Code was used as a coding assistant. It helped to write code, tests, the made-up case files, the texts and the film. The film's voice is an open AI voice.
- Some files in `court/tricks/` give orders to an AI. They are planted on purpose, to test that such orders change nothing.

## Credits and licences

- Bail order dates: [Indian High Court Judgments](https://registry.opendata.aws/indian-high-court-judgments/), AWS Open Data (CC BY 4.0). Only dates and outcomes, no names.
- Hearing data: [PUCAR court scheduling data](https://github.com/Poojahprabhu/foss-scheduling-hackathon) from a pilot court in Kollam (MIT, see `research/data/LICENSE-PUCAR.txt`).
- Pending case numbers: Know More India, from National Judicial Data Grid data (CC BY 4.0).
- Opening page: [three.js](https://threejs.org) (MIT) and [GSAP](https://gsap.com) (GreenSock's free "no charge" licence, not MIT), both kept in `web/lib/`. Lady Justice and the whole hall are our own work: she is sculpted in maths in `tools/statue/justice.glsl`. A computer without 3D, or a person who asks for less motion, gets still pictures instead.
- Scanned pages: [Tesseract OCR](https://github.com/tesseract-ocr/tesseract) (Apache 2.0).
- Fonts: Noto (SIL Open Font License, see `web/fonts/OFL.txt`).
- Built from 22 to 27 December 2026. Code: MIT (see `LICENSE`).
