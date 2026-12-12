# 1KA First Look / 1KA na prvi pogled: content cards (Mark I, 7 specimens)

Card format (Gregor's decision): title, one-line hook, what it is, when to use it, and 2–3 key 1KA settings that change it. Every card in EN and SL.

## Sources

**[S-x] = screenshot** in `Screenshots_elements/` (1KA editor, SL interface, captured by Gregor on 11 Dec 2026).

**[R-x] = respondent capture** in `reference_captures/` (private reference only, not for the public repo), taken headless on 11 Dec 2026 from https://www.1ka.si/a/07a119b1&preview=on (PC) and `…&preview=on?mobile=1` (phone).

**[H-x] = 1KA English help page.** All of these were fetched in full on 10 Dec 2026 (local copies in `/workspace/1ka-ideas/src/help/`). H1 and H2 were re-checked live on 11 Dec 2026 and returned HTTP 200. Re-checking the rest timed out, so they are not re-verified today.
- H1 https://www.1ka.si/d/en/help/manuals/label-question-type
- H2 https://www.1ka.si/d/en/help/manuals/categories-single-answer-question-type
- H3 https://www.1ka.si/d/en/help/manuals/categories-multiple-answers-question-type
- H4 https://www.1ka.si/d/en/help/manuals/classic-table-question-type
- H5 https://www.1ka.si/d/en/help/manuals/text-question-type
- H6 https://www.1ka.si/d/en/help/manuals/number-question-type
- H7 https://www.1ka.si/d/en/help/manuals/the-use-of-conditions-0
- H8 https://www.1ka.si/d/en/help/manuals/mobile-survey-adjustments-0
- H9 https://www.1ka.si/d/en/help/manuals/labelling-question-as-mandatory
- H10 https://www.1ka.si/d/en/help/faq/how-do-i-separate-different-sections-of-the-questionnaire-with-title-or-introductory

**Translation rule.** SL setting names are copied exactly from the screenshots. EN setting names are copied from the EN help pages where those pages use the same setting, and marked **(EN help)**. Otherwise the EN is my translation, marked **(my EN)**, and Gregor or the live EN interface should confirm it. Gregor should review the SL hooks and descriptions, which I wrote. ⚑ marks wording I'm unsure of.

**Example content.** Decided by Gregor on 11 Dec 2026: the specimens use invented examples that make sense and are relatable to ordinary people, not the demo's generic placeholders. The seven specimens read as one small, fictional mini-questionnaire about a relaxed, slow morning: welcome → drink → breakfast → rating the morning → ideal morning in a sentence → breakfast minutes → a coffee follow-up. The "Demo original" lines below are kept only as evidence of 1KA behaviour.

**Methodology fixes (Gregor, 11 Dec 2026):**
- Multiple choice must be exhaustive or include "Other", and no option may be double-barrelled.
- The grid row "How much time you had" was unclear.
- Minutes spent eating breakfast is a narrow range, so the number example is now year of birth.
- The IF follow-up stays a real question.

---

## 1. Nagovor / Intro text

| | EN | SL |
|---|---|---|
| Title | Intro text (Label) | Nagovor |
| Hook | Words, no answers. Sets the content. ⚑ | Besedilo brez odgovora, ki pripravi vsebino. ⚑ |
| What it is | Not a real question, because respondents can't answer it. Used to address respondents at the start, or for explanations between questions [H1]. | Ni pravo vprašanje, ker nanj ni mogoče odgovoriti. Uporablja se za nagovor na začetku ali za pojasnila med vprašanji [H1]. ⚑ |
| When to use | Welcome text; a title before each new topic section [H10]. | Pozdravno besedilo; naslov pred vsakim novim tematskim sklopom [H10]. |
| Key settings | 1) **Line after label** (EN help) / **Črta za nagovorom** (Privzeto) [S-01 osnovno; H10] · 2) **Question is mandatory** (EN help, H9) / **Vprašanje je obvezno** [S-01 osnovno] · 3) **Hide question for respondents** (my EN; the EN help H2 has "Hide the question for respondents") / **Skrij vprašanje za respondente** [S-01 napredno] | same, SL names as listed |

