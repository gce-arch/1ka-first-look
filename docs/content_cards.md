# 1KA First Look / 1KA na prvi pogled: content cards (7 specimens)

Card format: element title (`<h2>` in Fraunces serif without a badge), one-line hook, what it is (`<h3>`), when to use (`<h3>`), and key 1KA settings (`<h3>`) split into **Basic** / **Osnovno** and **Advanced** / **Napredno** (or **Condition types** / **Vrste pogojev** on IF). Every card is available in EN and SL.

The opening link **Try a question** / **Preizkusite vprašanje** jumps to Single answer. Introduction remains first in the gallery. The opening note explains that answers are never saved or sent.

Every panel initially shows the hook and **What it is**. **Uses and settings** / **Uporaba in nastavitve** reveals when to use the element, the settings and the manual link. Panels open independently and retain their state across language and theme changes.

- **⚑** marks Slovenian wording written by the project team (not taken from 1KA).
- **Default theme:** Omega (falls back to Midnight when `backdrop-filter` is unsupported).
- **EN settings display:** English names only (no `"in 1KA:"` subtitle lines in EN mode).
- **Default tags:** A subtle `"default"` / `"privzeto"` tag appears next to `isDefault: true` settings (`single.layout` while vertical and `grid.repeatHeader`), and is omitted whenever the setting's value text is itself `"Default"` or `"Privzeto"`.
- **Example flow:** A small fictional survey about a slow morning: welcome -> drink -> morning routine -> current state table -> ideal slow morning -> birth year -> drink follow-up.

---

## 1. Nagovor / Introduction

| | EN | SL |
|---|---|---|
| Title | Introduction | Nagovor |
| Hook | Words, no answers. Sets the content. | Besedilo brez odgovora, ki pripravi vsebino. |
| What it is | Not a real question, because respondents can't answer it. Used to address respondents at the start, or for explanations between questions. | Ni pravo vprašanje, ker nanj ni mogoče odgovoriti. Uporablja se za nagovor na začetku ali za pojasnila med vprašanji. |
| When to use | Welcome text; a title before each new topic section. | Pozdravno besedilo; naslov pred vsakim novim tematskim sklopom. |
| Basic settings | **Line after label**: `Default (line shown)` (no separate default tag because the value text starts with "Default") · **Question is mandatory**: `Off` | **Črta za nagovorom**: `Privzeto (črta je prikazana)` ⚑ (brez dodatne oznake) · **Vprašanje je obvezno**: `Izklopljeno` |
| Advanced settings | **Hide question for respondents**: `Off` · **Time settings (Timer)**: `None` · **Locked question for editing**: `Off` | **Skrij vprašanje za respondente**: `Izklopljeno` · **Časovne nastavitve (Timer)**: `Brez` · **Zaklenjeno vprašanje za urejanje**: `Izklopljeno` |

- Example (EN): `"Good morning! A few quick questions about how your day begins. There are no wrong answers, so just answer as you like."`
- Example (SL): `"Dobro jutro! Nekaj hitrih vprašanj o tem, kako se začne vaš dan. Napačnih odgovorov ni, zato odgovarjajte po svoje."`
- Hairline below represents 1KA's `Črta za nagovorom`.

---

## 2. Kategorije – en odgovor / Single answer

| | EN | SL |
|---|---|---|
| Title | Single answer | Kategorije – en odgovor |
| Hook | One choice. Clean, decisive. | Ena izbira. Jasno in odločno. |
| What it is | Respondents select 1 answer from predefined categories. An "Other" category makes it semi-open, and missing values such as "Don't know" or "Not applicable" can be added. | Respondent izbere 1 odgovor med vnaprej določenimi kategorijami. Kategorija "Drugo" naredi vprašanje polodprto; dodati je mogoče manjkajoče vrednosti, npr. "Ne vem". |
| When to use | Mutually exclusive answers: one status, one preference. | Medsebojno izključujoči se odgovori. |
| Basic settings | **Layout**: `Vertical` (`default` tag while vertical) / `Horizontal below question` · **Order answers**: `Fixed` · **Ordinal / Nominal**: `Nominal` | **Postavitev**: `Navpično` (oznaka `privzeto`, ko je navpično) / `Vodoravno pod vprašanjem` · **Razvrsti odgovore**: `Fiksno` · **Ordinalna / Nominalna**: `Nominalna` |
| Advanced settings | **Multiple columns**: `No` · **Preset answer**: `No` · **Show results**: `Off` | **Več stolpcev**: `Ne` · **Predizbran odgovor**: `Ne` · **Prikaz rezultatov**: `Izklopljeno` |

