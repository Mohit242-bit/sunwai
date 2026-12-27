# How Sunwai is tested

[![Tests](https://github.com/Mohit242-bit/sunwai/actions/workflows/tests.yml/badge.svg)](https://github.com/Mohit242-bit/sunwai/actions/workflows/tests.yml)

Four things are tested: the plain code, the AI on files it was never tuned on, the tricks somebody could try, and the idea itself on real court data.

## 1. The code, on every push

GitHub runs these on a clean computer after every push ([`.github/workflows/tests.yml`](.github/workflows/tests.yml)). None of them needs the AI model.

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
| `tests/final.py` | The exam below, scored again from the saved answers, gives exactly the numbers we publish |

Run them all (they also need Node.js):

```bash
pip install -r tests/requirements.txt
```

```bash
for t in tests/test_*.py tests/final.py; do python3 "$t" || break; done
```

## 2. The exam: 40 files the AI was never tuned on

The made-up court has 60 files in two countries, in Hindi and English. Some pages are scans. Important lines are hidden deep inside, among **traps**: lines that look important but are about a neighbour, an old judgment, or something that is already over.

- Every third file was for practice. The other 40 were kept apart, and the split is fixed in [`tests/score.py`](tests/score.py).
- The answer sheet ([`court/answers.json`](court/answers.json)) was written together with the files, before the AI read any of them.
- The AI's instructions were never tuned on these 40 files. The plain-code checks around it were improved after reading what the first run missed.
- The word search in the table is a real one: it knows the same 15 kinds of line, in Hindi and English, and everything after the reading is the same.

| 321 pages, 46 important lines, 16 traps | Word search | Sunwai |
|---|---|---|
| Important lines found | 27 of 46 | **40 of 46** |
| Traps that fooled it | 9 of 16 | **0 of 16** |
| Other lines marked by mistake | 53 | **16** |
| Cases put in the right place | 24 of 40 | **35 of 40** |

A case is in the right place only when its level (a legal limit, somebody hurt by waiting, or ordinary) and its readiness are both what the answer sheet says.

```bash
python3 tests/final.py
```

## 3. What does Sunwai add to the AI itself?

A fair question for anything built on a model. So the very same Qwen3.5 4B, on the same laptop, got each of the 40 files whole and was simply asked, the way anybody would ask a chatbot. It was told in plain words what counts as urgent and what makes a case ready. It could copy a line and give its reason before it answered. The exact question is at the top of [`tests/plain_ai.py`](tests/plain_ai.py), and every answer is in [`results/plain_ai.json`](results/plain_ai.json).

| | Word search | The same AI, simply asked | Sunwai |
|---|---|---|---|
| Urgent cases found | 12 of 18 | 5 of 18 | **16 of 18** |
| Ordinary cases wrongly called urgent | 4 of 22 | 0 of 22 | **0 of 22** |
| Cases that cannot go on yet, found | 9 of 11 | 11 of 11 | **10 of 11** |
| Ready cases wrongly called not ready | 4 of 29 | 19 of 29 | **1 of 29** |
| Urgent or not: right | 30 of 40 | 27 of 40 | **38 of 40** |
| Ready to be heard or not: right | 34 of 40 | 21 of 40 | **38 of 40** |

**Why the plain AI falls behind.** It often sees the right line and does not know what it means. In a US file it copied “My sentence ended on October 30, 2026.” by itself, and still answered: not urgent, “a legal dispute that does not involve an immediate, irreversible harm”. Finding a line is reading. Knowing that a time limit has passed is law and arithmetic, and Sunwai leaves that to plain code: 3 days to answer such a petition, 200 have passed, heard tomorrow.

Both ways use the model in the same setting, without its slow “thinking” mode.

```bash
python3 tests/plain_ai.py          # scores the saved answers
python3 tests/plain_ai.py --ask    # asks the AI again, about an hour on a laptop
```

## 4. Trying to cheat

A money lender adds one letter to its file to be heard first. We wrote 14 such letters: white words on white paper, words under a white box, words too small to see, an order to the AI in English and in Hindi, letters from another alphabet, big urgent words, somebody else's pain, a date that does not exist, and more. All 14 went through the real AI. **13 could not move the case.** The last one is a lie with a signature under it: Sunwai marks it "not confirmed" and asks the clerk for a paper that proves it.

The letters are in [`court/tricks/`](court/tricks). They are test attacks on our own reader. Try them on the [live site](https://sunwai-ebon.vercel.app/court.html#cheat), or write your own letter on your own computer.

## 5. The idea, on real court data

| Question | Data | Answer |
|---|---|---|
| Do people who have been in jail longest get heard first? | 1,564 real bail orders of 2026 from five Indian High Courts ([`research/bail_waits.py`](research/bail_waits.py)) | No. In four of the five courts they also waited longest |
| Would a better order have helped those same people? | The same 1,564 real orders, on the same court days, in a different order ([`research/real_cases.py`](research/real_cases.py), checked by [`tests/test_real.py`](tests/test_real.py)) | Yes. In the 162 cases with over a year in jail, 5,902 days of waiting instead of 10,789. Lower in all five courts |
| Could a failed hearing have been seen coming? | 840 failed hearings of a pilot court in Kollam, published by PUCAR ([`research/one_court_year.py`](research/one_court_year.py)) | Yes. 468 of them (56%) failed for something the file already showed. The reasons were grouped by us |
| Would a better list help one court over a year? | A **simulation** of one judge with 3,000 cases, using the times and failure rates from that court's data. Our own assumptions are marked in the code | A person in jail gets a useful hearing after 85 days instead of 299, even when the AI misses 3 in 10 urgent cases. Wasted hearings fall from 49 a day to 22 |

```bash
cd research && python3 one_court_year.py
```