- Example (EN): "Good morning! A few quick questions about how your day begins. There are no wrong answers, so just answer as you like."
- Example (SL): "Dobro jutro! Nekaj hitrih vprašanj o tem, kako se začne vaš dan. Napačnih odgovorov ni, zato odgovarjajte po svoje." ⚑ (formal "odgovarjajte" vs informal "odgovarjaj": decide the tone of address)
- Demo original: Q1 "01. Nagovor" / Q2 "Besedilo nagovora." [R pc_q02_nagovor.png]
- ⚑ "Vprašanje je obvezno" on an intro text appears in S-01, but what a mandatory label means for the respondent is not documented on the pages I read. Consider dropping it from this card.

## 2. Kategorije – en odgovor / Single answer

| | EN | SL |
|---|---|---|
| Title | Categories – single answer | Kategorije – en odgovor |
| Hook | One choice. Clean, decisive. | Ena izbira. Jasno in odločno. ⚑ |
| What it is | Respondents select 1 answer from predefined categories. An "Other" category makes it semi-open, and missing values such as "Don't know" or "Not applicable" can be added [H2]. | Respondent izbere 1 odgovor med vnaprej določenimi kategorijami. Kategorija "Drugo" naredi vprašanje polodprto; dodati je mogoče manjkajoče vrednosti, npr. "Ne vem" [H2; S-02 element: "Drugo", "Manjkajoče vrednosti"]. |
| When to use | Mutually exclusive answers: one status, one preference [H2 describes the mechanism; "when" is my summary]. | Medsebojno izključujoči odgovori. |
| Key settings | 1) **Layout** (EN help): Vertical (default) · Horizontal beside the question · Horizontal below the question · Dropdown [H2] / **Postavitev**: Navpično [S-02 osnovno] · 2) **Randomise answers** (my EN) / **Razvrsti odgovore**: Fiksno [S-02 osnovno] · 3) **Ordinal / Nominal** toggle (my EN), with **Calculate mean (ordinal)** (my EN) / **Ordinalna / Nominalna**, **Izračun povprečja (ordinalna)** [S-02 element + osnovno] | |

- Example (EN): "What do you usually drink first thing in the morning?" 1 Coffee · 2 Tea · 3 Water · 4 Something else
- Example (SL): "Kaj običajno popijete takoj zjutraj?" 1 Kavo · 2 Čaj · 3 Vodo · 4 Kaj drugega ⚑ (accusative after "popijete"; alternative "Kaj običajno pijete zjutraj?"; "Kaj drugega" check)
- Added in v3: "Something else" makes the single choice exhaustive. It is a plain option without a text field. The IF still triggers on "Coffee" (option 1).
- Options are written as short everyday answers. Avoid "Something else", which duplicates 1KA's own "Drugo" option.
- This is also the **driver of the IF specimen (#7)**, mirroring demo Q4 [R pc_q04_single_radio.png].
- Help H2 also lists advanced settings: "Hide radio buttons", "Show results", "Time limit for answering". None of these are in Mark I.

## 3. Kategorije – več odgovorov / Multiple answers

| | EN | SL |
|---|---|---|
| Title | Categories – multiple answers | Kategorije – več odgovorov |
| Hook | Tick everything that's true. | Označite vse, kar drži. ⚑ |
| What it is | Respondents can select one or more answers from the categories. An "Other" category is advisable if the list may be incomplete [H3]. | Respondent lahko izbere enega ali več odgovorov; če seznam morda ni popoln, je smiselna kategorija "Drugo" [H3]. |
| When to use | Lists where several answers can apply at once [H3]. | Seznami, kjer lahko hkrati velja več odgovorov. |
| Key settings | 1) **Note for respondents** (my EN) / **Opomba za respondente** ☑, which renders the note "Možnih je več odgovorov" under the question [S-03 osnovno + element; R pc_q06_multi_checkbox.png] · 2) **Limit the maximum number of answers** (my EN) / **Omejitev izbire maksimalnega števila možnih odgovorov**, and its minimum counterpart **…minimalnega…** [S-03 napredno] · 3) **Layout** (EN help): Vertical · Horizontal beside question · Horizontally below question [H3] / **Postavitev**: Navpično [S-03 osnovno] | |

