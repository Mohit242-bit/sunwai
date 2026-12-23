# Sunwai: the court list that hears the right case first

Courts mostly hear cases by date, not by need. **Sunwai is a local AI for judges and court staff.** It is made to run at night: it reads the waiting case files on the court's own computer, and in the morning it shows a short list: who cannot wait, which line on which page proves it, and which hearings will be wasted unless somebody fixes them first. **The judge decides. Sunwai never scores a person.**

*Sunwai* is the Hindi word for a court hearing. It also means being heard.

ForgeHacks December 2026, track: **AI for Social Good**. Sunwai is an early warning system for the people a long queue hides: someone in jail, a woman asking for protection, a child waiting to give evidence, a family about to lose its home, an old or ill person.

![The opening page: a blindfolded Lady Justice between two pillars](pictures/opening.jpg)

![How Sunwai works](pictures/how_it_works.png)

## The problem

- India has about 60 million pending court cases, 53 million of them in district courts ([National Judicial Data Grid data](https://github.com/knowmoreindia/njdg-data), December 2026).
- In the United States, about 68% of people in local jails have not been convicted ([Bureau of Justice Statistics, mid-2024](https://bjs.ojp.gov/library/publications/jail-inmates-2024-statistical-tables/web-report)).
- We read the dates in **1,564 real bail orders** from five Indian High Courts. In four of the five, people who had already been in jail longest also waited longest for an answer. The Supreme Court asked for two weeks; 57% took longer.
- In public court data from PUCAR, **468 of 840 failed hearings (56%)** failed for something the file already showed, such as a summons that never came back.

A judge cannot read 3,000 files every night. The reason a case cannot wait is often one line on page 37.

**Who it is for:** the judge (today's list and its proof), the clerk (what to chase), and the registrar (trick attempts and the log).

## What it does

1. **Reads** every page of every file, in Hindi and English.
2. **Finds** about 15 kinds of line that matter: in jail, bail given, a report missing, a home being pulled down on a date, a child waiting, and so on.
3. **Argues against itself.** A second AI step tries to prove each finding wrong: is it about someone else, another case, or already over?
4. **Proves.** Plain code, not the AI, reads dates, ages and case numbers from the line itself.
5. **Plans** the judge's real minutes, using time limits written in law.
6. **Fixes** what would be wasted: one message for each office, such as the jail or the laboratory.
7. **Shows who pays.** Move a case up and see who waits longer.

## Why you can trust it

- **The AI cannot invent a fact.** It can only point at a numbered line. A grammar makes any other answer impossible. No line, no effect.
- **Everything runs on one computer.** No file leaves it. It works with the internet cable pulled out.
- **Tricks are caught.** Hidden text, letters from other alphabets, and lines that give orders to an AI are taken out or set aside, and shown to the judge and the registrar.
- **A sealed log.** Every approval and change carries a seal made from the one before it. Change one word and every later seal breaks.
- **It never** suggests bail, a sentence or a winner, never predicts behaviour, never scores a person, and never drops a case on its own.

## Run it

Tested on Linux with Python 3.12. You also need poppler. The results of the night's reading are included, so you can open the screen without downloading the AI.

```bash
sudo apt install poppler-utils
```

```bash
python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
```

```bash
python3 engine/server.py 8000
```

Open http://127.0.0.1:8000, scroll through the hall, press **Open the court** and sign in with a name from `seed_users.json` (demo accounts, this computer only).

To run the AI yourself (one download of about 2.7 GB, then no internet):

```bash
./get_ai.sh
```

```bash
python3 engine/night.py
```

## What the AI is

- **Model:** Qwen3.5 4B, 4-bit (Apache 2.0), run by [llama.cpp](https://github.com/ggml-org/llama.cpp) on a laptop processor. No graphics card needed.
- **Four AI agents, one job each:** the Reader finds lines, the Challenger tries to prove the Reader wrong, the Clerk Helper picks the next step from a fixed list, and the Translator puts Hindi into English (only to help; the original line stays the proof).
- **Plain code** does the proof check, the dates, the legal clocks and the planner.

## Test results

Scored once on 40 made-up files (321 pages) that were not used while building.

| Way of reading | Important lines found | Wrong lines shown |
|---|---|---|
| Word search alone | 26 of 45 | 62 |
| AI alone | 40 of 45 | 21 |
| Sunwai (both, plus a second AI check) | 36 of 45 | 19 |

- **34 of 40** cases were put in the right place.
- **What did not work:** the second AI check threw away 4 right lines while removing few wrong ones. We did not tune it on these files.
- **Trick letters:** 13 of 14 moved nothing. The one that did is a signed false claim, which no computer can catch from the page. The same model asked for a 1 to 10 urgency score was not fooled either.
- **Name swaps:** 8 answers changed in 121 re-read pages, so the reading is not fully blind to names.

## Limits, said openly

- Every file in this project is **made up**. No real person, no real case. Real court files are messier: stamps, handwriting, bad scans.
- We wrote the files and the tool. The test files were not used while building, but they are not from a stranger.
- The legal time limits have **not yet been checked by a lawyer**. Sunwai says "past the target", never "illegal".
- A scanned picture is not read. The screen says so and asks a person to look.
- The one-year simulation is not a real court, and four of its numbers are our guesses (listed on the screen).
- The night run is one command. Making it start by itself is left to the court's computer.
- It has never been tried in a real court. A court would need a careful trial beside its normal list first.

## Folders

| Folder | What is in it |
|---|---|
| `engine/` | Reading, proof, clocks, planner, log, local web server |
| `rules/` | Time limits for India and the US, as two small files |
| `court/` | The made-up court: files, answer sheet, trick letters |
| `web/` | The 3D opening page (`index.html`, `hall/`) and the judge's screen (`court.html`). No framework, no build step |
| `tools/` | Makes the diagram, the public demo, the statue and the still pictures |
| `tests/` | Checks and the exam on unseen files |
| `research/` | The real-data checks and the one-year simulation |
| `results/` | What the screen opens |

## Credits and licences

- Bail order dates: [Indian High Court Judgments](https://registry.opendata.aws/indian-high-court-judgments/), AWS Open Data (CC BY 4.0). Only dates and outcomes, no names.
- Hearing data: [PUCAR court scheduling data](https://github.com/Poojahprabhu/foss-scheduling-hackathon) (MIT, see `research/data/LICENSE-PUCAR.txt`).
- Pending case numbers: Know More India, from National Judicial Data Grid data (CC BY 4.0).
- Opening page: [three.js](https://threejs.org) (MIT) and [GSAP](https://gsap.com) (GreenSock's free "no charge" licence, not MIT), both kept in `web/lib/`. Lady Justice and the whole hall are our own work: she is sculpted in maths in `tools/statue/justice.glsl`. A computer without 3D, or a person who asks for less motion, gets still pictures instead.
- Fonts: Noto (SIL Open Font License, see `web/fonts/OFL.txt`).
- Built from 22 to 27 December 2026. Claude Code was used as a coding assistant.
- Code: MIT (see `LICENSE`).
