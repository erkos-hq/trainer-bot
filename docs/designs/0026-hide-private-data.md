# Hide private data before a message goes to Claude

*   **Author:** ealmachado-eng
*   **Status:** Second version, waiting for the owner's approval
*   **Date:** 2026-12-29
*   **Card:** [#26](https://github.com/erkos-hq/trainer-bot/issues/26)

--------------------------------------------------------------------------------

## Overview

The trainer bot will read the Telegram chat between a personal trainer and the students, and work out what happened: a class was given, missed, cancelled or moved, or somebody paid. A Claude model does the reading. Claude runs on Anthropic's computers, so everything it reads leaves the owner's Mac.

This card builds the **cleaning**: code on the Mac that takes one message and replaces its private parts. A student's name becomes `Aluno7`, a health detail becomes `[SAUDE]`, and a CPF or a phone number becomes `[removido]`. Claude gets only the cleaned text. The text that the bot saves is made from the cleaned text, so apart from the names it has nothing that was hidden from Claude.

The card also changes the **instructions**, the text that tells Claude how to read a chat. They explain the code names, and their examples use them.

Nothing calls the cleaning yet. Two later cards will:

*   [Card #25](https://github.com/erkos-hq/trainer-bot/issues/25) measures how well Claude reads 40 invented chats. They have to go through the cleaning first. Otherwise it measures something that the bot never sends.
*   [Card #7](https://github.com/erkos-hq/trainer-bot/issues/7) connects the bot to the groups in Telegram. It cleans every message when it arrives.

[Design 0001](0001-read-one-chat.md) and [design 0030](0030-harden-the-reader.md) describe the **reader**, the code that asks Claude and checks the answer. Its code stays the same, apart from the instructions.

### The second version of this design

The cleaning was already built once, with the first version of this design. The reviewers stopped it, because emails, phone numbers and card numbers still got through. The code did what the design said, so the design was wrong. "Why the first build was stopped" has the details.

This version changes:

*   the rules for numbers, emails, links and usernames;
*   six other problems, see the second table under "Why the first build was stopped". Three of them are about nicknames and usernames;
*   the word lists: "Deciding words", "Beginnings of deciding words" and "Endings" are new, "Very common words" has one more word, `domingos`, and "Linking words" has 17 more, such as `forte`;
*   health details: a word such as `muito` or `forte` can stand inside them;
*   the instructions for Claude: card numbers, usernames, and what `[removido]` can hide;
*   the people who can have a username that nobody has registered: the bot now gets them, so that it can ask.

Everything else was already built and tested, and stays. This document describes the whole cleaning, so nobody has to know the first version. The code and the tests of the first build are on the branch of this card. The implementation plan names only what changes in them.

### What the owner approves with this document

*   The limits L1 to L5, and the lists of gaps and mistakes after them, under "What still gets through, and what is hidden by mistake".
*   The risk under "A name that points to the wrong person".
*   The new word lists "Deciding words", "Beginnings of deciding words" and "Endings", `domingos` in "Very common words", and in "Linking words" everything from `um` on.
*   What other cards have to do, under "What the other parts of the bot have to do".

### Words used in this document

| Word | Meaning |
| :- | :- |
| Card | One piece of work in the [list of the project](https://github.com/erkos-hq/trainer-bot/issues), with a number |
| Original | A message as a person wrote it in Telegram. The bot does not keep it |
| Version for Claude | The cleaned text of a message. It has code names and placeholders in place of the private parts |
| Entry | What the bot writes down about a class or a payment |
| Saved version | The text that the bot keeps as the proof of an entry. It is made from the version for Claude: names are back, and every placeholder is `[removido]` |
| Code name | `Aluno` with the number of a student, for example `Aluno7`, or `Treinador` for the trainer. It stands for a person, and Claude uses it in its answer |
| Placeholder | `[SAUDE]`, `[NUMERO]` or `[removido]`. It stands for hidden text. The instructions tell Claude not to write it into its answer. The bot also writes `[foto]` for Claude where a photo was. That hides nothing |
| Chat | One Telegram group with a student or a pair, or the private chat between the trainer and the bot |
| People of the chat | The trainer, and the students of this group. In the private chat of the trainer, all students |
| Registered | What the bot knows about a person: the number, the full name, nicknames and Telegram usernames. [Card #3](https://github.com/erkos-hq/trainer-bot/issues/3) builds the registration. Until then, the caller gives these details to the cleaning |
| Caller | The code that uses the cleaning: the script of card #25, and later the bot |
| Event | One thing in Claude's answer that happened. It has a **result**: a class was `given`, `missed`, `cancelled` or `moved`, somebody paid (`payment`), nothing has to be recorded (`nothing`), or the messages do not show what happened (`not_clear`) |
| `person`, `ask` | Two fields of an event. `person` is who it is about. `ask` is who the bot should ask if the result is `not_clear`. Both are a code name or empty (`null`) |
| Queue | Where the cleaned messages of a chat wait until the bot gives them to the reader (card #7) |
| `hide` | A list in Claude's answer with private texts that the cleaning missed. [Card #9](https://github.com/erkos-hq/trainer-bot/issues/9) removes them |
| Owner | The person who runs this project and approves this document |
| CPF, CNPJ | The Brazilian tax numbers of a person and of a company |
| RG, CNH | The Brazilian identity card and driving licence |
| Pix | The Brazilian system for instant payments. A **Pix key** is an address for receiving money. A **"copia e cola" code** is a long text that somebody copies into the bank app to pay |
| The brief | [`docs/brief.md`](../brief.md), the description of the whole project |
| The factory | How this repository builds a card: agents with fixed roles write the tests (test engineer), then the code (developer), and then others review it and check it once more (QA). After the tests are written, nobody can change them or the scenarios. [`factory/FACTORY.md`](../../factory/FACTORY.md) describes it |
| First build | The code and tests that were made with the first version of this design |
| Listed form | One of the forms in the table under "Fixed formats", such as a CPF, a phone number or an email |
| Known number | A number that was found by a form in the table "Fixed formats", such as a CPF or a phone number |
| Neighbour | What stands next to a private value, with only a sign or nothing between them |
| Group of digits | Digits that stand together without anything between them. `11 98765-4321` has three groups |
| Joined number | A row of digits with points, dashes or slashes between them, such as `22/12-123.456.789-00`. It begins and ends with a digit. A space, a comma or a line break ends it |
| In one piece | Digits that nothing separates, such as `22122026` |
| Piece | A row of letters, digits and most signs, without a space, a comma or a bracket. Links, emails and usernames are searched in it |
| Point | The character `.`, also where it is a full stop |
| Space | Only the character for a space. A line break and a tab are named separately |
| Deciding word | A word such as `não` or `hoje` that can decide if a class was cancelled. The list is under "Word lists" |

In the examples, Léo is the trainer. Ana Souza Dias has the number 7, the nickname `Aninha` and the username `@ana_souza`, and trains alone. Bruno Lima (8) and Carla Reis (9) are a pair in another group. The other students are Ana Lima (12), Vitória Rocha (14), Rosa Prado (15) with the nickname `Dê`, Marco Pires (16) with the nickname `Vi`, Dores Prado (18), Bia da Silva (19) and Paulo Reis (21). All people and messages are invented.

## The Problem

**Without this card, the bot would send every message to Claude as it was written.** The messages have names, illnesses, CPF and phone numbers of real people. Claude has to tell the people apart, but it needs no real name, illness, CPF or phone number to see that a class was given, missed or cancelled.

Names reach Claude in five places, and only the first two are part of a message:

| Place in the request | Example |
| :- | :- |
| The text of a message | `a Ana não vai hoje` |
| The author of a message | `Ana` |
| The name of the trainer | `Léo` |
| The list of students | `Bruno`, `Carla` |
| The weekly plan | `Ana`, Tuesday, 18:00 |

If only the messages were cleaned, every request would still have the real names.

**The saved texts have the same problem.** The brief says that no CPF and no health information is saved, even if somebody writes it in the chat.

**A mistake can cost somebody money.** A planned class counts as given and is charged if nobody says anything else. So if a cancellation is lost, the student pays for a class that did not happen. If it is recorded for the wrong person, somebody else does not pay for a class that did. This is why the cleaning never chooses between two people of a chat who have the same name.

**Hiding too much also does harm.** If a date, a time or an amount disappears, the bot cannot see which class was cancelled or how much was paid. It then has to ask a person, or it records something wrong, and somebody can pay the wrong amount. So this card has two aims that work against each other: hide what is private, and keep what the bot needs.

### Why the first build was stopped

| Message | What Claude got from the first build | Why |
| :- | :- | :- |
| `pix maria@example.com/11987654321` | `pix maria@example.com/[removido]` | An email counted only if everything between two spaces was one email |
| `me liga 11 98765 4321,18h` | the same text | A number did not count if a sign and a digit follow it |
| `vence dia 11 4111 1111 1111 1111` | `vence dia [removido] 1111 1111` | The first form from the left won. `11 4111 1111` looks like a phone number, and the rest of the card was not searched again |
| `maria@example.com.Não vou hoje` | `[removido] vou hoje` | The email took the word after the full stop. "I am not coming today" became "I am coming today" |

The first two have the same cause: **the rules looked at the text around a private value, and if it looked unusual, they gave up and let the whole value through.** The first version tried to list every sign that can stand there, and no such list is ever complete. Few of its tests had another character directly next to a value, so they did not show it.

The reviewers also found six other problems. All of them are fixed in this version:

| Problem in the first build | Example | Now |
| :- | :- | :- |
| Some invisible characters and keycap digits stayed inside a word or a number, so it was not found | A CPF in keycap digits (`1️⃣`) | Invisible characters disappear, apart from those that emoji need, and `1️⃣` becomes `1` |
| Styled letters and full-width signs were not all made normal | `ℂarla`, an email with `＠` | They become normal ones. `2ª`, `1º` and `m²` stay |
| A saved text, which has real names, could be given to Claude again without an error | `alreadyCleaned(toSave(…))` | It does not compile, as long as the text still has its type. A text that comes back from storage has lost it (S40) |
| A nickname with a sign inside was not found | `o J.P. não vem` | `o Aluno8. não vem`, if `J.P.` is registered for Bruno |
| A username that starts with `_` stayed | `fala com @_maria.souza` | `fala com [removido]` |
| The registered username of a student from another group was taken for a first name in this chat | `@carla` belongs to somebody else, and a Carla is in this chat | `[removido]` |

## Goals

*   **G1. Names are replaced.** Every registered name in a message becomes the code name of this person. It becomes `[removido]` if it is not clear who is meant, or if the person is not in this chat. The bot then learns where it stood and who it can be. The author, the trainer, the students and the weekly plan get code names too. The known kinds of names that still get through are under "What still gets through, and what is hidden by mistake".
*   **G2. A value in a listed form is hidden, whatever sign touches it.** The forms are in the table "Fixed formats", for example a CPF, a phone number, a card number, an email, a link, or the username of somebody who is not in this chat. Any other joined number with 8 digits or more becomes `[NUMERO]`, if it is not a date, a time or an amount. The exceptions are the limits L1 to L5 under "What still gets through, and what is hidden by mistake". Nobody can promise that there are no others.
*   **G3. Dates, times and amounts stay,** also directly next to a hidden value, if they can be told apart from it. A hidden number leaves nothing that looks like another time or amount. Where the same digits can be a private number or a date, a time or an amount, the number is hidden, apart from L1 and L5. The known mistakes are in the same place as the limits.
*   **G4. Health details with a word of the list are hidden.** The words of a fixed list become `[SAUDE]`, together with a body part that belongs to them. The rest of the sentence stays, so `não vou, estou com dengue` is still a cancellation.
*   **G5. A typed code name or placeholder has no effect.** It becomes `[removido]`, so nobody can use one to write in the name of somebody else. The ordinary word `Treinador` is an exception: it stays, in small letters.
*   **G6. The saved version is made only from the version for Claude.** `toSave` puts back only the names that stand behind code names. So the saved version has no word of the lists "Health words" and "Phrases" and no `[SAUDE]`. The only exception is a person whose name is such a word, for example Dores ("pains").
*   **G7. A code name in Claude's answer leads to exactly one person.** An answer about `Aluno1` is never about student 12.
*   **G8. A failure contains nothing of the text.** If a message cannot be cleaned, the result says only that, and why.
*   **G9. Claude's instructions fit the cleaned chats.** They explain the code names, use them in every example, and say what to do if a name is hidden or only `ele` or `ela` ("he" or "she") is left. They also ask Claude for every private part that the cleaning missed, so that the bot does not save it.
*   **G10. A deciding word next to a link, an email or a username stays,** if a sign stands between them: `maria@example.com.Não vou hoje` becomes `[removido].Não vou hoje`. W4 says where this applies.

**How it is measured:** the card asks for at least 50 invented messages that the owner has checked. [The feature file](../../features/0026-hide-private-data.feature) has more than 180, and each has to give exactly the texts that are listed for it. Among them are ordinary messages in which nothing may change, and examples of what still gets through. For G2 and G3, a new test puts every kind of value directly next to every kind of neighbour (S35). G7, G8 and G9 have scenarios and unit tests of their own.

## Non-Goals

*   Telegram, the queue, storage, and the calls of the cleaning (card #7).
*   Removing what Claude finds in `hide` (card #9), and the questions of the bot ([card #11](https://github.com/erkos-hq/trainer-bot/issues/11)).
*   Measuring how well Claude reads cleaned chats (card #25).
*   The registration of names and nicknames (card #3), and the text of the notice in the group, which says what still reaches Claude ([card #5](https://github.com/erkos-hq/trainer-bot/issues/5)).
*   Finding documents such as RG and CNH, home addresses, bank accounts and passwords by a rule of their own. With 8 digits or more, joined only by points, dashes or slashes, they are hidden as a long number. The others depend on the words around them, and are easier to get wrong. Claude is asked to name them in `hide`.
*   Photos and receipts. The brief plans them for the second release, 0.2.
*   Correcting spelling mistakes, and finding names that nobody registered.
*   Cleaning older messages again when a name or a word is added to a list.
*   Making the data anonymous. A name is only replaced by a number, and whoever has the list of students can connect the two.
*   An outside package, a second program, or a model on the Mac. The card rules them out. A local model can be added later.
*   Body parts after a slash or a comma: `dor no joelho/quadril` gives `[SAUDE]/quadril`. A body part alone is no health detail.
*   Telling the trainer that a date or an amount was hidden together with a number. The saved text shows the same `[removido]` for both.

## Changes to the Card, and Decisions

### What changed since the card was written

The owner made these decisions on 28 December 2026, while this design was made. The card gets the same changes.

| Number of the criterion on the [card](https://github.com/erkos-hq/trainer-bot/issues/26) | The card first said | Now |
| :- | :- | :- |
| 1 | Capital letters and accents make no difference | The same, with two exceptions. A very common word such as `Dê` or `Vi` is a name only if it is written exactly like the registered name. If it is written like that at the start of a sentence, it becomes `[removido]`, because the first word of a sentence often has a capital letter in any case. The name of a student from another group that is also an ordinary word, such as `Vitória`, is hidden only with a capital letter |
| 1 | A name becomes the student's number | If two people of the chat have this name, it becomes `[removido]`, because a guess could charge the wrong person |
| 2 | The saved text has the registered name | It has the first name, or the full name if another person has the same first name |
| 6 | CNPJ, phone, email, Pix and card numbers are hidden | Links and Telegram usernames too. A registered username becomes the student's number. In the limits L1 to L5, a part of the value or all of it can stay, for example the area code in `22,11 3333 4444`, or all of `123,456,789-00` |
| 9 | A typed placeholder becomes `[removido]` | The same, but the ordinary word `Treinador` stays, in small letters |
| 10 | Every kind of message is cleaned before it goes to Claude | This card shows that the cleaning follows its rules, with the messages in the feature file and with random texts. Card #7 shows that every message goes through it. The bot's own messages are an exception: the bot writes them with code names from the start, so they are not searched for names |
| 11 | If the cleaning fails, nothing is saved, sent or logged. The bot keeps the sender and the time | This card shows that a failure contains nothing of the text. Card #7 shows that nothing is saved or sent, and also keeps the chat and the number of the message, so that the trainer can find it in Telegram |
| "Decided": no place has both a name and the sign of a health problem | No exact rule | The rule in G6, which a test can check. It does not cover a name that the bot does not know, as in `minha filha Paula tá com febre`. There, Claude is asked to name `Paula` in `hide`, and card #9 removes it |

### What the owner decided for the second version

All decisions are from 28 and 29 December 2026. The reasons, and what else was possible, are under "Options for the second version".

| Question | Decision | Rule |
| :- | :- | :- |
| A number to hide runs into a time or an amount | The number is hidden | N1 |
| The promise that this document lists every gap | It is replaced by G2. The lists of gaps now describe kinds of gaps, with examples | L1 to L5 |
| `paguei dia 22 4111 1111 1111 1111` | All of it is hidden, also the 22 | N1 |
| `dia 22/12,11 3333 4444` | Only the date stays: `dia 22/12,[removido]` | N2 |
| `supino 1.100 120 150 20` | The amount stays: `supino 1.100 [removido]` | N2 |
| `aula dia 22/12 2030-2130` | The date stays, and the rest is hidden, because it can be a phone number | N2 |
| `insta@mariasilva` and `maria.souza@gmail` | Both are hidden | Table "Fixed formats" |
| `3x5@rpe8` | It stays, and so does `18h@mariasilva` | L3 |
| A deciding word next to a link, an email or a username | It stays, if a sign stands between them. In a link or a username, only at its end | W4 |
| `,50` or `:30` directly after a hidden number | It is hidden too | N5 |
| Signs inside a number | An underscore and a line break count, a comma does not | L4 |
| The six other problems that the reviewers found | All of them are fixed in this card | |
| `a @carla_reis99 não vem hoje`, if nobody has registered this username | The bot gets everybody of the chat who has no registered username, and card #7 asks | `hiddenPeople` |
| `me liga 11 987 654 321` | It is hidden, also with `55` before it. Without an area code it stays | Table of forms |
| `tô passando muito mal` and `dor forte no joelho` | The whole detail is hidden. `torci ontem o tornozelo` stays | "Health details" |
| The other gaps that the security reviewer found | Five are closed, and seven are named as gaps | L1, L2, and the table of gaps |

## Open Questions

None.

## Critical User Journeys (CUJs)

In these journeys a person writes in Telegram, and the bot uses the cleaning on behalf of the owner. If nothing else is said, the message is in Ana's group, and there is no second Ana.

### CUJ 1: A name in the text (G1, G6)

*   **Given**: Ana is student number 7, with the nickname `Aninha`.
*   **When**: somebody writes `a ana não vai hoje`, or `a Aninha não vai`.
*   **Then**: Claude gets `a Aluno7 não vai hoje`, or `a Aluno7 não vai`.
*   **And**: the saved text is `a Ana não vai hoje`, or `a Ana não vai`.

### CUJ 2: It is not clear who is meant (G1)

*   **Given**: the trainer writes in private, and two students are called Ana: Ana Souza Dias (7) and Ana Lima (12).
*   **When**: the trainer writes `a Ana faltou`.
*   **Then**: Claude gets `a [removido] faltou`, and the bot learns that this `[removido]` can be `Aluno7` or `Aluno12`, so that it can ask.
*   **And**: `a Ana Lima faltou` becomes `a Aluno12 faltou`.

### CUJ 3: Somebody from another group is mentioned (G1, G9)

*   **Given**: Bruno is a student of another group.
*   **When**: the trainer writes `o Bruno cancelou, então começo no horário` in Ana's group.
*   **Then**: Claude gets `o [removido] cancelou, então começo no horário`, and its instructions say that this is no reason to choose Ana.
*   **And**: the bot learns that this `[removido]` is a person who is not in this chat. For a username that nobody has registered, see CUJ 13.

### CUJ 4: A health detail (G4, G6)

*   **Given**: Ana cannot come because she is ill.
*   **When**: she writes `não vou, estou com dengue`, or `estou com dor no joelho, não vou`.
*   **Then**: Claude gets `não vou, estou com [SAUDE]`, or `estou com [SAUDE], não vou`.
*   **And**: the saved text has `[removido]` in place of `[SAUDE]`.
*   **And**: words such as `forte` and `muito` make no difference: `tô com dor forte no joelho, não vou` becomes `tô com [SAUDE], não vou`, and `tô passando muito mal, não vou` becomes `tô [SAUDE], não vou`.
*   **And**: words such as `forte` and `muito` make no difference: `tô com dor forte no joelho, não vou` becomes `tô com [SAUDE], não vou`, and `tô passando muito mal` becomes `tô [SAUDE]`.

### CUJ 5: A CPF, a phone number or a Pix code (G2)

*   **Given**: a message has a number, an email, a link or a code of the kinds in G2.
*   **When**: it is cleaned.
*   **Then**: all of it becomes `[removido]`, also a CPF with wrong check digits, and the rest of the message stays.
*   **And**: the signs around it do not change this, apart from the limits L1 to L5. `me liga 11 98765 4321,18h` becomes `me liga [removido],18h`, and `pix maria@example.com/11987654321` becomes `pix [removido]/[removido]`.
*   **And**: the digits can be grouped as in the table of forms under "Fixed formats": `me liga 11 987 654 321` becomes `me liga [removido]`. With a `+` before it, any grouping counts, if the number has 8 to 15 digits and no slash between them: `liga +351 91 234 56 78 hoje` becomes `liga [removido] hoje`.
*   **And**: any other joined number with 8 digits or more becomes `[NUMERO]`.

### CUJ 6: Dates, times and amounts (G3)

*   **Given**: an ordinary message, for example `paguei 900,50 de dezembro`, `dias 22/12 26/12 29/12`, `dias 22 24 26 28 não vou`, `amanhã às 18h30` or `aula dia 22/12 das 20:30 às 21:30`.
*   **When**: it is cleaned.
*   **Then**: Claude gets the same text.
*   **And**: a date, a time or an amount directly next to a private value stays too, apart from L2: `pix 22/12-123.456.789-00` becomes `pix 22/12-[removido]`, `dia 22/12,11 3333 4444` becomes `dia 22/12,[removido]`, and `paguei 900,50-maria@example.com` becomes `paguei 900,50-[removido]`.
*   **And**: if the same digits can be a private number or an amount, they are hidden, apart from L1 and L5. `dia 22/12 2640 2480` becomes `dia 22/12 [removido]`. This is a known mistake.

### CUJ 7: Somebody types a code name or a placeholder (G5)

*   **Given**: Ana knows how the bot writes.
*   **When**: she writes `o Aluno2 faltou` or `[SAUDE]`.
*   **Then**: Claude gets `o [removido] faltou` or `[removido]`.
*   **And**: `Treinador, hoje não vou` becomes `treinador, hoje não vou`.

### CUJ 8: Claude's answer leads to the right person (G7)

*   **Given**: the students 1 and 12 exist.
*   **When**: Claude answers about `Aluno1`.
*   **Then**: the bot gets student 1. A code name that nobody has gives no person.

### CUJ 9: A message cannot be cleaned (G8)

*   **Given**: a message comes from a chat with a student who is not registered, or the cleaning stops with an error. It also stops if the text is missing, or if it has more than 10,000 characters.
*   **When**: it is cleaned.
*   **Then**: the result is "not cleaned", with one of two fixed reasons and nothing of the text.
*   **And**: if the list of people itself has a mistake, no cleaning can be created. The error has the number of the student and not the name.

### CUJ 10: The whole request has no real name (G1, G9)

*   **Given**: Ana's message is cleaned, and `toReaderChat` makes the chat for the reader.
*   **When**: the chat is read.
*   **Then**: the request to Claude has no registered name in any field.

### CUJ 11: A name is also an ordinary word (G1)

*   **Given**: Rosa and Marco train as a pair, and `Vi` is a nickname of Marco. `Vi` also means "I saw".
*   **When**: Rosa writes `Vi a mensagem, hoje não vou` ("saw the message, not coming today").
*   **Then**: Claude gets `[removido] a mensagem, hoje não vou`, and the bot learns that this `[removido]` can be Marco. So the cleaning does not name the wrong student because of a capital letter.
*   **And**: `vi a mensagem` in small letters stays as it is.

### CUJ 12: A deciding word next to a link, an email or a username (G10)

*   **Given**: Ana writes a link, an email or a username, and leaves out the space after it.
*   **When**: she writes `maria@example.com.Não vou hoje`, or `instagram.com/exemplo.não vou hoje`.
*   **Then**: Claude gets `[removido].Não vou hoje`, or `[removido].não vou hoje`. So the cancellation is not lost.
*   **And**: the word before an email or a link stays too: `hoje não.maria@example.com` becomes `hoje não.[removido]`, and `hoje não@mariasilva` becomes `hoje não[removido]`.
*   **And**: a full stop before a username is no part of it: `hoje não vou.@ana_souza` becomes `hoje não vou.Aluno7`.
*   **And**: a name there becomes a code name as usual: `manda pra maria@example.com.Ana não vai hoje` becomes `manda pra [removido].Aluno7 não vai hoje`.

### CUJ 13: A username that nobody has registered (G1)

*   **Given**: Bruno and Carla train as a pair. Carla has a username in Telegram, but nobody has registered it.
*   **When**: Bruno writes `a @carla_reis99 não vem hoje`.
*   **Then**: Claude gets `a [removido] não vem hoje`. The bot learns that this can be Carla or the trainer, because the two have no registered username, and that it is not Bruno. So card #7 can ask, and the cancellation is not lost.

## Technical Plan (Architecture)

### Where the cleaning sits

```text
 original ──► [clean] ──► version for Claude ──► [toReaderChat] ──► reader ──► Claude
 (never kept)    │                 │                                              │
                 │                 │                                            answer
                 ▼                 ▼                                  ┌───────────┴──────────┐
          not cleaned:      remove hide ◄─────────────────────────── hide             person: Aluno7
          a reason, and            │                                                         │
          nothing of the text      ▼                                                         ▼
                               [toSave] ──► saved version                       [whoIs] ──► student 7
```

This card builds the parts in brackets. With the text for Claude, `clean` also gives `hiddenPeople`, which says where a person was hidden. Three parts are not in the picture: `createCleaning`, which makes `clean`, `toSave` and `whoIs` from the list of people; `alreadyCleaned`, which gives a text its type back between "remove hide" and `toSave`; and the new instructions, which the reader sends.

The reader exists. Card #7 brings the queue, which stands between `clean` and `toReaderChat`, and the storage. Card #9 brings "remove hide".

The order is fixed: clean, queue, read, remove `hide`, make the saved version. `hide` quotes the version for Claude word for word, so it has to be removed before the names are back. Otherwise it may not be found, and a health detail stays next to a name.

A message is cleaned **once**. A second cleaning would take the bot's own `Aluno7` for a typed one and hide it. So TypeScript refuses it, as long as the text still has its type. A text that comes back from storage has lost it, see `alreadyCleaned`.

### The parts

The cleaning is a new folder, `src/cleaning/`, with six files. `clean.ts` is the only entrance. `text.ts` has the tools that all rules share, and `names.ts`, `numbers.ts`, `addresses.ts` and `health-details.ts` have the rules. `createCleaning` gets the trainer, **all** registered students and the username of the bot, checks them, and gives back three functions. One cleaning is enough for all chats, because `clean` also gets the numbers of the students of the chat:

```ts
export interface Student { number: number; name: string; nicknames: readonly string[] }
export interface Trainer { name: string; nicknames: readonly string[] }

/** A text that Claude may read. */
export type ForClaude = string & { readonly [forClaude]: true };
/** A text that the bot may save. */
export type ForSaving = string & { readonly [forSaving]: true };
/** Any other text. */
export type Original<T extends string> = T extends ForClaude | ForSaving ? never : T;

/** A [removido] that stands for a person. */
export interface HiddenPerson {
  at: number;           // where this [removido] starts in the version for Claude
  possible: string[];   // the code names that are possible. None: nobody of this chat
}
export type Cleaned =
  | { cleaned: true; text: ForClaude; hiddenPeople: HiddenPerson[] }
  | { cleaned: false; reason: string };

export interface Cleaning {
  /** `here` has the numbers of the students of this chat. In the private chat of the trainer, these are all. */
  clean: <T extends string>(original: Original<T>, here: readonly number[]) => Cleaned;
  toSave: (text: ForClaude) => ForSaving;
  whoIs: (codeName: string) => Student | 'trainer' | null;
}
/** `bot` is the username of the bot in Telegram, without the @. */
export function createCleaning(trainer: Trainer, registered: readonly Student[], bot: string): Cleaning;
```

The same file has two more functions, which need no list of people:

```ts
/** A chat before the code names are put in. It has no field for a real name. */
export interface CleanedChat extends Pick<Chat, 'kind' | 'now'> {
  students: readonly number[];
  plan: readonly (Pick<PlannedClass, 'weekday' | 'time'> & { students: readonly number[] })[];
  earlierMessages: readonly CleanedMessage[];
  newMessages: readonly CleanedMessage[];
}
export interface CleanedMessage extends Pick<Message, 'id' | 'at'> {
  from: number | 'trainer' | 'bot';
  text: ForClaude;   // with a photo, this is the text under it, and it can be empty
  photo: boolean;
}
export function toReaderChat(chat: CleanedChat): Chat;
/** Does not compile for a saved text. */
export function alreadyCleaned<T extends string>(text: T extends ForSaving ? never : T): ForClaude;
```

*   **A username is a nickname that starts with `@`,** for example `@ana_souza`.
*   **`toReaderChat`** makes the chat for the reader. It takes numbers and not names, and writes the code names into every field: author, trainer, students and plan. So a caller that uses it cannot send a real name in one of these fields, and TypeScript refuses a text that was not cleaned. For a photo it writes `[foto]` before the text, as design 0001 says. The mark is not part of the stored text, so the places in `hiddenPeople` stay right. `Chat`, `Message` and `PlannedClass` are the types of the reader in `src/reader/chat.ts`.
*   **`hiddenPeople`** has one entry for each `[removido]` that stands for a person, in the order of the text. For `a Ana faltou` in the private chat it is `[{ at: 2, possible: ['Aluno7', 'Aluno12'] }]`. The bot does not have the original afterwards, so it cannot find this out later. Cards #7 and #11 use it.
    *   *A name with possible people*: it is one of them, or only an ordinary word.
    *   *A username that nobody has registered*: `possible` has everybody of this chat who has no registered username, with the trainer. It is one of them, or somebody else.
    *   *No possible people*: it is nobody of this chat, or only an ordinary word. A code name that somebody typed has such an entry too.
    *   *No entry*: everything else that was hidden, for example an email, an illness or a placeholder that somebody typed. A name or a username inside a link or an email has no entry either.
    *   `at` belongs to exactly the text that `clean` returned. Whoever changes this text has to move the places too.
*   **`ForClaude` and `ForSaving` are normal texts** when the program runs. They exist so that TypeScript refuses a program that saves the version for Claude, that makes a saved version from an original, or that cleans a text twice.
*   **`alreadyCleaned`** gives a text its type back, and does nothing else.
    *   *What it is for*: a text that was cleaned before and lost its type, because it was stored or changed, for example when card #9 removes the parts in `hide`. It is also for the bot's own messages, which the bot writes with code names.
    *   *What it is never for*: a message that arrives, and a saved text, because that has the real names. A text of the type `ForSaving` does not compile there.
    *   *What no type can catch*: a saved text that comes back from storage is a plain text, and TypeScript also accepts `as ForClaude`. So the review of every later card looks at each of the two.
*   **If somebody is registered or gets a nickname,** the bot calls `createCleaning` again and uses the new cleaning for all chats.

The code of the reader does not change. It still accepts any text, so a caller that does not use `toReaderChat` can still send a real name. Card #7 has to show that every message goes through the cleaning.

### All kinds of text in one table

This table is a summary. Where it says less than the sections after it, those sections apply.

| In the message | Claude gets | The bot saves |
| :- | :- | :- |
| A name that fits exactly one person of this chat | `Aluno7`, or `Treinador` | the first name, or the full name if another person has the same first name |
| A name that fits several people of this chat | `[removido]`, with an entry in `hiddenPeople` | `[removido]` |
| A name that is a very common word, written exactly like the registered name, at the start of a sentence | `[removido]`, with an entry in `hiddenPeople` | `[removido]` |
| A name that fits only students from other groups | `[removido]`, with an entry in `hiddenPeople` | `[removido]` |
| A registered username of a person of this chat | `Aluno7`, or `Treinador` | as for a name |
| A registered username of a student from another group | `[removido]`, with an entry in `hiddenPeople` | `[removido]` |
| A typed code name: `Aluno2`, `aluno-2` | `[removido]`, with an entry in `hiddenPeople` | `[removido]` |
| A typed placeholder: `[SAUDE]`, `[NUMERO]`, `[removido]`, `[foto]` | `[removido]` | `[removido]` |
| The word `Treinador`, in any spelling | `treinador` | `treinador` |
| CPF, CNPJ, phone, card number, email (also without its ending), link, Pix key, "copia e cola" code, 10 digits or more in one piece, ten or more single digits in a row | `[removido]` (limits: L1 to L5) | `[removido]` |
| The username of the bot, such as `@treino_bot` | `bot` | `bot` |
| A username that nobody has registered | `[removido]`, with an entry in `hiddenPeople` | `[removido]` |
| Any other joined number with 8 digits or more | `[NUMERO]` | `[removido]` |
| A date, a time, an amount, also directly next to a hidden value | stays, if it can be told apart from this value (N2 to N5, W6), and apart from L2 | the same |
| A health detail | `[SAUDE]` | `[removido]` |
| Everything else | stays, apart from step 1 below | the same |

### How the rules work together

1.  The text is made uniform, in this order:
    1.  Styled and full-width characters, such as `𝐀`, `ℂ`, `７` and `＠`, become normal ones. Every letter, every digit and the signs from U+FF01 to U+FF5E get the form NFKC. `ª`, `º` and letters that are also emoji, such as U+2139, stay. For the whole text, NFKC would change `2ª feira`, `1º` and `m²`.
    2.  Every other kind of line break becomes a normal one: a carriage return with or without a line feed, U+000B, U+000C, U+0085, and the Unicode groups `Zl` and `Zp`. If they were only removed, two words would become one.
    3.  Invisible characters disappear. These are the groups `Cc` and `Cf` and the property `Default_Ignorable_Code_Point`, except line breaks, tabs, U+200D and U+FE0F. The joiner U+200D stays only in emoji: before it stands a character with the Unicode property `Extended_Pictographic`, a skin tone (`Emoji_Modifier`) or U+FE0F, and after it one with `Extended_Pictographic`.
    4.  Special spaces (`Zs`) become normal ones, and every kind of dash (`Pd` and U+2212) becomes `-`.
    5.  Accents get one form (Unicode NFC), because the steps before can leave a letter and its accent as two characters.
    6.  Every accent or other mark (`\p{M}`) that is still a character of its own disappears, except U+FE0F directly after an `Extended_Pictographic`. So the keycap digit `1️⃣` becomes `1`, and `❤️` stays.
2.  Every rule looks at this text, and only **marks** what it wants to replace. No rule sees the result of another one. There is one exception: the rule for other long numbers looks at what the known numbers leave of a row, see N4. It stays inside `numbers.ts`.
3.  If two marks overlap, they become one mark over both places, with the result of the rule that comes first in this list:
    1.  "copia e cola" codes
    2.  links, emails, random Pix keys and usernames
    3.  CPF, CNPJ, card and phone numbers, and the forms "In one piece" and "One by one" under "Fixed formats"
    4.  typed code names and placeholders, and the word `Treinador`
    5.  names
    6.  other long numbers
    7.  health details
4.  Everything is replaced at once. A code name gets a space if it would touch a letter or a digit: `Ana18h` becomes `Aluno7 18h`, and not `Aluno718h`.

This is why `ana.souza@example.com` becomes `[removido]`, and not `Aluno7.souza@example.com`.

Words are whole rows of letters, with accents. So `Ana` is not found in `banana`, and `dor` not in `treinador`.

### Names

#### What counts as a name of a person

*   **The first name,** alone or followed by other parts of the registered name: `Ana`, `Ana Dias`, `Ana Souza Dias`. A surname alone does not count. The other parts can stand in any order. A part that is in the list "Very common words", such as `da`, `dos` or `e`, counts in small letters only if another part of the name follows: all of `Bia da Silva` is replaced, but in `a Bia da academia` only `Bia`.
*   **A nickname,** as a whole. In a nickname, the characters that stand between its words in the registered nickname count too. So `J.P.` and `ju_fit` are found as they were registered. `JP` and `J P` are other nicknames, and a full stop at the end stays. If `J.P.` is a nickname of Bruno, `o J.P. não vem` becomes `o Aluno8. não vem`.
*   **How the words of a name or a nickname are joined:** only one or two spaces or dashes, or one apostrophe, stand between them. In `só a Ana. Dias 22 e 24 viajo`, only `Ana` is a name, and all of `Ana D'Ávila` is one.
*   **After an `@`,** in this order:
    1.  the bot itself, which becomes `bot`;
    2.  a registered username of this chat, which becomes the code name;
    3.  a registered username of another group, which becomes `[removido]`, also if it is a first name in this chat;
    4.  a name, by the rules under "Who is meant". It counts only if the whole username is the first word of it: `@Ana Lima` is Ana Lima, but not `@ana.costa` or `@ana_costa`. The exceptions below do not apply there, so `oi @vi` is about Vi;
    5.  everything else becomes `[removido]`. Nobody has registered this username, so everybody of this chat who has no registered username is possible, also the trainer.

    If a letter or a digit stands directly before the `@`, it is no username. So `oi@ana_souza` is an email without its ending, and becomes `[removido]`.

#### How a name is compared

Capital letters and accents make no difference. One exception: `ç` in a message is not `c`, so `março` is not the name `Marco`. The other way round it fits: `conceicao` is `Conceição`.

#### Who is meant

The rules are used in this order:

1.  The longest name wins. In the group of Ana Souza Dias, `a Ana Lima pediu` is about Ana Lima from another group.
2.  If it fits people of this chat, only they count. One person gives the code name, several give `[removido]`.
3.  If it fits only people from other groups, it becomes `[removido]`.

#### Three exceptions, because some names are also words

| Which names | Rule | Example |
| :- | :- | :- |
| First names and nicknames in the list "Very common words", such as `Dê`, `Vi` or `Marco` | They count only if they are written exactly like the registered name. If they are, and they stand at the start of a sentence, they become `[removido]` | `paguei 900,50 de dezembro` stays, `a Dê não vai` is about Dê, `Dê não vai` gives `[removido] não vai`, and `vi a aula` stays |
| First names and nicknames of students **from other groups** in the list "Ordinary words", such as `Vitória` | They count only with a capital letter | `foi uma vitória esse treino` stays, `a Vitória vem comigo` is hidden |
| A surname that is a very common word, such as `Dias` | It counts only with a capital letter, or if another part of the name follows, as above | `a Ana dias 22 e 24 não vem` becomes `a Aluno7 dias 22 e 24 não vem` |

**The start of a sentence** is the start of the message or of a line. It is also every place where the last character before the word, ignoring spaces, is not a letter, a digit or one of `, ; - / & )`. So after a full stop, a colon, a quotation mark or an emoji, a sentence starts. The rule prefers a question that is not needed to a class that is charged to the wrong person.

The first two exceptions apply only to a single word. If another part of the name follows, it is always the name, in any spelling: `Marco Pires não vai` and `o marco pires não vai` are about Marco, and `vitória rocha` from another group is hidden.

All other first names and nicknames are replaced wherever they stand, with or without a capital letter. A student of this chat who is called Rosa is found in `garrafa rosa` too.

### Typed code names and placeholders

`Aluno2`, `ALUNO2`, `aluna2`, `aluno-2`, `aluno_2`, `[SAUDE]`, `[saúde]`, `[NUMERO]`, `[removido]` and `[foto]` become `[removido]`. With a space, `aluno` is an ordinary word and the number is a number: `tenho outro aluno 18h`, `cobro de cada aluno 100 reais` and `aluno 2 cancelou` stay. Claude could still take `aluno 2` for `Aluno2`. Against this, the author comes from Telegram and not from the text, and the instructions say that a code name is one word. Whether Claude follows them is not tested here.

The bot's own `[foto]` comes from `toReaderChat`, after the cleaning.

### Fixed formats

All of these become `[removido]`:

| Kind | What is found |
| :- | :- |
| "Copia e cola" code | From `000201` to the last `6304` with four hexadecimal characters in the same paragraph, which ends at the next empty line. Without this end the code is damaged. Then it goes to the end of its line, if `br.gov.bcb.pix` is in it. If not, `000201` is an ordinary number: `recibo 000201, hoje não vou` stays. The last `6304` counts and not the first, because a phone number inside the code can contain `6304` |
| Link | It starts with `http://`, `https://` or `www.`, or it is an address with `.br` in it, or an address with an ending of the list "Endings", then one of `/ : ? #`, and a slash there or later. An example is `instagram.com/exemplo`. No letter or digit may stand directly before `www.` or directly after `.br` |
| Email | A name, an `@` and an address. The name has letters, digits and `. _ % + -`, and does not begin with one of these signs. The address has letters, digits, points and dashes, and ends with a point and only letters. So `3x5@102.5kg` stays. A letter, a digit or `_` stands directly before the `@`. With another sign there, it is an email only if its address ends with `.com`, `.net`, `.org` or `.br`: in `não vou.@ana_souza`, a username follows the full stop |
| Email without its ending | A name as above that ends with a letter, a digit or `_`, an `@`, and three or more letters, digits, `_`, `-` or points. The first one is a letter or `_`: `maria.souza@gmail`, `insta@mariasilva`. A point belongs to it only if a letter follows, so all of `insta@maria_clara.souza` is hidden, and `maria.souza@gmail.18h` gives `[removido].18h`. It starts at the first letter of the name that has no letter or digit directly before it: `1640.maria.souza@gmail` gives `1640.[removido]`. Without such a letter it is no email, so `3x5@rpe8` stays. `tod@s` stays too |
| Username | `@`, any number of `_`, and a letter, and then letters, digits, `_` and points. Points at the end do not belong to it. No letter or digit stands directly before the `@` |
| Random Pix key | 8, 4, 4, 4 and 12 hexadecimal characters with a dash between them, also directly next to letters and digits |
| CPF | 11 digits in groups of 3-3-3-2 |
| CNPJ | 14 digits in groups of 2-3-3-4-2. With letters: with its usual points and slash, also directly next to letters and digits, or in one piece if the check digits are right |
| Card number | Groups of 4-4-4-4 or 4-6-5 |
| Phone number | With or without area code, as in the table of forms below. With a `+` before it, the number of any country. After the `+` there can be a space, a `(`, or both. With a space, the `+` counts only if no digit stands before it, directly or with a space between them: `supino 60 + 100 120 140` stays. If a form of Brazil or a card fits too, the longer one counts, but a number that begins with `+55` ends where its form ends |
| In one piece | 10 digits or more |
| One by one | 10 or more single digits, always with the same sign between them, as in a CPF that somebody dictates: `1 2 3 4 5 6 7 8 9 0 0` or `1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 0`. The sign is a space, a point, a comma, a dash or a slash. After each sign there can be one space or none, so `1, 2, 3,4` is one row. A row of dates such as `1/2 3/2 5/2 8/2 9/2` has two kinds of signs and stays |

#### The table of forms

The groups of a card, a CNPJ without letters, a CPF and a phone number are in this table. A gap between two groups has 1 to 4 of these characters: a space, a line break, `. _ - / ( )`. It can stand only at the places in the second column. Apart from the last but one form, the digits may also be written together.

| Form, in this order | A gap can stand after digit | Digits | Condition |
| :- | :- | -: | :- |
| Card | 4, 8, 12 | 16 | |
| Card | 4, 10 | 15 | |
| CNPJ | 2, 5, 8, 12 | 14 | |
| Mobile phone with 55 | 2, 4, 5, 9 | 13 | Starts with 55, and the fifth digit is 9 |
| Mobile phone with 55, in groups of three | 2, 4, 7, 10 | 13 | The same |
| Phone with 55 | 2, 4, 8 | 12 | Starts with 55 |
| Mobile phone with a zero | 1, 3, 4, 8 | 12 | Starts with 0, and the fourth digit is 9 |
| Phone with a zero | 1, 3, 7 | 11 | Starts with 0 |
| CPF | 3, 6, 9 | 11 | |
| Mobile phone | 2, 3, 7 | 11 | Neither of the first two digits is 0, and the third is 9 |
| Mobile phone, in groups of three | 2, 5, 8 | 11 | The same |
| Phone | 2, 6 | 10 | Neither of the first two digits is 0, and the third is 2 to 9 |
| Mobile phone without area code | 1, 5 | 9 | Starts with 9 |
| Phone without area code | 4 | 8 | Starts with 2 to 9, and there is a gap with exactly one dash. The number is not two years, two times or two round amounts |
| Number of another country | any | 8 to 15 | A `+` before it, as in the table "Fixed formats", and no slash in a gap. As many groups as fit into 15 digits, so at most 15 groups |

10 digits or more in one piece always fit. For all other forms without a `+`, there is one exception: if every group is a day and a month, it is a row of days, and stays: `2212-2912`, `0209 0509 0809`. A day and a month with a sign do not have this protection, because `11/9 8765-4321` can be a phone number.

Check digits are not checked, apart from the CNPJ with letters in one piece: without that check, `#DESAFIOVERAO26` would be a CNPJ.

A Pix key is a CPF, a CNPJ, a phone number, an email or a random key. Only the random key needs a rule of its own.

### Where a number begins and ends

These rules are for the numbers in the table "Fixed formats", apart from "copia e cola" codes, random Pix keys, "One by one" and a CNPJ with letters. Only N5 applies to "One by one" and to `[NUMERO]` too.

First, the dates with a year are set aside (N3). Then, for every group of digits, from left to right:

1.  The first form that fits from this group on is the number (N1).
2.  If its first group is the end of a date, a time or an amount in the row before it, this group stays (N2).
3.  Halves directly after the number are hidden with it (N5).

After that, the rule for other long numbers looks at what is left (N4).

The rules use these words:

| Word | Meaning |
| :- | :- |
| Day, month | 1 to 31, and 1 to 12, with one or two digits |
| Year | 2020 to 2039. With two digits, 20 to 39, and only at the end of a date such as `22/12/26` |
| Day with a month | `22/12`, `22-12` or `22.12`. In one piece it has exactly four digits, such as `2212` |
| Date | Day, month and year, or year, month and day: `22/12/2026`, `22-12-2026`, `2026.12.22`, or in one piece, `22122026` or `20261222`. With a two-digit year, only day, month and year with the same sign twice, `22/12/26`. Also a month and a year with a slash, `12/2026` |
| Time | One or two digits, `:` or `h`, and one or two digits: `18:30`, `18h30` |
| Time in one piece | Four digits, with an hour from 05 to 23 and minutes from 00 to 59. So `1480` is no time |
| Amount with a point | One to three digits, a point and three digits: `1.640`, `100.000` |
| Amount with cents | One to six digits, a comma, and one or two digits: `900,50`. Or an amount with a point, a comma and two digits: `1.640,50` |
| Round amount | 3 or 4 digits that do not start with 0 and can be divided by 50 |

#### N1. Every group of digits can start a number

This is also true for a group inside a number that was found. For each group, the forms are tried in the order of the table of forms, and the first one that fits counts. Results that overlap become one. A `+` or `(` directly before a number is hidden with it.

*   `vence dia 11 4111 1111 1111 1111` gives `vence dia [removido]`.

#### N2. A date, a time or an amount before a number stays

*   If the first group of the number is the end of a date, a time or an amount in the row before the number, this group stays, and only the rest is hidden.
*   **The row before the number** has only digits, the signs `. , : / -` and the letter `h`, and at most 40 characters count. It is read from left to right. It starts at a group of digits, and so does every date, time or amount in it. The longest one that fits counts.
*   The rule does not apply inside a number that was found, or one character after it.
*   What stands after a number does not stop it from being found, except a digit that touches it (L3).

These are the dates, times and amounts of the row:

*   a day with a month. With a point, `22.12`, only if no point and digit follow;
*   a date with the day first and the same sign twice, `22/12/2026` or `22/12/26`, and a month with a year, `12/2026`;
*   a time;
*   an amount with a point, if no point and digit follow, and an amount with cents.

Examples:

*   `às 18h45 98765-4321` gives `às 18h45 [removido]`. The 45 could be an area code, but it ends a time.
*   `22/12,11 3333 4444` gives `22/12,[removido]`. The date is complete before the 11.
*   `22,11 98765 4321` gives `22,11 [removido]`, because `22,11` can be an amount.
*   `dia 22/9 8765-4321` gives `dia [removido]`. The number begins at the 22, which is not the end of a date.
*   `aula dia 22/12 2030-2130` gives `aula dia 22/12 [removido]`, because `12 2030-2130` can be a phone number.

#### N3. A date with a year is set aside first

No number can use its digits.

*   A joined number is set aside if all of it is one date.
*   Inside a longer joined number, only a date with day, month and a year with four digits counts, if it has the same sign twice and no digit touches it.

Examples: `paguei 12/2026 1640`, `dia 22/9/2026 1830`, `vence 22/12/26`, `viagem 22122026` and `380,90-15/12/2026 2710` stay. `1-2026` is not set aside.

#### N4. The rule for other long numbers sees only what is left

If a joined number has 8 digits or more and a known number in it:

*   Look at what stands before its first and after its last known number, and split each of the two at its dashes.
*   What stands there stays if all of it is one date, or if every part is one or two digits, a day with a month, a date, or an amount with a point. If not, it is hidden too. A year alone is none of these.
*   Everything between two known numbers is hidden.

Examples:

*   `pix 22/12-123.456.789-00` gives `pix 22/12-[removido]`, and `22/12-26/12-98765-4321` gives `22/12-26/12-[removido]`.
*   `paguei 900-98765 4321` gives `paguei [removido]`, and `98765-4321-2026` gives `[removido]`.
*   In `98765 4321-900`, the joined number `4321-900` has only 7 digits, so it gives `[removido]-900`.

#### N5. A hidden number leaves no half of a time, an amount or a date

These parts directly after it are hidden too, if no letter, digit, slash or colon follows them:

1.  a point with three digits, at most once, if the number does not end with four digits together;
2.  then `:`, `,` or `h` with two digits, or `h` alone, at most once.

The month of a date stays, as in `+351 912 345 678 22/12`, which gives `[removido]/12`. Nobody can read it as an amount or a time.

Examples:

*   `dia 9 1640 1480,50` gives `dia [removido]`, and `cpf 123 456 789 12.640,50` gives `cpf [removido]`.
*   `nota 12345678,50` gives `nota [NUMERO]`.
*   `11 98765 4321,18h` gives `[removido],18h`.

### Other long numbers

A joined number with 8 digits or more becomes `[NUMERO]`. A full stop after it does not belong to it. Spaces and commas do not join, so `dias 22 24 26 28` and `1,8,15,22,29` are rows of small numbers. N4 says what happens if a known number is in it, and N5 what is hidden after it. These cases stay:

*   the dashes split it into parts, and every part is one of these:
    *   a number with one or two digits, or several of them with points or slashes: `22`, `22/12`, `22.24.26.28`;
    *   a year, or a date with points or slashes: `2026`, `12/2026`, `22/12/2026`, `2026.12.22`;
    *   an amount with a point that has only one or two digits before the point. `123.456` can be the start of a CPF with a mistake, so it does not stay here;

    So `6/1-8/1-13/1`, `22-12-2026`, `2026-12-22`, `22.12.2026`, `22/12/2026-29/12/2026` and `1.640-1.480` all stay;
*   it is two years, two times, two days with a month or two round amounts, with a dash or a slash between them: `2026-2027`, `1830-1930`, `2212-2912`, `1000-1500`. This also applies to the phone numbers with 4 and 4 digits;
*   it is a date or a day with a month, and an amount with 3 or 4 digits, in any order, with a dash between them: `22/12-1640`, `1640-22/12`, `22/12/2026-1640`;
*   it is a date in one piece, `22122026` or `20261222`.

### Where a link, an email or a username begins and ends

They are searched inside a **piece**: a row of letters, digits and the signs `. : / ? # @ ! $ & ' * + = % _ ~ -`. Everything else ends it, such as a space, a comma, a bracket or an emoji. Each address is searched where it can start.

The rules are used in this order:

1.  Where it starts: W1, then the deciding words at the start (W4), then the half before it (W6).
2.  Where it ends: an address by W2, and a link with a path by W3. A registered username ends by W5. Any other username, and an email without its ending, ends before a half (W6).
3.  Then the deciding words at the end are cut off (W4), apart from an address that W2 has cut and a registered username.

#### W1. An email is searched at every `@`, and a link in every piece

*   The name of an email is the longest row of its characters before the `@`, and its address is the longest row after it that ends with a point and only letters. What follows stays: `maria@exemplo.test-22/12` gives `[removido]-22/12`.
*   A link starts at the first place in the piece that fits the table "Fixed formats". After a link without a path, the rest of the piece is searched again.
*   The address of an email starts no link, except if a second address follows: an ending of the list "Endings", then a point or a dash, and an address.

Examples: `email=ana@example.com` gives `email=[removido]`, and `insta=instagram.com/ana_souza` gives `insta=[removido]`. All of `maria@example.com.instagram.com/exemplo` is hidden, and `www.exemplo.com-www.mariasilva.fit` gives `[removido]-[removido]`.

#### W2. An address without a path ends after its last `.com`, `.net`, `.org` or `.br`

This applies if no letter or digit follows. If it has none of them, all of it belongs to the address. Other endings do not count here, because `.fit` or `.me` can also be a part of a name.

*   `maria@example.com.Ana não vai hoje` gives `[removido].Aluno7 não vai hoje`.
*   All of `www.fit-mariasilva.academy` is hidden, and all of `www.br-mariasilva.fit`, because an ending directly after `www` does not count.

#### W3. A link with a path goes to the next space, tab or line break

It also goes over a comma or a bracket. A link has a path if its piece goes on with another sign than a point or a dash. At its end, everything that is not a letter or a digit does not belong to the link, except a slash.

*   All of `https://www.google.com/maps/place/Rua+das+Flores,+77+-+Centro` is hidden.
*   `(instagram.com/exemplo), oi` gives `([removido]), oi`.

#### W4. A deciding word at the end or at the start stays

*   **At the end:** if a link, a username, an email without its ending, or an address that W2 does not cut would end with a sign and a deciding word, the sign and the word do not belong to it, if a letter or a digit is left before them. With several such words at the end, all of them stay.
*   **At the start of an email or a link:** deciding words stay if a sign and more of the address follow, and the next word is not itself an ending of the list "Endings". Nothing is cut off at the start of a link with `http://` or `https://`.
*   **Directly before the `@`:** if the whole name of an email is one deciding word, it stays.

Examples:

*   `instagram.com/exemplo-não vou hoje` gives `[removido]-não vou hoje`, and `maria.souza@gmail-não vou` gives `[removido]-não vou`.
*   `hoje não.bruna@example.com` gives `hoje não.[removido]`, although `bruna` begins with the ending `br`, and `hoje não@mariasilva` gives `hoje não[removido]`.
*   `@ana.hoje.maria`, `@_hoje`, `https://hoje.exemplo.com/x` and `vai.com.br` are hidden as a whole. `@maria_hoje` gives `[removido]_hoje`.

#### W5. A registered username ends at its first point

Usernames in Telegram have no points. If somebody is registered with a point in the username, only the whole of it counts. The username of the bot ends at its first point too: `@treino_bot.bom dia` gives `bot.bom dia`.

*   `@ana_souza.22/12 não vou` gives `Aluno7.22/12 não vou`.

#### W6. An email, a link or a username takes no half of a date, a time or an amount

*   **Before it:** if a digit and one of `, : /` stand directly before an email or a link, and it begins with exactly one or two digits or with a year, it starts after these digits and the signs `. _ % + -` that follow them.
*   **After it:** if one of `, : /` and a digit stand directly after a username or an email without its ending, and it ends with one of `. _ -` and one to three digits, or an amount such as `1.640`, it ends before this sign.

Examples:

*   `paguei 900,50-maria@example.com` gives `paguei 900,50-[removido]`, and `às 18:30maria@example.com` gives `às 18:30[removido]`.
*   `@maria.silva.22/12 não vou` gives `[removido].22/12 não vou`, and `@maria.hoje.22/12` gives `[removido].hoje.22/12`.

### Health details

1.  A word of the list "Health words" or a phrase of the list "Phrases" starts a health detail. A word of the list "Only with a body part" does so only if a body part belongs to it: `travei a coluna`, but not `o app travou`.
2.  Health words, body parts and sides next to each other become one `[SAUDE]`, also across the words of the list "Linking words". Between two words there can be one or two spaces or dashes, as in a name. `dor no joelho direito`, `dor nas costas e no ombro` and `dor e febre` each give one `[SAUDE]`, and `meu joelho tá doendo` gives `meu [SAUDE]`. A comma or a full stop ends it. The words of a phrase are joined in the same way, so `mal-estar` and `raio-x` are found too. Linking words, apart from `e`, can stand inside a phrase: `passando muito mal` and `pressão tá alta` are found, and `passei e mal cheguei` stays. Linking words at the end of a health detail stay: `dor leve hoje` gives `[SAUDE] leve hoje`.
3.  A body part without a health word stays: `treino de joelho`.

Accents make no difference, except for `doída` and `doído`, because `tô doida pra treinar` is an ordinary sentence.

### The saved version and the way back

*   **`toSave`** puts names in place of whole code names, and `[removido]` in place of `[SAUDE]` and `[NUMERO]`. It knows nothing else, so it can bring back only these names. The name is the first name. If another person that the cleaning knows has the same first name, it is the full name. A code name that nobody has stays as it is.
*   **`whoIs`** looks up the whole code name in a list. `Aluno1` is never found in `Aluno12`, and `aluno1` gives nobody. The caller gets the student with number and name, and not only a name, because two students can be called Ana.

### If something is wrong

| What | What happens |
| :- | :- |
| A chat with a student who is not registered, or an error inside the cleaning. A text that is missing, or that has more than 10,000 characters before or after it is made uniform, is such an error | `clean` returns `cleaned: false` with one of two fixed reasons: `a student of the chat is not registered` or `the cleaning stopped with an error`. It never throws, and does not pass on the original error, because that could contain the text. An empty text is no failure, and stays empty |
| A mistake in the list of people, or in the username of the bot | `createCleaning` throws an error. This happens when the bot starts or when somebody is registered, and never when a message arrives. The error has the number of the student and not the name, for example `student 7 has no name` |

Mistakes in the list are: a name or nickname without a letter, a number that is not a whole number above zero, a number that is there twice, and a nickname `Aluno`, `Aluna`, `Treinador` or `bot` for a student, in any spelling and also with an `@`. The username of the bot has only the letters `a` to `z`, small or capital, digits and `_`. It must not be empty or begin with an `@`, because then no mention of the bot would be found.

The longest message in Telegram has 4,096 characters, so the limit of 10,000 is never reached in normal use. It keeps a very long text from blocking the bot. It is checked twice, because one character can become 18 when the text is made uniform.

### The instructions for Claude

`INSTRUCTIONS_VERSION` becomes 2. In every example, Ana becomes `Aluno901`, Bruno `Aluno902`, Carla `Aluno903` and Léo `Treinador`, also inside the messages. Sentences with "she", "her" and "he" for these people are written in another way. The numbers are high, because real students are numbered from 1. A real student gets 901 only after 900 others.

These rules are new or change:

| Part of the instructions | What it has to say |
| :- | :- |
| 1, the task | People have code names. A student is `Aluno` and a number in one word, and the number is part of the name. The trainer is `Treinador`. `a Aluno901` and `o Aluno901` are both normal. `treinador` in small letters is the ordinary word. Some names are also ordinary words, so a code name can stand where no person is meant, as in `garrafa Aluno901` |
| 3, when to answer `not_clear` | If only `ele` or `ela` says which person of a pair is meant, the answer is `not_clear`. If a message names somebody who is not in `students`, it can be a nickname. If a class or a payment depends on who it is, the answer is `not_clear`, and `person` is null |
| 8, what to hide | Everything private that the cleaning missed, and not only a CPF and health details: also names that are not code names, usernames, phone numbers, card numbers, documents, emails, links, addresses, bank accounts and passwords. Two examples show what still gets through |
| 11, placeholders | A code name is not a placeholder, and belongs in `person` and `ask`. `[removido]` in place of a person is never a reason to choose a student of this chat. In a group, a message that is only about this person changes nothing. In the private chat, it is `not_clear`, as today |
| 11, placeholders | `[removido]` can also hide a date, a time or an amount that stood next to a private value. If somebody writes that they paid, and `[removido]` stands in place of the amount, it is a payment with an empty amount |
| 11, placeholders | At the start of a sentence, `[removido]` can also be an ordinary word. `[removido] a mensagem, amanhã fico em casa` is about the author |
| 11, placeholders | `[SAUDE]` is never the class. `cancelei o [SAUDE] de hoje` cancels no class, and a payment for `[SAUDE]` is not a payment to the trainer |

Whether Claude follows these rules is not tested here. Card #25 measures it.

### What this changes in design 0001

*   Its section "What the instructions must say": the points 1 (the task), 3 (when to answer `not_clear`), 8 (what to hide) and 11 (placeholders), as in the table above. The version of the instructions is 2.
*   Its goal G7, about `hide`: the list had only a CPF and health details. Now Claude is asked for every private part. The form of the answer stays the same.

### Word lists

The owner approved these lists on 28 December 2026, except the last three, the word `domingos`, and the "Linking words" from `um` on. Those are new, and the owner approves them with this design.

This document is the only source for the words: a test reads the lists from here and checks that every word works as its list says. To change a word, a card changes it here first, and then the code. The four endings in W2 are not a list here, because they are a part of that rule.

`dores` is the only health word that is also on a list for names. It counts there as a very common word, so `dores no joelho` is a health detail, and `a Dores não vai` is about Dores. In `a Dores tá doente e não vai`, the two marks overlap, so Claude gets `a Aluno18 e não vai`. The person and the cancellation are right, and the illness is hidden.

| List | When it counts | Words |
| :- | :- | :- |
| Health words: illnesses | always | dengue, zika, chikungunya, covid, coronavírus, gripe, gripes, gripado, gripada, resfriado, resfriada, virose, vírus, pneumonia, bronquite, asma, rinite, sinusite, amigdalite, faringite, otite, conjuntivite, alergia, alergias, alérgico, alérgica, diabetes, diabético, diabética, hipertensão, hipertenso, hipertensa, colesterol, anemia, câncer, tumor, nódulo, cisto, mioma, endometriose, hérnia, artrose, artrite, bursite, canelite, condromalácia, epicondilite, tendinite, fascite, ciático, ciática, escoliose, lordose, fibromialgia, osteoporose, enxaqueca, labirintite, gastrite, refluxo, úlcera, hemorroida, infecção, inflamação, inflamado, inflamada, herpes, hiv, aids, sífilis, hpv, candidíase, hepatite, trombose, varizes, avc, infarto, arritmia, epilepsia, convulsão, depressão, deprimido, deprimida, ansiedade, burnout, tdah, autismo, autista, anorexia, bulimia, insônia, catapora, sarampo, caxumba, tuberculose, apendicite, catarata, doença, doenças, doente, doentes, doentinho, doentinha |
| Health words: symptoms and injuries | always | dor, dores, dói, doem, doendo, doeu, doía, doído, doída, dolorido, dolorida, febre, febril, tosse, tossindo, vômito, vômitos, vomitei, vomitou, vomitando, vomitar, enjoo, enjoado, enjoada, náusea, náuseas, diarreia, cólica, cólicas, tontura, tonturas, tonto, tonta, desmaio, desmaiei, desmaiou, calafrio, calafrios, coriza, inchado, inchada, inchaço, sangrando, sangramento, cãibra, cãibras, câimbra, câimbras, lesão, lesões, lesionei, lesionou, lesionado, lesionada, machuquei, machucou, machucado, machucada, torcicolo, torção, entorse, luxação, fratura, fraturei, fraturou, fraturado, fraturada, contusão, distensão, estiramento, hematoma, ferimento, queimadura |
| Health words: pregnancy and cycle | always | grávida, gravidez, gestante, gestação, aborto, menstruação, menstruada, menstruei, tpm, menopausa |
| Health words: care | always | médico, médica, médicos, médicas, doutor, doutora, consulta, consultas, consultório, exame, exames, hospital, internado, internada, internação, uti, upa, ambulância, samu, cirurgia, cirurgias, cirurgião, operação, operado, operada, operei, operar, anestesia, remédio, remédios, medicação, medicamento, medicamentos, antibiótico, antibióticos, dipirona, ibuprofeno, paracetamol, dorflex, insulina, injeção, vacina, vacinas, fisioterapia, fisioterapeuta, fisio, psicólogo, psicóloga, psiquiatra, psicoterapia, terapia, terapeuta, dentista, ortopedista, cardiologista, ginecologista, dermatologista, oftalmologista, ressonância, tomografia, ultrassom, endoscopia, colonoscopia, biópsia, quimioterapia, quimio, radioterapia, atestado, laudo, gesso, muleta, muletas |
| Phrases | always | passando mal, passei mal, passou mal, passar mal, mal estar, pressão alta, pressão baixa, pressão caiu, pronto socorro, posto de saúde, problema de saúde, problemas de saúde, raio x, pré natal, anti inflamatório |
| Only with a body part | only next to a body part | mal, ruim, ruins, travei, travou, travada, travado, travados, travadas, torci, torceu, quebrei, quebrou, quebrado, quebrada, estourei, estourou, pedra, pedras, problema |
| Body parts | only next to a health word | cabeça, olho, olhos, ouvido, ouvidos, nariz, boca, dente, dentes, garganta, pescoço, nuca, ombro, ombros, braço, braços, cotovelo, cotovelos, punho, punhos, pulso, pulsos, mão, mãos, dedo, dedos, peito, costas, coluna, lombar, cervical, barriga, estômago, abdômen, quadril, virilha, glúteo, glúteos, perna, pernas, coxa, coxas, joelho, joelhos, panturrilha, panturrilhas, canela, canelas, tornozelo, tornozelos, pé, pés, calcanhar, calcanhares, corpo, sangue, urina, coração, pulmão, rim, rins, fígado, intestino, útero, ovário, próstata, mama, seio, seios, pele, músculo, músculos, muscular, tendão, ligamento, menisco, osso |
| Sides | only next to a body part or a health word | direito, direita, direitos, direitas, esquerdo, esquerda, esquerdos, esquerdas |
| Linking words | they connect health words and body parts | e, no, na, nos, nas, do, da, dos, das, de, em, o, a, os, as, meu, minha, meus, minhas, tá, ta, está, tão, estão, tô, com, muito, muita, bem, super, meio, ainda, ficou, um, uma, pouco, bastante, demais, forte, fortes, leve, leves, feio, horrível, terrível, insuportável, agudo, aguda, crônico, crônica |
| Very common words | a name only if written exactly | a, e, o, as, os, ai, aí, bem, boa, bom, cá, ce, cê, com, da, dá, das, de, dê, dei, deu, di, dia, dias, diz, do, dó, dos, ela, ele, em, eu, fé, fez, foi, fui, gente, há, hj, ia, ir, já, la, lá, lê, ler, li, mas, má, me, meu, mi, mim, na, nas, né, no, nó, nos, nós, num, oi, ou, pai, mãe, pra, pro, que, quem, sá, sai, se, sé, sei, sem, ser, si, sim, so, só, sou, ta, tá, tão, te, tê, tem, ter, teu, tô, tu, um, uma, vai, vão, vem, ver, vi, via, vir, viu, vô, vó, vou, janeiro, fevereiro, março, marco, abril, maio, junho, julho, agosto, setembro, outubro, novembro, dezembro, segunda, terça, quarta, quinta, sexta, sábado, domingo, domingos, dores |
| Ordinary words | for other groups, a name only with a capital letter | alegria, alemão, amada, amor, anjo, aurora, baiano, baixinho, bárbara, bela, belo, bento, branca, branco, cândida, careca, carioca, celeste, clara, claro, coelho, cristal, divina, esperança, estrela, feliz, filho, fiel, flor, fofa, franco, gata, gato, gaúcho, gigante, glória, gordo, graça, grande, guerreira, íris, jade, jasmim, japa, júnior, justo, leão, linda, lindo, loira, loiro, lua, luz, magrão, margarida, marina, mel, mineiro, morena, moreno, natal, neto, paz, pequena, penha, pérola, pilar, preta, preto, primo, prima, professor, rosa, rubi, safira, salvador, santa, santo, serena, sereno, socorro, sol, valente, violeta, vitória |
| Deciding words | stay next to a link, an email or a username, see W4 | não, n, nem, nunca, num, naum, sim, hoje, hj, amanhã, ontem, vou, vai, segunda, terça, quarta, quinta, sexta, sábado, domingo |
| Beginnings of deciding words | every word that begins like this is a deciding word | cancel, falt, desmarc, desmarq, remarc, remarq |
| Endings | an address with this ending and a slash is a link | com, net, org, br, me, app, io, co, ly, gl, be, tv, link, site, online, page, info, dev, store, shop, club, fit, pro, bio, ee, to, gg, us, pt |

### What still gets through, and what is hidden by mistake

These results come from a prototype with these rules. The feature file has some examples of each, so that nobody changes them without noticing.

#### The limits of G2

In these known cases, a value in a listed form gets through, in part or as a whole, or a neighbour is lost with it.

| # | Limit | Example |
| :- | :- | :- |
| L1 | The first group of a number stays if it can also be the end of a date, a time or an amount (N2). It has at most three digits, or is a year. An email or a link can leave its first digits in the same way, and a username its last one to three (W6) | `22,11 98765 4321` gives `22,11 [removido]`. `18:30maria@example.com` gives `18:30[removido]`, and `@maria_77,18h` gives `[removido]_77,18h` |
| L2 | A link with a path takes everything up to the next space, tab or line break, apart from W4. An email takes letters, digits and `. _ % + -` directly before it, a link letters, digits, points and dashes, and a username letters, digits, `_` and points directly after it, apart from W4 and W6. An email can take the beginning of a link, and then the end of this link stays. Digits directly after the letters at the end of an email stay. After `.com`, `.net`, `.org` or `.br`, the ending of a country stays | `instagram.com/exemplo,18h`, `18h30-maria@example.com` and `@maria.silva.18h30` give `[removido]`. `maria.souza@gmail.instagram.com/exemplo` and `insta@instagram.com/exemplo` give `[removido]/exemplo`, `insta@maria.silva77` gives `[removido]77`, and `maria@example.com.pt` gives `[removido].pt`. A deciding word stays by W4, also if it is a name, a part of a name or an initial: `n.silva@example.com` gives `n.[removido]`, and `@maria.cancelier` gives `[removido].cancelier` |
| L3 | Without any sign between them: a digit that touches a number; a letter or digit that touches `www.`, `.br` or a CNPJ with letters in one piece; and letters and digits that begin with a digit, directly before the `@` of a username or of an email without its ending | `4111 1111 1111 111118h`, `pixwww.exemplo.com`, `18h@mariasilva` and `85maria@gmail` stay. `85maria.souza@gmail` gives `85maria.[removido]` |
| L4 | Another sign inside a number than the ones above, such as a comma or a star | `123,456,789-00` stays |
| L5 | A number that has the form of ordinary text: two years, two times, two days or two round amounts with a dash, a row of days, or a number with a date in it | `2000-2100`, `2130-2245`, `2212-2912`, `11/2026 1234` and `(11) 9 22122026` stay |

#### Private data that still reaches Claude

This list describes kinds of gaps, with examples. It is not complete. Claude is asked to name all of it in `hide`, and card #9 then removes it before the text is saved. So it is saved only if Claude misses it too. How often that happens in real chats is not known. Card #25 measures only how much of it Claude finds in 40 invented chats.

| What | Example |
| :- | :- |
| A health detail without a word of the list, or with a word inside it that is no linking word. A body part after a slash, a comma or a bracket | `acordei mal`, `não tô legal`, `torci ontem o tornozelo`. `lesão (joelho direito)` gives `[SAUDE] (joelho direito)`, `dor no joelho/quadril` gives `[SAUDE]/quadril`, and `dor no joelho, ombro e costas` gives `[SAUDE], ombro e costas` |
| A spelling mistake, or a name that touches another letter | `dengui`, `gripadaaa`, `anaaa`, `#AnaSouza`, `aAna não vem` |
| A name that is not registered | `minha filha Paula tá com febre`, where only `febre` is hidden, and `o Pedro também não vai` |
| A nickname that is not registered, or that is written with other signs. The second part of a double name alone | `a Carlinha não vai`. `JP` for the nickname `J.P.`. `Paula` for Ana Paula |
| A surname alone, or an unknown surname after a known name | `o Souza não vem`. `Ana Costa` becomes `Aluno7 Costa` |
| A first name or nickname that is a very common word and is not written exactly | `o marco não vem hoje`, `O MARCO NÃO VEM`, `a dê não vai` |
| A surname that is a very common word, in small letters | `dias` in `a ana souza dias não vem` |
| A name from another group that is an ordinary word, in small letters | `a vitória não vai` |
| A number in words or with a word inside it, in unusual groups, or dictated with several signs | `cpf 123 456 789 traço 00`, `12 34 56 78 90 0`, `1 2 3 4 5 6 7 8 9 00`, `1 2 3 . 4 5 6 . 7 8 9 - 0 0` |
| A phone number with 4 and 4 digits, with a space in place of the dash and without an area code, or one that is not in the table of forms. A number with a `+` and a slash | `3333 4444`, `987 654 321`, `0800 123 4567`, `+49 171/123 45 67` |
| An address without `.br` in it and without a slash, or with a slash and an ending that is not on the list | `example.com`, `x.ai/maria` |
| An email or a username in an unusual form | `@maria-silva`, where `-silva` stays, `maria(at)example.com`, `maria @example.com` and `maria.@gmail`, where `maria` stays, `@7fit`, and `ana_souza` without its `@`, which becomes `Aluno7_souza` |
| The rest of a username that begins with a registered username and a point | `@ana_souza.reis99` gives `Aluno7.reis99` |
| The name in a damaged "copia e cola" code, if the phone number in it contains `6304` | `[removido]BR5911MARIA SOUZA6009SAO PAULO` |
| Characters that only look like letters or digits | Letters and digits in circles, small raised digits, digits of another script, and letters of another alphabet that look the same |
| An RG with fewer than 8 digits or with spaces, home addresses, bank accounts, passwords | `rg 12 345 678 9`, `moro na rua das Flores 12`, `minha senha é treino` |
| The first two digits of an RG that is joined to a phone number | `12.345.678-98765-4321` gives `12.[removido]` |

#### Ordinary text that is hidden by mistake

| What | Example | It becomes |
| :- | :- | :- |
| Rows of numbers in the form of a CPF or a card, also one in each line | `100 120 150 20` in `supino 100 120 150 20`, `1640 1480 1280 1000` | `[removido]` |
| The same after an amount, or before a time or cents | `supino 1.100 120 150 20`, `supino 100 120 150 18:30` | `supino 1.100 [removido]`, `supino [removido]` |
| Weights with slashes, amounts with a dash that are not round | `100/120/140` in `100/120/140 kg`, `1640-1480` | `[NUMERO]` |
| Two amounts with a dash that look like a phone number, or a month and an amount with a dash | `2480-2640`, `12/2026-1640` | `[removido]` |
| A day or a date before two amounts, times or days with four digits | `dia 9 1640 1480`, `dia 22/12 2640 2480`, `aula dia 22/12 2030-2130`, `dias 22/12 2612 2912 não vou` | `dia [removido]`, `dia 22/12 [removido]`, `aula dia 22/12 [removido]`, `dias 22/12 [removido] não vou` |
| A number directly before a card or a phone number, after a space or a line break | `11` in `vence dia 11 4111 1111 1111 1111`, `22` in `dia 22 98765-4321` | `[removido]` |
| An amount with 3 or 4 digits and a dash before a card or a phone number | `900` in `paguei 900-98765 4321` | `[removido]` |
| A day before two times without a sign | `22/9 1830-1930` in `aula dia 22/9 1830-1930`, `22 2030-2130` in `aula dia 22 2030-2130` | `[removido]` |
| Three amounts after two digits, if the first one begins with 9 | `11 950 900 850` in `paguei 11 950 900 850` | `[removido]` |
| A day in September before 8 digits, if both form a mobile phone number | `22/9` in `dia 22/9 8765-4321` | `[removido]` |
| Two digits directly after a phone number and a comma | `,22` in `11 98765 4321,22` | `[removido]` |
| A health word in another meaning | `terapia` in `treino é minha terapia`, `mal o peito` in `treinei mal o peito`, `peito um pouco ruim` in `peito um pouco ruim no supino` | `[SAUDE]` |
| Ten single digits in a row, for example repetitions | `5 5 5 5 5 5 5 5 5 5` | `[removido]` |
| Text after a damaged "copia e cola" code, on the same line | `hoje não vou` in `000201…br.gov.bcb.pix… hoje não vou` | `[removido]` |
| Text between two "copia e cola" codes in the same paragraph, also on a line of its own | `hoje não vou` between `000201…6304ABCD` and `000201…6304ABCD`, if no empty line separates them | `[removido]` |
| A word after an address that does not end with `.com`, `.net`, `.org` or `.br`, or after a link with a path. If it is a name, nobody asks, because `hiddenPeople` has no entry | `Ana` in `maria@exemplo.test.Ana não vai` and in `maria@hot_mail.Ana não vai` | `[removido]` |
| Text after a link with a path, without a space | `,18h` in `instagram.com/exemplo,18h` | `[removido]` |
| Numbers after the number of another country, up to 15 digits | `900` in `+1 202 555 0143 900` | `[removido]` |
| A very common word at the start of a sentence, if a student is called like that, also in another group | `Vi` in `Vi a mensagem`, `Marco` in `Marco sexta às 19h` | `[removido]` |
| An ordinary word that is the name of a student of this chat | `rosa` in `garrafa rosa` | `Aluno15` |
| A place that is called like a student | `Paulo` in `São Paulo`, `Vitória` in `praia da Vitória` | `Aluno21`, or `[removido]` for a student from another group |
| The username of a person of this chat directly after a letter or a digit | `oi@ana_souza` in `oi@ana_souza não vem hoje` | `[removido]`, without an entry in `hiddenPeople` |

If a student is called Vi or Marco, the bot can ask a question that is not needed, for example after `Marco não vem hoje`. For a nickname, the trainer can avoid it by choosing another one. For a first name nobody can.

#### A name that points to the wrong person

If a name fits a person of this chat, the cleaning takes this person, also if a student from another group has the same first name. So if the trainer writes `a Ana cancelou, então começo no horário` in the group of Ana Souza Dias and means Ana Lima, Claude reads that `Aluno7` cancelled.

The alternative is a question after every `a Ana não vai` in both groups. With the approval of this design, the owner accepts this risk. The trainer sees every entry and can correct it. The full name `a Ana Lima` gives `[removido]` in this group.

### What was tried

The rules were built as a prototype outside the repository, from the code of the first build and with the same file names. All messages were invented, and nothing was sent to Claude.

| Check | First build | This version |
| :- | -: | -: |
| 58,200 messages with a private value directly next to a day, a date, a time or an amount, with 25 signs, on both sides, and with one to thirteen spellings of each kind of value: a part of the value got through | 14,521 | 75 |
| 16,416 messages with one spelling of each kind of value and more neighbours: a part got through | 2,429 | 34 |
| 34,656 messages with two private values and one of these signs between them: a part got through | 7,887 | 26 |
| 100,000 random messages with 2 to 4 dates, times, amounts and weights: changed | 7,992 | 7,994 |
| The same 16,416 messages: a day, a date, a time or an amount next to the value was changed or hidden with it | 1,642 | 1,548 |

The prototype used more values and signs than the tests of this card. What got through in this version is always the first group of a number (L1), such as `11` or `123`. The row with 100,000 messages is no estimate for real chats, because every one of these messages has several numbers. In both versions, about 8 in 100 of them lost a date, a time, an amount or a weight.

The number rule was also tried without N2, so that a date, a time or an amount directly before a number can be hidden with it. Then nothing got through in the first two rows, and the row with 100,000 messages was the same. But `às 18h45 98765-4321` gave `às 18h[removido]`, and `dia 22/12 98765-4321` gave `dia 22/[removido]`. With N2, only the first group of a number stays, for example an area code. The owner chose to keep N2.

In the prototype, all messages of the feature file give the expected texts. That shows that the rules fit together, and not how the cleaning does with new messages. [The review report](reviews/0026.md) has all results.

### What the other parts of the bot have to do

The cleaning keeps its promises only if the code around it follows these rules. Other notes are comments on the cards.

| Card | What it has to do | Why |
| :- | :- | :- |
| #3, registration | Create a new cleaning after every registration, and use it for all chats | The name of a new student would go to Claude |
| #3 | Warn if a first name is in the list "Very common words" | The bot asks questions that are not needed, for example after `Marco não vem hoje` |
| #5, the notice in the group | Name the private data that still gets through | The people in the group have to know it before they agree |
| #7, Telegram | Clean every message once, also an edited one, the text under a photo, and what the trainer writes in private. Make every chat for the reader with `toReaderChat` | Otherwise a real name reaches Claude |
| #5 | Link the account when a person agrees with a tap, and register the username from Telegram. If somebody has none, nothing is registered | Without it, this person is possible for every username that nobody has registered |
| #7 | Compare the username of the author with the registered one at every message, and create a new cleaning if it has changed | Somebody who has changed the username is not asked about |
| #7 | Ask who is meant if a new message has an entry in `hiddenPeople` with possible people. There is one exception: only one person is possible, and the message is the proof of an event about this person | Rosa writes `Marco não vem hoje. Paguei dezembro, 500`. Claude gives only the payment, and the cancellation of Marco would be lost. After `a Ana faltou` in the private chat, Claude may have guessed the wrong Ana. Some questions are not needed, for example after `Vi a mensagem, hoje não vou` |
| #7 | Check every request once more just before it leaves for Claude | It finds a message that nobody cleaned |
| #7 | Count a message that was not cleaned as not read | Silence alone would make the class count as given. [Card #13](https://github.com/erkos-hq/trainer-bot/issues/13) asks the students to confirm a class that nobody mentioned |
| #7 | Decide if the version for Claude is in the backups | It shows who is ill, together with the list of students |
| #9, `hide` | Remove every private part that Claude names, and not only a CPF and health details | Now Claude is asked for all of them, for example names and phone numbers |
| #9 | Remove `hide` before `toSave`, and move the places in `hiddenPeople` with the text | After `toSave`, the text may not be found. With wrong places, the bot asks about the wrong `[removido]` |
| Every later card | The review looks at each `alreadyCleaned` and each `as ForClaude`. They are only for texts that were cleaned before and for the bot's own texts | No type can catch this mistake |

## Alternatives Considered

"Rejected by author" means that the owner decided it, on the card or while this design was made. The reason is the technical one that was given with the options. In the tables, it is the column "Against it". [The review report](reviews/0026.md) lists the decisions of the owner. "Not chosen in this design" means that the option was left out while writing.

### How the cleaning is built

#### Alternative A: An outside package, a second program, or a model on the Mac

*   **Pros**: A model on the Mac could find health details without a typical word, such as `acordei mal`, and names that nobody registered. An outside package or a second program would save some code for the fixed formats.
*   **Cons**: Each of them is one more thing to install and to trust with the original texts. A second program and a model also have to be kept running. A model can answer differently each time, so a test shows less.
*   **Reason for Rejection**: Rejected by author: plain code is enough for fixed formats and a word list.

#### Alternative B: Hide the whole message if it has a private part

*   **Pros**: One simple rule, and nothing around the private part can give it away.
*   **Cons**: `não vou, estou com dengue` loses the cancellation, and the class is charged.
*   **Reason for Rejection**: Rejected by author: the bot could no longer record most cancellations that have a reason.

#### Alternative C: Clean inside the reader

*   **Pros**: No caller could forget it.
*   **Cons**: The queue and the saved version need the cleaned text before and after the reader. The reader does not know the students of other groups. After an answer that cannot be used, the same messages are read again and would be cleaned twice.
*   **Reason for Rejection**: Not chosen in this design: the text has to be clean before it is stored anywhere, and not only before it is sent.

#### Alternative D: The reader accepts only cleaned texts

The field `text` of a message in the reader gets the type `ForClaude`, so a forgotten cleaning does not compile, whatever the caller does.

*   **Pros**: The mistake is found while the code is written.
*   **Cons**: All tests and scenarios of the cards #1 and #30 build chats with plain texts and names, and would have to change. The names of the people are texts too, and would need a type of their own.
*   **Reason for Rejection**: Not chosen in this design: `toReaderChat` protects every caller that uses it, for the names too, and no old test changes. A caller that does not use it is not protected. Only two callers will exist, and card #7 has to show with a test that every message goes through the cleaning.

#### Alternative E: Make the saved version directly from the original

*   **Pros**: The saved text could keep more, for example the name of a student from another group.
*   **Cons**: Two sets of rules can drift apart. Then something that was hidden from Claude could be saved.
*   **Reason for Rejection**: Rejected by author: the card says that the saved version is made from the version for Claude.

#### Alternative F: Keep the original for some days

*   **Pros**: A mistake of the cleaning could be repaired, and an unclear name could be read again.
*   **Cons**: Names and illnesses would be stored together, and also in the backups.
*   **Reason for Rejection**: Rejected by author: the original is still in Telegram, where the trainer can look it up.

#### Alternative G: Apply one rule after the other

*   **Pros**: Less code than marking places first.
*   **Cons**: Each rule sees the result of the one before. If names come first, `ana.souza@example.com` becomes `Aluno7.souza@example.com`. If typed code names come after names, the bot's own `Aluno7` is taken for a typed one. And the places in `hiddenPeople` move with every later rule.
*   **Reason for Rejection**: Not chosen in this design: an order without these mistakes exists, but every new rule would need a new check of the order.

#### Alternative H: One cleaning for each chat

*   **Pros**: `clean` needs only the text.
*   **Cons**: Every chat would have its own copy of all students. After a registration, each copy has to be made again. If one is forgotten, the name of the new student goes to Claude.
*   **Reason for Rejection**: Not chosen in this design: one list for all chats cannot be out of date in only one of them.

#### Alternative I: The caller writes the code names itself

*   **Pros**: No function `toReaderChat`.
*   **Cons**: Author, trainer, students and plan are easy to forget, and nothing would notice it.
*   **Reason for Rejection**: Not chosen in this design: the script of card #25 and the bot would both need the same lines.

### Options for names

| Option | For it | Against it | Result |
| :- | :- | :- | :- |
| `Vi` or `Marco` at the start of a sentence is always the name | `Marco não vem hoje` needs no question | `Vi a mensagem, hoje não vou` can cancel the class of the wrong person | Rejected by author |
| `Vi` or `Marco` at the start of a sentence is always the word | `Vi a mensagem` stays | The name in `Marco não vem hoje` goes to Claude and is saved | Rejected by author |
| The bot learns only who an unclear name can be, and not where it stood | A few lines less | After an answer, the bot does not know which `[removido]` it belongs to, and it never notices people from other groups | Rejected by author |
| If two students are called Ana, take the one whose class fits the plan | Fewer questions | It is a guess that looks like a fact, and can charge the wrong student | Rejected by author |
| Two students cannot be registered with the same name | No unclear name in the register | People still write only `Ana` | Rejected by author |
| Every part of a name counts, also alone | Hides surnames | `dias 22 e 24` would become `Aluno7 22 e 24` | Rejected by author |
| Only the exact registered name and nicknames count | The simplest rule | `Ana` alone reaches Claude if `Ana Souza Dias` is registered | Rejected by author |
| A name that is also a word counts only with a capital letter, or only after `a` or `da` | `garrafa rosa` stays | With the first rule, `a rosa não vai` reaches Claude, and with the second `rosa não vai`. People often write names in small letters | Rejected by author |
| Refuse nicknames such as `Dê` at registration | No list of common words | It does not help with first names such as `Marco` | Rejected by author |
| Replace `Dê` and `Vi` in any spelling | Hides more | `paguei 900,50 de dezembro` would change | Rejected by author |
| Hide `vitória` in every group if one student is called Vitória | Hides more | Every new student with such a name makes holes in the messages of all other groups | Rejected by author |
| Leave the names of students from other groups | Claude sees who is meant | It sends a name that the bot could have hidden | Rejected by author |
| Also report `Ana` if a student of another group has the same first name | The bot could ask when it matters | A new field, and a new duty for cards #7 and #11. The trainer sees every entry and can correct it | Not chosen in this design |
| A placeholder `[OUTRO]` for somebody from another group | Clearer for Claude | One more placeholder. A rule in the instructions does the same, and card #25 measures it | Rejected by author |
| Tell Claude `ele` or `ela` for each student | Fewer questions about a pair | A new field in the reader, and one more question at registration | Rejected by author |
| Save the full name, or only the number | Never unclear | The full name is long, and the number has to be translated each time somebody reads the text | Rejected by author |
| A typed `Treinador` becomes `[removido]`, or the trainer gets another placeholder | Nobody can type the trainer's code name | `Treinador, hoje não vou` is an ordinary sentence. In small letters, the code does not take it for the code name, and the instructions say the same to Claude | Rejected by author |

### Options for numbers, links and health

| Option | For it | Against it | Result |
| :- | :- | :- | :- |
| `hide` has only a CPF and health details | Claude has less to do | Everything else that the cleaning missed is saved | Rejected by author |
| `hide` has everything except names | The saved text is easier to read | `minha filha Paula tá com [removido]` keeps the name of a third person next to a hidden illness | Rejected by author |
| Points, dashes and slashes do not join digits | `100/120/140 kg` stays | Postal codes and documents such as `12.345.678-9` get through. The card says that a number is hidden when in doubt | Not chosen in this design |
| Spaces always join digits | Hides unknown numbers with spaces | `dias 22 24 26 28` would be hidden, and four cancelled days with it | Rejected by author |
| Hide a CPF only if its check digits are right | `supino 100 120 150 20` stays | One typing mistake lets a real number through. The card asks to hide it anyway | Rejected by author |
| Use what Telegram marks as link, email or phone | No patterns of our own | The script of card #25 has only plain texts, so it would measure another cleaning than the bot uses. Telegram also marks no CPF, no Pix key and no health detail | Not chosen in this design |
| Every text with a point in the middle is a link | Finds `example.com` | Many people leave out the space after a full stop: `hoje não vou.com chuva não dá` | Not chosen in this design |
| Leave links and usernames | No extra rule | Both often contain a name | Rejected by author |
| Only illnesses and symptoms on the health list | Fewer needless questions | `tenho médico às 17h` also says something about health | Rejected by author |
| Also vague words such as `mal`, `cansada` and `joelho` | Hides `acordei mal` | It also hides ordinary talk about training, such as `treino de joelho` | Rejected by author |
| Hide only the health word, or the whole rest of the sentence | Simpler | `[SAUDE] no joelho` still says what is wrong. Without the rest, `não vou` is lost | Rejected by author |

### Options for the second version

The owner decided the rows with "Rejected by author" on 28 and 29 December 2026. The examples were tried in the prototype, except where the table says "not tried".

| Option | For it | Against it | Result |
| :- | :- | :- | :- |
| Keep the promise that every gap is listed | Simple to say | No list can keep it, and the first build showed this | Rejected by author |
| Hide only the longest number in `dia 22 4111 1111 1111 1111` | Keeps the day | If more groups follow a phone number, the longest match can be the wrong one, and the start of the phone number gets through. Not tried | Rejected by author |
| Leave the end of the card there as a limit | No new rule | Half a card number reaches Claude in an ordinary sentence | Rejected by author |
| Keep the 11 in `dia 22/12,11 3333 4444`, because it can be a part of an amount | A shorter rule: only the sign before the first group counts | A whole phone number gets through in `22/12,11 2130 2245`. A part of the value stayed in 185 of 16,416 messages instead of 34 | Rejected by author, after it was chosen first |
| Hide a date, a time or an amount directly before a number with it | The simplest rule. No part of a number got through in 74,616 messages, and in 100,000 ordinary messages just as many changed as with this design, 7,994 | `às 18h45 98765-4321` gives `às 18h[removido]`, which looks like another time, and `dia 22/12 98765-4321` loses its month | Rejected by author |
| Leave the rest after a date if it has only times, days, years or round amounts | `aula dia 22/12 2030-2130` and `dias 22/12 2612 2912 não vou` stay | A whole phone number gets through in `liga 22,11 2130 2245`. This was so for 205 of 40,000 invented phone numbers with 8 digits after `22,`. Of 100,000 ordinary messages, only two more change without this rule | Rejected by author, after it was in the design first |
| Leave `insta@mariasilva` and `maria.souza@gmail` | No extra rule | Both contain a name | Rejected by author |
| Hide a username directly after a digit too | Hides `18h@mariasilva` | Hides `@rpe8` in `3x5@rpe8`, which is ordinary talk about training | Rejected by author |
| End an address after every ending of the list "Endings" | `www.exemplo.app.Ana` keeps the word after it | `www.fit-mariasilva.academy` leaves the name | Not chosen in this design |
| Hide a CPF with commas if its check digits are right | Hides more, and `supino 100,120,150,20` stays | One more rule for a form that people rarely write, and a CPF with a typing mistake still gets through | Not chosen in this design |
| Fix only the leaks, and the six other problems in another card | A smaller change | The other card also has to be done before real chats | Rejected by author |
| End a link or a username before every capital letter | Needs no word list | `@Maria.Souza` would leave a surname, and `.não` in small letters is still lost. Not tried | Rejected by author |
| Let a link or a username take the next word | No word list | A cancellation is lost, and the class is charged | Rejected by author |
| Leave `,50` or `:30` after a hidden number | Hides less | Claude can read it as an amount or a time | Rejected by author |
| Allow a comma inside a number | Hides `123,456,789-00` | Hides `supino 100,120,150,20`. In 100,000 random messages, it changed 152 more. An underscore and a line break changed 7 each | Rejected by author |
| Only remove the check of the text around a number | One line of code | `18:45 98765-4321` would become `18:[removido]` | Not chosen in this design |
| Set aside all dates, times and amounts first, and then search for numbers | A clear order | In `11 98765 4321,18h`, `4321,18` can be an amount. So the phone number gets through again | Not chosen in this design |
| `dia` or `às` protects the number after it | Keeps the day in `dia 9 1640 1480` | It works against the decision to hide the 22 in `dia 22 4111 1111 1111 1111`. A phone number after `dia` would also keep its area code | Not chosen in this design |
| End a link before a deciding word anywhere in it | One rule less to explain | `@ana.hoje.maria` would leave `maria`. This was tried, and the rule now looks only at the end | Rejected by author |
| End a link before a deciding word only after a full stop | Easier to explain | `instagram.com/exemplo-não vou hoje` loses the `não` | Rejected by author |
| Treat a username that nobody has registered like somebody from another group | No list of possible people | `a @carla_reis99 não vem hoje` can be a cancellation of a student. Nobody would ask, and the class is charged | Rejected by author |
| Mark such a username as unknown | Also finds somebody who has changed the username | A new field, and a question after every username of a gym or a shop. Or no question if the message is the proof of another event, and then a cancellation is lost | Rejected by author, after it was chosen first |
| Hide `987 654 321` without an area code too | Hides more | Three amounts in a row, such as `900 950 800`, are hidden. Not measured | Rejected by author |
| Leave `11 987 654 321` as a gap | One form less | A whole phone number reaches Claude. With the form, none of 100,000 ordinary messages changed | Rejected by author |
| Keep the day in `aula dia 22/9 1830-1930` | One lost day and time less | One more rule for times without a sign, which are rare. The same digits can be a phone number. For the same reason, they are hidden after `22/12` too | Not chosen in this design |
| Tell the caller what kind of value was hidden | The trainer could see that a day was lost | A new field, and a new duty for card #7. It can be added if card #25 shows wrong entries | Not chosen in this design |
| Check every request once more just before it leaves for Claude | Finds a text that nobody cleaned | It has the same blind spots as the rules. Card #7 sends the requests, so the check belongs there | Not chosen in this design |
| Leave the health rules as they were in the first build | No new words | `tô passando muito mal, não vou` reaches Claude, and `dor forte no joelho` gives `[SAUDE] forte no joelho`. People write this when they cancel | Rejected by author |
| Let words such as `ontem` or `hoje` stand inside a health detail too | Hides `torci ontem o tornozelo` | `fisio hoje e perna amanhã` would lose `perna`, which is a training plan. Not tried | Rejected by author |
| Repair only the examples of the reviewers, and wait for the results of card #25 | Fewer rules | The next unusual message gets through again. Card #25 measures how well Claude reads the chats, and not what the cleaning misses | Not chosen in this design |

### The instructions and the criteria

| Option | For it | Against it | Result |
| :- | :- | :- | :- |
| Keep the names in the examples, and add one sentence about code names | A small change | Claude would learn from a form that it never gets | Rejected by author |
| Use `Aluno1`, `Aluno2` and `Aluno3` in the examples | Shorter | The real testers will probably have these numbers, with another weekly plan | Rejected by author |
| Change the instructions only after card #25 has measured | Shows what the change does | Everything would have to be measured twice | Rejected by author |
| Take earlier messages from the saved text and clean them again | Less is stored | Claude no longer sees `[SAUDE]`, and every name has to be found a second time | Rejected by author |
| Only write down that a message is cleaned once, without a type for it | One type less | The mistake would only be found by a test of card #7, or in a real chat | Rejected by author |
| Keep the invented messages in this document | Rules, lists and messages in one place | They would not run as scenarios, and the factory would not protect them after the tests are written | Rejected by author |
| Show in this card, with a fake queue and fake storage, that every message is cleaned | The criteria of the card stay whole | The tests would only check the fakes | Rejected by author |

## Non-Functional Requirements

### Risks and controls

The numbers continue those of design 0030. The risks S1 to S24 still apply. Each risk gets a test, except where the table says how else it is checked.

| # | Who could do what, or what could go wrong | Control | Test |
| -: | :- | :- | :- |
| S25 | A caller cleans the text, but gives the reader real names as author, trainer, students or plan. Every request then has them | `toReaderChat` takes numbers and writes the code names. It has no field for a real name | CUJ 10 checks the whole request. That the bot does it for every message is a test of card #7 |
| S26 | Private data gets through because it is written in an unusual way: capital letters, no accents, accents as separate characters, invisible characters inside, special spaces, special dashes, styled letters and digits, keycap digits such as `1️⃣`, other signs between the digits | The text is made uniform first, and each format allows several signs | Each of these ways, for a name, a CPF, a phone number and a health word |
| S27 | A student types `Aluno2`, `[SAUDE]` or `[foto]`, so that Claude reads something that the bot never wrote | Typed code names and placeholders become `[removido]` | CUJ 7, and all spellings under "Typed code names and placeholders" |
| S28 | A class is charged to the wrong student, because `Aluno1` is found in `Aluno12` | `toSave` and `whoIs` compare only whole code names | For any two different numbers, `whoIs` and `toSave` never mix up the students |
| S29 | A class is charged to the wrong student, because two people have the same name, or because a name is also an ordinary word, and the bot guesses | The name becomes `[removido]`, and `hiddenPeople` has the possible people. This is complete only with the two questions of card #7. The same first name in another group is a risk that the owner accepts, see "A name that points to the wrong person" | CUJ 2 and CUJ 11 |
| S30 | Somebody who reads the saved texts sees who is ill | The saved version is made from the version for Claude, which has no word of the lists "Health words" and "Phrases" | Random texts of names, health words and other words in the chat `Ana`: the saved version has no health word, and no placeholder other than `[removido]` |
| S31 | A message stands in a log or an error, because the cleaning failed | The result has one of two fixed reasons. The original error is dropped | An error that contains the message is forced inside the cleaning. Neither the result nor what `inspect` from `node:util` prints for it has the message |
| S32 | A name stands in a log, because the list of people has a mistake | These errors have the number of the student and not the name | Every mistake: the whole error text, and no registered name in it |
| S33 | Somebody sends a text that is made to be slow, and the bot stops responding | At most 10,000 characters, before and after the text is made uniform. No pattern can match the same text in many ways, and no rule searches the whole list of words again for each place in the text | Each slow text under S33 in the Verification Plan, with 10,000 characters, takes less than 1 second. This must also be true in mutation testing, where the code runs about four times slower |
| S34 | A date, a time or an amount is hidden, and a class or a payment is recorded wrong | The rules N2 to N4, and the exceptions under "Other long numbers" | The ordinary messages in the feature file, random dates, times and amounts, and every kind of number next to every kind of date, time and amount |
| S35 | A value in a listed form gets through, because of what stands directly before or after it. The first build failed here | The rules N1, N2, W1, W2 and W3. They search every place where a value can start. What stands after it does not stop them, apart from L3 | The first spelling of every kind of value, next to every kind of neighbour with 24 signs, on both sides. The other spellings, up to nine, next to 5 neighbours with 7 signs. Every kind of value next to every other one. Also random numbers in each form |
| S36 | Claude takes a real student for the one in an example of the instructions | The examples use the numbers 901 to 903 | The instructions have none of the four old names, and no code name except these three and `Treinador` |
| S37 | Claude takes `[removido]` in place of a person for the student of this group, and cancels the wrong class | A rule and an example in the instructions | Only that the rule is there. Card #25 measures if Claude follows it |
| S38 | The cleaning misses a name, a phone number or a document, and the bot saves it | The instructions ask Claude for every private part in `hide`, and card #9 removes it | Only that the rule is there. Card #25 measures how much Claude finds |
| S39 | A student is registered, but the bot still cleans with the old list, and the new name goes to Claude | A chat with a student who is not in the list is not cleaned | CUJ 9. That the bot makes a new cleaning after a registration is a test of card #3 |
| S40 | `alreadyCleaned` is used for a message that was never cleaned, or for a saved text, which has the real names | Its name and its comment say what it is for. A text of the type `ForSaving` does not compile there | The check of the types, for a saved text. No test is possible for a message, or for a saved text that comes back from storage as a plain text. The security review of every later card looks at each `alreadyCleaned` and each `as ForClaude` |
| S41 | "I am not coming today" becomes "I am coming today", because a link, an email or a username takes the word `não`. The class is then charged | The rules W2 and W4 | CUJ 12, and every word of the lists "Deciding words" and "Beginnings of deciding words" after six kinds of values and before three |
| S42 | A hidden value leaves a part of an amount, a time or a date, and Claude records a payment or a time that nobody wrote | The rules N2, N5 and W6 | The rows for these rules in the Verification Plan |
| S43 | The username of somebody in another group is also a first name in this chat, and the class of the wrong student is changed | A registered username is searched among all people before the names, and gives `[removido]` if its owner is not in this chat | A student called Carla, and the username `@carla` of somebody in another group |
| S44 | A student has no registered username, somebody cancels with it, and nobody asks. The class is then charged | `possible` has everybody of the chat who has no registered username. This is complete only with the question of card #7 | CUJ 13 |
| S45 | A health detail reaches Claude, because another word stands inside it | The list "Linking words", also inside the phrases. Other words are a named gap | Every linking word between a health word and a body part, and every one except `e` inside a phrase |

**What stays open:** the limits L1 to L5 and everything in the table "Private data that still reaches Claude" reach Claude. S30 covers only the saved version. The version for Claude is stored for up to 7 days, and whoever has it and the list of students sees who is ill. Card #7 decides if it is in the backups. There it could survive for up to 7 more days.

Tests, scenarios and this document use only invented data. Email addresses end with `example.com` or `.test`, which belong to nobody, or have no ending. CPF numbers have wrong check digits.

### Speed and cost

*   In the prototype, an ordinary message takes about 0.11 milliseconds with 100 registered students, measured once on a Mac.
*   The slowest text of 10,000 characters that was tried takes about 0.03 seconds.
*   The cleaning uses no paid service. The instructions grow from 14,042 to 16,786 characters. So the input of each request to Claude grows by about 2,700 characters.

### Deletes, migrations and permission changes

None. The cleaning writes no files, reads no settings, sends nothing and changes no data. To undo the card, revert the pull request. Once card #7 is in use, the cleaning must not be removed without stopping the bot, because the bot would then send names.

--------------------------------------------------------------------------------

## Detailed Implementation Plan

The rules of the repo apply: imports have the ending `.ts`, types are imported with the word `type` and passed on with `export type`, and in `src/` a function has a complexity of at most 10 and at most 60 lines. No package is added.

**The code and the tests of the first build are on the branch of this card, and are the starting point.** The rules themselves are in the Technical Plan. This part names what changes in each file, and what the rules do not say.

`names.ts` imports `endBeforeWord` and `endBeforeHalf` from `addresses.ts`. Apart from that, the files with rules import only `text.ts`. The tests of this card import from `src/` only `cleaning/clean.ts` and `reader/instructions.ts`. The steps of this card may also import `reader/read-chat.ts` and types from `reader/chat.ts`.

### Target Files

#### 1. `src/cleaning/text.ts` (Modify)

*   **Type / Scope**: The tools that all rules share. Risk S26.
*   **Exports**: `HiddenPerson`, as under "The parts", and these. `before` is new:

```ts
export interface Span { start: number; end: number }                    // a place in the text, end not included
export interface Mark extends Span {
  rank: number;         // the place of the rule in the list under "How the rules work together"
  to: string;           // what comes in its place
  possible?: string[];  // only if it hides a person: the code names that are possible, or none
}
export interface Word extends Span {
  raw: string;       // as written
  folded: string;    // small letters without accents, but ç stays
  plain: string;     // the same, and ç is c
  joined: boolean;   // only one or two spaces or dashes, or one apostrophe (' or ’), since the word before
  before: string;    // new: what stands between this word and the one before
}
export function makeUniform(text: string): string;
export function fold(text: string): string;                             // keeps the length of the text
export function trimStart(text: string, characters: string): string;    // without these characters at the start
export function trimEnd(text: string, characters: string): string;      // without these characters at the end
export function findWords(text: string): Word[];
export function mergeMarks(marks: readonly Mark[]): Mark[];             // sorted. Where two overlap, the lower rank wins, then the first start
export function replaceMarks(text: string, merged: readonly Mark[]): { text: string; hiddenPeople: HiddenPerson[] };
export function toSet(list: string): ReadonlySet<string>;                // the words of a list in the form `plain`
```

*   **What changes**:
    *   `makeUniform` follows step 1 under "How the rules work together". New are: NFKC for every letter and digit and for U+FF01 to U+FF5E, apart from `ª`, `º` and `Extended_Pictographic`; the removal of `Default_Ignorable_Code_Point`; and, after NFC, the removal of every accent or other `\p{M}` that is still a character of its own, with the exception in step 1.
    *   `Word` gets the field `before`. For the first word of a text, it is everything before this word.
*   **Rationale**: Places only fit together if every rule uses the same text and the same words.

#### 2. `src/cleaning/clean.ts` (Modify)

*   **Type / Scope**: The entrance. Risks S33 and S40.
*   **Exports**: as under "The parts". The file also passes on the types `Student` and `Trainer` from `names.ts` and `HiddenPerson` from `text.ts`.
*   **What changes**:
    *   `alreadyCleaned` gets the type under "The parts". Its text is first put into a constant of the type `string`, because TypeScript refuses to turn the type parameter directly into `ForClaude`. The comment above it says that it is never for a saved text.
    *   `createCleaning` checks the username of the bot. Its error is `the username of the bot is not allowed`.
    *   The limit of 10,000 characters is checked again after `makeUniform`.
*   **Rationale**: A mistake is found while a later card is written or when the bot starts, and not in a real chat.

#### 3. `src/cleaning/addresses.ts` (Modify)

*   **Type / Scope**: Goals G2 and G10, the rules W1 to W4 and W6. Risks S35, S41 and S42.
*   **Exports**: `findPixCodes`, `findAddresses` (links and emails), `findRandomKeys` and `findCnpjWithLetters`. Each takes the text and returns `Span[]`. Two functions are new, and `names.ts` uses them too:

```ts
export function endBeforeWord(value: string): number;    // the length of the value without the deciding words at its end, by W4
export function endBeforeHalf(text: string, start: number, end: number): number;    // the place in the text where the value ends, so that it takes no half, by W6
```

*   **What goes away**: the check if a piece as a whole is an address.
*   **What changes**:
    *   `findAddresses` searches inside each piece, by W1 to W4 and W6. The deciding words at the start of an address and directly before the `@` are a part of it, and `endBeforeWord` does the ones at the end. After a link without a path, the rest of the piece is searched for the next one. A piece can also have several emails. The marks can overlap, and `mergeMarks` joins them. Inside a link that goes on over several pieces, no new link is searched. Otherwise many links joined by commas would be slow (S33).
    *   After an `@`, only the next 255 characters count, because no address is longer.
    *   If neither a letter, a digit nor `_` stands directly before the `@`, W2 first cuts the part after the `@`. It is an email only if what W2 keeps ends with `.com`, `.net`, `.org` or `.br`.
    *   `endBeforeWord` goes through the words of the value, from the last one to the first. A word is a row of letters. The first word that does not fit ends the search. A word is cut off if all of these are true:
        *   it is a deciding word, compared in the form `plain`;
        *   it stands at the end of the value, or of what the last cut has left of it;
        *   no letter or digit stands directly before it, but a letter or a digit stands somewhere before it. So `@hoje` stays a username.

        After each cut, these signs directly before the word are cut off too: `. : ! ? ' * _ ~ / - = & # + $ % @ , ; ( ) [ ]`. A space is not one of them. For a link, the function gets only what stands after `http://` or `https://`.
    *   A CNPJ with letters that is written with its points and its slash is found directly next to letters and digits too. In one piece, it is found only if no letter or digit touches it.
*   **Word lists**: "Endings", "Deciding words" and "Beginnings of deciding words", at the top of the file.
*   **Rationale**: A value is found wherever it starts, whatever sign stands before it.

#### 4. `src/cleaning/numbers.ts` (Modify)

*   **Type / Scope**: Goals G2 and G3, the rules N1 to N5. Risks S34, S35 and S42.
*   **Exports**: as in the first build: `findKnownNumbers(text): Span[]`, `findSingleDigits(text): Span[]` and `findLongNumbers(text): Mark[]`.
*   **What goes away**: `standsAlone`, the check of what stands before and after a number.
*   **What changes**:
    *   `findKnownNumbers` follows N1, N2, N3 and N5. For every group of digits, it takes this group and up to 14 groups after it, and looks for the first form in the table of forms that fits. For N3, the characters of a date become letters in a copy of the text, so every place stays the same.
    *   `findSingleDigits` and `findLongNumbers` follow N5 too.
    *   `findLongNumbers` follows "Other long numbers" and N4. It calls `findKnownNumbers`, and looks at what stands in the joined number before its first and after its last known number.
    *   Each of the rules N1 to N5 is one small function.
    *   New in the table of forms and in the patterns: the two forms in groups of three; `_` and a line break in a gap; a number of another country has as many groups as fit into 15 digits, and the longer form counts after a `+`; after the `+` there can be a space or a `(`; a gap has up to four characters; dates with a two-digit year; `22-12` as a day with a month next to an amount, as in `22-12-1640`; and in "One by one", the space after a sign can be missing.
    *   The comment above `FORMS` says that the table is in this design, under "The table of forms".
*   **Rationale**: Each row of the table of forms can be compared with one test, and a mistake in one rule can be found alone.

#### 5. `src/cleaning/names.ts` (Modify)

*   **Type / Scope**: Goal G1. Risks S43 and S44.
*   **Exports**: as in the first build.
*   **What changes**:
    *   **Where a username begins and ends**: as in the table "Fixed formats", and W4 to W6. New is that it can begin with `_`. If the part up to its first point is a registered username, of any person or of the bot, it ends there. If not, `endBeforeHalf` and then `endBeforeWord` say where it ends.
    *   **Who owns it**: the username is searched among all people, before the names. If its owner is not in this chat, the mark has an empty list of possible people. If it has no owner and is no name, the list has everybody of this chat who has no registered username.
    *   **Nicknames**: two words of a nickname belong together if the same characters stand between them as in the registered nickname, or if they are joined in both.
    *   `findUsernames` finds the word at a place with a `Map` that it makes once. The first build searched the whole list of words again for each username.
    *   **Word list**: `domingos` is new in "Very common words".
*   **Rationale**: Everything that knows people is in one file.

#### 6. `src/cleaning/health-details.ts` (Modify)

*   **Type / Scope**: Goal G4. Risk S45.
*   **Exports**: as in the first build.
*   **What changes**: "Linking words" has the new words. Linking words, apart from `e`, can stand between the words of a phrase, if all of them are joined. They then belong to the phrase.
*   **Rationale**: People write `muito` and `forte` when they explain why they cancel.

#### 7. `tests/cleaning-formats.test.ts` and `tests/spec-0026.ts` (Modify)

*   **Type / Scope**: Numbers and other formats, ordinary messages, known mistakes and gaps, and speed. Risks S26, S33 to S35, S41 and S42.
*   **What changes in the old tests**: three results, and the forms for the random numbers. `cpf 123    456 789 00` with four spaces is hidden now, and five spaces end the number. The new names of these tests are "has up to four characters between two groups", with `liga (11) - 3333 4444`, and "does not have five characters between two groups". `supino 1.100 120 150 20` now gives `supino 1.100 [removido]`, and `liga +1 202 555 0143 900` gives `liga [removido]`. The new names of the other two tests are "leaves the second part of an amount before it" and "has up to 15 digits after a +". The random numbers get the two forms in groups of three, with gaps after the digits 2, 5 and 8, and 2, 4, 7 and 10. Their signs get `_` and a line break. The list of endings comes from `wordsOf('Endings')`.
*   **What is new in the helper**: `resultsAfter(title: string): { text: string; claude: string }[]` in `tests/spec-0026.ts` reads the first table with the columns "Text" and "Result" after this title in this document. It uses `lineAfter`, `tableAt` and `cell`, and leaves out the row with `:-`.
    *   The three titles are `The rules N1 to N5, L1 and S42`, `The rules W1 to W6, L2 and L3`, and `S41 and W4`. In this document, each is bold and ends with a full stop. A title that is not there exactly once is an error.
    *   "Text" is one text in backticks, and "Result" is one text in backticks or the word "stays", which means the text itself. Everything else is an error. `\n` stands for a line break.
*   **Rationale**: It needs all rules, so it passes only after the last task, the one for `numbers.ts`.

#### 8. `tests/cleaning-people.test.ts` (Modify)

*   **Type / Scope**: Names, usernames, code names, failures, and the chat for the reader. New are the risks S40, S43 and S44.
*   **What changes in the old tests**: two results. `fala com @exemplo_fit` and `oi @ana_costa` in the chat `Ana` now have the possible person `Treinador`. Both had nobody. So they move from the tests "has an entry without possible people" and "is hidden if it belongs to nobody of this chat" to the new test for S44.
*   **Rationale**: Everything that depends on who is in the chat. None of its texts needs a rule for health, numbers or emails, so it passes after the task for `names.ts`.

#### 9. `tests/cleaning-health.test.ts` (Modify)

*   **Type / Scope**: Health details and the saved version. New is the risk S45.
*   **Rationale**: None of its texts needs a rule for numbers, links or names that are new. So it passes after the task for `health-details.ts`.

#### 10. `src/reader/instructions.ts` (Modify)

*   **Type / Scope**: Goal G9. Risks S37 and S38.
*   **What changes**: three passages. Each replaces the one that is there now for the same subject, word for word. The lines that begin with "Section" only say where. The version stays 2, because version 2 was never in use.

```text
Section 8, in the list:
- a CPF (the Brazilian tax number of a person), a phone number, a card number, or the number of another document.
- an email, a link, a username, a home address, a bank account, or a password.

Section 11, the first paragraph about [removido]:
[removido] is any other private part. It can also hide a date, a time or an amount that stood next to it. If it is not possible to know the class without it, the answer is not_clear. If somebody writes that they paid, and [removido] stands in place of the amount, it is a payment with an empty amount (null).
```

*   **Rationale**: `hide` is the last control before a text is saved. A card number and a username can still get through (L3), so Claude has to be asked for them.

#### 11. `tests/instructions.test.ts` (Modify)

*   **What changes**: the test has the three new passages of `src/reader/instructions.ts`, as above.
*   **Rationale**: The instructions are compared word for word.

#### 12. File of the first build that stays as it is

[`features/steps/clean-message.steps.ts`](../../features/steps/clean-message.steps.ts) has all steps of the feature file, also for the new scenarios.

#### 13. Files created or changed together with this design, not by a task

*   `features/0026-hide-private-data.feature`: one scenario or more for each Critical User Journey, tagged `@card-26`, and the invented messages. The scenarios for CUJ 12 and CUJ 13 are new.
*   `docs/designs/reviews/0026.md`: the report of the design review.
*   `docs/designs/0001-read-one-chat.md`: one line at the top that points to this document. It is already there.

### Order of work

| Task | Who | Files | After it |
| :- | :- | :- | :- |
| 1 | Test engineer | `tests/cleaning-formats.test.ts`, `tests/spec-0026.ts` | The new tests for changed rules fail. The old tests pass, apart from the three with another result |
| 2 | Test engineer | `tests/cleaning-people.test.ts`, `tests/cleaning-health.test.ts`, `tests/instructions.test.ts` | The same: the two old tests with another result fail too, and so does the test for the instructions. The check of the types reports one `@ts-expect-error` that is not needed yet |
| 3 | Developer | `src/cleaning/text.ts`, `src/cleaning/clean.ts`, `src/reader/instructions.ts` | The check of the types passes, and so does all of `tests/instructions.test.ts`. The tests for the username of the bot, and for texts with invisible letters or keycap digits, pass too |
| 4 | Developer | `src/cleaning/health-details.ts` | All of `tests/cleaning-health.test.ts` passes |
| 5 | Developer | `src/cleaning/addresses.ts` | The tests for emails and links pass, except where a username or a number is in the text |
| 6 | Developer | `src/cleaning/names.ts` | All of `tests/cleaning-people.test.ts` passes, and the tests for the deciding words |
| 7 | Developer | `src/cleaning/numbers.ts` | All tests and all scenarios pass |

**Some old tests get new rows,** because they read them from this document or from the feature file. New rows such as `domingos` or `forte` fail until their task is done.

**Some new tests pass from the start,** because they protect what has to stay. In the three result tables, these are 86 of the 222 rows. The others are most texts under "S26 for names", and the nicknames, names and health messages that stay. Such a test is right if the first build already gives the result that this document says.

The tasks 3 to 7 are done in this order: `names.ts` needs `before` from `text.ts`, and the two new functions from `addresses.ts`. After each of them, every test passes that passed before. This was tried with the prototype, one file after the other.

### Verification Plan

*   **Types and lint**: `npx --no -- tsc --noEmit` and `npx --no -- eslint .`
*   **Unit tests**: `npx --no -- vitest run --coverage`. The tests must run at least 90% of the lines, functions and statements in `src/`, and 85% of the branches.
*   **Scenarios**: `npx --no -- cucumber-js`
*   **Mutation testing**: `npx --no -- stryker run --mutate 'src/cleaning/*.ts,src/reader/instructions.ts'`. The tests must notice at least 75% of the small changes that the tool makes. The factory runs it in QA. With the prototype and the tests of this plan, the score is about 90%.

**All tests of the first build stay**, apart from five results: three in `tests/cleaning-formats.test.ts` and two in `tests/cleaning-people.test.ts`, as named above. The old tests show the risks S25, S27, S28, S30 to S32 and S36 to S39, and most of S26, S29, S33 and S34. In every test with random texts, `await` stands before `fc.assert`, as `tests/health.test.ts` explains.

**New in `tests/cleaning-people.test.ts`:**

*   **where a username begins and ends.** `@ana_souza.22/12 não vou`, `@ana_souza.hoje não vou` and `@ANA_SOUZA...` give the code name and everything from the first point. `@treino_bot.Paguei 500` gives `bot.Paguei 500`. A registered `@_zu` gives the code name.
*   **S43.** Carla Reis is in this chat, and `@carla` is registered for a student of another group. `oi @carla` gives `oi [removido]` without possible people, and `oi Carla` gives the code name of Carla Reis. In the other group, `oi @carla` gives the code name of its owner.
*   **S40.** `alreadyCleaned(toSave(…))` has the line `// @ts-expect-error a saved text must never go to Claude` above it.
*   **S44 and CUJ 13.** `oi @ana_costa`, `oi @_ana`, `oi @carla_reis99`, `oi @paula` and `fala com @exemplo_fit` in the chat `Ana` have one entry with the possible person `Treinador`, because Ana has a registered username. In the chat `Pair`, `a @carla_reis99 não vem hoje` has the entry `Treinador, Aluno9`. If the trainer has a registered username too, `segue a @academia_exemplo` in the chat `Ana` has an entry without possible people.
*   **the username of the bot.** An empty text, `@treino_bot`, `treino bot`, and `treino_bot` with a space before it give the error `the username of the bot is not allowed`. `Treino_Bot` is allowed, and `@treino_BOT` then gives `bot`.
*   **S33 for the length.** The character U+FDFA 600 times has 10,800 characters after it is made uniform, and is not cleaned.
*   **`domingos`.** With a student Domingos in another group, `aos domingos não vou` stays, and `o Domingos não vai` gives `o [removido] não vai`.
*   **nicknames with signs.** If student 7 has the nicknames `J.P.`, `ju_fit` and `Dona Zu`: `o J.P. não vem` gives `o Aluno7. não vem`, and `a ju_fit vem` gives `a Aluno7 vem`. `o JP vem`, `o J P vem`, `o J-P vem`, `a ju fit vem`, `a dona.zu vem` and `a dona_zu vem` stay.
*   **A name that touches a letter.** `valeu #AnaSouza` and `aAna não vem` stay. This is a named gap.
*   **S26 for names.** Each of these gives the code name: `Ana` with U+115F, U+034F, U+FE0F or U+20E3 inside, in full-width letters, and with U+1D538 as its first letter, and `Carla` with U+2102 as its first letter. These texts stay as they are: `2ª feira`, `1º lugar`, `uns 20 m²`, `info ℹ️` and `vem ❤️`.

**New in `tests/cleaning-health.test.ts`:**

*   **S45, linking words inside a phrase.** With each linking word except `e` between them, `passando` and `mal` give one `[SAUDE]`: `hoje passando muito mal sim` gives `hoje [SAUDE] sim`. Between a health word and a body part, the old test reads the new words from the list.
*   **Several of them.** `minha pressão tá muito alta hoje` gives `minha [SAUDE] hoje`, and `tá doendo um pouco o joelho` gives `tá [SAUDE]`.
*   **What stays.** `treino leve de joelho`, `posso pegar leve no peito`, `passei e mal cheguei`, `passando, muito mal`, `passando muito, mal` and `torci ontem o tornozelo` stay. `dor leve hoje` gives `[SAUDE] leve hoje`, and `lesão (joelho direito)` gives `[SAUDE] (joelho direito)`.

**New in `tests/cleaning-formats.test.ts`:**

*   **The messages of the feature file** in the scenario whose title starts with "The word directly after", with `rowsOf`, as the test file already does for four other scenarios.

All texts of the following tests are cleaned in the chat `Ana`.

*   **G2 and S35, the neighbours.** The test file has a copy of these values. A line has all spellings of one kind, `\n` is a line break, and `\|` stands for `|`:

| Kind | Spellings |
| :- | :- |
| An email | `maria@example.com`, `maria.souza+aula@mail.example.com`, `MARIA_77@example.com.br`, `maria@souza.fit.test`, `maria-souza@exemplo.test` |
| An email without its ending | `maria.souza@gmail`, `insta@mariasilva`, `maria@hot_mail`, `mari4@gmail` |
| A link with http | `https://exemplo.com/x`, `HTTPS://EXEMPLO.XYZ`, `https://maps.google.com/?q=-23.550520,-46.633308`, `https://www.google.com/maps/place/Rua+das+Flores,+77+-+Centro`, `https://x.com/a(b)c`, `https://x.com/p?q=a;b\|c` |
| A link with www | `www.exemplo.com`, `www.fit-mariasilva.academy` |
| A link that ends with .br | `loja.com.br`, `maria-silva.adv.br` |
| A link with a slash | `instagram.com/exemplo`, `wa.me/mariasilva`, `exemplo.com:8080/x` |
| A username | `@maria.silva`, `@_maria`, `@maria_silva77` |
| A random key | `123e4567-e89b-42d3-a456-4266554abcde` |
| A CNPJ with letters | `45.ABC.345/01DE-35`, `45.abc.345/01de35`, `12ABC34501DE35` |
| A card with 16 digits | `4111 1111 1111 1111`, `4111-1111-1111-1111`, `4111.1111.1111.1111`, `4111  1111  1111  1111`, `4111 - 1111 - 1111 - 1111`, `4111\n1111\n1111\n1111`, `41111111 11111111` |
| A card with 15 digits | `3711 123456 71234`, `3711-123456-71234` |
| A CNPJ | `45.345.678/0001-00`, `45345678000100`, `45 345 678 0001 00`, `45.345.678 0001-00` |
| A CPF | `123.456.789-00`, `123 456 789 00`, `12345678900`, `123-456-789-00`, `123456789-00`, `123.456.789/00`, `123_456_789_00`, `123.456.789 - 00` |
| A mobile phone with 55 | `+55 11 98765-4321`, `55 11 98765 4321`, `+55(11)98765-4321`, `+5511987654321`, `+55 (11) 9 8765-4321`, `55-11-98765-4321` |
| A phone with 55 | `55 11 3333 4444`, `+55 11 3333-4444` |
| A mobile phone with a zero | `011 98765 4321`, `(011) 98765-4321`, `0 11 98765-4321` |
| A phone with a zero | `011 3333 4444` |
| A mobile phone | `11 98765 4321`, `(11) 98765-4321`, `11987654321`, `11.98765.4321`, `11 9 8765 4321`, `11-98765-4321`, `11 98765_4321` |
| A phone | `11 3333 4444`, `(11) 3333-4444`, `1133334444` |
| A mobile phone without area code | `98765-4321`, `98765 4321`, `9 8765-4321`, `987654321` |
| A phone without area code | `3333-4444` |
| A number of another country | `+351 912 345 678`, `+351 91 234 56 78`, `+351912345678`, `+33 6 13 34 56 78`, `+49 1512 3456 789`, `+44 7911 123456`, `+44 (20) 7911-1234`, `+358 40 123 45 67`, `+54 9 11 2345-6789`, `+86 138 0013 8000` |
| A card in one piece | `4111111111111111` |
| Single digits | `5 4 3 5 4 3 5 4 3 5 4`, `5, 4, 3, 5, 4, 3, 5, 4, 3, 5, 4`, `5.4.3.5.4.3.5.4.3.5.4`, `5-4-3-5-4-3-5-4-3-5-4` |

    *   Neighbours: `pix`, `18h`, `18:30`, `22/12`, `22/12/2026`, `1.640`, `900,50`, `22`, `1640`.
    *   Signs: `. , ; : ! ? / - _ = + # & * ( ) | " ~ $ % ' >` and a space.

    In these tests, a group is a row of letters and digits with nothing else between them. So `12ABC34501DE35` is one group, and `22/12` has two. No value has a group in common with a neighbour, so the test can see what is left of a value. Each kind of value has a test of its own, so that none is near the time limit of 5 seconds.

    1.  **One neighbour.** The first spelling of every kind, with every sign and neighbour, once with the neighbour after the value and once before it, between `oi ` and ` tchau`. No group of the value may be left. There is one exception, L1: the first group of a number may stay if it has at most three digits, the value begins with it, and a digit and one of `. , : / -` stand directly before it.
    2.  **Other spellings.** The same check for all other spellings, with the signs `. , : / - _` and a space, and the neighbours `18h`, `22/12`, `1.640`, `900,50` and `22`. Fewer signs keep mutation testing short.
    3.  **Two values.** The first spelling of every kind, every sign, and the first spelling of every kind again, with the same check. The first group of the second value may stay as in L1. The pair `maria.souza@gmail` and `instagram.com/exemplo` with `.` or `-` is left out, see L2.
    4.  **What stays (G3).** The first spelling of every kind from "A card with 16 digits" to "Single digits", with the signs `; ! ? = # & * | " ~ $ % ' >`, which never belong to a number: exactly `[removido]`, the sign and the neighbour, and the same with the neighbour before the number. After `maria@example.com`, every neighbour stays with each of the 24 signs.

The tests read the next three tables from this document, with `resultsAfter`.

*   **The rules N1 to N5, L1 and S42.** The rows:

| Text | Result |
| :- | :- |
| `dia 22 4111 1111 1111 1111` | `dia [removido]` |
| `18H45 98765-4321` | `18H45 [removido]` |
| `cpf 123.456.789-00, às 18h45 98765-4321` | `cpf [removido], às 18h45 [removido]` |
| `parcela 22/12.123.456.789-00` | `parcela 22/12.[removido]` |
| `parcela 18:30.123.456.789-00` | `parcela 18:30.[removido]` |
| `dia 22/12,11 2130 2245` | `dia 22/12,[removido]` |
| `dia 22/12/2026,11 98765 4321` | `dia 22/12/2026,[removido]` |
| `dia 22.12.2026,11 98765 4321` | `dia 22.12.2026,[removido]` |
| `dia 12/2026,11 98765 4321` | `dia 12/2026,[removido]` |
| `dia 32/12 98765-4321` | `dia 32/[removido]` |
| `às 19h15-20h15 98765-4321` | `às 19h15-20h15 [removido]` |
| `paguei 1.640.123.456.789-00` | `paguei 1.640.[removido]` |
| `paguei 1.640,50.123.456.789-00` | `paguei 1.640,50.[removido]` |
| `paguei 1.640,11 98765 4321` | `paguei 1.640,11 [removido]` |
| `liga 22.11 98765 4321` | `liga 22.11 [removido]` |
| `liga 22.11.98765.4321` | `liga 22.[removido]` |
| `liga 22,11 2130 2245` | `liga 22,11 [removido]` |
| `dia 4/9 8765-4321` | `dia 4/9 [removido]` |
| `dia 4.9 8765-4321` | `dia 4.9 [removido]` |
| `uns 12.123 456 789 00` | `uns 12.123 [removido]` |
| `paguei 12.640,11 98765 4321` | `paguei 12.640,11 [removido]` |
| `dia 12/2026 4111 1111 1111` | stays |
| `dia 22/9 8765-4321` | `dia [removido]` |
| `dias 22/12-26/12-98765-4321` | `dias 22/12-26/12-[removido]` |
| `parcelas 11/2026,12/2026 1480` | stays |
| `cpf 111 212 311 12` | `cpf [removido]` |
| `liga 98765 4321-900` | `liga [removido]-900` |
| `paguei 900-98765 4321-900,50` | `paguei [removido]-900,50` |
| `liga 11 98765 4321,22,24` | `liga [removido],24` |
| `nota 12345678,50` | `nota [NUMERO]` |
| `nota 12345678,18h` | `nota [NUMERO],18h` |
| `liga +49 3012 3456 789` | `liga [removido]` |
| `liga +49 15 1 2 3 4 5 6 7 8 9` | `liga [removido]` |
| `liga +49 3012/3456789` | `liga +49 [NUMERO]` |
| `liga +49 171/123 45 67` | stays |
| `me liga (11) - 3333 4444` | `me liga [removido]` |
| `me liga (11) - 987 654 321` | `me liga [removido]` |
| `liga + 351 912 345 678` | `liga + [removido]` |
| `liga +(351) 912 345 678` | `liga +[removido]` |
| `liga + (351) 912 345 678` | `liga + [removido]` |
| `supino 60 + 100 120 140` | stays |
| `supino 60 + (100) 120 140` | stays |
| `cpf 123 456 789 traço 00` | stays |
| `liga +55 11 98765-4321 22` | `liga [removido] 22` |
| `liga +55 11 98765-432` | `liga [removido]` |
| `pix 22+4111 1111 1111 1111` | `pix 22[removido]` |
| `cpf 1, 2, 3,4, 5, 6, 7, 8, 9, 0, 0` | `cpf [removido]` |
| `dias 1/2 3/2 5/2 8/2 9/2` | stays |
| `liga 33334444` | `liga [NUMERO]` |
| `vence 22/12/26 98765-4321` | `vence 22/12/26 [removido]` |
| `vence 22/12/86 98765-4321` | `vence 22/12/[removido]` |
| `dia 22/12-26 98765-4321` | `dia 22/12-[removido]` |
| `aula 22/12/26 2030-2130` | stays |
| `pix 22/12/26-123.456.789-00` | `pix 22/12/26-[removido]` |
| `pix 22.12.26.98765-4321` | `pix 22.12.26.[removido]` |
| `pix 123.456.789-00-22/12-98765-4321` | `pix [removido]` |
| `me liga (11) 987-654-321` | `me liga [removido]` |
| `me liga 55 11 987 654 321` | `me liga [removido]` |
| `paguei 11 950 900 850` | `paguei [removido]` |
| `aula dia 22 2030-2130` | `aula dia [removido]` |
| `cpf 1 2 3 . 4 5 6 . 7 8 9 - 0 0` | stays |
| `rg 12 345 678 9` | stays |
| `uns 1.123 456 789 00` | `uns 1.123 [removido]` |
| `uns 1,123 456 789 00` | `uns 1,[removido]` |
| `dia 1-2026 4111 1111 1111` | `dia 1-[removido]` |
| `cartão 4111 1111 1111 1111/123` | `cartão [removido]/123` |
| `paguei 380,90-15/12/2026 2710` | stays |
| `paguei 380,90-2026-12-22 2710` | stays |
| `dia 2026-12-22-98765-4321` | `dia 2026-12-22-[removido]` |
| `dia 22-12-2026-98765-4321` | `dia 22-12-2026-[removido]` |
| `liga 98765-4321-2026` | `liga [removido]` |
| `paguei 22-12-1640` | stays |
| `dia 22/12-2026 1640 1480` | stays |
| `aula 18:30 1930-2030` | stays |
| `dias 22/12 2612-2912` | `dias 22/12 [removido]` |
| `paguei 22/12 2500 3050` | `paguei 22/12 [removido]` |
| `pix 22/12-123.456.789-00-26/12` | `pix 22/12-[removido]-26/12` |
| `paguei 900-98765 4321` | `paguei [removido]` |
| `liga 98765-4321-900` | `liga [removido]` |
| `dia 22-123.456.789-00` | `dia 22-[removido]` |
| `cpf 123.456.789-00-22` | `cpf [removido]-22` |
| `cpf 123.456.789-00/1.640` | `cpf [removido]/1.640` |
| `tel 98765-4321/98765-4322/98765-4323` | `tel [removido]` |
| `cpf 123.456.789-00 e nota 12345678/1` | `cpf [removido] e nota [NUMERO]` |
| `paguei 1.640-98765 4321` | `paguei 1.640-[removido]` |
| `liga 11 98765 4321:30` | `liga [removido]` |
| `liga 11 98765 4321h` | `liga [removido]` |
| `liga 11 98765 4321h30` | `liga [removido]` |
| `liga 11 98765 4321,18h` | `liga [removido],18h` |
| `liga 11 98765 4321,22/12` | `liga [removido],22/12` |
| `liga 11 98765 4321,22:15` | `liga [removido],22:15` |
| `liga 11 98765 4321,900` | `liga [removido],900` |
| `liga +1 202 555 0143 900` | `liga [removido]` |
| `liga +351 912 345 678 1640` | `liga [removido] 1640` |
| `liga +351 912 345 678 22/12` | `liga [removido]/12` |
| `liga +351 912 345 678 22/12/2026` | `liga [removido] 22/12/2026` |
| `cpf 123.456.789-00/12` | `cpf [removido]/12` |
| `cpf 123 456 789 00/12` | `cpf [removido]/12` |
| `cpf 123 456 789 12.640,50` | `cpf [removido]` |
| `liga 11 98765 4321.640` | `liga [removido].640` |
| `cpf 5 4 3 5 4 3 5 4 3 5 1.640` | `cpf [removido]` |
| `liga 11\n98765\n4321` | `liga [removido]` |
| `cpf 123,456,789-00` | stays |
| `cpf 123*456*789*00` | stays |
| `liga (11) 98765-4321` | `liga [removido]` |
| `liga+5511987654321` | `liga[removido]` |

*   **The rules W1 to W6, L2 and L3.** The rows:

| Text | Result |
| :- | :- |
| `pix -maria@example.com` | `pix -[removido]` |
| `maria@example.com/joao@example.com` | `[removido]/[removido]` |
| `maria@example.com.instagram.com/exemplo` | `[removido]` |
| `maria@example.com/instagram.com/exemplo` | `[removido]/[removido]` |
| `maria@example.com-instagram.com/exemplo` | `[removido]` |
| `maria@exemplo.fit.test-instagram.com/exemplo` | `[removido]` |
| `insta@instagram.com/exemplo` | `[removido]/exemplo` |
| `www.exemplo.com-www.mariasilva.fit` | `[removido]-[removido]` |
| `loja.com.br.www.mariasilva.fit oi` | `[removido].[removido] oi` |
| `www.br-mariasilva.fit oi` | `[removido] oi` |
| `chave123e4567-e89b-42d3-a456-4266554abcde` | `chave[removido]` |
| `00020126360014br.gov.bcb.pix0114+55119630412345204000053039865802BR5911MARIA SOUZA6009SAO PAULO` | `[removido]BR5911MARIA SOUZA6009SAO PAULO` |
| `maria@example.com.pt oi` | `[removido].pt oi` |
| `maria@example.com.www.exemplo.com/x` | `[removido]` |
| `pix1640.maria.souza@gmail` | `[removido]` |
| `maria.souza@gmail.instagram.com/exemplo` | `[removido]/exemplo` |
| `1640.maria.souza@gmail` | `1640.[removido]` |
| `18h-maria.souza@gmail` | `18h-[removido]` |
| `maria@example` | `[removido]` |
| `maria@ab` | stays |
| `maria@_ab` | `[removido]` |
| `insta@ana.fit.souza` | `[removido]` |
| `3x5@rpe8` | stays |
| `18h@mariasilva` | stays |
| `@maria.silva.22/12 oi` | `[removido].22/12 oi` |
| `@maria.silva.18:30 oi` | `[removido].18:30 oi` |
| `@maria.silva.900,50 oi` | `[removido].900,50 oi` |
| `@maria.silva.1.640,50 oi` | `[removido].1.640,50 oi` |
| `@maria.silva.18h30 oi` | `[removido] oi` |
| `@maria22 oi` | `[removido] oi` |
| `@maria.22/ oi` | `[removido]/ oi` |
| `maria@gmail-22/12 oi` | `[removido]-22/12 oi` |
| `instagram.com/exemplo\nAna oi` | `[removido]\nAluno7 oi` |
| `@maria_hoje oi` | `[removido]_hoje oi` |
| `hoje não@example.com` | `hoje não[removido]` |
| `hoje não@maria.silva@gmail` | `hoje não[removido]` |
| `oi@ana_souza oi` | `[removido] oi` |
| `não vou.@ana_souza vai` | `não vou.Aluno7 vai` |
| `hoje só eu.@carla_reis99 oi` | `hoje só eu.[removido] oi` |
| `eu+@ana_souza oi` | `eu+Aluno7 oi` |
| `bom treino.@mariasilva.Não vou` | `bom treino.[removido].Não vou` |
| `maria.@example.com oi` | `[removido] oi` |
| `maria-@example.com oi` | `[removido] oi` |
| `maria_@gmail oi` | `[removido] oi` |
| `maria.@gmail oi` | `maria.[removido] oi` |
| `maria.souza@gmail-ana oi` | `[removido] oi` |
| `maria.souza@gmail.18h oi` | `[removido].18h oi` |
| `insta@maria_clara.souza oi` | `[removido] oi` |
| `insta@maria.silva77 oi` | `[removido]77 oi` |
| `maria@hot_mail.Ana oi` | `[removido] oi` |
| `@ana_souza.reis99 oi` | `Aluno7.reis99 oi` |
| `@maria-silva oi` | `[removido]-silva oi` |
| `@maria_77,18h oi` | `[removido]_77,18h oi` |
| `maria@exemplo.test.18h oi` | `[removido].18h oi` |
| `maria@exemplo.test-22/12 oi` | `[removido]-22/12 oi` |
| `maria.souza@gmail-não-22/12 oi` | `[removido]-não-22/12 oi` |
| `hoje não..maria@example.com` | `hoje não..[removido]` |
| `@maria.cancelier oi` | `[removido].cancelier oi` |
| `@maria.hoje.22/12 oi` | `[removido].hoje.22/12 oi` |
| `@maria.12.640,50 oi` | `[removido].12.640,50 oi` |
| `pix 85maria@gmail` | stays |
| `pix 85maria.souza@gmail` | `pix 85maria.[removido]` |
| `3x5@100kg` | stays |
| `3x5@102.5kg` | stays |
| `tod@s` | stays |
| `@ma` | `[removido]` |
| `@_maria` | `[removido]` |
| `@__maria.` | `[removido].` |
| `@7fit` | stays |
| `maria@example.com.Ana` | `[removido].Aluno7` |
| `maria@exemplo.test.Ana` | `[removido]` |
| `maria@exemplo.fit.test.Ana` | `[removido]` |
| `www.exemplo.net.Ana` | `[removido].Aluno7` |
| `www.exemplo.org.Ana` | `[removido].Aluno7` |
| `às 18:30-maria@example.com` | `às 18:30-[removido]` |
| `às 18:30maria@example.com` | `às 18:30[removido]` |
| `dia 22/12-maria@example.com` | `dia 22/12-[removido]` |
| `dia 12/2026-maria@example.com` | `dia 12/2026-[removido]` |
| `dia 22/12-instagram.com/exemplo` | `dia 22/12-[removido]` |
| `pix 1980maria@example.com` | `pix [removido]` |
| `loja.com.br-pix` | `[removido]-pix` |
| `loja.com.brasil` | stays |
| `pixwww.exemplo.com` | stays |
| `pix:www.exemplo.com` | `pix:[removido]` |
| `treino=https://exemplo` | `treino=[removido]` |
| `olha http://exemplo` | `olha [removido]` |
| `https://` | stays |
| `exemplo.com#x` | stays |
| `exemplo.com?a/b` | `[removido]` |
| `exemplo.xyz/ana` | `exemplo.xyz/Aluno7` |
| `*www.exemplo.com/x*` | `*[removido]*` |
| `https://exemplo.com/Rua+das+Flores,+77+(Centro) oi` | `[removido]) oi` |
| `(instagram.com/exemplo), oi` | `([removido]), oi` |
| `instagram.com/exemplo,Ana oi` | `[removido] oi` |
| `loja.com.br,Ana oi` | `[removido],Aluno7 oi` |
| `cnpj12.ABC.345/01DE-35x` | `cnpj[removido]x` |

*   **S41 and W4.** Every word of the list "Deciding words", and every beginning of the list "Beginnings of deciding words", alone and followed by `ei`, such as `cancelei`, stays in each of these places:
    *   after `instagram.com/exemplo`, `maria@exemplo.test`, `www.exemplo.com`, `@maria.silva`, `https://exemplo` and `maria.souza@gmail`, with a full stop between them, also in capital letters and without accents;
    *   before `maria@example.com`, `maria.souza@gmail` and `instagram.com/exemplo`, with a full stop between them;
    *   after `maria.souza@gmail` with `-` or `_` between them;
    *   after `instagram.com/exemplo` with one of these between them: `-`, `/`, `?`, `:`, three points, `!`, `=`, `,`, `;`, `)`.

    These rows show the limits of the rule:

| Text | Result |
| :- | :- |
| `instagram.com/exemplo.não.vou` | `[removido].não.vou` |
| `@ana.hoje.maria oi` | `[removido] oi` |
| `instagram.com/hojeana oi` | `[removido] oi` |
| `instagram.com/ana2hoje oi` | `[removido] oi` |
| `https://hoje oi` | `[removido] oi` |
| `@hoje oi` | `[removido] oi` |
| `oi @_hoje` | `oi [removido]` |
| `https://hoje.exemplo.com/x oi` | `[removido] oi` |
| `hoje não.bruna@example.com` | `hoje não.[removido]` |
| `www.exemplo.com.sair oi` | `[removido].sair oi` |
| `instagram.com/exemplo.sair oi` | `[removido] oi` |
| `hoje não vou-maria.souza@gmail` | `hoje não vou-[removido]` |
| `hoje não.instagram.com/exemplo` | `hoje não.[removido]` |
| `hoje não.www.exemplo.com` | `hoje não.[removido]` |
| `não.vou.maria@example.com` | `não.vou.[removido]` |
| `ana.hoje.maria@example.com` | `[removido]` |
| `n.silva@example.com` | `n.[removido]` |
| `hojeana.maria@example.com` | `[removido]` |
| `vai.com.br oi` | `[removido] oi` |
| `vai.app/x oi` | `[removido] oi` |

*   **S26 for numbers.** Each of these gives `[removido]`: a CPF with U+034F inside, a CPF in keycap digits, and an email with the `＠` U+FF20.
*   **S33.** These texts are new. Each is repeated and then cut to exactly 10,000 characters. The result has `cleaned: true`, and takes less than 1 second: `a@`, `a.b@`, `a.com/`, `1 2,`, `11 `, `4111 `, `1-`, `.nao`, `12.ABC.`, U+034F, `a.com/x,`, `a.br/,`, `www.a/(` and `22/12,`.

--------------------------------------------------------------------------------

### Additional Resources

*   [Design 0001](0001-read-one-chat.md) and [design 0030](0030-harden-the-reader.md), the reader
*   [The brief](../brief.md), version 7
*   The kinds of Pix keys: https://www.bcb.gov.br/content/estabilidadefinanceira/pix/API-DICT.html
*   The form of a "copia e cola" code: https://www.bcb.gov.br/content/estabilidadefinanceira/spb_docs/ManualBRCode.pdf

--------------------------------------------------------------------------------

*Drafted with EGM*
