# Sunwai: the court list that hears the right case first

**A court's files go in. Tomorrow's list comes out, with the page that proves every line of it.**

Sunwai is a local AI for judges and court staff. It reads every waiting case file on the court's own computer and shows who cannot wait, which line on which page proves it, and which hearings will be wasted unless somebody fixes them first. The judge decides.

*Sunwai* is the Hindi word for a court hearing. It also means being heard.

**Live demo:** https://sunwai-ebon.vercel.app · ForgeHacks December 2026 · **AI for Social Good**

![The opening page: a blindfolded Lady Justice between two pillars](pictures/opening.jpg)

![Tomorrow's list, made from a court's files](pictures/tomorrow.jpg)

## For judges: where to look

| Judging point | Look here |
|---|---|
| **Real-world impact** | [Why it matters](#why-it-matters). We also measured real data: 1,564 bail orders and 840 failed hearings (`research/`) |
| **Technical work and AI** | [Four AI agents with one job each](#how-it-works). One of them only argues back, and plain code has the last word. [What the AI adds](#tested) over a plain word search |
| **Innovation** | **Try to cheat** in the live demo: write in capitals, hide words, give the AI an order. Your case does not move |
| **Execution** | [One click](#try-the-demo) in the live demo puts 40 case files in and gets tomorrow's list out. Switch to the US court, or [run it](#run-it) on your own computer |
| **Presentation** | The [live site](https://sunwai-ebon.vercel.app) and the picture of [how it works](#how-it-works) |

## Why it matters

- India has about 60 million pending court cases, 53 million of them in district courts ([National Judicial Data Grid data](https://github.com/knowmoreindia/njdg-data), December 2026).
- In the United States, about 68% of people in local jails have not been convicted ([Bureau of Justice Statistics, mid-2024](https://bjs.ojp.gov/library/publications/jail-inmates-2024-statistical-tables/web-report)).
- We read the dates in **1,564 real bail orders** from five Indian High Courts. In four of the five, people who had already been in jail longest also waited longest for an answer.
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

## Try the demo

1. Open the demo and press **Try the demo**.
2. Download the case files: the whole made-up court (40 cases, 3 MB) or a short file of 5 cases.
3. Drop the ZIP on the page.
4. Get tomorrow's list, set beside the old list by date, then open any case to see the line that put it there.

In a hurry? One click on **Put in the 40 cases for me** does steps 2 and 3.

On your own computer the AI reads whatever you drop, and nothing leaves the machine. The public website recognises the demo files and replays what the AI answered for exactly those files.

![The demo: download the files, drop them, get the order](pictures/demo.jpg)

## How it works

![How Sunwai works](pictures/how_it_works.png)

1. **Reads** every page of every file, in Hindi and English. A page that is only a scanned picture is read too.
2. **Finds** about 15 kinds of line that matter: in jail, bail given, a report missing, a home being pulled down on a date, a child waiting, and so on.
3. **Argues against itself.** A second AI step tries to prove each finding wrong: is it about someone else, another case, or already over?
4. **Proves.** Plain code, not the AI, reads dates, ages and case numbers from the line itself.
5. **Plans** the judge's real minutes, using time limits written in law.
6. **Asks the judge** to look wherever it is not sure, with the line on the screen.
7. **Fixes** what would be wasted: one message for each office.

### More than one call to a model

- **Four AI agents, one job each:** the Reader finds lines, the Challenger tries to prove the Reader wrong, the Clerk Helper picks the next step from a fixed list, and the Translator puts Hindi into English. The original line stays the proof.
- **The AI cannot invent a fact.** It can only point at a numbered line. A grammar makes any other answer impossible. No line, no effect.
- **Plain code** does the proof check, the dates, the legal clocks and the planner. The planner exists twice, in Python and in JavaScript, and tests check that they agree.
- **A small model on an ordinary laptop:** Qwen3.5 4B, 4-bit (Apache 2.0), run by [llama.cpp](https://github.com/ggml-org/llama.cpp). No graphics card, no cloud, no internet, so no case file ever leaves the court.

### Built to be trusted with a court

- **Tricks are caught.** Hidden text, letters from other alphabets, and lines that give orders to an AI are taken out or set aside, and shown to the judge and the registrar.
- **A sealed log.** Every approval and change carries a seal made from the one before it. Change one word and every later seal breaks.
- **It never** suggests bail, a sentence or a winner, never predicts behaviour, never scores a person, and never drops a case on its own.

## Tested

40 made-up files, 321 pages, Hindi and English. A plain word search read the same pages, and everything after the reading was the same. So the difference is what the AI adds:

| | Plain word search | Sunwai |
|---|---|---|
| Important lines found | 27 of 46 | **40 of 46** |
| Planted lines that fooled it | 9 of 16 | **0 of 16** |
| Other lines marked by mistake | 53 | **16** |
| Cases put in the right place | 24 of 40 | **35 of 40** |

Also, 13 of 14 trick letters could not move their case, and one page takes 13 seconds on a laptop with no graphics card.

The AI's instructions were never tuned on these files. The plain-code checks around it were improved after reading what the first run missed. To run the exam again from the saved answers: `python3 tests/final.py`.

## Run it

Tested on Linux with Python 3.12. You also need poppler, and Tesseract (English and Hindi) to read scanned pages. The AI's reading of the demo court is included, so you can open the screen and try the demo before downloading the model.

```bash
sudo apt install poppler-utils tesseract-ocr tesseract-ocr-hin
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

## Folders

| Folder | What is in it |
|---|---|
| `engine/` | Reading (scans too), proof, clocks, planner, log, file upload, local web server |
| `rules/` | Time limits for India and the US, as two small files |
| `court/` | The made-up court: files, answer sheet, trick letters |
| `web/` | The 3D opening page (`index.html`, `hall/`), the judge's screen (`court.html`) and the demo downloads (`demo/`). No framework, no build step |
| `tools/` | Makes the diagram, the demo downloads, the public website, the statue and the still pictures |
| `tests/` | Checks, and the exam on unseen files |
| `research/` | The real-data checks and the one-year simulation |
| `results/` | What the screen opens |

Every person and file in the demo is made up.

## Credits and licences

- Bail order dates: [Indian High Court Judgments](https://registry.opendata.aws/indian-high-court-judgments/), AWS Open Data (CC BY 4.0). Only dates and outcomes, no names.
- Hearing data: [PUCAR court scheduling data](https://github.com/Poojahprabhu/foss-scheduling-hackathon) from a pilot court in Kollam (MIT, see `research/data/LICENSE-PUCAR.txt`).
- Pending case numbers: Know More India, from National Judicial Data Grid data (CC BY 4.0).
- Opening page: [three.js](https://threejs.org) (MIT) and [GSAP](https://gsap.com) (GreenSock's free "no charge" licence, not MIT), both kept in `web/lib/`. Lady Justice and the whole hall are our own work: she is sculpted in maths in `tools/statue/justice.glsl`. A computer without 3D, or a person who asks for less motion, gets still pictures instead.
- Scanned pages: [Tesseract OCR](https://github.com/tesseract-ocr/tesseract) (Apache 2.0).
- Fonts: Noto (SIL Open Font License, see `web/fonts/OFL.txt`).
- Built from 22 to 27 December 2026. Claude Code was used as a coding assistant.
- Code: MIT (see `LICENSE`).