- Example (EN): `"What do you usually drink first thing in the morning?"` 1 `Coffee` · 2 `Tea` · 3 `Water` · 4 `Something else` · 5 `I don’t drink anything`
- Example (SL): `"Kaj običajno popijete takoj zjutraj?"` 1 `Kavo` · 2 `Čaj` · 3 `Vodo` · 4 `Kaj drugega` · 5 `Ničesar ne spijem`
- `"I don’t drink anything"` / `"Ničesar ne spijem"` is the last option, after `"Something else"` / `"Kaj drugega"`.

---

## 3. Kategorije – več odgovorov / Multiple answer

| | EN | SL |
|---|---|---|
| Title | Multiple answer | Kategorije – več odgovorov |
| Hook | Tick everything that's true. | Označite vse, kar drži. |
| What it is | Respondents can select one or more answers from the categories. An "Other" category is advisable if the list may be incomplete. | Respondent lahko izbere enega ali več odgovorov; če seznam morda ni popoln, je smiselna kategorija "Drugo". |
| When to use | Lists where several answers can apply at once. | Seznami, kjer lahko hkrati velja več odgovorov. |
| Basic settings | **Note for respondents**: `Several answers possible` · **Layout**: `Vertical` / `Horizontal below question` | **Opomba za respondente**: `Možnih je več odgovorov` · **Postavitev**: `Navpično` / `Vodoravno pod vprašanjem` |
| Advanced settings | **Limit maximum selected answers**: `No` · **Limit minimum selected answers**: `No` · **Hide checkbox buttons**: `Off` | **Omejitev izbire maksimalnega števila možnih odgovorov**: `Ne` · **Omejitev izbire minimalnega števila možnih odgovorov**: `Ne` · **Skrij izbirne gumbe**: `Izklopljeno` |

- Example (EN): `"Which of these do you usually do before starting your day?"` (note: `"Several answers possible"`) `Shower` · `Have breakfast` · `Exercise` · `Follow the news` · `Other (please specify)` (inline text input) · `None of the above`
- Example (SL): `"Kaj od naštetega običajno počnete, preden začnete dan?"` (opomba: `"Možnih je več odgovorov"`) `Se stuširam` · `Zajtrkujem` · `Telovadim` · `Spremljam novice` · `Drugo (dopišite)` (vnosno polje) · `Nič od navedenega`
- `"None of the above"` / `"Nič od navedenega"` is last and exclusive, like 1KA's missing-value option: ticking it unticks all other options, clears the `Other` text field, and greys out and disables (`disabled` attribute, skipped by Tab, text stays readable) all other options and the text field until it is unticked again.

---

## 4. Tabela en odgovor / Single answer table

| | EN | SL |
|---|---|---|
| Title | Single answer table | Tabela en odgovor |
| Hook | One scale, many items, and it reshapes itself for phones. | Ena lestvica, več postavk, na telefonu pa se preoblikuje. |
| What it is | The most convenient way to show several items that share the same answers: rows are items, columns are answer options. | Najpriročnejši prikaz več postavk z enakimi možnimi odgovori: vrstice so postavke, stolpci so odgovori. |
| When to use | Rating several aspects on one scale. | Ocenjevanje več vidikov na isti lestvici. |
| Basic settings | **Answers**: `3` · **Repeat header row**: `No` (`default` tag) | **Število odgovorov - vodoravno**: `3` · **Ponovi naslovno vrstico**: `Ne` (oznaka `privzeto`) |
| Advanced settings | **Optimization of 'Table' on desktop computer**: `Default (rows and columns in a table)` · **Optimization of 'Table' on mobile device**: `Default (each item with its own answers)` · **Preset answer**: `No` | **Prilagoditev tabele na računalniku**: `Privzeto (vrstice in stolpci v tabeli)` ⚑ · **Prilagoditev tabele na mobilni napravi**: `Privzeto (vsaka postavka z lastnimi odgovori)` ⚑ · **Predizbran odgovor**: `Ne` |

- Example (EN): `"How much do you agree with the following statements?"`
  - Rows: `I feel rested right now` · `I feel calm right now` · `I'm looking forward to the rest of my day`
  - Columns: `Disagree` · `Neither agree nor disagree` · `Agree`
- Example (SL): `"V kolikšni meri se strinjate z naslednjimi trditvami?"`
  - Vrstice: `Trenutno se počutim spočit/-a` · `Trenutno se počutim mirno` · `Veselim se preostanka dneva`
  - Stolpci: `Se ne strinjam` · `Se niti strinjam niti ne strinjam` · `Se strinjam`
- **Typography & layout:** Row labels and column headers use the same font size as answer labels in Single and Multiple answer (`1em`, scaled +10%), wrapping column headers onto two lines if needed. Phone view uses that same font size for unfolded item legends and radio labels.