- Example (EN): "Which of these do you usually do before starting your day?" Shower · Have breakfast · Exercise · Follow the news · Other (please specify), where the last option has a text box (note: "Several answers possible")
- Example (SL): "Kaj od naštetega običajno počnete, preden začnete dan?" Se stuširam · Zajtrkujem · Telovadim · Spremljam novice · Drugo (dopišite), zadnja možnost s poljem za besedilo (opomba: "Možnih je več odgovorov") ⚑ ("Se stuširam" / "Spremljam novice" / "Drugo (dopišite)" check)
- The wording is Gregor's list, except "Read or watch the news", which I changed to "Follow the news". His wording joins two actions (reading, watching), and he called that a meth-101 no-go. ⚑ Gregor to confirm or pick another single action.
- "Other" with a text field, verified:
  - H3 (https://www.1ka.si/d/en/help/manuals/categories-multiple-answers-question-type) says an 'Other' category "allows the respondent to write in their own answer".
  - The editor shows the "Drugo" link with a text field "Vpišite besedilo odgovora" (S-03 element).
  - The 1KA source snapshot 23.12.19 (third-party mirror derp-si/1ka-foss, HEAD fe9de95) renders an `<input type="text" class="input_other">` for options with `other == 1`. Clicking that field checks the option. See main/survey/app/Controllers/Vprasanja/RadioCheckboxSelectController.php ~l.431-441, and the editor label `srv_novavrednost_drugo` = "Drugo" (lang/1.php l.1885) / "Other" (lang/2.php). The snapshot is about 2.5 years behind the hosted 26.09.01.

## 4. Tabela – en odgovor / Single-answer table (grid). Hero specimen

| | EN | SL |
|---|---|---|
| Title | Classic table (single answer) | Tabela en odgovor |
| Hook | One scale, many items, and it reshapes itself for phones. | Ena lestvica, več postavk, na telefonu pa se preoblikuje. ⚑ |
| What it is | The most convenient way to show several items that share the same answers: rows are items, columns are answer options [H4]. | Najpriročnejši prikaz več postavk z enakimi možnimi odgovori: vrstice so postavke, stolpci so odgovori [H4]. |
| When to use | Rating several aspects on one scale. H4's example: satisfaction with a website's design, usability and speed, instead of three separate single-answer questions [H4]. | Ocenjevanje več vidikov na isti lestvici [H4]. |
| Key settings | 1) **Number of answers – horizontal** (my EN) / **Število odgovorov - vodoravno**: 3 [S-04 osnovno] · 2) **Table adaptation on computer / on mobile device** (my EN) / **Prilagoditev tabele na računalniku / na mobilni napravi**: Privzeto [S-04 napredno]. The global options are **Tabela · Drsenje · Razpiranje · Vodoravno razpiranje**; the demo uses **Tabela** (PC) and **Drsenje** (mobile) [grid_settings_…smartphone.jpg] · 3) **Repeat header row** (my EN) / **Ponovi naslovno vrstico**: Ne [S-04 osnovno] | |

