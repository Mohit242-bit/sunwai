# How Sunwai is built

**The AI points. Code checks. The judge decides.** This page follows one page of paper through the program, with the file that does each step.

![How Sunwai works](pictures/how_it_works.png)

## The way of one page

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

## The four AI agents

All four are the same small model, Qwen3.5 4B, running on this computer. Each has one narrow job, its own instructions, and a grammar that makes any other kind of answer impossible.

| Agent | Sees | Can only answer | What code does with the answer |
|---|---|---|---|
| **Reader** | One page, as numbered lines | Up to four times: a line number that exists on this page, one of 15 labels, and *this case* or *someone else* | Sends each line to the Challenger |
| **Challenger** | The line, the lines beside it, and one question | *yes* or *no*, *this case*, *someone else* or *other case*, *now* or *past* | Keeps the line only if all three answers fit |
| **Clerk Helper** | The line that shows what is missing | One of 7 steps, and one of 8 people or offices | Puts them into a ready letter around the original line. If the line itself names the side that did not act, the line wins over the AI. What only one side says is marked as not confirmed |
| **Translator** | One Hindi line | One line of English | Refuses it if it holds a number that is not in the original. The original stays the proof |

The grammar for the Reader is written fresh for every page. On a page with 14 lines, the number 15 cannot be answered. That is why the AI cannot invent a fact, a date or a name: it has no way to write one.

When the Reader and the Challenger disagree about something serious, nothing is decided. The line goes to the judge under **Look at these before you approve**.

## What the planner does

`engine/planner.py` has no AI in it and gives no person a score.

1. **Level first.** A legal limit has passed, or something cannot be undone. Then: someone is hurt by waiting. Then everything else.
2. **Wasted hearings come off.** If the file shows that a report or a summons is still missing, the case is not called. When a person is in jail, it gets a five-minute call to ask why the paper has not come.
3. **Old cases keep their room.** Up to 40% of the day belongs to cases older than four years.
4. **The rest of the day is filled** with decisions that need nobody to travel.
5. **Who pays?** When the judge moves a case, the screen names whose hearing moves and by how many days.

The planner exists twice: in Python for the court's computer and in JavaScript for the screen. `tests/test_planner_twins.py` makes random changes to the list and checks that both always give the same answer.

## The law is a small file

`rules/india.yaml` holds 11 time limits and `rules/us.yaml` holds 5, each with its law and a link. The screen shows both beside the reason. A new country is a new file like these, not new code. Sources are listed in `rules/SOURCES.md`.

## What could go wrong, and what stops it

| What could go wrong | What stops it |
|---|---|
| The AI makes up a fact | It can only answer with the number of a line on the page. No line, no effect |
| The line is about a neighbour, a lawyer or an old judgment | The Challenger is asked exactly that, and the line is set aside, with the reason shown |
| The AI reads a date wrong | The AI never reads dates. Code does, from the line itself |
| Someone hides words in a PDF | The page is drawn as a picture and compared with its text. What a person cannot see, the AI never gets |
| A page gives an order to the AI | Such lines have no effect on the list and are shown to the judge and the registrar |
| One side makes a claim about itself | It is marked as one side's word, and the clerk is asked to confirm it |
| The AI is not sure | It asks the judge to look, with the line on the screen |
| Somebody changes the list later | Every entry in the log carries a seal made from the one before it. Change one word and every later seal breaks |
| A case file leaves the court | The engine only talks to `127.0.0.1`. The model runs offline |

## Reading once

Reading a page takes about 13 seconds, so every answer is kept in one file (`engine/night.py`, class `Store`). The key is made from the instructions, the case and the page. A page that did not change is never read twice, and a new instruction means a new reading. `results/answers.jsonl` holds the answers for the demo court, so anyone can rebuild every result without the model.

## The screen

`web/` is plain HTML, CSS and JavaScript with no framework and no build step. The same files run in the court, where the local server answers, and on the public website, where `tools/make_site.py` has put the saved answers beside them. Text from a case file is always escaped: a file is evidence, never code.