---

## 5. Besedilo / Text input

| | EN | SL |
|---|---|---|
| Title | Text input | Besedilo (vnos besedila) |
| Hook | Their words, unfiltered. | Njihove besede, nefiltrirane. |
| What it is | Open question for short or longer text; answers must be coded before quantitative analysis. | Odprto vprašanje za kratko ali daljše besedilo; pred kvantitativno analizo je treba odgovore kodirati. ⚑ |
| When to use | When answers can't be anticipated, e.g. comments or explanations. | Ko odgovorov ni mogoče predvideti. |
| Basic settings | **Size**: `Three lines` / `1 line` · **Width**: `60` · **Boxes**: `1` | **Velikost**: `3 vrstice` / `1 vrstica` · **Širina**: `60` · **Oken**: `1` |
| Advanced settings | **List of previous answers under the question**: `Off` · **Disabled question**: `Off` · **Hide question for respondents**: `Off` | **Seznam odgovorov pod vprašanjem**: `Izklopljeno` · **Onemogočeno vprašanje**: `Izklopljeno` · **Skrij vprašanje za respondente**: `Izklopljeno` |

- Example (EN): `"If you could plan your perfect slow morning, what would it look like?"`
- Example (SL): `"Če bi lahko načrtovali svoje popolno, umirjeno jutro, kakšno bi bilo?"`

---

## 6. Število / Numeric input

| | EN | SL |
|---|---|---|
| Title | Numeric input | Število (vnos števila) |
| Hook | Exact numbers, with limits built in. | Natančna števila, z vgrajenimi mejami. |
| What it is | Used to enter numbers, with an optional unit field and limits (whole digits, decimals, min, max, a warning when exceeded). | Za vnos števil, z neobveznim poljem za enoto in omejitvami (cela mesta, decimalna mesta, min. in maks. vrednost, opozorilo). ⚑ |
| When to use | Counts, amounts, durations. | Števila, količine, trajanja. |
| Basic settings | **Integer digits / Decimal digits**: `4 / 0` · **Lower limit**: `1906` · **Upper limit**: `2012` · **Display limits**: `On` | **Št. celih mest / Št. decimalnih mest**: `4 / 0` · **Min.** ⚑: `1906` · **Maks.** ⚑: `2012` · **Prikaži meje pri izpolnjevanju**: `Vklopljeno` |
| Advanced settings | **Hide question for respondents**: `Off` · **Time settings (Timer)**: `None` · **Locked question for editing**: `Off` | **Skrij vprašanje za respondente**: `Izklopljeno` · **Časovne nastavitve (Timer)**: `Brez` · **Zaklenjeno vprašanje za urejanje**: `Izklopljeno` |

- Example (EN): `"In what year were you born?"` (empty input, no placeholder; small hint `"Min. 1906, max. 2012"` below; `role="status"` validation message when out of range: `"Please enter a year between 1906 and 2012."`)
- Example (SL): `"Katerega leta ste bili rojeni?"` (prazno polje brez namiga v polju; pod poljem prikaz `"Min. 1906, maks. 2012"` ⚑; ob vnosu zunaj razpona obvestilo `role="status"`: `"Vpišite letnico med 1906 in 2012."`)

---

## 7. Pogoj (IF) / Condition (IF)

| | EN | SL |
|---|---|---|
| Title | Condition (IF) | Pogoj (IF) |
| Hook | Answer one question, and the next one appears. | Odgovorite in pojavi se naslednje vprašanje. |
| What it is | Conditions (IFs) make sure only certain people answer certain questions. The condition is based on an answer to an earlier question; operators are =, ≠, >, ≥, <, ≤; questions between IF and ENDIF are shown only when it holds. | Pogoji (IF) zagotovijo, da na določena vprašanja odgovarjajo le določeni respondenti; vprašanja med IF in ENDIF se prikažejo le, ko je pogoj izpolnjen. |
| When to use | Follow-up questions for a subgroup; skipping what doesn't apply. | Dodatna vprašanja za podskupino; preskok nerelevantnega. |
| Settings heading | `Condition settings` | `Ključne nastavitve 1KA` |
| Basic settings | **Condition**: `Q1 = [1] (Coffee)` initially · **Display conditional content**: `If condition is met` | **Pogoj**: sprva `Q1 = [1] (Kavo)` ⚑ · **Prikaži vsebino pogoja**: `Glede na pogoj` |
| Condition types (`types` tab) | **Question**: `Answer to an earlier question, e.g. Q1 = [1]` · **Random groups**: `Groups by sequence number, e.g. for experiments` · **Calculation**: `Calculation based on answer values` · **Quota**: `Respondent limit: whole survey or one answer` · **Device**: `Computer, Phone, Tablet or Robot` · **Follow-up condition**: `IF→ on an answer option` | **Vprašanje**: `Odgovor na prejšnje vprašanje, npr. Q1 = [1]` · **Naključne skupine**: `Skupine po zaporedni številki (Število skupin), npr. za poskuse` · **Kalkulacija**: `Izračun na podlagi vrednosti odgovorov` · **Kvota**: `Omejitev števila respondentov za celotno anketo ali posamezen odgovor` · **Naprava**: `Računalnik, Telefon, Tablica, Robot` · **Nadaljevalni pogoj**: `IF→ pri odgovoru` |

