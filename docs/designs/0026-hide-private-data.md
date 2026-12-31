# Hide private data before a message goes to Claude

*   **Author:** ealmachado-eng
*   **Status:** Third version, waiting for the owner's approval
*   **Date:** 2026-12-30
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

### The versions of this design

This is the third version. It describes the whole cleaning, so nobody has to know the earlier ones.

*   **The first version** was built and stopped, because emails, phone numbers and card numbers still got through. "Why the first build was stopped" has an example.
*   **The second version** was built and stopped too. Its new rules for numbers, emails, links and usernames in a message held: the reviews of the code found no blocker or major problem there. But in each of the three rounds they found another registered nickname or username that named the wrong student, changed an ordinary message, or was never found. "Why the second build was stopped" has the details.

The table under "What the owner approves with this document" names everything that changes. Two rules go away: the matching of digits in a nickname, and the special rule for signs inside a nickname.

Everything else was already built and tested, and stays as it is. The code and the tests of the second build are on the branch of this card. The implementation plan names only what changes in them.

### What the owner approves with this document

The owner approved the second version on 29 December 2026, with its limits, gaps and word lists. This is new:

| What changes | Its price |
| :- | :- |
| **What may be registered** as a name, a nickname or a username. The second version did not say it. The rules are under "What may be registered" | A nickname with a digit, a sign or a single letter is refused, such as `R9`, `CR7`, `Bia 2` or `J.P.`, and so is a word of the new list "Not in a nickname", such as `Nem`. They reach Claude as they were written. Only a registered name in them is still replaced: with the nickname `Bia`, the `2` of `Bia 2` stays |
| The same rules for full names, also the one of the trainer | A name with an initial or a digit is refused, such as `Ana P. Souza`. Nobody can have the words `Aluno`, `Aluna`, `Treinador`, `Treinadora` or `bot` in a name or a nickname |
| What happens if a text is refused, when somebody is registered and when the bot starts | If a full name is refused when the bot starts, it does not start |
| Two students may have the same nickname, for example `Bia` | In the group of one of them, `Bia` is always this student, also if the other one is meant. See "A name that points to the wrong person" |
| **Names from other groups.** Each group is almost a silo: only what is clearly a name of another student is hidden. A nickname such as `Carlinhos` for Carlos, or one from the new list "Usual nicknames", such as `Bia` or `Dudu`, is clear in any spelling | Any other nickname of one word from another group, such as `Foguete` or `Lê`, reaches Claude in small letters (`o foguete cancelou`) or at the start of a sentence (`Foguete cancelou`). If Claude does not name it in `hide`, it is also saved, even next to a hidden illness. The bot can still ask about such a message, see "Names from other groups" |
| "Very common words" has 65 new words, such as `sex`, `kg` and `dois`, and body parts count as such words too. "Ordinary words" has two more, `vida` and `alma` | A name in this list is no longer found in small letters: `a sab não vem` for the nickname `Sab`, or `o cabeça não vem` for `Cabeça` |
| The instructions tell Claude that a nickname can be an ordinary word in small letters, such as `lê` in `a lê não vem amanhã`. If the sentence shows that a person is meant, the bot asks | The word reaches Claude, because only Claude can understand the sentence. Whether Claude notices it is measured by card #25 |
| The new list "Short forms next to numbers", such as `RS` and `PG` | They can be a nickname, but alone they never give the code name. They become `[removido]`, and the bot can ask |
| The first letter of a registered name counts as a capital. A name that was registered in capital letters is found in its normal spelling | None |
| A nickname such as `Bom Dia` counts only with a capital letter in its last word | `bom dia` in small letters is never this person |
| A name with an apostrophe, such as `D'Angelo`, is found | `D'Angelo` in a message is not found if `Dangelo` was registered. In the same way, `Graça` is not found if `Graca` was |
| A sentence also starts after a closing bracket, as in the smiley `:)`, and after a dash at the start of a line | After these, `Vi` or `Marco` leads to a question that is not needed |
| The username of the bot has to begin with a letter | None |
| Four small things outside the names: a card number with 14 digits, a tab between the groups of a number, the blank character U+2800, and a missing list of the students of a chat | Ordinary numbers with tabs between them are now hidden like those with spaces |
| What other cards have to do, under "What the other parts of the bot have to do" | More work for the cards #3, #5, #7, #11 and #25 |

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
| Registered | What the bot knows about a person: the number, the full name, nicknames and Telegram usernames. [Card #3](https://github.com/erkos-hq/trainer-bot/issues/3) builds the registration. Until then, the caller gives these details to the cleaning. "What may be registered" says which texts are allowed |
| Refused | A text that may not be registered. `createCleaning` throws an error then, and creates no cleaning |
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
| First build, second build | The code and tests that were made with the first and with the second version of this design |
| Prototype, trial copy | Code outside the repository with which the rules were tried: the prototype for the second version, and the trial copy for this one |
| `createCleaning`, `clean`, `toSave`, `whoIs`, `toReaderChat`, `alreadyCleaned`, `hiddenPeople` | The functions of the cleaning, and one of their results. "The parts" explains each of them |
| Listed form | One of the forms in the table under "Fixed formats", such as a CPF, a phone number or an email |
| Known number | A number that was found by a form in the table "Fixed formats", such as a CPF or a phone number |
| Neighbour | What stands next to a private value, with only a sign or nothing between them |
| Group of digits | Digits that stand together without anything between them. `11 98765-4321` has three groups |
| Joined number | A row of digits, in one piece or with points, dashes or slashes between them, such as `12345678` or `22/12-123.456.789-00`. It begins and ends with a digit. Every other character ends it, such as a space, a comma or a line break |
| In one piece | Digits that nothing separates, such as `22122026` |
| Piece | A row of letters, digits and most signs, without a space, a comma or a bracket. Links, emails and usernames are searched in it |
| Point | The character `.`, also where it is a full stop |
| Space | Only the character for a space. A line break and a tab are named separately |
| Word | A row of letters with their accents, such as `não`. Only in a name, an apostrophe between two letters belongs to it too, so the name `D'Angelo` is one word |
| Deciding word | A word such as `não` or `hoje` that can decide if a class was cancelled. The list "Deciding words" is for links, emails and usernames. The list "Not in a nickname" is for the registration. Both are under "Word lists" |
| `R1` to `R6`, `N1` to `N5`, `W1` to `W6` | Rules. They are under "What may be registered", "Where a number begins and ends" and "Where a link, an email or a username begins and ends" |
| `L1` to `L5`, `S25` to `S52` | The limits under "The limits of G2", and the risks under "Risks and controls". The risks S1 to S24 are in designs 0001 and 0030 |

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

In `me liga 11 98765 4321,18h`, the phone number reached Claude, because a comma and a digit follow it. **The rules looked at the text around a private value, and if it looked unusual, they gave up and let the whole value through.** They tried to list every sign that can stand there, and no such list is ever complete. The second version did the opposite for numbers, emails and links: a value is searched at every place where it can start, whatever stands next to it. [The review report](reviews/0026.md) has more about it.

### Why the second build was stopped

These results come from the last code of the second build. The students in this table are only for these examples.

| Registered | Message | What Claude got | What is wrong |
| :- | :- | :- | :- |
| `Bia` for student 7, `Bia 2` for student 9 | `a Bia2 não vem` | `a Aluno7 2 não vem` | The class of the wrong student is cancelled |
| The same | `a Bia 2 vezes por semana` | `a Aluno9 vezes por semana` | Student 7 comes twice a week, and not student 9 |
| `R` for student 8 | `paguei R$ 500` | `paguei Aluno8$ 500` | An amount becomes a person |
| `Ana N` for student 7 | `Ana n vai hoje` | `Aluno7 vai hoje` | "Is not coming" became "is coming" |
| `Sexta-feira` for student 7 | `sexta-feira não vou` | `Aluno7 não vou` | The day of the class is lost |
| `Zé Treinador` for student 7 | `o Zé Treinador não vem` | `o treinador não vem` | The student became the trainer |
| `@ana_souza ` for student 7, with a space at the end | `@ana_souza não vem` | `[removido] não vem` | The username is never found. The bot also believes that this cannot be Ana, because she has a registered username |
| `@aluno_2024` for student 7 | any message in any chat | nothing | The list of people is refused, so no message of any student is read |

All of them have the same cause: **the second version did not say what may be registered.** So the code accepted almost any text, and even refused a valid one:

*   Most of the examples have a digit, a single letter, or a space at the end of the registered text. The search is made for words, which are rows of letters. So such a text is never found, or it is found where somebody means a number, an amount or a short word. The rules R1 and R4 refuse it now.
*   `Sexta-feira` and `Zé Treinador` can be found, but they mean something else. R2 refuses them.
*   `@aluno_2024` is a valid username, and was refused because of the word in it. R4 allows it.

Each round of the build repaired the last example with one more rule for the search, and the next review found another text.

A better search cannot solve this. In `a Bia 2 vezes por semana`, the nickname `Bia 2` stands there exactly as it was registered, and still nobody means it. After a name, a number is usually a day, a time or a count.

In a nickname such as `R9`, the digit touches the letter, so this reason does not apply. But a rule only for this form would be the next special rule: `Bia2` would then have to be refused if somebody else is called Bia. The owner decided against it.

**So this version does the opposite: only what the search can find may be registered.** The check splits a name into words with the same function as the search. A random test then looks for every accepted name, nickname and username in a message. The matching of digits and the special rule for signs are then not needed.

The price is that some real nicknames cannot be registered. If somebody writes `o R9 não vem`, Claude reads `R9`. The instructions tell Claude to answer `not_clear` if a class depends on an unknown name, and then the bot can ask. Whether Claude does so is not tested here.

## Goals

*   **G1. Names are replaced.** Every registered name in a message becomes the code name of this person. It becomes `[removido]` if it is not clear who is meant, or if the person is not in this chat. From other groups, only what is clearly a name is hidden, see "Names from other groups". The bot then learns where it stood and who it can be. The author, the trainer, the students and the weekly plan get code names too. The known kinds of names that still get through are under "What still gets through, and what is hidden by mistake".
*   **G2. A value in a listed form is hidden, whatever sign touches it.** The forms are in the table "Fixed formats", for example a CPF, a phone number, a card number, an email, a link, or the username of somebody who is not in this chat. Any other joined number with 8 digits or more becomes `[NUMERO]`, if it is not a date, a time or an amount. The exceptions are the limits L1 to L5 under "What still gets through, and what is hidden by mistake". Nobody can promise that there are no others.
*   **G3. Dates, times and amounts stay,** also directly next to a hidden value, if they can be told apart from it. A hidden number leaves nothing that looks like another time or amount. Where the same digits can be a private number or a date, a time or an amount, the number is hidden, apart from L1 and L5. The known mistakes are in the same place as the limits.
*   **G4. Health details with a word of the list are hidden.** The words of a fixed list become `[SAUDE]`, together with a body part that belongs to them. The rest of the sentence stays, so `não vou, estou com dengue` is still a cancellation.
*   **G5. A typed code name or placeholder has no effect.** It becomes `[removido]`, so nobody can use one to write in the name of somebody else. The ordinary word `Treinador` is an exception: it stays, in small letters.
*   **G6. The saved version is made only from the version for Claude.** `toSave` puts back only the names that stand behind code names. So the saved version has no word of the lists "Health words" and "Phrases" and no `[SAUDE]`. The only exception is a person whose name is such a word, for example Dores ("pains").
*   **G7. A code name in Claude's answer leads to exactly one person.** An answer about `Aluno1` is never about student 12.
*   **G8. A failure contains nothing of the text.** If a message cannot be cleaned, the result says only that, and why. If a text may not be registered, the error says whose it is, its place in the list of nicknames, and what is wrong with it, but never the text itself.
*   **G9. Claude's instructions fit the cleaned chats.** They explain the code names, use them in every example, and say what to do if a name is hidden or only `ele` or `ela` ("he" or "she") is left. They also ask Claude for every private part that the cleaning missed, so that the bot does not save it.
*   **G10. A deciding word next to a link, an email or a username stays,** if a sign stands between them: `maria@example.com.Não vou hoje` becomes `[removido].Não vou hoje`. W4 says where this applies.
*   **G11. Only what the search can find may be registered.** "What may be registered" says exactly which names, nicknames and usernames are allowed, and `createCleaning` refuses all others. In the chats of this person, an accepted one is found wherever it stands as a word of its own. There are two kinds of exceptions: the rules for names that are also words, under "Exceptions, because some names are also words", and a name that was registered without its `ç` or its apostrophe, see "How a name is compared".
*   **G12. A registered nickname is never a code name, the trainer, the bot, or a word of the list "Not in a nickname".** The words of this list, such as `não` or `hoje`, can decide if a class is charged. The list does not have every such word. With the nickname `Falto`, which is allowed, `hoje falto` ("I am not coming today") becomes `hoje Aluno7` in the student's own group. This is a known mistake. In all other groups, `hoje falto` stays.
*   **G13. One nickname or username cannot stop the bot for all others.** Every username that somebody can choose in Telegram can be registered. If a later version refuses a nickname that is already stored, the error says which one it is, so that the bot can go on without this one nickname. Doing so is a duty of card #7 and of [card #21](https://github.com/erkos-hq/trainer-bot/issues/21), which starts the bot again by itself after a restart. A stored full name is different, see R5.

**How it is measured:** the card asks for at least 50 invented messages that the owner has checked. [The feature file](../../features/0026-hide-private-data.feature) has more than 200, and each has to give exactly the texts that are listed for it. Among them are ordinary messages in which nothing may change, and examples of what still gets through. For G2 and G3, a test puts every kind of value directly next to every kind of neighbour (S35). G7, G8 and G9 have scenarios and unit tests of their own. G10 is tested with every deciding word (S41). G12 and G13 have the scenarios of CUJ 14 and 16, and unit tests (S46, S49). For G11, a random test registers names and usernames and looks for each accepted one in a message.

## Non-Goals

*   Telegram, the queue, storage, and the calls of the cleaning (card #7).
*   Removing what Claude finds in `hide` (card #9), and the questions of the bot ([card #11](https://github.com/erkos-hq/trainer-bot/issues/11)), also the one about a hidden person.
*   Measuring how well Claude reads cleaned chats (card #25).
*   The dialog that registers names and nicknames, and its sentences in Portuguese (card #3). This card only says which texts are allowed, and refuses the others.
*   Storing the list of people (card #3), and leaving out a refused nickname when the bot starts (cards #7 and #21). This card gives the error that makes it possible.
*   Correcting a text that is registered. The caller removes spaces at its start and its end.
*   Finding a nickname that cannot be registered, such as `R9` or `J.P.`.
*   Refusing every ordinary word as a nickname. The trainer chooses the nicknames.
*   The text of the notice in the group, which says what still reaches Claude ([card #5](https://github.com/erkos-hq/trainer-bot/issues/5)).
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

The owner made these decisions from 28 to 30 December 2026, while the three versions of this design were made. The card gets the same changes.

| Number of the criterion on the [card](https://github.com/erkos-hq/trainer-bot/issues/26) | The card first said | Now |
| :- | :- | :- |
| 1 | Capital letters and accents make no difference | The same, with the exceptions under "How a name is compared" and "Exceptions, because some names are also words". The most important ones: a very common word such as `Dê` or `Vi` is a name only with a capital letter. If it is written like that at the start of a sentence, it becomes `[removido]`, because the first word of a sentence often has a capital letter in any case. From other groups, only what is clearly a name is hidden: a nickname that looks like the name, such as `Carlinhos` for Carlos, or a usual one. Any other nickname of one word needs a capital letter, and so does a first name that is also an ordinary word, such as `Vitória` |
| 1 | A name becomes the student's number | If two people of the chat have this name, it becomes `[removido]`, because a guess could charge the wrong person |
| 2 | The saved text has the registered name | It has the first name, or the full name if another person has the same first name |
| 6 | CNPJ, phone, email, Pix and card numbers are hidden | Links and Telegram usernames too. A registered username becomes the student's number. In the limits L1 to L5, a part of the value or all of it can stay, for example the area code in `22,11 3333 4444`, or all of `123,456,789-00` |
| 9 | A typed placeholder becomes `[removido]` | The same, but the ordinary word `Treinador` stays, in small letters |
| 10 | Every kind of message is cleaned before it goes to Claude | This card shows that the cleaning follows its rules, with the messages in the feature file and with random texts. Card #7 shows that every message goes through it. The bot's own messages are an exception: the bot writes them with code names from the start, so they are not searched for names |
| 11 | If the cleaning fails, nothing is saved, sent or logged. The bot keeps the sender and the time | This card shows that a failure contains nothing of the text. Card #7 shows that nothing is saved or sent, and also keeps the chat and the number of the message, so that the trainer can find it in Telegram |
| "Decided": no place has both a name and the sign of a health problem | No exact rule | The rule in G6, which a test can check. It does not cover a name that the cleaning does not find, as in `minha filha Paula tá com febre`, or `o foguete tá com dengue` for the nickname `Foguete` from another group. There, Claude is asked to name `Paula` or `foguete` in `hide`, and card #9 removes it |
| Not on the card | Nothing about which names, nicknames and usernames may be registered | Only those in the forms under "What may be registered". All others are refused by `createCleaning`, for example when somebody is registered or when the bot starts. `clean` never refuses a name |

[Card #3](https://github.com/erkos-hq/trainer-bot/issues/3) has to change too. It says that a name or nickname that another person already has is refused. Now two people may have the same one, see "The same nickname for two people".

### What the owner decided for the third version

The decisions about `R9`, about `a lê não vem` and in the last four rows are from 30 December 2026, and all others from 29 December. The reasons, and what else was possible, are under "Options for the third version".

| Question | Decision | Rule |
| :- | :- | :- |
| The form of a name or nickname | Words of at least two letters, with a space or a dash between them. An apostrophe belongs to the word | R1 |
| Ordinary words as a nickname | The words of the list "Not in a nickname" are refused. Short forms such as `sex` count only with a capital letter | R2, R3 |
| `J.P.`, `R9` and `Bia 2` | They cannot be registered. They reach Claude as they were written, but a registered name in them is still replaced: with the nickname `Bia`, only the `2` of `Bia 2` stays | R1 |
| A nickname in small letters that is also an ordinary word, as in `a lê não vem` | The cleaning leaves it. Claude looks at the sentence, and the bot asks if a person is meant | "The instructions for Claude" |
| Two students who are called Bia | Both can have the nickname `Bia`. In a chat with both, the bot asks | R6 |
| `Bia` in a group with only one of them | It means the student of this group. The owner accepts this risk | R6 |
| A nickname is already stored, and a later version refuses it | The bot goes on without it, and tells the trainer | R5 |
| Seven small findings of the last reviews | Three are fixed: a card number with 14 digits, a tab between the groups of a number, and a missing list of students. With the tab, the blank character U+2800 is fixed too. The others are named as gaps or mistakes | "Fixed formats", step 1 under "How the rules work together", "If something is wrong", and "What still gets through, and what is hidden by mistake" |
| A full name that begins with a title, such as `Seu Jorge Lima` | When somebody is registered, card #3 shows the first name that the bot will look for, and the trainer checks it. `Treinadora` is refused, like `Treinador` | R2, and the duties of card #3 |
| `RS`, `PG` and other short forms next to numbers | They can be a nickname. In the student's own group and in private, such a word becomes `[removido]`, with the student as the possible person. So alone it never gives the code name | "Exceptions, because some names are also words" |
| A nickname from another group that is also an ordinary word, such as `Falto` | Each group is almost a silo. Only clear names from other groups are hidden. An unclear word stays, and the cleaning reports nobody | "Names from other groups" |
| A nickname from another group in small letters, such as `carlinhos` | It is hidden if it looks like the person's name, or if it is in the list "Usual nicknames" | "Names from other groups" |

The decisions and the options for the first and the second version are in [the review report](reviews/0026.md). They still apply, except where the table above or "Options for the third version" says something else.

## Open Questions

None.

## Critical User Journeys (CUJs)

In these journeys a person writes in Telegram, and the bot uses the cleaning on behalf of the owner. If nothing else is said, the message is in Ana's group, and there is no second Ana.

### CUJ 1: A name in the text (G1, G6)

*   **Given**: Ana is student number 7, with the nickname `Aninha`.
*   **When**: somebody writes `a ana não vai hoje`, or `a Aninha não vai`.
*   **Then**: Claude gets `a Aluno7 não vai hoje`, or `a Aluno7 não vai`.
*   **And**: the saved text is `a Ana não vai hoje`, or `a Ana não vai`.
*   **And**: if somebody is registered as `MARCO PIRES`, `o Marco não vem hoje` is about this person too.

### CUJ 2: It is not clear who is meant (G1)

*   **Given**: the trainer writes in private, and two students are called Ana: Ana Souza Dias (7) and Ana Lima (12).
*   **When**: the trainer writes `a Ana faltou`.
*   **Then**: Claude gets `a [removido] faltou`, and the bot learns that this `[removido]` can be `Aluno7` or `Aluno12`, so that it can ask.
*   **And**: `a Ana Lima faltou` becomes `a Aluno12 faltou`.

### CUJ 3: Somebody from another group is mentioned (G1, G9)

*   **Given**: Bruno is a student of another group.
*   **When**: the trainer writes `o Bruno cancelou, então começo no horário` in Ana's group.
*   **Then**: Claude gets `o [removido] cancelou, então começo no horário`, and its instructions say that this is no reason to choose Ana.
*   **And**: `hoje falto` ("I am not coming today") stays as it is, also if Bruno has the nickname `Falto`. `o Falto cancelou` becomes `o [removido] cancelou`.
*   **And**: if Bruno has the nickname `Bruninho`, `o bruninho cancelou` becomes `o [removido] cancelou` too, because this nickname looks like the name `Bruno`.
*   **And**: the bot learns that this `[removido]` is a person who is not in this chat. For a username that nobody has registered, see CUJ 13.

### CUJ 4: A health detail (G4, G6)

*   **Given**: Ana cannot come because she is ill.
*   **When**: she writes `não vou, estou com dengue`, or `estou com dor no joelho, não vou`.
*   **Then**: Claude gets `não vou, estou com [SAUDE]`, or `estou com [SAUDE], não vou`.
*   **And**: the saved text has `[removido]` in place of `[SAUDE]`.
*   **And**: words such as `forte` and `muito` make no difference: `tô com dor forte no joelho, não vou` becomes `tô com [SAUDE], não vou`, and `tô passando muito mal, não vou` becomes `tô [SAUDE], não vou`.
*   **And**: a body part is no person, also if somebody has this nickname. With the nickname `Cabeça` for Ana, `tô com dor de cabeça, não vou` becomes `tô com [SAUDE], não vou`, and `o Cabeça tá com dor, não vem` becomes `o Aluno7, não vem`.

### CUJ 5: A CPF, a phone number or a Pix code (G2)

*   **Given**: a message has a number, an email, a link or a code of the kinds in G2.
*   **When**: it is cleaned.
*   **Then**: all of it becomes `[removido]`, also a CPF with wrong check digits, and the rest of the message stays.
*   **And**: the signs around it do not change this, apart from the limits L1 to L5. `me liga 11 98765 4321,18h` becomes `me liga [removido],18h`, and `pix maria@example.com/11987654321` becomes `pix [removido]/[removido]`.
*   **And**: the digits can be grouped as in the table of forms under "Fixed formats": `me liga 11 987 654 321` becomes `me liga [removido]`. With a `+` before it, any grouping counts, if the number has 8 to 15 digits and no slash between them: `liga +351 91 234 56 78 hoje` becomes `liga [removido] hoje`.
*   **And**: any other joined number with 8 digits or more becomes `[NUMERO]`, apart from the cases that stay under "Other long numbers".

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
*   **And**: `Treinador, hoje não vou` becomes `treinador, hoje não vou`, and `oi d'Treinador, hoje não vou` becomes `oi d'treinador, hoje não vou`.

### CUJ 8: Claude's answer leads to the right person (G7)

*   **Given**: the students 1 and 12 exist.
*   **When**: Claude answers about `Aluno1`.
*   **Then**: the bot gets student 1. A code name that nobody has gives no person.

### CUJ 9: A message cannot be cleaned (G8)

*   **Given**: a message comes from a chat with a student who is not registered, or the cleaning stops with an error. It also stops if the text or the list of the students of the chat is missing, or if the text has more than 10,000 characters.
*   **When**: it is cleaned.
*   **Then**: the result is "not cleaned", with one of two fixed reasons and nothing of the text.
*   **And**: if the list of people itself has a mistake, no cleaning can be created. The error has the number of the student and not the name. For a text that may not be registered, see CUJ 14.

### CUJ 10: The whole request has no real name (G1, G9)

*   **Given**: Ana's message is cleaned, and `toReaderChat` makes the chat for the reader.
*   **When**: the chat is read.
*   **Then**: the request to Claude has no registered name in any field. What the cleaning does not find is a gap in the text of a message, and never in one of the other fields.

### CUJ 11: A name is also an ordinary word (G1)

*   **Given**: Rosa and Marco train as a pair, and `Vi` is a nickname of Marco. `Vi` also means "I saw".
*   **When**: Rosa writes `Vi a mensagem, hoje não vou` ("saw the message, not coming today").
*   **Then**: Claude gets `[removido] a mensagem, hoje não vou`, and the bot learns that this `[removido]` can be Marco. So the cleaning does not name the wrong student because of a capital letter.
*   **And**: the same happens after a smiley: `bom dia :) Vi a mensagem` becomes `bom dia :) [removido] a mensagem`.
*   **And**: `vi a mensagem` in small letters stays as it is.
*   **And**: if Marco has the nickname `RS`, `paguei RS 500` ("paid 500 reais") becomes `paguei [removido] 500`, and the bot learns that this can be Marco.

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
*   **Then**: Claude gets `a [removido] não vem hoje`. The bot learns that this can be Carla or the trainer, because the two have no registered username, and that it is not Bruno. So card #11 can ask, and the cancellation is not lost.

### CUJ 14: A name, nickname or username may not be registered (G8, G11, G12, G13)

*   **Given**: Ana is registered, and the bot reads her chat.
*   **When**: the trainer wants to give Ana the nickname `Bia 2`, `R`, `J.P.`, `Sexta-feira` or `Zé Treinador`, or the username `@ana_souza ` with a space at the end.
*   **Then**: no cleaning is created with the new list. The error says that it is about student 7, at which place in the list the nickname stands and why it is refused, and does not contain the text.
*   **And**: the cleaning that was created before still works.
*   **And**: if the caller leaves out this one nickname, the rest of the list is accepted. So one refused nickname does not stop the other chats.

### CUJ 15: Two students share a nickname (G1)

*   **Given**: Beatriz Souza (22) and Beatriz Costa (23) both have the nickname `Bia`, and train in different groups. Nobody else is called Bia.
*   **When**: the trainer writes `a Bia não vem` in private.
*   **Then**: Claude gets `a [removido] não vem`, and the bot learns that this can be `Aluno22` or `Aluno23`, so that it can ask.
*   **And**: in the group of Beatriz Costa, `a Bia não vem` becomes `a Aluno23 não vem`.

### CUJ 16: A username that looks like a code name (G13)

*   **Given**: Ana chose the username `@aluno_2024` in Telegram, and it is registered.
*   **When**: somebody writes `a @aluno_2024 não vem hoje`.
*   **Then**: Claude gets `a Aluno7 não vem hoje`, and all other chats are read as usual.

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
/** `bot` is the username of the bot in Telegram, without the @. It throws a RefusedError if a text may not be registered. */
export function createCleaning(trainer: Trainer, registered: readonly Student[], bot: string): Cleaning;

/** Something may not be registered. It says where it stands, and never what it is, because an error can end in a log. */
export class RefusedError extends Error {
  readonly student: number | null;   // null for the trainer
  readonly what: 'name' | 'nickname' | 'username';
  readonly place: number | null;     // the index in the list `nicknames`. null for the name
  readonly reason: 'empty' | 'sign' | 'one letter' | 'word' | 'username' | 'bot';
}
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

*   **Usernames stand in the list `nicknames` too,** and begin with `@`, for example `@ana_souza`. One person can have several. In this document, "nickname" always means a text without the `@`. The two have different rules, see "What may be registered".
*   **`toReaderChat`** makes the chat for the reader. It takes numbers and not names, and writes the code names into every field: author, trainer, students and plan. So a caller that uses it cannot send a real name in one of these fields, and TypeScript refuses a text that was not cleaned. For a photo it writes `[foto]` before the text, as design 0001 says. The mark is not part of the stored text, so the places in `hiddenPeople` stay right. `Chat`, `Message` and `PlannedClass` are the types of the reader in `src/reader/chat.ts`.
*   **`hiddenPeople`** has one entry for each `[removido]` that stands for a person, in the order of the text. For `a Ana faltou` in the private chat it is `[{ at: 2, possible: ['Aluno7', 'Aluno12'] }]`. The bot does not have the original afterwards, so it cannot find this out later. Card #7 keeps it with the message, and card #11 uses it for its questions.
    *   *A name with possible people*: it is one of them, or only an ordinary word.
    *   *A username that nobody has registered*: `possible` has everybody of this chat who has no registered username. The trainer is in it too, if no username is registered for the trainer. It is one of them, or somebody else.
    *   *No possible people*: it is nobody of this chat, or only an ordinary word. A code name that somebody typed has such an entry too.
    *   *No entry*: everything else that was hidden, for example an email, an illness or a placeholder that somebody typed. A name or a username inside a link or an email has no entry either.
    *   `at` belongs to exactly the text that `clean` returned. Whoever changes this text has to move the places too.
*   **`ForClaude` and `ForSaving` are normal texts** when the program runs. They exist so that TypeScript refuses a program that saves the version for Claude, that makes a saved version from an original, or that cleans a text twice.
*   **`alreadyCleaned`** gives a text its type back, and does nothing else.
    *   *What it is for*: a text that was cleaned before and lost its type, because it was stored or changed, for example when card #9 removes the parts in `hide`. It is also for the bot's own messages, which the bot writes with code names.
    *   *What it is never for*: a message that arrives, and a saved text, because that has the real names. A text of the type `ForSaving` does not compile there.
    *   *What no type can catch*: a saved text that comes back from storage is a plain text, and TypeScript also accepts `as ForClaude`. So the review of every later card looks at each of the two.
*   **If somebody is registered or gets a nickname,** the bot first calls `createCleaning` with the new list. If it throws, nothing is saved, and the old cleaning stays in use. If not, the bot saves the list and uses the new cleaning for all chats.

The code of the reader does not change. It still accepts any text, so a caller that does not use `toReaderChat` can still send a real name. Card #7 has to show that every message goes through the cleaning.

### All kinds of text in one table

This table is a summary. Where it says less than the sections after it, those sections apply.

| In the message | Claude gets | The bot saves |
| :- | :- | :- |
| A name that fits exactly one person of this chat | `Aluno7`, or `Treinador` | the first name, or the full name if another person has the same first name |
| A name that fits several people of this chat | `[removido]`, with an entry in `hiddenPeople` | `[removido]` |
| A name of a person of this chat that is a very common word, with a capital letter at the start of a sentence | `[removido]`, with an entry in `hiddenPeople` | `[removido]` |
| A nickname of a person of this chat that is a short form next to numbers, such as `RS`, in capital letters | `[removido]`, with an entry in `hiddenPeople` | `[removido]` |
| What is clearly a name of a student from another group | `[removido]`, with an entry in `hiddenPeople` | `[removido]` |
| A word that can be a name of a student from another group, but is not clearly one | stays | the same |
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
    4.  Special spaces (`Zs`) and the blank character U+2800 become normal ones, and every kind of dash (`Pd` and U+2212) becomes `-`.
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

Words are whole rows of letters, with accents. So `Ana` is not found in `banana`, and `dor` not in `treinador`. An apostrophe ends a word, so `d'Treinador` becomes `d'treinador`. Only the search for names also reads a word with an apostrophe as one, see "How a name is compared".

### What may be registered

`createCleaning` checks every name, nickname and username. It accepts only the forms in R1 and R4, without the words in R2. It refuses all others, and corrects nothing.

#### R1. The form of a name or a nickname

The text is made uniform, as in step 1 above, and then checked:

*   It is made of words. Each word has at least two letters.
*   An apostrophe between two letters belongs to the word. So `D'Angelo` is one word. People type it in five ways, and all of them count: `'`, `’`, `‘`, `´` and the backtick (U+0060).
*   One or two spaces or dashes stand between two words, in any mix.
*   Nothing else may stand in it, also not at its start or its end: no digit, point, underscore, emoji or space.
*   There is one exception to the two letters: `e` between two other words of a **full name**, small or capital, as in `Ana Coutinho e Silva`.

#### R2. Words that may not stand in it

In any place, and in any spelling:

*   **`Aluno`, `Aluna`, `Treinador`, `Treinadora` and `bot`** are refused in every name and nickname. Otherwise a message about a student with the nickname `Zé Treinador` would be about the trainer.
    *   *This is so for the trainer too.* The first word of a full name is the first name. So with the name `Treinador Zé` or `Treinadora Ana`, the trainer would not be found as `Zé` or `Ana`. Such a trainer is registered with the surname, for example as `Zé Reis`.
    *   *Other titles are allowed,* such as `Seu Jorge Lima` or `Dona Maria Souza`, because no list has all of them. The bot would then look for `Seu` and `Dona`. So card #3 shows the trainer the first name that the bot will look for.
*   **The words of the list "Not in a nickname"** are refused in every nickname, also of the trainer. They can decide if a class is charged. This covers `Sexta-feira`, `Não Vem` and `Hoje Tem`. A full name may have them, because nobody chooses it.

The search for names sees only whole words, and so does this rule: `Robot` and `Cancelier` are allowed. A word with an apostrophe is checked as one word and as two, because the search reads it in both ways. So `D'Treinador` is refused.

#### R3. Very common words

Words such as `Dê`, `Vi`, `Marco`, `Cabeça` or `RS` are allowed, because people have these names. The search takes them for a name only under the conditions in "Exceptions, because some names are also words".

#### R4. The form of a username

*   An `@`, a letter from `a` to `z`, and then letters from `a` to `z`, digits and `_`. The letters can be small or capital.
*   R2 does not apply, because a username is compared only as a whole. So `@aluno_2024` is allowed.
*   The username of the bot is refused.
*   The same username for two people is allowed, because a username can move from one account to another. In a chat with both, it becomes `[removido]`, and both are possible.

Every username that somebody can choose in Telegram has this form. [Telegram's documentation](https://core.telegram.org/method/account.checkUsername) names the same characters, and [the source of its Android app](https://github.com/DrKLO/Telegram/blob/master/TMessagesProj/src/main/java/org/telegram/ui/ChangeUsernameActivity.java) refuses a username that begins with a digit or with `_`.

R4 does not check the length, or a `_` at the end, although Telegram does. An accepted username is always found, so such a text does no harm. And the username comes from Telegram itself (card #5), so a rule that is too strict could only keep a real person out.

#### Examples

| Text | As a | Result | Reason |
| :- | :- | :- | :- |
| `Dona Zu`, `Ana-Clara`, `JP`, `RS`, `Dê`, `Bia Dois`, `Cabeça`, `Falto`, `Robot`, `Cancelier`, `D'Angelo` | nickname | allowed | |
| `Ana Coutinho e Silva`, `ANA COUTINHO E SILVA`, `Seu Jorge Lima`, `Maria D’Ávila` | name | allowed | |
| `@ana_souza`, `@Ana_Souza`, `@aluno_2024` | username | allowed | |
| An empty text | name or nickname | refused | `empty` |
| `Bia 2`, `R9`, `J.P.`, `ju_fit`, `Ana 🌸`, `Aninha ` with a space at the end, `ana_souza` | nickname | refused | `sign` |
| `Ana P. Souza` | name | refused | `sign` |
| `R`, `Ana N`, `E A` | nickname | refused | `one letter` |
| `Zé Treinador`, `Treinadora`, `D'Treinador`, `BOT`, `Sexta-feira`, `nao vem` | nickname | refused | `word` |
| `Aluna Teste`, `Zé Treinador`, `Treinadora Ana` | name, also of the trainer | refused | `word` |
| `@ana_souza ` with a space at the end, `@@ana_souza`, `@7fit`, `@_zu`, `@ana.souza` | username | refused | `username` |
| `@treino_bot`, `@Treino_Bot` | username | refused | `bot` |

If several reasons fit, the first one counts. For a name or a nickname, the order is `empty`, `sign`, `one letter`, `word`. For a username, it is `username`, `bot`.

#### R5. What happens if a text is refused

`createCleaning` throws a `RefusedError` for the first refused text, in this order: the trainer, then the students in the order of the list, and for each person the name and then the nicknames. The old cleaning stays as it is. "What the other parts of the bot have to do" says what the caller does then: when somebody is registered (card #3), when the bot starts (cards #7 and #21), and when a username is added or changes (cards #5 and #7).

*   **Why the bot starts without a refused nickname, but not without a refused full name:** without a nickname, only this nickname reaches Claude, until the trainer gives another one. Without the full name, the first name and the surnames would reach Claude from every chat.
*   **A stored text can be refused only after a change:** a new rule, a new word in "Not in a nickname", or a new word next to `Aluno` and `Treinador` in R2. The last one can refuse a full name too. A card that makes such a change has to say what happens to the stored names.

The message of the error is only for a log, for example `student 7: nicknames[1] is refused, reason: sign` or `the trainer: name is refused, reason: empty`. A username stands in `nicknames` too, so its error is, for example, `student 7: nicknames[2] is refused, reason: username`.

#### R6. The same nickname for two people

Two people may have the same name or nickname, and "Who is meant" says what happens then. This is also the answer if `Bia 2` is refused: `Bia` is registered for this student too, and the bot asks if it is not clear who is meant.

### Names

#### What counts as a name of a person

*   **The first name,** alone or followed by other parts of the registered name: `Ana`, `Ana Dias`, `Ana Souza Dias`. A surname alone does not count. The other parts can stand in any order. A part that is in the list "Very common words", such as `da`, `dos` or `e`, counts in small letters only if another part of the name follows: all of `Bia da Silva` is replaced, but in `a Bia da academia` only `Bia`.
*   **A nickname,** as a whole. Its words are joined as below, and it does not matter which sign the registered nickname has: with `Dona Zu`, `Dona-Zu` is found too. `dona.zu` is not.
*   **How the words of a name or a nickname are joined:** only one or two spaces or dashes, or one apostrophe, stand between them. In `só a Ana. Dias 22 e 24 viajo`, only `Ana` is a name.
*   **After an `@`,** in this order:
    1.  the bot itself, which becomes `bot`;
    2.  a registered username of this chat, which becomes the code name;
    3.  a registered username of another group, which becomes `[removido]`, also if it is a first name in this chat;
    4.  a name, by the rules under "Who is meant". It counts only if the whole username is the first word of it: `@Ana Lima` is Ana Lima, but not `@ana.costa` or `@ana_costa`. The exceptions for a name of one word do not apply there, so `oi @vi` is about Vi. Those for the last word of a longer name do, so `@Ana dias 22 e 24` keeps `dias`;
    5.  everything else becomes `[removido]`. Nobody has registered this username, so everybody of this chat who has no registered username is possible. This includes the trainer, if no username is registered for the trainer.

    If a letter or a digit stands directly before the `@`, it is no username. So `oi@ana_souza` is an email without its ending, and becomes `[removido]`.

#### How a name is compared

Capital letters and accents make no difference, apart from the exceptions below.

**`ç` in a message is not `c`.** So `março` is not the name `Marco`, and a student who was registered as `Graca` is not found in `a Graça não vem`. In the other direction it fits: `conceicao` is `Conceição`.

**The first letter of a registered name or nickname counts as a capital,** also if somebody registered `vi`. So `não vi a mensagem` stays.

**A name with an apostrophe is found with it and without it.** `D'Angelo`, `D’Angelo`, `D´Angelo` and `Dangelo` all fit the registered name `D'Angelo`. In the other direction it does not fit: a word with an apostrophe in a message is only a name that was registered with one. So `a aula d'Ana` is never about a student called Dana.

For this, names are searched twice in the same text: first with an apostrophe between two letters as a part of the word, and then with an apostrophe as the end of a word. The second search finds Ana in `a mochila d'Ana`, which becomes `a mochila d'Aluno7`. If both find a name and the two overlap, the one with more words counts. So with the students D'Angelo Souza and Angelo Lima, `a aula d'Angelo Lima` is about Angelo Lima. With the same number of words, the first search counts, so `a aula d'Angelo` is about D'Angelo. Two marks that overlap become one, so the `d'` is replaced in both messages: they become `a aula Aluno…`, with the number of the student.

#### Who is meant

The rules are used in this order:

1.  The longest name wins, which is the one with the most words. Only names that count here are compared, see the next two parts. In the group of Ana Souza Dias, `a Ana Lima pediu` is about Ana Lima from another group.
2.  If it fits people of this chat, only they count. One person gives the code name, several give `[removido]`.
3.  If it fits only people from other groups, it becomes `[removido]`. "Names from other groups" says when it counts.

#### Exceptions, because some names are also words

These rules are for the people of this chat.

| Which names | Rule | Example |
| :- | :- | :- |
| First names and nicknames that are **very common words**, such as `Dê`, `Vi` or `Marco`. The words of the list "Body parts", such as `Cabeça`, count as very common words too | They count only with a capital letter and the same accents: written exactly like the registered name, or with one capital letter and small letters after it. If they stand at the start of a sentence, they become `[removido]` | `paguei 900,50 de dezembro` stays, `a Dê não vai` is about Dê, `Dê não vai` gives `[removido] não vai`, and `vi a aula` stays. With the nickname `Cabeça`, `dor de cabeça` is a health detail |
| First names and nicknames in the list "Short forms next to numbers", such as `RS` | The same, but they become `[removido]` wherever they stand | `paguei RS 500` gives `paguei [removido] 500`, `o RS não vem` gives `o [removido] não vem`, and `paguei rs 500` stays |
| A surname that is a very common word, such as `Dias` | It counts only with a capital letter, or if another part of the name follows, as above | `a Ana dias 22 e 24 não vem` becomes `a Aluno7 dias 22 e 24 não vem` |
| A nickname of several words, if the last one is a very common word, such as `Ana Dias` or `Bom Dia` | It counts only if the last word has a capital letter | `a Ana dias 22 e 24 não vem` keeps `dias` here too, and `Bom dia, hoje não vou` stays |

**The start of a sentence** is the start of the message or of a line. It is also every place where the last character before the word, ignoring spaces, is not a letter, a digit or one of `, ; - / &`. So after a full stop, a colon, a bracket, a quotation mark, an emoji or a smiley such as `:)`, a sentence starts. It also starts after dashes with nothing before them in the line, as in `- Vi a mensagem`. The rule prefers a question that is not needed to a class that is charged to the wrong person.

The first two exceptions apply only to a name or a nickname of one word. If another part of the name follows, it is always the name, in any spelling: `Marco Pires não vai` and `o marco pires não vai` are about Marco.

All other first names and nicknames of this chat are replaced wherever they stand, with or without a capital letter. A student of this chat who is called Rosa is found in `garrafa rosa` too.

The word `Treinador` next to the name of the trainer stays an ordinary word: with the trainer Zé Reis, `o Zé Treinador não vem` gives `o Treinador treinador não vem`.

#### Names from other groups

**Each group is almost a silo.** Only its own students and the trainer get a code name. The other students are searched for two reasons: to hide their names, and so that `a Ana Lima pediu` in the group of Ana Souza Dias is not taken for her. Only what is clearly a name becomes `[removido]`, and an unclear word stays. The last two rows of the table above are for these students too:

| What | When it is hidden | Examples in the group of Ana |
| :- | :- | :- |
| A first name with another part of the name, a nickname of several words, and a registered username | always, in any spelling | With the nicknames `Dona Zu` and `Ana Loira` for other students, `a vitória rocha vem`, `a dona zu cancelou`, `a ana loira cancelou` and `fala com o @bruno_lima` are hidden |
| A first name alone | in any spelling. If it is in the list "Ordinary words", only with a capital letter. If it is a very common word, only as in the first row of the table above, and not at the start of a sentence. If it is in the list "Short forms next to numbers", never | `a carla também não vai` and `a Vitória vem comigo` are hidden. `foi uma vitória esse treino` and `Marco sexta às 19h` stay |
| A nickname of one word that is **clearly a name**, see below | like a first name alone | With the nickname `Carlinhos` for Carlos Lima, `o carlinhos cancelou` and `Carlinhos cancelou` are hidden |
| Any other nickname of one word | only with a capital letter, and not at the start of a sentence. If it is a very common word, only as in the first row of the table above. If it is in the list "Short forms next to numbers", never | With the nicknames `Foguete` and `Falto`, `o Foguete cancelou` is hidden. `o foguete cancelou`, `Foguete cancelou` and `hoje falto` stay |

**A nickname is clearly a name** if one of these is true. Capital letters and accents make no difference, and `ç` counts as `c`:

*   **It looks like the registered name.** It has at least three letters, and its first three letters stand together, in this order, in one word of the full name: `Carlinhos` for Carlos or for José Carlos, `Nanda` for Fernanda, `Toninho` for Antônio.
*   **It looks like a first name with three letters.** It has at least three letters, and begins with the first two of this first name: `Aninha` for Ana, `Evinha` for Eva.
*   **It is in the list "Usual nicknames"**, such as `Bia`, `Dudu`, `Chico` or `Zé`. These do not look like the name.

All other nicknames of one word have a stricter rule, because the trainer can choose any word as a nickname. If such a word is hidden in every other group, a cancellation such as `hoje falto` can be lost there. Two words together are rarely anything else than the name.

**The cleaning reports nobody for a word that stays.** For Claude, it is an unknown name. The instructions say that the answer is `not_clear` if a class depends on such a name. So the bot can ask about `o foguete cancelou` in the group of Ana, as it does for every name that nobody has registered. After `o Foguete cancelou`, which gives `[removido]`, it does not ask. This also helps in the student's own group: `a lê não vem amanhã` stays, because `lê` is a very common word, and Claude can see from the sentence that it is a person.

The private chat of the trainer belongs to no group. All students are people of this chat, so nothing here applies to it.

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
| Card number | Groups of 4-4-4-4, 4-6-5 or 4-6-4 |
| Phone number | With or without area code, as in the table of forms below. With a `+` before it, the number of any country. After the `+` there can be a space, a `(`, or both. With a space, the `+` counts only if no digit stands before it, directly or with a space between them: `supino 60 + 100 120 140` stays. If a form of Brazil or a card fits too, the longer one counts, but a number that begins with `+55` ends where its form ends |
| In one piece | 10 digits or more |
| One by one | 10 or more single digits, always with the same sign between them, as in a CPF that somebody dictates: `1 2 3 4 5 6 7 8 9 0 0` or `1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 0`. The sign is a space, a point, a comma, a dash or a slash. After each sign there can be one space or none, so `1, 2, 3,4` is one row. A row of dates such as `1/2 3/2 5/2 8/2 9/2` has two kinds of signs and stays |

#### The table of forms

The groups of a card, a CNPJ without letters, a CPF and a phone number are in this table. A gap between two groups has 1 to 4 of these characters: a space, a tab, a line break, `. _ - / ( )`. It can stand only at the places in the second column. The digits may also be written together, apart from two forms: the card with 14 digits and the phone without area code.

| Form, in this order | A gap can stand after digit | Digits | Condition |
| :- | :- | -: | :- |
| Card | 4, 8, 12 | 16 | |
| Card | 4, 10 | 15 | |
| CNPJ | 2, 5, 8, 12 | 14 | |
| Card | 4, 10 | 14 | Both gaps are there. Otherwise `paguei 1640 1133334444` would lose its amount |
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
| Date | Day, month and year, or year, month and day: `22/12/2026`, `22-12-2026`, `2026.12.22`, or in one piece, `22122026` or `20261222`. If a joined number is only one date and the year has four digits, the two signs can be different: `22/12-2026`. With a two-digit year, only day, month and year with the same sign twice, `22/12/26`. Also a month and a year with a slash, `12/2026` |
| Time | One or two digits, `:` or `h`, and one or two digits: `18:30`, `18h30`. The `h` can be small or capital |
| Time in one piece | Four digits, with an hour from 05 to 23 and minutes from 00 to 59. So `1480` is no time |
| Amount with a point | One to three digits, a point and three digits: `1.640`, `100.000` |
| Amount with cents | One to six digits, a comma, and one or two digits: `900,50`. Or an amount with a point, a comma and two digits: `1.640,50` |
| Round amount | 3 or 4 digits that do not start with 0 and can be divided by 50 |

#### N1. Every group of digits can start a number

This is also true for a group inside a number that was found. For each group, the forms are tried in the order of the table of forms, and the first one that fits counts. Results that overlap become one. If a `+` or a `(` stands directly before a number, this one character is hidden with it. So `liga +(351) 912 345 678` keeps the `+`.

*   `vence dia 11 4111 1111 1111 1111` gives `vence dia [removido]`.

#### N2. A date, a time or an amount before a number stays

*   If the first group of the number is the end of a date, a time or an amount in the row before the number, this group stays, and only the rest is hidden.
*   **The row before the number** has only digits, the signs `. , : / -` and the letter `h`, small or capital, and at most 40 characters count. It is read from left to right. It starts at a group of digits, and so does every date, time or amount in it. The longest one that fits counts.
*   The row can have digits of another number that is hidden. In `liga 11 98765-4321,22/12 98765-4321`, it is read as `4321,22` and `12`, so `22` ends an amount and `12` ends nothing. The result is `liga [removido],22/[removido]`.
*   The rule does not apply to a number that begins inside another one that was found, or at most one character after it. The halves that N5 hides belong to this other number. Otherwise a part of a card number could stay as an amount.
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
*   Inside a longer joined number, a date counts only if it has a day, a month and a year with four digits, with the day or the year first, and the same sign twice. No digit may touch it.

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

#### N5. A hidden number leaves no half of a time or an amount after it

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
*   After an `@`, only the next 255 characters count, because no address is longer.
*   The address of an email starts no link, except if a second address follows: an ending of the list "Endings", then a point or a dash, and an address.

Examples: `email=ana@example.com` gives `email=[removido]`, and `insta=instagram.com/ana_souza` gives `insta=[removido]`. All of `maria@example.com.instagram.com/exemplo` is hidden, and `www.exemplo.com-www.mariasilva.fit` gives `[removido]-[removido]`.

#### W2. An address without a path ends after its last `.com`, `.net`, `.org` or `.br`

This applies if no letter or digit follows. If it has none of them, all of it belongs to the address. Other endings do not count here, because `.fit` or `.me` can also be a part of a name. If no letter, digit or `_` stands directly before an `@`, the text after it is an email only if it ends with one of these four after this cut.

*   `maria@example.com.Ana não vai hoje` gives `[removido].Aluno7 não vai hoje`.
*   All of `www.fit-mariasilva.academy` is hidden, and all of `www.br-mariasilva.fit`, because an ending directly after `www` does not count.

#### W3. A link with a path goes to the next space, tab or line break

A comma or a bracket does not end it. A link has a path if its piece goes on with another sign than a point or a dash. At its end, everything that is not a letter or a digit does not belong to the link, except a slash.

*   All of `https://www.google.com/maps/place/Rua+das+Flores,+77+-+Centro` is hidden.
*   `(instagram.com/exemplo), oi` gives `([removido]), oi`.

#### W4. A deciding word at the end or at the start stays

*   **At the end:** this is for a link, a username, an email without its ending, and an address that W2 does not cut. If it would end with a sign and a deciding word, these two do not belong to it. A letter or a digit has to be left before them. With several such words at the end, all of them stay. The signs directly before such a word stay too, but not a space: `. : ! ? ' * _ ~ / - = & # + $ % @ , ; ( ) [ ]`.
*   **At the start of an email or a link:** deciding words stay if a sign and more of the address follow, and the next word is not itself an ending of the list "Endings". Nothing is cut off at the start of a link with `http://` or `https://`.
*   **Directly before the `@`:** if the whole name of an email is one deciding word, it stays.

Examples:

*   `instagram.com/exemplo-não vou hoje` gives `[removido]-não vou hoje`, and `maria.souza@gmail-não vou` gives `[removido]-não vou`.
*   `hoje não.bruna@example.com` gives `hoje não.[removido]`, although `bruna` begins with the ending `br`, and `hoje não@mariasilva` gives `hoje não[removido]`.
*   `@ana.hoje.maria`, `@_hoje`, `https://hoje.exemplo.com/x` and `vai.com.br` are hidden as a whole. `@maria_hoje` gives `[removido]_hoje`.

#### W5. A registered username ends at its first point

Usernames in Telegram have no points, and none can be registered with one. The username of the bot ends at its first point too: `@treino_bot.bom dia` gives `bot.bom dia`.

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
| A chat with a student who is not registered, or an error inside the cleaning. A text or a list of students that is missing is such an error, and so is a text that has more than 10,000 characters before or after it is made uniform | `clean` returns `cleaned: false` with one of two fixed reasons: `a student of the chat is not registered` or `the cleaning stopped with an error`. It never throws, and does not pass on the original error, because that could contain the text. An empty text is no failure, and stays empty |
| A name, a nickname or a username that may not be registered | `createCleaning` throws a `RefusedError`, see R5 |
| Another mistake in the list of people, or in the username of the bot | `createCleaning` throws an ordinary error with a fixed text, for example `two students have the number 7` |

Both errors come from `createCleaning`: when the bot starts, when somebody is registered, or when a username is added or changes (cards #5 and #7). `clean` never throws them. They have the number of the student and never a name. For the trainer and the username of the bot, there is no number.

The other mistakes in the list are a number that is not a whole number above zero, and a number that is there twice. The username of the bot has the form of R4, but without the `@`: a letter, and then letters, digits and `_`. With any other text, no mention of the bot would be found.

The longest message in Telegram has 4,096 characters, so the limit of 10,000 is never reached in normal use. It keeps a very long text from blocking the bot. It is checked twice, because one character can become 18 when the text is made uniform.

### The instructions for Claude

`INSTRUCTIONS_VERSION` becomes 2. In every example, Ana becomes `Aluno901`, Bruno `Aluno902`, Carla `Aluno903` and Léo `Treinador`, also inside the messages. Sentences with "she", "her" and "he" for these people are written in another way. The numbers are high, because real students are numbered from 1. A real student gets 901 only after 900 others.

These rules are new or change:

| Part of the instructions | What it has to say |
| :- | :- |
| 1, the task | People have code names. A student is `Aluno` and a number in one word, and the number is part of the name. The trainer is `Treinador`. `a Aluno901` and `o Aluno901` are both normal. `treinador` in small letters is the ordinary word. Some names are also ordinary words, so a code name can stand where no person is meant, as in `garrafa Aluno901` |
| 3, when to answer `not_clear` | If only `ele` or `ela` says which person of a pair is meant, the answer is `not_clear`. If a message names somebody who is not in `students`, it can be a nickname. If a class or a payment depends on who it is, the answer is `not_clear`, and `person` is null. **New in this version:** a nickname can also be an ordinary word in small letters, and then the sentence shows if a person is meant. The text is under "The new text in the instructions" |
| 8, what to hide | Everything private that the cleaning missed, and not only a CPF and health details: also names that are not code names, usernames, phone numbers, card numbers, documents, emails, links, addresses, bank accounts and passwords. Two examples show what still gets through |
| 11, placeholders | A code name is not a placeholder, and belongs in `person` and `ask`. `[removido]` in place of a person is never a reason to choose a student of this chat. In a group, a message that is only about this person changes nothing. In the private chat, it is `not_clear`, as today |
| 11, placeholders | `[removido]` can also hide a date, a time or an amount that stood next to a private value. If somebody writes that they paid, and `[removido]` stands in place of the amount, it is a payment with an empty amount |
| 11, placeholders | At the start of a sentence, `[removido]` can also be an ordinary word. `[removido] a mensagem, amanhã fico em casa` is about the author |
| 11, placeholders | `[SAUDE]` is never the class. `cancelei o [SAUDE] de hoje` cancels no class, and a payment for `[SAUDE]` is not a payment to the trainer |

Whether Claude follows these rules is not tested here. Card #25 measures it.

#### The new text in the instructions

Everything else in the instructions stays as in the second build. This text follows directly after `It can be a nickname of a student. person is null.` in part 3, with one space between them:

```text
A nickname can also be an ordinary word in small letters. Then the sentence shows if a person is meant.

Example: message m1, at 2026-12-22T18:00 (Tuesday), from Treinador: a lê não vem amanhã
Answer: one event: result not_clear, proof m1, ask Treinador, everything else null. "lê" is usually a verb, but in this sentence it can only be a person who is not in students. "hide" has one entry: the text "lê" with the message m1. In "ela lê o treino depois", "lê" is only the verb.
```

The version stays 2, because version 1 is the last one outside this branch.

### What this changes in design 0001

*   Its section "What the instructions must say": the points 1 (the task), 3 (when to answer `not_clear`), 8 (what to hide) and 11 (placeholders), as in the table above. The version of the instructions is 2.
*   Its goal G7, about `hide`: the list had only a CPF and health details. Now Claude is asked for every private part. The form of the answer stays the same.
*   Its part "Hidden parts", under "More rules for the model": the rule for `[removido]`, as in the rows for point 11 above.

### Word lists

The owner approved these lists with the second version on 29 December 2026, except these new parts, which the owner approves with this design: the lists "Short forms next to numbers", "Not in a nickname" and "Usual nicknames", everything after `dores` in "Very common words", and `vida` and `alma` in "Ordinary words".

This document is the only source for the words: a test reads the lists from here and checks that every word works as its list says. To change a word, a card changes it here first, and then the code. The four endings in W2 are not a list here, because they are a part of that rule. "Not in a nickname" has the same words as "Deciding words" today, apart from `n`. They are two lists, so that a new word for links does not change who can be registered. The words of "Short forms next to numbers" are in "Very common words" too.

**What belongs in "Very common words":** only a word for which a message about a class, a time or a payment would say something else if it became a code name. `não vou hoje, bj` would become `não vou hoje, Aluno7`, so `bj` is in the list. `ri muito` ("laughed a lot") says nothing about a class, so `ri` is not. Each word has a price: the name is no longer found in small letters.

**What belongs in "Usual nicknames":** a nickname that many people have, that does not look like the name, and that is no ordinary word. So `vivi` ("I lived") is not in the list. If a nickname is missing, no message changes. It only needs a capital letter in other groups.

`dores` is a health word and also in the list "Very common words". So `dores no joelho` is a health detail, and `a Dores não vai` is about Dores. In `a Dores tá doente e não vai`, the two marks overlap, so Claude gets `a Aluno18 e não vai`. The person and the cancellation are right, and the illness is hidden. The body parts are only in their own list, but for names they count as very common words too.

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
| Very common words | a name only with a capital letter, see "Exceptions, because some names are also words" | a, e, o, as, os, ai, aí, bem, boa, bom, cá, ce, cê, com, da, dá, das, de, dê, dei, deu, di, dia, dias, diz, do, dó, dos, ela, ele, em, eu, fé, fez, foi, fui, gente, há, hj, ia, ir, já, la, lá, lê, ler, li, mas, má, me, meu, mi, mim, na, nas, né, no, nó, nos, nós, num, oi, ou, pai, mãe, pra, pro, que, quem, sá, sai, se, sé, sei, sem, ser, si, sim, so, só, sou, ta, tá, tão, te, tê, tem, ter, teu, tô, tu, um, uma, vai, vão, vem, ver, vi, via, vir, viu, vô, vó, vou, janeiro, fevereiro, março, marco, abril, maio, junho, julho, agosto, setembro, outubro, novembro, dezembro, segunda, terça, quarta, quinta, sexta, sábado, domingo, domingos, dores, feira, naum, rs, kg, km, cm, min, hs, hr, ok, vc, tb, pq, kk, bj, pg, seg, qua, qui, sex, sab, dom, jan, fev, mar, abr, mai, jun, jul, ago, set, out, nov, dez, dois, duas, três, quatro, cinco, seis, sete, oito, nove, mil, seu, sua, vê, vá, ti, faria, farias, vale, ao, ei, eh, ah, oh, ih, ué, pô, ae, oq, td, mt, pf |
| Short forms next to numbers | a name only with a capital letter, and then `[removido]` with the possible person. From other groups never a name | rs, pg, kg, km, cm, min, hs, hr |
| Not in a nickname | a nickname with one of these words is refused, see R2 | não, nem, nunca, num, naum, sim, hoje, hj, amanhã, ontem, vou, vai, segunda, terça, quarta, quinta, sexta, sábado, domingo |
| Usual nicknames | a nickname from another group that is clearly a name, in any spelling | bia, biazinha, dudu, duda, dudinha, zé, zeca, zezé, zezinho, zequinha, juca, chico, chica, chicão, chiquinho, chiquinha, beto, betinho, betão, guto, cadu, biel, celo, edinho, vitinho, vitão, luquinhas, tetê, lili, lulu, juju, jô, lu, ju, gi, gu, gigi, fefê, kiko, cacá, kaká, dedé, deia, binho, babi, nana, jão |
| Ordinary words | a first name from another group only with a capital letter, and so is a nickname that is clearly a name | alegria, alemão, amada, amor, anjo, aurora, baiano, baixinho, bárbara, bela, belo, bento, branca, branco, cândida, careca, carioca, celeste, clara, claro, coelho, cristal, divina, esperança, estrela, feliz, filho, fiel, flor, fofa, franco, gata, gato, gaúcho, gigante, glória, gordo, graça, grande, guerreira, íris, jade, jasmim, japa, júnior, justo, leão, linda, lindo, loira, loiro, lua, luz, magrão, margarida, marina, mel, mineiro, morena, moreno, natal, neto, paz, pequena, penha, pérola, pilar, preta, preto, primo, prima, professor, rosa, rubi, safira, salvador, santa, santo, serena, sereno, socorro, sol, valente, violeta, vitória, vida, alma |
| Deciding words | stay next to a link, an email or a username, see W4 | não, n, nem, nunca, num, naum, sim, hoje, hj, amanhã, ontem, vou, vai, segunda, terça, quarta, quinta, sexta, sábado, domingo |
| Beginnings of deciding words | every word that begins like this is a deciding word | cancel, falt, desmarc, desmarq, remarc, remarq |
| Endings | an address with this ending and a slash is a link | com, net, org, br, me, app, io, co, ly, gl, be, tv, link, site, online, page, info, dev, store, shop, club, fit, pro, bio, ee, to, gg, us, pt |

### What still gets through, and what is hidden by mistake

The results for the new rules about names come from the trial copy of this version. All others come from the prototype of the second version, and were checked again with the trial copy. The feature file has some examples of each, so that nobody changes them without noticing.

#### The limits of G2

In these known cases, a value in a listed form gets through, in part or as a whole, or a neighbour is lost with it.

| # | Limit | Example |
| :- | :- | :- |
| L1 | The first group of a number stays if it can also be the end of a date, a time or an amount (N2). It has at most three digits, or is a year. An email or a link can leave its first digits in the same way, and a username its last one to three (W6) | `22,11 98765 4321` gives `22,11 [removido]`. `18:30maria@example.com` gives `18:30[removido]`, and `@maria_77,18h` gives `[removido]_77,18h` |
| L2 | A link with a path takes everything up to the next space, tab or line break, apart from W4. An email takes letters, digits and `. _ % + -` directly before it, a link letters, digits, points and dashes, and a username letters, digits, `_` and points directly after it, apart from W4 and W6. An email can take the beginning of a link, and then the end of this link stays. Digits directly after the letters at the end of an email stay. After `.com`, `.net`, `.org` or `.br`, the ending of a country stays | `instagram.com/exemplo,18h`, `18h30-maria@example.com` and `@maria.silva.18h30` give `[removido]`. `maria.souza@gmail.instagram.com/exemplo` and `insta@instagram.com/exemplo` give `[removido]/exemplo`, `insta@maria.silva77` gives `[removido]77`, and `maria@example.com.pt` gives `[removido].pt`. A deciding word stays by W4, also if it is a name, a part of a name or an initial: `n.silva@example.com` gives `n.[removido]`, and `@maria.cancelier` gives `[removido].cancelier`. An address has no underscore, so `maria_silva.blogspot.com/x` gives `maria_[removido]` |
| L3 | A value is not found, or only in part, if one of these touches it without a sign: a digit before or after a number; a letter or a digit before `www.`, after `.br`, or next to a CNPJ with letters in one piece; letters and digits that begin with a digit, before the `@` of a username or of an email without its ending | `4111 1111 1111 111118h`, `pixwww.exemplo.com`, `18h@mariasilva` and `85maria@gmail` stay. `85maria.souza@gmail` gives `85maria.[removido]` |
| L4 | A sign inside a number that cannot stand in a gap (see "The table of forms"), such as a comma or a star. Only the form "One by one" allows commas | `123,456,789-00` stays |
| L5 | A number that has the form of ordinary text: two years, two times, two days or two round amounts with a dash, a row of days, or a number with a date in it | `2000-2100`, `2130-2245`, `2212-2912`, `11/2026 1234` and `(11) 9 22122026` stay |

#### Private data that still reaches Claude

This list describes kinds of gaps, with examples. It is not complete. Claude is asked to name all of it in `hide`, and card #9 then removes it before the text is saved. So it is saved only if Claude misses it too. How often that happens in real chats is not known. Card #25 measures only how much of it Claude finds in 40 invented chats.

| What | Example |
| :- | :- |
| A health detail without a word of the list, or with a word inside it that is no linking word. A body part after a slash, a comma or a bracket | `acordei mal`, `não tô legal`, `torci ontem o tornozelo`. `lesão (joelho direito)` gives `[SAUDE] (joelho direito)`, `dor no joelho/quadril` gives `[SAUDE]/quadril`, and `dor no joelho, ombro e costas` gives `[SAUDE], ombro e costas` |
| A spelling mistake, or a name that touches another letter. `ª` and `º` are letters too | `dengui`, `gripadaaa`, `anaaa`, `#AnaSouza`, `aAna não vem`, `ªAna não vem` |
| A name that is not registered | `minha filha Paula tá com febre`, where only `febre` is hidden, and `o Pedro também não vai` |
| A nickname that cannot be registered, because it has a digit, a point, an underscore, only one letter, or a word of the list "Not in a nickname". A registered name in it is still replaced | `R9`, `CR7`, `J.P.`, `Nem`. With the nickname `Bia`, only the `2` of `Bia 2` |
| A nickname that is not registered, or that is written with other signs. The second part of a double name alone | `a Carlinha não vai`. `J.P.` for the nickname `JP`, `dona.zu` for `Dona Zu`, and `D'Angelo` for the name `Dangelo`. `Paula` for Ana Paula |
| A surname alone, or an unknown surname after a known name | `o Souza não vem`. `Ana Costa` becomes `Aluno7 Costa` |
| A first name or nickname that is a very common word or a body part, in small letters, or in capital letters if it was not registered like that | `o marco não vem hoje`, `O MARCO NÃO VEM`, `a dê não vai`, `a sab não vem` for the nickname `Sab`, and `o cabeça não vem` for `Cabeça` |
| A name that was registered without its `ç`, or a first name behind a title that was registered as the first name | `a Graça não vem` for the name `Graca Lima`, and `o Jorge não vem` for `Seu Jorge Lima` |
| The name of a person with an apostrophe directly after an `@` | `@D'Angelo não vem` gives `[removido] não vem`, and everybody without a registered username is possible |
| A surname that is a very common word, in small letters. The same as the last word of a nickname | `dias` in `a ana souza dias não vem`. All of `bom dia` for the nickname `Bom Dia` |
| A name from another group that is not clearly a name, see "Names from other groups" | `a vitória não vai` for the name `Vitória Rocha`, `o foguete cancelou` and `Foguete cancelou` for the nickname `Foguete`, `a lê não vem` for the nickname `Lê`, `Marco sexta às 19h` for the name `Marco Pires`, and `o RS não vem` for the nickname `RS` |
| A number in words or with a word inside it, in unusual groups, or dictated with several signs | `cpf 123 456 789 traço 00`, `12 34 56 78 90 0`, `1 2 3 4 5 6 7 8 9 00`, `1 2 3 . 4 5 6 . 7 8 9 - 0 0` |
| A phone number with 4 and 4 digits, with a space in place of the dash and without an area code, or one that is not in the table of forms. A number with a `+` and a slash | `3333 4444`, `987 654 321`, `0800 123 4567`, `+49 171/123 45 67` |
| An address without `.br` in it and without a slash, or with a slash and an ending that is not on the list | `example.com`, `x.ai/maria` |
| An email or a username in an unusual form | `@maria-silva`, where `-silva` stays, `maria(at)example.com`, `maria @example.com` and `maria.@gmail`, where `maria` stays, `@7fit`, and `ana_souza` without its `@`, which becomes `Aluno7_souza` |
| The rest of a username that begins with a registered username and a point | `@ana_souza.reis99` gives `Aluno7.reis99` |
| The name in a damaged "copia e cola" code, if the phone number in it contains `6304` | `[removido]BR5911MARIA SOUZA6009SAO PAULO` |
| Characters that only look like letters or digits | Letters and digits in circles, small raised digits, also in a typed code name such as `Aluno⁹`, digits of another script, and letters of another alphabet that look the same |
| An RG with fewer than 8 digits or with spaces, home addresses, bank accounts, passwords | `rg 12 345 678 9`, `moro na rua das Flores 12`, `minha senha é treino` |
| The first two digits of an RG that is joined to a phone number | `12.345.678-98765-4321` gives `12.[removido]` |

#### Ordinary text that is hidden by mistake

| What | Example | It becomes |
| :- | :- | :- |
| Rows of numbers in the form of a CPF or a card, also one in each line or with tabs between them | `100 120 150 20` in `supino 100 120 150 20`, `1640 1480 1280 1000` | `[removido]` |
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
| The month of a date between two phone numbers | `12` in `liga 11 98765-4321,22/12 98765-4321` | `[removido]` |
| A health word in another meaning | `terapia` in `treino é minha terapia`, `mal o peito` in `treinei mal o peito`, `peito um pouco ruim` in `peito um pouco ruim no supino` | `[SAUDE]` |
| Ten single digits in a row, for example repetitions | `5 5 5 5 5 5 5 5 5 5` | `[removido]` |
| Text after a damaged "copia e cola" code, on the same line | `hoje não vou` in `000201…br.gov.bcb.pix… hoje não vou` | `[removido]` |
| Text between two "copia e cola" codes in the same paragraph, also on a line of its own | `hoje não vou` between `000201…6304ABCD` and `000201…6304ABCD`, if no empty line separates them | `[removido]` |
| A word after an address that does not end with `.com`, `.net`, `.org` or `.br`, or after a link with a path. If it is a name, nobody asks, because `hiddenPeople` has no entry | `Ana` in `maria@exemplo.test.Ana não vai` and in `maria@hot_mail.Ana não vai` | `[removido]` |
| Text after a link with a path, without a space | `,18h` in `instagram.com/exemplo,18h` | `[removido]` |
| Numbers after the number of another country, up to 15 digits | `900` in `+1 202 555 0143 900` | `[removido]` |
| A very common word or a body part at the start of a sentence, if a student of this chat is called like that | `Vi` in `Vi a mensagem`, `Marco` in `Marco sexta às 19h`, `Naum` ("not") in `Naum vou hoje`, and `Cabeça` in `Cabeça doendo` | `[removido]` |
| The same after a smiley that ends with a letter or a digit, because the rule does not see that a sentence starts | `Vi` in `bom dia :D Vi a mensagem` | `Aluno16` |
| A short form next to a number in capital letters, if a student of this chat has this nickname | `RS` in `paguei RS 500` | `[removido]` |
| An ordinary word that is the name of a student of this chat | `rosa` in `garrafa rosa` | `Aluno15` |
| An ordinary word that is a nickname of a student of this chat. If it says that somebody is not coming, the cancellation is lost | `treino` in `bom treino`, with the nickname `Treino`. `falto` in `hoje falto`, with the nickname `Falto` | `Aluno7` |
| An ordinary word that is a nickname of a student of another group, and looks like the name | `falto` in `hoje falto`, with the name `Bruno Falcão` and the nickname `Falto` | `[removido]` |
| Two ordinary words that are a nickname of a student of another group | `treino forte` in `hoje foi treino forte`, with the nickname `Treino Forte` | `[removido]` |
| A greeting that is a nickname of a student of this chat, with a capital letter in its last word | `Bom Dia` in `Bom Dia, hoje não vou`, with the nickname `Bom Dia` | `Aluno7` |
| A place that is called like a student, also in another group | `Paulo` in `São Paulo`, `Vitória` in `praia da Vitória` | `Aluno21`, or `[removido]` for a student from another group |
| The username of a person of this chat directly after a letter or a digit | `oi@ana_souza` in `oi@ana_souza não vem hoje` | `[removido]`, without an entry in `hiddenPeople` |

If a student is called Vi or Marco, the bot can ask a question that is not needed, for example after `Marco não vem hoje`. For a nickname, the trainer can avoid it by choosing another one. For a first name nobody can.

Any ordinary word can be chosen as a nickname, apart from the list "Not in a nickname". 178 words and pairs of words from the ordinary messages of the feature file were tried as a nickname. 131 of them can be registered, and 79 of these changed at least one of the messages in the student's own group. In another group, 26 did, all of them pairs of words. For this, none of them looked like the person's name.

#### A name that points to the wrong person

If a name fits a person of this chat, the cleaning takes this person, also if a student from another group has the same first name. So if the trainer writes `a Ana cancelou, então começo no horário` in the group of Ana Souza Dias and means Ana Lima, Claude reads that `Aluno7` cancelled.

The alternative is a question after every `a Ana não vai` in both groups. With the approval of this design, the owner accepts this risk. The trainer sees every entry and can correct it. The full name `a Ana Lima` gives `[removido]` in this group.

The same is true for a nickname that two students share. If `Bia` is the nickname of two students, it means the student of this group in each of their groups. `a Bia 2 cancelou` in the group of the first one also says that the first one cancelled.

If one student is called D'Angelo and another one Angelo, `a aula d'Angelo` is about D'Angelo, although it can mean "Angelo's class". This is a known mistake. If D'Angelo is in another group, it becomes `[removido]`. With the surname, it is right.

### What was tried

All messages were invented, and nothing was sent to Claude.

**The third version** was built as a trial copy outside the repository, from the code of the second build.

| Check | Result |
| :- | :- |
| The scenarios of the second version | All pass |
| The 2,263 unit tests of the second build | 53 fail. Each one is under "Old tests that change or go away". None is about numbers, links, emails or health |
| 100,000 random nicknames of one to three parts, with digits and signs between some of them | 52,786 are refused, and 45,435 are found in `oi <nickname> vem`. 253 are a short form next to numbers and give `[removido]`. 1,526 are accepted and not found. Each of them ends with a very common word or a body part that begins with a small letter |
| 251 Brazilian first names, 171 surnames and 242 nicknames from a list that was written for this check, each in a message with its usual spelling | Only the nickname `Nem` is refused. All others are found, also if they were registered in capital letters. `RS` and `PG` give `[removido]`. If they were registered without accents and `ç`, 5 of the 422 names and 28 of the nicknames are not found, for example `Graça` and `Dê` |
| The same names, with 223 ordinary messages | In the student's own group, 6 first names, no surname and 55 nicknames change at least one message. In another group, none does. With the second build, 48 nicknames did |
| 196 usual pairs of a first name and a nickname, such as Carlos and `Carlinhos`, written by hand, in another group | In small letters, 23 nicknames reach Claude, for example `Lê`, `Rê` and `Mi`. At the start of a sentence, 20 do. None of them changes one of the 223 ordinary messages. Without the rule for clear nicknames, it was 196 and 195 |
| Each of 320 words from the ordinary messages as a nickname, with each of 422 names, in another group | In 467 of 135,040 pairs, the word looks like the name and is hidden in small letters, such as `Falto` for `Falcão`. With the second build, most of these words were hidden for every name |
| The 251 first names in another group, in `o <name> cancelou` | In small letters, 29 reach Claude, because they are ordinary words too. At the start of a sentence, 5 do |
| 60,000 random usernames in the form of R4 | All are accepted and found |
| 40,000 random messages with numbers and without tabs, compared with the second build | 89 differ. Each has a number in groups of 4, 6 and 4 |
| 40,000 random messages with tabs between numbers | 7,342 differ, because numbers with tabs are now hidden like numbers with spaces |
| 15 messages with an apostrophe before or after a name, an illness or a typed code name | The same results as in the second build |
| The tests and scenarios of the Verification Plan, 2,646 and 268 | All pass. With the code of the second build, 327 tests and 20 scenarios fail |
| Mutation testing of the five changed files in `src/cleaning` | The tests notice about 94% of the changes |

An apostrophe was first a part of the word everywhere, and not only in the search for names. This trial showed the mistake: `oi d'Treinador` reached Claude as it was written, so anybody could type the code name of the trainer, and `d'Ana` was not found.

A complete silo was tried too, in which a group knows nothing about the other students. Then `a Ana Lima cancelou hoje` in the group of Ana Souza Dias gave `a Aluno7 Lima cancelou hoje`, so the wrong class can be cancelled.

**The second version** was built as a prototype outside the repository, from the code of the first build and with the same file names.

| Check | First build | Second version |
| :- | -: | -: |
| 58,200 messages with a private value directly next to a day, a date, a time or an amount, with 25 signs, on both sides, and with one to thirteen spellings of each kind of value: a part of the value got through | 14,521 | 75 |
| 16,416 messages with one spelling of each kind of value and more neighbours: a part got through | 2,429 | 34 |
| 34,656 messages with two private values and one of these signs between them: a part got through | 7,887 | 26 |
| 100,000 random messages with 2 to 4 dates, times, amounts and weights: changed | 7,992 | 7,994 |
| The same 16,416 messages: a day, a date, a time or an amount next to the value was changed or hidden with it | 1,642 | 1,548 |

The prototype used more values and signs than the tests of this card. What got through in the second version is always the first group of a number (L1), such as `11` or `123`. The row with 100,000 messages is no estimate for real chats, because every one of these messages has several numbers. In both versions, about 8 in 100 of them lost a date, a time, an amount or a weight.

The number rule was also tried without N2, so that a date, a time or an amount directly before a number can be hidden with it. Then nothing got through in the first two rows, and the row with 100,000 messages was the same. But `às 18h45 98765-4321` gave `às 18h[removido]`, and `dia 22/12 98765-4321` gave `dia 22/[removido]`. With N2, only the first group of a number stays, for example an area code. The owner chose to keep N2.

In the prototype, all messages of the feature file give the expected texts. That shows that the rules fit together, and not how the cleaning does with new messages. [The review report](reviews/0026.md) has all results of the second version.

### What the other parts of the bot have to do

The cleaning keeps its promises only if the code around it follows these rules. Other notes are comments on the cards.

| Card | What it has to do | Why |
| :- | :- | :- |
| #3, registration | Create a new cleaning with the new list before anything is saved. If it throws a `RefusedError`, save nothing, keep the old cleaning, and explain the `reason` to the trainer in Portuguese. If not, save the list, and use the new cleaning for all chats | The name of a new student would go to Claude. A refused text that was saved would stop the bot at its next start |
| #3 | Remove spaces at the start and the end of a name, nickname or username before it is registered | The cleaning corrects nothing, so it refuses `Aninha ` with a space |
| #3 | Show the trainer the first name that the bot will look for, and ask if it is right. Ask for the usual spelling, with accents and `ç` | With `Seu Jorge Lima`, the bot looks for `Seu`, and `o Jorge não vem` is not found. With `Graca`, `Graça` is not found |
| #3 | Allow the same name or nickname for two people. Its criterion says the opposite today | If the second Bia cannot have the nickname `Bia`, every `Bia` in private is taken for the first one |
| #3 | If a nickname with a number or an initial is refused, such as `Bia 2`, advise the trainer to register `Bia` for this student too. Give the same advice for `Bia Dois`, which is allowed. Say that the bot asks who is meant in private, and that `Bia` in a group is the student of this group | The trainer cannot know this, and `a Bia 2 não vem` would cancel the class of the first Bia |
| #3 | If a full name with an initial or a short form is refused, advise the trainer to leave out the initial and to write the word: `Ana Souza` for `Ana P. Souza`, and `José Lima Júnior` for `José Lima Jr.` | The name is needed, and the reason `sign` does not say what to do |
| #3 | Warn if a first name or a nickname is in the list "Very common words" or "Body parts", or if a nickname is another ordinary word. Card #3 adds a function for the lists to the cleaning, so that they stand only once in the code | The bot asks questions that are not needed, for example after `Marco não vem hoje`. With the nickname `Falto`, a cancellation is lost |
| #5, the notice in the group | Name the private data that still gets through | The people in the group have to know it before they agree |
| #5 | Connect the Telegram account with the student when a person agrees with a tap, and register the username from Telegram with one `@` before it. If somebody has several, register all of them. If somebody has none, nothing is registered. If `createCleaning` throws, keep the old cleaning, and tell the trainer. The documentation of Telegram does not say if the field `username` already has the `@`, so card #5 has to test it | Without it, this person is possible for every username that nobody has registered |
| #7, Telegram | Clean every message once, also an edited one, the text under a photo, and what the trainer writes in private. Make every chat for the reader with `toReaderChat` | Otherwise a real name reaches Claude |
| #7, and every card that sends a message | Keep the bot's own message for Claude with code names, and not with the names that the group sees | It is not searched for names, so a real name would reach Claude |
| #7 | Compare the username of the author with the registered one at every message, and create a new cleaning if it has changed. If it throws, keep the old cleaning, and tell the trainer | Otherwise the bot does not ask about somebody who has changed the username |
| #7 and #21 | If `createCleaning` throws a `RefusedError` when the bot starts, and `what` is a nickname or a username, leave out this one and try again, until it works. Then tell the trainer which one it was. If `what` is a name, or it is another error, do not start | A longer word list in a later version could refuse a stored nickname. Without this rule, no chat is read, and [Telegram keeps new messages for at most 24 hours](https://core.telegram.org/bots/api#getting-updates) |
| #7 | Keep the entries of `hiddenPeople` with the message, until card #11 has used them | The bot does not have the original afterwards, so it cannot find them out again |
| #7 | Check every request once more just before it leaves for Claude. Card #7 adds a function for this to the cleaning, with the same rules. `clean` cannot do it, because it would hide the code names of the bot | It finds a message that nobody cleaned, and a saved text with real names |
| #7 | If a message is not cleaned, save and send nothing of it, and count it as not read. Keep the sender, the time, the chat and the number of the message | The trainer can find it in Telegram. Silence alone would make the class count as given. [Card #13](https://github.com/erkos-hq/trainer-bot/issues/13) asks the students to confirm a class that nobody mentioned |
| #7 | Decide if the version for Claude is in the backups | It shows who is ill, together with the list of students |
| #11, the questions | Ask who is meant if a new message has an entry in `hiddenPeople` with possible people. There is one exception: only one person is possible, and the message is the proof of an event about this person | Rosa writes `Marco não vem hoje. Paguei dezembro, 500`. Claude gives only the payment, and the cancellation of Marco would be lost. After `a Ana faltou` in the private chat, Claude may have guessed the wrong Ana. Some questions are not needed, for example after `Vi a mensagem, hoje não vou` |
| #25, the measurement | Use only invented names, nicknames and usernames that may be registered | `createCleaning` refuses the others, and nothing is measured |
| #25 | Have at least one chat in which a day is hidden together with a number, such as `dias 22/12 2612 2912 não vou` | Claude then reads only one of the three days. The saved text does not show it, so nobody would find this mistake later |
| #25 | Have chats in which a nickname in small letters is also an ordinary word, such as `o dê não vem hoje`, and chats in which the same word is no name. Do not use the example of the instructions | Nobody knows yet if Claude sees the difference. If not, a cancellation is lost, or the bot asks too often |
| #9, `hide` | Remove every private part that Claude names, and not only a CPF and health details | Now Claude is asked for all of them, for example names and phone numbers |
| #9 | Remove `hide` before `toSave`, and move the places in `hiddenPeople` with the text | After `toSave`, the text may not be found. With wrong places, the bot asks about the wrong `[removido]` |
| Every later card | The review looks at each `alreadyCleaned` and each `as ForClaude`. They are only for texts that were cleaned before and for the bot's own texts | No type can catch this mistake |

## Alternatives Considered

"Rejected by author" means that the owner decided it, on the card or while this design was made. The reason is the technical one that was given with the options. In the tables, it is the column "Against it". [The review report](reviews/0026.md) lists the decisions of the owner, with the day of each. If an option was chosen first and rejected later, the table says so. "Not chosen in this design" means that the option was left out while writing.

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
*   **Cons**: All tests and scenarios of the cards #1 and #30, which built the reader, build chats with plain texts and names, and would have to change. The names of the people are texts too, and would need a type of their own.
*   **Reason for Rejection**: Not chosen in this design: `toReaderChat` protects every caller that uses it, for the names too, and no old test changes. A caller that does not use it is not protected. Only two callers will exist, and card #7 has to show with a test that every message goes through the cleaning.

#### Alternative E: Make the saved version directly from the original

*   **Pros**: The saved text could keep more, for example the name of a student from another group.
*   **Cons**: Two sets of rules can become different over time. Then something that was hidden from Claude could be saved.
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
| Hide `vitória` in every group if one student is called Vitória | Hides more | Every new student with such a name hides ordinary words in the messages of all other groups | Rejected by author |
| Leave the names of students from other groups | Claude sees who is meant | It sends a name that the bot could have hidden | Rejected by author |
| Also report `Ana` if a student of another group has the same first name | The bot could ask when it matters | A new field, and a new duty for card #11. The trainer sees every entry and can correct it | Not chosen in this design |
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

### Options for the third version

The owner decided the rows with "Rejected by author" on 29 and 30 December 2026.

#### Which names and nicknames may be registered

| Option | For it | Against it | Result |
| :- | :- | :- | :- |
| Search for nicknames with digits, such as `Bia 2`, as the second build does | `a Bia 2 não vem` needs no question | After a name, a number is usually a day, a time or a count. `a Bia 2 vezes por semana` names the wrong student, although the nickname is written exactly | Rejected by author |
| Search for nicknames with digits directly after the letters, such as `R9` | `o R9 não vem` gives the code name, and the nickname stays hidden from Claude | `Bia2` has to be refused if somebody else is called Bia, so one registration depends on another. A short code in a training plan, such as `A2`, can be taken for a student | Rejected by author |
| Accept `Bia 2`, and search only for `Bia` | Nothing is refused | The registered text and the searched text differ. `R9` would become `R`, which is found in `R$ 500` | Not chosen in this design |
| Keep points and underscores in nicknames, as the second version did | `J.P.` and `ju_fit` can be registered | It needs more rules for single letters, for nicknames that look like links, and for usernames without their `@` | Rejected by author |
| Refuse a nickname only if it has less than two letters in total | `Ana N` can be registered | `Ana n vai hoje` ("is not coming") becomes `Aluno7 vai hoje` ("is coming") | Not chosen in this design |
| Register `D'Angelo` as `Angelo Souza`, with the nickname `D'Angelo` | No rule for apostrophes | `o D'Angelo Souza não vem` would send the surname to Claude, and the saved text would have the wrong name | Rejected by author, after it was chosen first |
| An apostrophe is a part of the word everywhere, and not only in the search for names | One search instead of two | `oi d'Treinador` reaches Claude as it was written, so anybody can type the code name of the trainer. `d'Ana` and an illness after an apostrophe are not found. The trial showed this | Not chosen in this design, after it was planned like this first |
| Leave out a refused character, for example the emoji in `Ana 🌸`, and accept the rest | Fewer refusals | The bot would store another text than the trainer wrote. In `Bia 2`, the character that is left out is the one that matters | Not chosen in this design |

#### Ordinary words as a nickname

| Option | For it | Against it | Result |
| :- | :- | :- | :- |
| Refuse every very common word, also `Dê` and `Vi` | The bot asks fewer questions | People really have these nicknames | Rejected by author, in the second version and again now |
| No rule, or only a warning in card #3 | Nothing is refused | With the nickname `Sexta-feira`, a cancellation loses its day, and the class is charged | Rejected by author |
| Use the list "Deciding words" of the links for this too | One list less | It would have two jobs. A new word for links could then refuse a nickname that is already stored | Not chosen in this design |
| Refuse `falto`, `fora`, `jamais`, `cancela` and similar words too | A few more cancellations are safe | No such list is ever complete: with `falto` refused, `Fora` still loses `hoje tô fora`. So the known mistake would stay, with one more rule. Card #3 warns the trainer instead. The new words in "Very common words" are no example against this, because that list refuses nobody | Not chosen in this design |
| `RS` and `PG` always mean the person, or are refused | No question | `paguei RS 500` would be `paguei Aluno8 500`. If they were refused, `o RS não vem` would reach Claude, and the bot would not know who it can be. The option that was chosen has a price too: alone, such a nickname never gives the code name | Rejected by author |
| Refuse titles such as `Seu`, `Dona` or `Professor` in a full name | The bot always looks for the real first name | No list has every title, and some of them are names too. The trainer sees the mistake at once if card #3 shows the first name | Rejected by author |

#### Names from other groups

| Option | For it | Against it | Result |
| :- | :- | :- | :- |
| A complete silo: a group knows nothing about the other students | The simplest rule | Every name from another group reaches Claude. `a Ana Lima cancelou hoje` in the group of Ana Souza Dias is taken for her, and the wrong class can be cancelled | Rejected by author |
| Hide a nickname from another group in any spelling, as in the second version | No nickname gets through | With the nickname `Falto`, `hoje falto` becomes `hoje [removido]` in every other group, and nobody asks. Of the 242 nicknames that were tried, 48 changed an ordinary message in other groups | Rejected by author |
| Hide a nickname of one word only with a capital letter, and not at the start of a sentence | One rule less, and one word list less | `o carlinhos cancelou` reaches Claude, although it is clearly a name. All 196 usual nicknames that were tried did | Rejected by author, after it was chosen first |
| Hide it also if it looks like the person's name, but without the list "Usual nicknames" | One word list less | `bia`, `dudu` and `chico` reach Claude in small letters, and 63 of 196 usual nicknames do | Rejected by author |
| Hide a nickname of several words only with a capital letter too | One rule for all nicknames | With the nickname `Ana Loira` for Ana Lima, `a ana loira cancelou` in the group of Ana Souza Dias is taken for her, and the wrong class is cancelled. This was tried | Not chosen in this design |
| Hide it in any spelling, except about 25 words such as `falto` or `treino`, which need a capital letter | `o foguete cancelou` is hidden, and the likely words stay | No such list is ever complete, and each missing word can lose a cancellation. If a word is missing in "Usual nicknames", nothing is lost | Rejected by author |
| Hide it, and ask if this person is meant | No cancellation is lost | One nickname leads to questions in all groups | Rejected by author, after it was chosen first |

#### Two people with the same nickname

| Option | For it | Against it | Result |
| :- | :- | :- | :- |
| A nickname belongs to only one person, as card #3 says today | `Bia` is never unclear | If `Bia 2` is refused and `Bia` is taken, the second Bia has no nickname. `a Bia não vem` in private then cancels the class of the first one, and nobody asks | Rejected by author |
| Ask in every chat if a nickname is shared | A message in one group about somebody in another group is not taken for the wrong person | `a Bia não vem` in her own group would always lead to a question | Rejected by author |

#### What happens if something is refused

| Option | For it | Against it | Result |
| :- | :- | :- | :- |
| The bot does not start if a stored nickname is refused | The mistake is seen at once | No chat is read, and Telegram keeps new messages for at most 24 hours. A refused nickname is only one name of one student | Rejected by author |
| An error that is only a sentence, as in the second build | No new class | It does not say which nickname it is, and card #3 would have to compare English sentences | Not chosen in this design |
| An error with all refused texts at once | At the start, the bot needs only one try | At registration there is only one new text. A loop at the start does the same, and refused texts are rare there | Not chosen in this design |
| `createCleaning` cleans a fixed sentence with each nickname, and refuses it if the person does not come out | It checks exactly what matters | It gives no reason that helps the trainer. A random test does the same check before the code is merged | Not chosen in this design |

#### Usernames, and the last findings

| Option | For it | Against it | Result |
| :- | :- | :- | :- |
| A field of its own for usernames | A username without its `@` could not be registered as a nickname by mistake | It changes the interface, the tests and the feature file. R1 already refuses `ana_souza`. A username that has only letters is found with and without the `@` | Not chosen in this design |
| Allow `@_zu`, because the search can find it | One exception less | Telegram does not allow such a username, so it can only be a typing mistake | Not chosen in this design |
| Fix all seven small findings of the last reviews | Four gaps less | `ª` as a sign instead of a letter touches several rules, and we assume that people rarely type `Aluno⁹`. The link with an underscore and the date between two phone numbers need changes in the rules for numbers and links. Mistakes in these rules were the reason for the second version | Rejected by author |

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
| S26 | Private data gets through because it is written in an unusual way: capital letters, no accents, accents as separate characters, invisible characters inside, special spaces, the blank character U+2800, tabs, special dashes, styled letters and digits, keycap digits such as `1️⃣`, other signs between the digits | The text is made uniform first, and each format allows several signs | A name, a CPF, a phone number and a health word, each in several of these ways. U+2800 is tested in a phone number, and tabs only in numbers, because a tab does not join the words of a name |
| S27 | A student types `Aluno2`, `[SAUDE]` or `[foto]`, so that Claude reads something that the bot never wrote | Typed code names and placeholders become `[removido]` | CUJ 7, and all spellings under "Typed code names and placeholders" |
| S28 | A class is charged to the wrong student, because `Aluno1` is found in `Aluno12` | `toSave` and `whoIs` compare only whole code names | For any two different numbers, `whoIs` and `toSave` never mix up the students |
| S29 | A class is charged to the wrong student, because two people have the same name, or because a name is also an ordinary word, and the bot guesses | The name becomes `[removido]`, and `hiddenPeople` has the possible people. This is complete only with the question of card #11. The same first name in another group is a risk that the owner accepts, see "A name that points to the wrong person" | CUJ 2 and CUJ 11 |
| S30 | Somebody who reads the saved texts sees who is ill | The saved version is made from the version for Claude, which has no word of the lists "Health words" and "Phrases" | Random texts of names, health words and other words in the chat `Ana`: the saved version has no health word, and no placeholder other than `[removido]` |
| S31 | A message stands in a log or an error, because the cleaning failed, or because the caller forgot the list of students | The result has one of two fixed reasons. The original error is dropped. A missing list of students gives a result too, and no error | An error that contains the message is forced inside the cleaning. Neither the result nor what `inspect` from `node:util` prints for it has the message. A message without a list of students gives `the cleaning stopped with an error` |
| S32 | A name stands in a log, because the list of people has a mistake or a text is refused | These errors have the number of the student, the place in the list and the reason, and never the text itself. The number and the place are enough to find it | The whole text of every error. And what `inspect` prints for a `RefusedError`, with all its fields, has no registered name and nothing of the refused text |
| S33 | Somebody sends a text that is made to be slow, and the bot stops responding | At most 10,000 characters, before and after the text is made uniform. No pattern can match the same text in many ways, and no rule searches the whole list of words again for each place in the text | Each slow text under S33 in the Verification Plan, with 10,000 characters, takes less than 2 seconds. Outside mutation testing it takes at most 0.03 seconds. The limit is higher, because inside the mutation tool the code runs about 25 times slower |
| S34 | A date, a time or an amount is hidden, and a class or a payment is recorded wrong | The rules N2 to N4, and the exceptions under "Other long numbers" | The ordinary messages in the feature file, random dates, times and amounts, and every kind of number next to every kind of date, time and amount |
| S35 | A value in a listed form gets through, because of what stands directly before or after it. The first build failed here | The rules N1, N2, W1, W2 and W3. They search every place where a value can start. What stands after it does not stop them, apart from L3 | The first spelling of every kind of value, next to every kind of neighbour with 24 signs, on both sides. The other spellings, up to nine, next to 5 neighbours with 7 signs. Every kind of value next to every other one. Also random numbers in each form |
| S36 | Claude takes a real student for the one in an example of the instructions | The examples use the numbers 901 to 903 | The instructions have none of the four old names, and no code name except these three and `Treinador` |
| S37 | Claude takes `[removido]` in place of a person for the student of this group, and cancels the wrong class | A rule and an example in the instructions | Only that the rule is there. Card #25 measures if Claude follows it |
| S38 | The cleaning misses a name, a phone number or a document, and the bot saves it | The instructions ask Claude for every private part in `hide`, and card #9 removes it | Only that the rule is there. Card #25 measures how much Claude finds |
| S39 | A student is registered, but the bot still cleans with the old list, and the new name goes to Claude | A chat with a student who is not in the list is not cleaned | CUJ 9. That the bot makes a new cleaning after a registration is a test of card #3 |
| S40 | `alreadyCleaned` is used for a message that was never cleaned, or for a saved text, which has the real names | Its name and its comment say what it is for. A text of the type `ForSaving` does not compile there | The check of the types, for a saved text. This card has no test for a message, or for a saved text that comes back from storage as a plain text. The check of every request in card #7 finds them. The security review of every later card looks at each `alreadyCleaned` and each `as ForClaude` |
| S41 | "I am not coming today" becomes "I am coming today", because a link, an email or a username takes the word `não`. The class is then charged | The rules W2 and W4 | CUJ 12, and every word of the lists "Deciding words" and "Beginnings of deciding words" after six kinds of values and before three |
| S42 | A hidden value leaves a part of an amount, a time or a date, and Claude records a payment or a time that nobody wrote | The rules N2, N5 and W6 | The rows for these rules in the Verification Plan |
| S43 | The username of somebody in another group is also a first name in this chat, and the class of the wrong student is changed | A registered username is searched among all people before the names, and gives `[removido]` if its owner is not in this chat | A student called Carla, and the username `@carla` of somebody in another group |
| S44 | A student has no registered username, somebody cancels with it, and nobody asks. The class is then charged | `possible` has everybody of the chat who has no registered username. This is complete only with the question of card #11 | CUJ 13 |
| S45 | A health detail reaches Claude, because another word stands inside it | The list "Linking words", also inside the phrases. Other words are a named gap | Every linking word between a health word and a body part, and every one except `e` inside a phrase |
| S46 | The class of the wrong student is cancelled, because a registered nickname also means something else: `R` fits `R$ 500`, and `Zé Treinador` fits the trainer | The rules R1 and R2. A very common word, also a body part, counts only with a capital letter, and a short form such as `RS` never gives the code name alone | CUJ 14, the examples under "What may be registered", and random texts: a digit, a sign or a single letter anywhere in a nickname is refused. Every word with two letters or more of the lists "Very common words", "Short forms next to numbers" and "Body parts", as a nickname, or as a first name if R2 refuses it as a nickname |
| S47 | A registered name reaches Claude and is saved, because the search can never find it: `@ana_souza ` with a space, `J.P.`, or a name with a tab | The rules R1 and R4. Only what the search can find is accepted. A name registered without its `ç`, or behind a title, is a named gap, and card #3 has to ask for it | Random names, nicknames and usernames that are accepted: each one is found in a message, also in capital letters and without its apostrophe. A name that was registered in capital letters is found in its normal spelling |
| S48 | Somebody puts a letter and an apostrophe before a word. Then a name such as `d'Ana` reaches Claude or is taken for Dana, or Claude takes a typed `d'Treinador` for a word of the bot | Names are searched twice, with and without the apostrophe as a part of the word. A word with an apostrophe fits only a name that was registered with one. Everything else is searched only without it | CUJ 7, and the texts under "An apostrophe" in the Verification Plan |
| S49 | One text of one student stops the bot for all chats | Words of the lists make no difference in a username. If a nickname is refused, the error says which one, so the bot can leave it out and start | CUJ 14 and CUJ 16. That the bot does this when it starts is a test of cards #7 and #21 |
| S50 | Two students have the same nickname, and nobody asks who is meant | `possible` has both students. This is complete only with the question of card #11 | CUJ 15 |
| S51 | `Bia 2` is refused, and the trainer does nothing. `a Bia 2 não vem` is then about the other Bia, and the wrong class is cancelled | None in this card. Card #3 has to tell the trainer to register `Bia` for both | Not here. It is a duty of card #3 |
| S52 | A cancellation in one group is lost, because an ordinary word in it is a nickname in another group: `hoje falto` with the nickname `Falto` | The rules under "Names from other groups": an unclear word stays. A word that looks like the name of the same person is hidden, see "Ordinary text that is hidden by mistake" | CUJ 3, and the texts under "A nickname from another group" in the Verification Plan |

**What stays open:** the limits L1 to L5 and everything in the table "Private data that still reaches Claude" reach Claude. S30 covers only the saved version. The version for Claude is stored for up to 7 days. This is the limit that the brief has for messages that prove no entry. Whoever has it and the list of students sees who is ill. Card #7 decides if it is in the backups. There it could survive for up to 7 more days.

Tests, scenarios and this document use only invented data. Most email addresses end with `example.com` or `.test`, which belong to nobody, or have no ending. A few examples of limits need another form, such as `maria@example.com.pt`. They are invented too. CPF numbers have wrong check digits.

### Speed and cost

*   With 100 registered students, an ordinary message takes between 0.1 and 0.3 milliseconds in the trial copy, although names are now searched twice. The code of the second build takes about 0.1. This was measured several times on a Mac.
*   The slowest text of 10,000 characters that was tried takes 0.03 seconds with one registered student, as in the test for S33, and less than 0.2 seconds with 100.
*   The cleaning itself uses no paid service. But this card makes the instructions longer, from 14,042 to 17,265 characters, so every request to Claude has about 3,200 characters more. Of these, 479 come with this version.

### Deletes, migrations and permission changes

*   **Deletes and permission changes:** none. The cleaning writes no files, reads no settings, sends nothing and changes no data.
*   **Migrations:** none now, because nobody is registered yet. Later, a new version can refuse a nickname that is already saved, if a list gets longer. R5 says what the bot does then. The saved nickname is not changed or deleted. To undo such a change, take the word out of the list again.
*   **To undo this card,** revert the pull request. Once card #7 is in use, the cleaning must not be removed without stopping the bot, because the bot would then send names.

--------------------------------------------------------------------------------

## Detailed Implementation Plan

The rules of the repo apply: imports have the ending `.ts`, types are imported with the word `type` and passed on with `export type`, and in `src/` a function has a complexity of at most 10 and at most 60 lines. No package is added.

**The code and the tests of the second build are the starting point.** They are on the branch of this card, in commit `399dac9`. The rules themselves are in the Technical Plan. This part names only what changes in each file, and what the rules do not say. If the code and a rule in the Technical Plan differ, the rule counts. Everything else that is not named here stays as it is in the code, and so do its tests.

`names.ts` imports `endBeforeWord` and `endBeforeHalf` from `addresses.ts`, and `BODY_PARTS` from `health-details.ts`. Apart from that, the files with rules import only `text.ts`. The tests of this card import from `src/` only `cleaning/clean.ts` and `reader/instructions.ts`. The steps of this card may also import `reader/read-chat.ts` and types from `reader/chat.ts`.

### Target Files

#### 1. `src/cleaning/numbers.ts` (Modify)

*   **Type / Scope**: Goal G2. Risks S26 and S35.
*   **What changes**:
    *   The table of forms gets the card with 14 digits, after the row for the CNPJ. It has gaps after the digits 4 and 10, and it counts only if both gaps are there. Otherwise `paguei 1640 1133334444` would lose its amount.
    *   A tab is one of the characters that can stand in a gap.
*   **Rationale**: Diners cards have 14 digits, and a tab is what stands between the cells of a copied table. Both got through.

#### 2. `src/cleaning/text.ts` (Modify)

*   **Type / Scope**: The tools that all rules share. Risks S26 and S48.
*   **Exports**: one new function and one new pattern.

```ts
export function findNameWords(text: string): Word[];   // like findWords, but an apostrophe between two letters belongs to the word
export const APOSTROPHE: RegExp;                       // one of the five signs that people type as an apostrophe
```

*   **What changes**:
    *   `makeUniform` turns the character U+2800 into a space, together with the special spaces. This belongs to task 3, and everything else in this file to task 4.
    *   A `Word` still has the same text in three forms: `raw` as it was written, `folded` in small letters without accents but with `ç`, and `plain` like `folded` but with `c` for `ç`.
    *   In a word from `findNameWords`, `raw` has the apostrophe, and `folded` and `plain` do not. So `D'Angelo` and `Dangelo` have the same `plain`.
    *   An apostrophe is one of the five signs `'`, `’` (U+2019), `‘` (U+2018), `´` (U+00B4) and the backtick (U+0060). This is also so for the field `joined` in both functions. Apart from that, `joined` does not change.
    *   `Word` loses the field `before`. Only the two old rules for signs and for digits in a nickname used it.
*   **Rationale**: The two searches differ only in what a word is. So the difference stands in one place.

#### 3. `src/cleaning/names.ts` (Modify)

*   **Type / Scope**: Goals G1, G11, G12 and G13. Risks S32 and S46 to S50.
*   **Exports**: the class `RefusedError`, as under "The parts", is new. One signature changes:

```ts
export function createPeople(trainer: Trainer, students: readonly Student[], bot: string): Person[];   // throws RefusedError
```

*   **What goes away**: everything about digits in a nickname, which came with commit `399dac9`, the comparison of the signs between the words of a nickname, and the three errors `… has no name`, `… has a nickname without a letter` and `… has a nickname that is not allowed`.
*   **What changes**:
    *   `createPeople` checks every text by R1, R2 and R4, in the order of R5, and throws a `RefusedError` for the first one that is refused. In the list `nicknames`, a text that begins with `@` is a username, and is checked as it was typed. Every other text, also every full name, is made uniform first.
    *   `place` counts from 0, like the index of a list in JavaScript.
    *   The words of names and nicknames come from `findNameWords`. The first letter of the first word becomes a capital in `raw`.
    *   A word of a message that has an apostrophe in `raw` fits only a word of a name that has one too.
    *   In a nickname of several words, the last word counts only with a capital letter if it is a very common word. This is the same rule as for a full name.
    *   R2 looks at the words from `findNameWords` and at those from `findWords`.
    *   A word is very common if it is in the list "Very common words" or in `BODY_PARTS`. It is written like the name if `raw` is the same, or if `raw` is the name with a capital first letter and small letters after it. Accents count here, so `De` is not written like `Dê`.
    *   For a person from another group, a nickname of one word counts under the same conditions as a first name if it is clearly a name. Any other counts only with a capital letter, and not if a sentence starts with it. A first name from another group counts at the start of a sentence too, except if it is a very common word. A nickname of several words counts as for the people of this chat.
    *   Whether a nickname is clearly a name is decided by the three points under "Names from other groups", with the form `plain` of its word and of the words of the full name. This is checked only after the word of the message fits the nickname. Otherwise long messages take longer.
    *   A sentence also starts after a closing bracket, and after dashes with nothing before them in the line. "The start of a sentence" has the whole rule. Today, `startsSentence` says the opposite for both.
    *   For people from other groups, the list "Ordinary words" is used for first names and for nicknames that are clearly a name. All other nicknames of one word need a capital letter in any case.
    *   For the people of this chat, a mark of one word gives `[removido]` if the word is in "Short forms next to numbers", or if it is very common and a sentence starts with it. The possible people are those of this chat who have the name. For people from other groups, such a word gives no mark.
    *   After an `@`, a name of one word counts in any spelling, also for people from other groups. The rules for very common words, ordinary words, short forms and the start of a sentence do not apply to it. The rule for a very common word at the end of a longer name still applies.
    *   The longest name is again the one with the most words, as before commit `399dac9`. This also decides between the marks of the two searches: the `rank` of a name is `5 + 1 / (words + 1)`, so `mergeMarks` takes the name with more words. It stays between the ranks 5 and 6 of the list under "How the rules work together".
*   **Word lists**: "Very common words" has 65 new words, and "Ordinary words" two. "Not in a nickname", "Short forms next to numbers" and "Usual nicknames" are new. The words of R2 that nobody may have, also not the trainer, stay the short list that is already there, with `treinadora` as the fifth word.
*   **Rationale**: The check and the search are in one file, because each accepted text has to be one that the search finds. The file has about 350 lines then. Most of the new ones are word lists and the class `RefusedError`.

#### 4. `src/cleaning/clean.ts` (Modify)

*   **Type / Scope**: The entrance. Risks S31 and S48.
*   **Exports**: `RefusedError` from `names.ts` is new. It is a class and not only a type, so it is passed on with `export { RefusedError }`.
*   **What changes**:
    *   `createCleaning` gives the username of the bot to `createPeople`. The username of the bot is still checked first, now with the form of R4 without the `@`. Its error `the username of the bot is not allowed` stays. The errors for the numbers of the students stay too, and come before every `RefusedError`.
    *   Names are searched twice: `findNames` with the words from `findNameWords`, and then with the words from `findWords`, in this order. `mergeMarks` decides between two marks that overlap. All other rules get only the words from `findWords`.
    *   The check if every student of the chat is registered moves into the `try`. So if the list of students is missing, `clean` throws nothing, and gives the reason `the cleaning stopped with an error`.
*   **Rationale**: A caller needs only this file.

#### 5. `src/cleaning/health-details.ts` (Modify)

*   **What changes**: only the word `export` before `BODY_PARTS`. The rules for health details stay as they are.
*   **Rationale**: `names.ts` needs the list, and it has to stand only once in the code. The change belongs to task 3.

#### 6. `tests/cleaning-people.test.ts` (Modify)

*   **Type / Scope**: Everything that depends on who is registered and who is in the chat. New are the risks S46 to S50 and S52.
*   **What changes in the old tests**: see "Old tests that change or go away". **What is new**: see "New in `tests/cleaning-people.test.ts`".
*   **A comment**: the one at the top says that no message in this file has a health word. Now some have one, because a body part can be a nickname. It has to say this.
*   **Rationale**: None of its texts needs a rule for numbers, so it passes after task 4.

#### 7. `tests/cleaning-formats.test.ts` (Modify)

*   **Type / Scope**: Numbers and other formats. Risks S26, S33 and S35. No old result changes. Only the limit of the test with the clock and the number of kinds change.
*   **A comment**: the one above `interface Kind` names a table of this design that is gone. It says now that the kinds stand only in this file.
*   **Rationale**: It passes after task 3.

#### 8. `tests/spec-0026.ts` (Modify)

*   **What changes**: in a text of the design, `\t` stands for a tab, just as `\n` stands for a line break. The comment above the function has to say this too.
*   **Rationale**: The result table has three rows with tabs.

#### 9. `features/steps/clean-message.steps.ts` (Modify)

*   **Type / Scope**: The steps for CUJ 9 and CUJ 14. The new scenarios for the other journeys use only these and the old steps.
*   **What is new**: these ten steps. In the feature file, a nickname stands in quotes, because a cell of a table loses its spaces at the end.

| Step | What it does |
| :- | :- |
| `Given a cleaning was created with the registered students` | Creates the cleaning that later steps use |
| `Given student {int} also has the nickname {string}` | Puts the nickname at the end of the list of this student |
| `When student {int} also gets the nickname {string}` | The same, and tries to create a new cleaning. It keeps the error, and the cleaning from before |
| `When every refused nickname is left out` | Tries to create the cleaning. After each `RefusedError`, it takes out the nickname at `student` and `place`, counts it, and tries again. It tries at most once more than there are nicknames, so it cannot go on for ever |
| `When {string} is cleaned without the list of the students of the chat` | Calls `clean` with `undefined` in place of the list. TypeScript needs `as unknown as number[]` for this |
| `Then it is refused as a {string} of student {int} at place {int}, because of {string}` | Compares `name`, `student`, `what`, `place` and `reason` of the error |
| `Then the error has nothing of the names and nicknames` | Looks at what `inspect` prints for the error. It has no part of a registered name as a whole word. It also has no nickname and no username, not even the refused one, each compared as a whole. Texts with one or two characters are left out. A part of a username is no mistake: `bot` is in `@treino_bot`, but it is also a reason |
| `Then the cleaning from before still turns {string} into {string} in the chat of student {int}` | Cleans with the cleaning from before |
| `Then {int} nicknames were left out` | Compares the number |
| `Then {string} is cleaned to {string} for the students {int} and {int}` | Cleans for these two students |

*   **What the steps keep**: only the step without the list of the students keeps its result for the steps after it. The two steps with `turns` and `is cleaned to` compare the text at once.
*   **No import**: the steps do not import `RefusedError`. They compare its field `name`. Otherwise no scenario could run before the class exists, and the test engineer could not see that the old scenarios still pass.
*   **Rationale**: Nobody can add a step after the tests are red.

#### 10. `src/reader/instructions.ts` (Modify)

*   **What changes**: the text under "The new text in the instructions", and nothing else. `INSTRUCTIONS_VERSION` stays 2.
*   **Rationale**: Only Claude can see from the sentence that `lê` is a person.

#### 11. `tests/instructions.test.ts` (Modify)

*   **What changes**: one more row in the test `say $name, in section $number`, with the name `that a nickname can be an ordinary word`, the number 3, and the new text word for word. No old test changes.
*   **Rationale**: The test shows that the rule is there, and not that Claude follows it.

#### 12. Files that stay as they are

*   `src/cleaning/addresses.ts`. The rules W1 to W6 do not change.
*   `tests/cleaning-health.test.ts`.

#### 13. Files changed together with this design, not by a task

*   `features/0026-hide-private-data.feature`: 31 new examples and scenarios, tagged `@card-26`. CUJ 9 has the message without a list of students. CUJ 14, 15 and 16 are new. CUJ 1 has the name that was registered in capital letters, CUJ 3 the nicknames `Falto` and `Bruninho` of another group, CUJ 4 the nickname `Cabeça`, and CUJ 11 the smiley and the nickname `RS`. The others are one row each for a card with 14 digits, for `d'Treinador`, for a phone number after a comma, and for `R9` and `J.P.`, which are not found.
*   `docs/designs/reviews/0026.md`: the report of the design review.

### Order of work

| Task | Who | Files | After it |
| :- | :- | :- | :- |
| 1 | Test engineer | `tests/cleaning-formats.test.ts`, `tests/spec-0026.ts` | 48 tests in `tests/cleaning-formats.test.ts` fail: those for the card with 14 digits, for tabs and for U+2800 |
| 2 | Test engineer | `tests/cleaning-people.test.ts`, `tests/instructions.test.ts`, `features/steps/clean-message.steps.ts` | In all, 327 unit tests and 20 scenarios fail, each because something is missing in `src/`. All others pass |
| 3 | Developer | `src/cleaning/numbers.ts`, `src/cleaning/health-details.ts`, and in `src/cleaning/text.ts` only the character U+2800 | All of `tests/cleaning-formats.test.ts` passes. 279 unit tests and 19 scenarios still fail |
| 4, after task 3 | Developer | The rest of `src/cleaning/text.ts`, `src/cleaning/names.ts`, `src/cleaning/clean.ts` | All scenarios pass. One unit test still fails, the new one in `tests/instructions.test.ts` |
| 5 | Developer | `src/reader/instructions.ts` | All tests and all scenarios pass |

The numbers come from the tests of the trial copy. If the same tests are divided in another way, the numbers are different, and that is no mistake. What counts is which tests fail, and why.

The factory allows at most three files for one task. So `text.ts` is changed in two tasks. The three files of task 4 belong together, because the types fit only when all of them are changed.

**The one error in the types** after task 2 is `has no exported member 'RefusedError'`. It goes away with task 4.

**Some new tests pass from the start,** because they protect what has to stay, such as `dias 22\t24\t26` or the texts that may be registered. Such a test is right if the second build already gives the result that this document says.

**Old tests get new rows,** because they read the word lists from this document.

### Verification Plan

*   **Types and lint**: `npx --no -- tsc --noEmit` and `npx --no -- eslint .`
*   **Unit tests**: `npx --no -- vitest run --coverage`. The tests must run at least 90% of the lines, functions and statements in `src/`, and 85% of the branches.
*   **Scenarios**: `npx --no -- cucumber-js`
*   **Mutation testing**: `npx --no -- stryker run --mutate 'src/cleaning/*.ts,src/reader/instructions.ts'`. The tests must notice at least 75% of the small changes that the tool makes. The factory runs it in QA. With the trial copy and the tests of this plan, the score of the five changed files is about 94%. This number does not cover the other files of the command. Run nothing else at the same time. In one try, other programs were running, the test with the clock (S33) took too long, and the tool did not start.

In every test with random texts, `await` stands before `fc.assert`. Without it, the test ends before the check and always passes.

The chats `Ana`, `Pair` and `Private` are in the background of the feature file. In `Ana`, only student 7 is in the chat, in `Pair` the students 8 and 9, and in `Private` all of them.

#### Old tests that change or go away

All of them are in `tests/cleaning-people.test.ts`, apart from the last two, which are in `tests/cleaning-formats.test.ts`. Nobody can change a test after the tests are red, so this list has to be complete. The tests that fail were found by running the old tests with the trial copy. Every other test of the second build stays, and passes.

| Old test | What happens to it | Why |
| :- | :- | :- |
| "a very common word that is also a name", the test for each word of the list: `counts only if it is written exactly like the nickname` | The new title is `counts only if it is written exactly like the name`. A word of the list "Not in a nickname" is tested as a first name, such as `Vou Teste`, and not as a nickname. The words with one letter (`a`, `e`, `o`) are left out. The words of the list "Body parts" are tested too. For a short form next to a number, `oi Rs` gives `[removido]` with this person as the possible one, and not the code name | R1 and R2 refuse some of these nicknames, and the exceptions have two new cases |
| The same group: `is nobody of this chat if the person is in another group`, the row `Vi a mensagem, hoje não vou` | Goes away. A new test shows that the message stays | "Names from other groups" |
| The same group: `is the name in the middle of a sentence`, the row `(oi) Vi não vai` | Moves to the test for the start of a sentence, and gives `(oi) [removido] não vai` | After a closing bracket, a sentence starts now |
| "an ordinary word that is also a name", the test for each word of the list | The word is tested as a first name, such as `Rosa Teste`, and not as a nickname | At the start of a sentence, a nickname with such a word stays now, except if it is clearly a name |
| "where a username ends": `can begin with an underscore` | Goes away | R4 refuses `@_zu` |
| "a nickname with signs", all tests | Go away. "A nickname of several words" replaces them | R1 refuses `J.P.` and `ju_fit` |
| "a nickname that begins or ends with digits", all tests, also the two random ones | Go away. They came with commit `70bbf3a` | R1 refuses every digit |
| "a mistake in the list of people", the rows for an empty name (2), a name without a letter, a nickname `@7` (2) and the nicknames `Aluno`, `Aluna`, `Aluno7`, `treinador`, `BOT` and `@Treinador` | Go away. "What may be registered" replaces them. The rows for the numbers of the students stay | The error is a `RefusedError` now, and `@Treinador` is allowed |
| "a mistake in the list of people": `is not the nickname Treinador for the trainer` | Goes away | R2 refuses it for the trainer too |
| "the username of the bot": `is allowed if it has only the letters a to z, digits and underscores` | The random usernames begin with a letter. The new name is `is allowed if it begins with a letter and has only the letters a to z, digits and underscores` | It has the form of R4 now |
| "a text that is made to be slow": less than 1 second | The limit is 2 seconds, also in the name of the test | Inside the mutation tool, the slowest text takes 0.5 to 0.9 seconds, also when nothing else runs. The second build was near the limit too, with 0.6. QA could then fail by chance |
| "a value next to a neighbour": `has all 24 kinds, 24 signs and 9 neighbours of the design` | It expects 25 kinds, also in its title | "A card with 14 digits" is a new kind |

#### New in `tests/cleaning-people.test.ts`

If a line names no other people, the list has the trainer Léo Martins and the student with this nickname.

*   **What may be registered (S32, S46, S47, S49).**
    *   Each text of the table under "Examples" is one test, for a name, a nickname or a username. A username stands in the list `nicknames`. An allowed one gives no error. For a refused one, the test compares `student`, `what`, `place` and `reason`, and the whole text of the error, as under R5.
    *   These are refused too. As a nickname: U+200B alone (`empty`); ` Aninha` with a space before it, `Dona   Zu` with three spaces, `D' Angelo` and `Aluno7` (`sign`); `Vera e Rui` (`one letter`); `Aluna` (`word`). As a username: `@` and `@João` (`username`). As a name: `12`, `@ana_souza` and `Ana Souza ` with a space at the end (`sign`), `Ana P Souza`, `e Ana` and `Ana e` (`one letter`). `Domingo Sexta` is allowed as a name.
    *   The trainer: an empty name, the names `Léo Bot` and `Zé Treinador`, the nicknames `Hoje` and `Treinador`, and the username `@7` are refused, with `student: null`.
    *   Every word of the list "Not in a nickname" is refused alone, as the last word of a nickname, and in capital letters as the first one.
    *   The order: the trainer comes before the students, a student before the next one in the list, a name before the nicknames, and a nickname before the next one.
    *   The error is an `Error` with the name `RefusedError`. The test imports the class from `clean.ts`. What `inspect` prints for the error, with `showHidden`, has no registered name and nothing of the refused text. The test uses a text that cannot stand there by chance, such as `Segredo 2`, and not `R`.
    *   After the nickname at `student` and `place` is taken out, the list is accepted, and the other nicknames of this student are still found.
    *   If two students have the nickname `Bia` and the username `@zu_fit`, `a Bia 2 e @zu_fit` gives `a [removido] 2 e [removido]`, and both students are possible in both places.
*   **Random texts (S46, S47).** The names are made of one to three words with two to six of the letters `w x y z ý ź`, because no list has a word with only these. Some words have an apostrophe after the first letter. One or two spaces or dashes stand between two words.
    *   An accepted text is found in `oi … vem`, once as a nickname and once as a name: as it is, in capital letters, and without its apostrophes.
    *   With a digit, one of `. , _ / ( ) + & #` or an emoji anywhere in it, it is refused, with the reason `sign`.
    *   As a nickname, with a word of one letter before it, after it or between two words, it is refused, with the reason `one letter`.
    *   Every username of the form in R4 with up to 32 characters is accepted and found, except the one of the bot.
*   **A nickname of several words.** With the nicknames `Dona Zu`, `Bom Dia`, `Dona Dias` and `Zu da Praia`: `a Dona  Zu vem`, `a Dona-Zu vem`, `a dona zu vem`, `o Bom Dia vem`, `a Dona Dias vem` and `a zu da praia vem` give the code name. `a dona.zu vem`, `a dona_zu vem`, `a dona   zu vem` with three spaces, `bom dia, hoje não vou`, `Bom dia, hoje não vou` and `a Dona dias 22 e 24 não vem` stay.
*   **The first letter counts as a capital.** With the student `marco pires` and the nickname `vi`, `não vi a mensagem, eu marco` stays, and `a Vi não vem, o Marco vem` gives the code name twice.
*   **Registered in capital letters.** With the student `MARCO PIRES` and the nickname `DÊ`, `o Marco não vem, a Dê vem, o MARCO vem` gives the code name three times. With `DORES PRADO`, `a Dores não vem` gives it too, and not `[SAUDE]`.
*   **Words in small letters.** Student 7 has the nickname `Bia`, and student 9, in the same chat, has the nickname in the first column:

| Nickname of student 9 | Message | For Claude |
| :- | :- | :- |
| `Bia Dois` | `a Bia dois dias por semana` | `a Aluno7 dois dias por semana` |
| `Bia Dois` | `a Bia Dois não vem` | `a Aluno9 não vem` |
| `Seu Zé` | `qual seu horário?` | the same |
| `Seu Zé` | `o seu Zé não vem` | `o Aluno9 não vem` |
| `Ti` | `pago pra ti amanhã` | the same |

*   **The same for a surname.** With the name `Ana Faria`, `a Ana faria hoje às 18h` gives `a Aluno7 faria hoje às 18h`. After an `@` too: in the chat `Ana`, `@Ana dias 22 e 24 não vem` gives `Aluno7 dias 22 e 24 não vem`, and `@Ana Dias não vem` gives `Aluno7 não vem`.
*   **The start of a sentence.** `bom dia :) Vi a aula`, `(oi) Vi não vai`, `- Vi a aula`, and ` -  Vi a aula` in a second line give `[removido]` in place of `Vi`, with Marco as the possible person.
*   **A short form next to a number.** With the nickname `RS`, `paguei RS 500`, `paguei Rs 500` and `o RS não vem` give `[removido]` with this student as the possible one, and `paguei rs 500` stays. For every word of the list "Short forms next to numbers", in capital letters in place of `RS`, `oi RS 500` stays if the student is in another group.
*   **A body part.** With the nicknames `Cabeça` and `Pê` for student 9, `tô com dor de cabeça, não vou` gives `tô com [SAUDE], não vou`, `machuquei o pé, não vou hoje` gives `[SAUDE], não vou hoje`, and `treino em pé hoje` stays. `o Cabeça tá com dor, não vem` gives `o Aluno9, não vem`, and `a Pê não vem` gives the code name. `Cabeça doendo, não vou` gives `[removido], não vou` with this student as the possible one.
*   **A nickname from another group (S52).** Student 8 is called Carlos Lima, has the nicknames `Carlinhos`, `Foguete`, `Falto` and `Dona Zu`, and is in another group:
    *   These stay: `hoje falto`, `Falto hoje`, `oi! Falto hoje`, `o foguete cancelou`, `Foguete cancelou`, and `Foguete cancelou` in a second line.
    *   These give `[removido]` without possible people: `o Foguete cancelou`, `hoje, Foguete cancelou`, `o FOGUETE cancelou`, `o carlinhos cancelou`, `Carlinhos cancelou`, `a dona zu cancelou`, `Dona zu cancelou`, `o carlos cancelou`, `Carlos cancelou`, `o carlos lima cancelou` and `oi @foguete`.
    *   For the following pairs, student 8 has another name and only this nickname. **Clearly a name:** Carlos Lima and `Carlão`, Daniel Lima and `Dan`, José Carlos Lima and `Carlinhos`, Fernanda Lima and `Nanda`, Antônio Lima and `Toninho`, Conceição Lima and `Ceiça`, Eva Lima and `Evinha`, Ivo Lima and `Ivinho`. In small letters and at the start of a sentence, they give `[removido]`.
    *   **Not clearly a name, or an ordinary word too:** Carlos Lima and `Caco`, Rita Lima and `Ri`, Eva Lima and `Xeva`, Ivone Lima and `Ivinha`, Nair Lima and `Xainha`, Marina Lima and `Mar`, Valéria Lima and `Vale`. In small letters, they stay.
    *   Every word of the list "Usual nicknames" gives `[removido]` in small letters and at the start of a sentence, with the name `Wyk Wyk`.
    *   If Ana Lima has the nickname `Ana Loira`, `a ana loira cancelou hoje` in the group of Ana Souza Dias gives `a [removido] cancelou hoje`, without possible people.
    *   In the group of Carlos Lima, `hoje falto`, `o carlinhos cancelou`, `Carlinhos cancelou` and `a dona zu cancelou` give the code name.
*   **A very common word as a name from another group.** In the chat `Ana`, `Vi a mensagem, hoje não vou` and `Marco sexta às 19h` stay, and `o Marco não vai` gives `[removido]`.
*   **Naum.** With a student Naum Teste, `naum vou hoje` stays, `o Naum não vem` gives the code name, and `Naum vou hoje` gives `[removido] vou hoje` with this student as the possible one.
*   **An apostrophe (S48).**
    *   With the students D'Angelo Souza (20) and Angelo Lima (21) in the chat: `o D'Angelo não vem`, `o D’Angelo Souza não vem` and `o Dangelo não vem` give `o Aluno20 não vem`. `o DANGELO SOUZA vem` gives `o Aluno20 vem`, and `o Angelo não vem` gives `o Aluno21 não vem`.
    *   With the same students, `a aula d'Angelo` gives `a aula Aluno20`, and `a aula d'Angelo Lima` gives `a aula Aluno21`. The `d'` goes too, because two marks that overlap become one. `nota D no treino` stays.
    *   With the students Ana Souza Dias (7) and Dana Reis (24), `a aula d'Ana hoje` gives `a aula d'Aluno7 hoje`, and the same with `’`. This is so in a chat with both, and in a chat with only Ana.
    *   With the student Dangelo Reis, `o D'Angelo não vem` stays.
    *   With each of the signs `‘`, `´` and the backtick, `D'Angelo` can be registered and is found in a message. `oi d'Treinador` gives `oi d'treinador`, with the same sign.
    *   In the chat `Ana`:

| Message | For Claude |
| :- | :- |
| `a mochila d'Ana` | `a mochila d'Aluno7` |
| `Ana's treino` | `Aluno7's treino` |
| `oi d'Treinador, hoje não vou` | `oi d'treinador, hoje não vou` |
| `oi Treinador’s` | `oi treinador’s` |
| `oi x'Aluno9 vem` | `oi x'[removido] vem` |

*   **The username of the bot.** `7_bot` and `_bot` give the error `the username of the bot is not allowed` too.
*   **S31.** If the list of students of the chat is `undefined`, `null` or a number, the reason is `the cleaning stopped with an error`.

#### New in `tests/cleaning-formats.test.ts`

*   **Random numbers.** The forms get "a card with 14 digits". It begins with 3, has gaps after the digits 4 and 10, and always a sign in both. The tab is a new sign for every form that has the usual signs, and for the number of another country, which has its own signs. The phone without area code keeps the dash as its only sign, because it needs a dash.
*   **S26.** `11 98765 4321` with U+2800 in place of each space is hidden.
*   **The neighbours.** "A card with 14 digits" is a new kind, see "Tests of the second build that stay". So the test that counts them expects 25 kinds.
*   **S33.** Three texts are new: `a'`, `D'`, and `1` with a tab.
*   **The result tables.** The first one below has nine new rows, and the second one has one.

#### Tests of the second build that stay

All other tests stay as they are, and pass before and after this card. Only the table of neighbours for S35 in `tests/cleaning-formats.test.ts` gets one more kind, "A card with 14 digits", with the spellings `3056 930902 5904` and `3056-930902-5904`.

#### Result tables

The tests read the next three tables from this document, and clean each text in the chat `Ana`, with the function `resultsAfter` in `tests/spec-0026.ts`.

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
| `cartão 3056 930902 5904` | `cartão [removido]` |
| `cartão 3056-930902-5904` | `cartão [removido]` |
| `cartão 3056 9309025904` | `cartão 3056 [removido]` |
| `paguei 1640 1133334444` | `paguei 1640 [removido]` |
| `pix 1133334444 1640` | `pix [removido] 1640` |
| `liga 11\t98765\t4321` | `liga [removido]` |
| `supino 100\t120\t150\t20` | `supino [removido]` |
| `dias 22\t24\t26` | stays |
| `liga 11 98765-4321,22/12 98765-4321` | `liga [removido],22/[removido]` |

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
| `maria_silva.blogspot.com/x oi` | `maria_[removido] oi` |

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
*   **S33.** Each of these texts is repeated and then cut to exactly 10,000 characters. The result has `cleaned: true`, and takes less than 2 seconds: `a@`, `a.b@`, `a.com/`, `1 2,`, `11 `, `4111 `, `1-`, `.nao`, `12.ABC.`, U+034F, `a.com/x,`, `a.br/,`, `www.a/(`, `22/12,`, `a'`, `D'`, and `1` with a tab. The 14 other texts that this test already has stay too, with the same limit.

--------------------------------------------------------------------------------

### Additional Resources

*   [Design 0001](0001-read-one-chat.md) and [design 0030](0030-harden-the-reader.md), the reader
*   [The brief](../brief.md), version 7
*   The kinds of Pix keys: https://www.bcb.gov.br/content/estabilidadefinanceira/pix/API-DICT.html
*   The form of a "copia e cola" code: https://www.bcb.gov.br/content/estabilidadefinanceira/spb_docs/ManualBRCode.pdf

--------------------------------------------------------------------------------

*Drafted with EGM*