- **Behaviour on mobile (verified):** "Table type question … automatically displayed on mobile devices as a set of basic question types … 5 sub-questions … 5 consecutive questions of category type – single answer" [H8].
- In the live capture, the PC version is a real `<table>` with alternating row shading (#F1F8FD) [R pc_q08_grid_single.png]. The phone version has no `<table>`: each item is a bold heading over its own vertical radio list, separated by a thin rule [R phone_q08_grid_single.png; capture_log.json `grid_html_has_table`].
- **Long labels and layout (v4):**
  - PC: the middle column header "Neither agree nor disagree" (SL "Se niti strinjam niti ne strinjam") wraps onto 2 lines inside its column. Column headers are centred. The PC form is a real table, so no text is cut off and no horizontal scrollbar appears at 1440 px.
  - Phone: each statement becomes a bold heading over a vertical list of the three column labels. The long middle label wraps within the 390 px frame, so it is never truncated.
  - Do not shorten or abbreviate the labels to make them fit.
- ⚑ EN names for Drsenje / Razpiranje / Vodoravno razpiranje are unverified. Possible translations are "Sliding / Expanding / Horizontal expanding". H8 mentions "automatic expanding". Don't show EN labels for these until the EN interface is checked.
- Example (EN): "How much do you agree with the following statements?" Rows: I slept well last night · I feel rested right now · I'm looking forward to today. Columns: Disagree · Neither agree nor disagree · Agree
- Changed in v4 (Gregor, 11 Dec 2026). The old rows had a problem each. "Your breakfast" didn't apply to anyone who skipped breakfast, and "mood when you woke up" had no clear reference time. The new statements are single statements, and each has an explicit time reference: last night, right now, today.
- Example (SL): "V kolikšni meri se strinjate z naslednjimi trditvami?" Vrstice: Sinoči sem dobro spal/-a · Trenutno se počutim spočit/-a · Veselim se današnjega dne. Stolpci: Se ne strinjam · Se niti strinjam niti ne strinjam · Se strinjam ⚑ (check "V kolikšni meri" vs "V kolikšni meri se strinjate"; the gender forms "spal/-a", "spočit/-a"; the column wording "Se niti strinjam niti ne strinjam")

## 5. Besedilo / Text entry

| | EN | SL |
|---|---|---|
| Title | Text | Besedilo (vnos besedila) |
| Hook | Their words, unfiltered. | Njihove besede, nefiltrirane. ⚑ |
| What it is | An open question for short or longer text. Harder to analyse later [H5]. | Odprto vprašanje za kratko ali daljše besedilo; zahtevnejše za analizo [H5]. |
| When to use | When answers can't be anticipated, e.g. comments or explanations [my summary of H5 "open question type"]. | Ko odgovorov ni mogoče predvideti. |
| Key settings | 1) **Size** (my EN) / **Velikost**: 3 vrstice. Help: 1 to 30 lines [S-05b osnovno; H5] · 2) **Width** (my EN) / **Širina**: 60 [S-05b osnovno] · 3) **Number of fields** (my EN) / **Oken**: 1. Help: up to 4 input fields [S-05b osnovno; H5] | |

- Also visible: **Omejitve Min/Max**. H5 says "maximum number of characters … 0 to 9999".
- Example (EN): "If you could plan your perfect slow morning, what would it look like?"
- Example (SL): "Če bi lahko načrtovali svoje popolno, umirjeno jutro, kakšno bi bilo?" ⚑
- Demo: textarea, 3 rows [R pc_q10_text_entry.png].

## 6. Število / Number entry

| | EN | SL |
|---|---|---|
| Title | Number | Število (vnos števila) |
| Hook | Exact numbers, with limits built in. | Natančna števila, z vgrajenimi mejami. ⚑ |
| What it is | Used to enter numbers, with an optional unit field and limits (whole digits, decimals, min, max, a warning when exceeded) [H6]. | Za vnos števil, z neobveznim poljem za enoto in omejitvami (cela mesta, decimalna mesta, min, max, opozorilo) [H6; S-05s osnovno]. |
| When to use | Counts, amounts, durations [my summary]. | Števila, količine, trajanja. |
| Key settings | 1) **Unit field** (EN help: "display of the unit field") / **Polje za enoto**: Na desni. Unit label "Besedilo oznake enote" [S-05s osnovno + element] · 2) **Number of whole places / decimal places** (EN help) / **Št. celih mest**: 4, **Št. decimalnih mest**: 0 [S-05s osnovno; H6] · 3) **Min / Max** (EN help) / **Min / Max**, with a red editor hint: "Priporočamo, da nastavite tudi minimum in maksimum v desnem oknu" [S-05s element] | |