- Driver question: repeats the 5-option single-answer drink question (`Coffee · Tea · Water · Something else · I don’t drink anything` / SL `Kavo · Čaj · Vodo · Kaj drugega · Ničesar ne spijem`). **Option 1 (`Coffee` / `Kavo`) is preselected on load.**
- Revealed follow-up for option 1 (`IF (1) Q1 = [1]`, **multiple answer**, note `"Several answers possible"` / `"Možnih je več odgovorov"`):
  - EN: `"What do you add to your coffee?"` — `Milk · Sugar · Other (please specify) · None of the above` (exclusive `"None of the above"`, same locking behavior as in the Multiple answer room)
  - SL: `"Kaj dodate kavi?"` — `Mleko · Sladkor · Drugo (dopišite) · Nič od navedenega`
- Revealed follow-up for option 2 (`IF (2) Q1 = [2]`, single answer):
  - EN: `"What kind of tea do you usually drink?"` — `Black tea · Green tea · Herbal tea · Fruit tea · Other (please specify)`
  - SL: `"Kakšen čaj običajno pijete?"` — `Črni čaj · Zeleni čaj · Zeliščni čaj · Sadni čaj · Drugo (dopišite)`
- Revealed follow-up for option 3 (`IF (3) Q1 = [3]`, single answer):
  - EN: `"What kind of water do you usually drink?"` — `Still · Sparkling · Other (please specify)`
  - SL: `"Kakšno vodo običajno pijete?"` — `Negazirano · Gazirano · Drugo (dopišite)`
- Options 4 (`Something else` / `Kaj drugega`) and 5 (`I don’t drink anything` / `Ničesar ne spijem`) reveal no follow-up.
- The Basic condition follows the selected drink, showing `Q1 = [2] (Tea)` or `Q1 = [3] (Water)` for the other branches. Options 4 and 5 show `No follow-up` / `Brez dodatnega vprašanja` ⚑.

---

## Header links, tooltips, and manual links

At widths up to 760 px, **Related links** / **Povezave** opens a list of the four destinations with their names visible. Escape closes it and returns focus to the button.

| Button | Glyph (EN / SL) | Tooltip label (with `" (opens in a new tab)"` / `" (odpre se v novem zavihku)"`) | URL (EN / SL) |
|---|---|---|---|
| 1KA | `1KA / SURVEYS` · `1KA / ANKETE` | `1KA – OneClickSurvey` · `1KA – EnKlikAnketa` | `https://www.1ka.si/d/en` · `https://www.1ka.si` |
| 1KA Panel | `1KA / PANEL` · `1KA / PANEL` | `1KA Panel` · `1KA panel` | `https://panel.1ka.si/en/` · `https://panel.1ka.si/` |
| CDI | `CDI / RESEARCH` · `CDI / RAZISKAVE` | `Centre for Social Informatics (CDI)` · `Center za družboslovno informatiko (CDI)` | `https://www.fdv.uni-lj.si/en/research/research-centres/department-of-sociology/centre-for-social-informatics` · `https://www.fdv.uni-lj.si/raziskovanje/raziskovalni-centri/oddelek-za-sociologijo/center-za-druzboslovno-informatiko` |
| WebSM | `WebSM / BOOK` · `WebSM / KNJIGA` | `WebSM` · `WebSM` | `https://websm.org/` |

- **Official 1KA manual links:**
  - Label: `"More in the official 1KA manual"` (EN) / `"Več v uradnem priročniku 1KA"` (SL).
  - Question-types manual (cards 1–6 and footer): `https://www.oneclicksurvey.com/d/help/manuals/question-types` (EN) / `https://www.1ka.si/d/pomoc/prirocniki/tipi-vprasanj` (SL).
  - Conditions user guide (IF card): `https://www.oneclicksurvey.com/d/help/user-guide/edit/questionnaire/conditions` (EN) / `https://www.1ka.si/d/pomoc/vodic-za-uporabnike/urejanje/vprasalnik/pogoji` (SL).