- Verified device difference: on PC the unit label sits to the right of the box; on the phone it sits below the box [R pc_q12_number_entry.png vs phone_q12_number_entry.png].
- H6 also mentions a "Slider" layout. It is not in Mark I.
- Example (EN): "In what year were you born?" [ 1990 ]
- Example (SL): "Katerega leta ste bili rojeni?" [ 1990 ] ⚑ (alternative "Katerega leta ste rojeni?")
- The number field accepts up to 4 whole digits and 0 decimals, as in the demo settings [S-05s osnovno: Št. celih mest 4, Št. decimalnih mest 0]. No unit label is shown.

## 7. Pogoj (IF) / Condition

| | EN | SL |
|---|---|---|
| Title | Condition (IF) | Pogoj (IF) |
| Hook | Answer one question, and the next one appears. | Odgovorite in pojavi se naslednje vprašanje. ⚑ |
| What it is | Conditions (IFs) make sure only certain people answer certain questions. The condition is based on an answer to an earlier question; operators are =, ≠, >, ≥, <, ≤; questions between IF and ENDIF are shown only when it holds [H7]. | Pogoji (IF) zagotovijo, da na določena vprašanja odgovarjajo le določeni respondenti; vprašanja med IF in ENDIF se prikažejo le, ko je pogoj izpolnjen [H7; S-pogoj element: "Spodnje vprašanje Q14 se bo prikazalo, kadar je izpolnjen zgornji pogoj."]. |
| When to use | Follow-up questions for a subgroup; skipping what doesn't apply [H7]. | Dodatna vprašanja za podskupino; preskok nerelevantnega. |
| Key settings | 1) **Operator** / condition builder: `IF (4) Q4 = [1]`, combined with **AND, AND NOT, OR, OR NOT** [S-pogoj element] · 2) **Show condition content** (my EN) / **Prikaži vsebino pogoja**: Glede na pogoj · Vedno · Nikoli [S-pogoj nastavitve] · 3) **Follow-up condition** shortcut **IF→** on an answer option (EN help) [H7; visible as "IF▸" in S-02 element] | |

- **Behaviour (verified live, 11 Dec 2026):** on the same page, choosing Q4 option 1 makes Q14 appear immediately, with no page change. Choosing option 2 hides it again. Same on PC and phone [capture_log.json; R pc_q14_if_revealed.png, phone_q14_if_revealed.png].
- Driver: the single-answer question in this specimen repeats specimen 2 ("What do you usually drink first thing in the morning?" Coffee · Tea · Water · Something else). Choosing "Coffee" (option 1) reveals the follow-up below on the same page; any other answer hides it.
- Revealed follow-up (EN): "How do you usually take your coffee?" 1 Black · 2 With milk · 3 With sugar · 4 With milk and sugar · 5 Other (please specify), where the last option has a text box ⚑ (Gregor approved the follow-up being a real question. I added options 4 and 5 in v3 because the original three were not mutually exclusive, since milk and sugar can both apply, and were not exhaustive. Alternative: "Black · With milk · With milk and sugar · With sugar, no milk · Other (please specify)")
- Revealed follow-up (SL): "Kako običajno pijete kavo?" 1 Črno · 2 Z mlekom · 3 S sladkorjem · 4 Z mlekom in sladkorjem · 5 Drugo (dopišite) ⚑
- The revealed item in the demo is a Nagovor (Q14).

---

## Header link labels

| Button | EN | SL |
|---|---|---|
| 1KA | `1KA / SURVEYS` | `1KA / ANKETE` ⚑ |
| 1KA Panel | `1KA / PANEL` | `1KA / PANEL` |
| CDI | `CDI / RESEARCH` | `CDI / RAZISKAVE` ⚑ |
| WebSM | `WebSM / BOOK` | `WebSM / KNJIGA` |

---

### Not used in cards (unverified or out of scope)
- 1KA's English interface labels for most settings. The EN help covers only some of them, so the rest are marked (my EN).
- The Validacija tab (not captured).
- Block and loop: Mark II.
