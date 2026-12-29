# Hide private data before a message goes to Claude

*   **Author:** ealmachado-eng
*   **Status:** Waiting for the owner's approval
*   **Date:** 2026-12-28
*   **Card:** [#26](https://github.com/erkos-hq/trainer-bot/issues/26)

--------------------------------------------------------------------------------

## Overview

The trainer bot will read the Telegram chat between a personal trainer and the students, and work out what happened: a class was given, missed, cancelled or moved, or somebody paid. A Claude model does the reading. Claude runs on Anthropic's computers, so everything it reads leaves the owner's Mac.

This card builds the **cleaning**: code on the Mac that takes one message and replaces its private parts. A student's name becomes `Aluno7`, a health detail becomes `[SAUDE]`, and a CPF or a phone number becomes `[removido]`. Claude gets only the cleaned text. The text that the bot saves is made from the cleaned text, so apart from the names it has nothing that was hidden from Claude.

The card also changes the **instructions**, the text that tells Claude how to read a chat. They explain the new names, and their examples use them.

Nothing calls the cleaning yet. Two later cards will:

*   [Card #25](https://github.com/erkos-hq/trainer-bot/issues/25) measures how well Claude reads 40 invented chats. They have to go through the cleaning first. Otherwise it measures something that the bot never sends.
*   [Card #7](https://github.com/erkos-hq/trainer-bot/issues/7) connects the bot to the groups in Telegram. It cleans every message when it arrives.

[Design 0001](0001-read-one-chat.md) and [design 0030](0030-harden-the-reader.md) describe the **reader**, the code that asks Claude and checks the answer. Its code stays the same, apart from the instructions.

### Words used in this document

| Word | Meaning |
| :- | :- |
| Card | One piece of work in the [list of the project](https://github.com/erkos-hq/trainer-bot/issues), with a number |
| Original | A message as a person wrote it in Telegram. The bot does not keep it |
| Version for Claude | The cleaned text of a message. It has code names and placeholders in place of the private parts |
| Entry | What the bot writes down about a class or a payment |
| Saved version | The text that the bot keeps as the proof of an entry. It is made from the version for Claude: names are back, and every placeholder is `[removido]` |
| Code name | `Aluno` with the number of a student, for example `Aluno7`, or `Treinador` for the trainer. It stands for a person, and Claude uses it in its answer |
| Placeholder | `[SAUDE]`, `[NUMERO]` or `[removido]`. It stands for hidden text, and Claude never writes it into its answer. The bot also writes `[foto]` for Claude where a photo was. That hides nothing |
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

In the examples, Léo is the trainer. Ana Souza Dias has the number 7 and the nickname `Aninha`, and trains alone. Bruno Lima (8) and Carla Reis (9) are a pair in another group. All data is invented.

## The Problem

**Without this card, the bot would send every message to Claude as it was written.** The messages have names, illnesses, CPF and phone numbers of real people. Claude needs almost none of this to see that a class was given, missed or cancelled.

Names reach Claude in five places, and only the first two are part of a message:

| Place in the request | Example |
| :- | :- |
| The text of a message | `a Ana não vai hoje` |
| The author of a message | `Ana` |
| The name of the trainer | `Léo` |
| The list of students | `Bruno`, `Carla` |
| The weekly plan | `Ana`, Tuesday, 18:00 |

The last three are easy to forget. If only the messages were cleaned, every request would still have the real names.

**The saved texts have the same problem.** The brief says that no CPF and no health information is saved, even if somebody writes it in the chat.

**A mistake can cost somebody money.** A planned class counts as given and is charged if nobody says anything else. So if a cancellation is lost, the student pays for a class that did not happen. If it is recorded for the wrong person, somebody else does not pay for a class that did. This is why the cleaning never chooses between two people of a chat who have the same name.

**Hiding too much also does harm.** If a date, a time or an amount disappears, the bot cannot see which class was cancelled or how much was paid. It then has to ask a person, or it records something wrong, and somebody pays the wrong amount. So this card has two aims that work against each other: hide what is private, and keep what the bot needs.

## Goals

*   **G1. Names are replaced.** Every registered name in a message becomes the code name of this person. It becomes `[removido]` if it is not clear who is meant, or if the person is not in this chat. The bot then learns where it stood and who it can be. The author, the trainer, the students and the weekly plan get code names too. The names that still get through are listed in this document.
*   **G2. Fixed formats are hidden as a whole.** This covers a CPF, a CNPJ, a phone number, an email, a Pix key, a "copia e cola" code, a card number, a link, a Telegram username that does not belong to a person of the chat, any number with 10 digits or more in one piece, and ten or more single digits in a row. Any other number with 8 digits or more becomes `[NUMERO]`, if it is not a date, a time or an amount. The few forms that still get through are listed too.
*   **G3. Dates, times and amounts stay,** apart from a few known mistakes that this document lists.
*   **G4. Health details are hidden.** The words of a fixed list become `[SAUDE]`, together with a body part that belongs to them. The rest of the sentence stays, so `não vou, estou com dengue` is still a cancellation.
*   **G5. A typed code name or placeholder has no effect.** It becomes `[removido]`, so nobody can use one to write in the name of somebody else. The ordinary word `Treinador` is an exception: it stays, in small letters.
*   **G6. The saved version is made from the version for Claude alone.** `toSave` puts back only the names that stand behind code names. So the saved version has no word of the lists "Health words" and "Phrases" and no `[SAUDE]`. The only exception is a person whose name is such a word, for example Dores ("pains").
*   **G7. A code name in Claude's answer leads to exactly one person.** An answer about `Aluno1` is never about student 12.
*   **G8. A failure contains nothing of the text.** If a message cannot be cleaned, the result says only that, and why.
*   **G9. Claude's instructions fit the cleaned chats.** They explain the code names, use them in every example, and say what to do if a name is hidden or only `ele` or `ela` ("he" or "she") is left. They also ask Claude for every private part that the cleaning missed, so that the bot does not save it.

**How it is measured:** the card asks for at least 50 invented messages that the owner has checked. [The feature file](../../features/0026-hide-private-data.feature) has 125, and each has to give exactly the texts that are listed for it. Among them are ordinary messages in which nothing may change, and examples of what still gets through. G7, G8 and G9 have scenarios and unit tests of their own.

### What changed since the card was written

The owner made these decisions on 28 December 2026, while this design was made. The card gets the same changes.

| Number of the criterion on the [card](https://github.com/erkos-hq/trainer-bot/issues/26) | The card first said | Now |
| :- | :- | :- |
| 1 | Capital letters and accents make no difference | The same, with two exceptions. A very common word such as `Dê` or `Vi` is a name only if it is written exactly like the registered name. If it is written like that at the start of a sentence, it becomes `[removido]`, because the first word of a sentence often has a capital letter in any case. The name of a student from another group that is also an ordinary word, such as `Vitória`, is hidden only with a capital letter |
| 1 | A name becomes the student's number | If two people of the chat have this name, it becomes `[removido]`, because a guess could charge the wrong person |
| 2 | The saved text has the registered name | It has the first name, or the full name if another person has the same first name |
| 6 | CNPJ, phone, email, Pix and card numbers are hidden | Links and Telegram usernames too. A registered username becomes the student's number |
| 9 | A typed placeholder becomes `[removido]` | The same, but the ordinary word `Treinador` stays, in small letters |
| 10 | Every kind of message is cleaned before it goes to Claude | This card shows that the cleaning follows its rules, with the messages in the feature file and with random texts. Card #7 shows that every message goes through it. The bot's own messages are an exception: the bot writes them with code names from the start, so they are not searched for names |
| 11 | If the cleaning fails, nothing is saved, sent or logged. The bot keeps the sender and the time | This card shows that a failure contains nothing of the text. Card #7 shows that nothing is saved or sent, and also keeps the chat and the number of the message, so that the trainer can find it in Telegram |
| "Decided": no place has both a name and the sign of a health problem | No exact rule | The rule in G6, which a test can check. It does not cover a name that the bot does not know, as in `minha filha Paula tá com febre`. There, Claude is asked to name `Paula` in `hide`, and card #9 removes it |

Card #9 changes too. Until now, `hide` had only a CPF and health details. Now Claude is asked for every private part that is left, for example names and phone numbers.

## Non-Goals

*   Telegram, the queue, storage, and the calls of the cleaning (card #7).
*   Removing what Claude finds in `hide` (card #9), and the questions of the bot ([card #11](https://github.com/erkos-hq/trainer-bot/issues/11)).
*   Measuring how well Claude reads cleaned chats (card #25).
*   The registration of names and nicknames (card #3), and the text of the notice in the group, which says what still reaches Claude ([card #5](https://github.com/erkos-hq/trainer-bot/issues/5)).
*   Finding documents such as RG and CNH, home addresses, bank accounts and passwords by a rule. They depend on the words around them, and are easier to get wrong. Claude is asked to name them in `hide`.
*   Photos and receipts. The brief plans them for the second release, 0.2.
*   Correcting spelling mistakes, and finding names that nobody registered.
*   Cleaning older messages again when a name or a word is added to a list.
*   Making the data anonymous. A name is only replaced by a number, and whoever has the list of students can connect the two.
*   An outside package, a second program, or a model on the Mac. The card rules them out. A local model can be added later.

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
*   **And**: the bot learns that this `[removido]` is a person who is not in this chat.

### CUJ 4: A health detail (G4, G6)

*   **Given**: Ana cannot come because she is ill.
*   **When**: she writes `não vou, estou com dengue`, or `estou com dor no joelho, não vou`.
*   **Then**: Claude gets `não vou, estou com [SAUDE]`, or `estou com [SAUDE], não vou`.
*   **And**: the saved text has `[removido]` in place of `[SAUDE]`.

### CUJ 5: A CPF, a phone number or a Pix code (G2)

*   **Given**: a message has a number, an email, a link or a code of the kinds in G2.
*   **When**: it is cleaned.
*   **Then**: all of it becomes `[removido]`, also a CPF with wrong check digits, and the rest of the message stays.
*   **And**: a long number of an unknown kind becomes `[NUMERO]`.

### CUJ 6: Dates, times and amounts (G3)

*   **Given**: an ordinary message, for example `paguei 900,50 de dezembro`, `dias 22/12 26/12 29/12`, `dias 22 24 26 28 não vou` or `amanhã às 18h30`.
*   **When**: it is cleaned.
*   **Then**: Claude gets the same text.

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

*   **Given**: a message comes from a chat with a student who is not registered, or the cleaning stops with an error. It also stops if there is no text at all, or if the text has more than 10,000 characters.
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

This card builds the parts in brackets. With the text for Claude, `clean` also gives `hiddenPeople`, which says where a person was hidden. Two parts are not in the picture: `createCleaning`, which makes `clean`, `toSave` and `whoIs` from the list of people, and the new instructions, which the reader sends.

The reader exists. Card #7 brings the queue, which stands between `clean` and `toReaderChat`, and the storage. Card #9 brings "remove hide".

The order is fixed: clean, queue, read, remove `hide`, make the saved version. `hide` quotes the version for Claude word for word, so it has to be removed before the names are back. Otherwise it may not be found, and a health detail stays next to a name.

A message is cleaned **once**. A second cleaning would take the bot's own `Aluno7` for a typed one and hide it. So TypeScript refuses it: a text that was already cleaned does not fit into `clean`.

### The parts

The cleaning is a new folder, `src/cleaning/`, with one entrance, `clean.ts`. `createCleaning` gets the trainer, **all** registered students and the username of the bot, checks them, and gives back three functions. One cleaning is enough for all chats, because `clean` also gets the numbers of the students of the chat:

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
export function alreadyCleaned(text: string): ForClaude;
```

*   **A username is a nickname that starts with `@`,** for example `@ana_souza`.
*   **`toReaderChat`** makes the chat for the reader. It takes numbers and not names, and writes the code names into every field: author, trainer, students and plan. So a caller that uses it cannot send a real name in one of these fields, and TypeScript refuses a text that was not cleaned. For a photo it writes `[foto]` before the text, as design 0001 says. The mark is not part of the stored text, so the places in `hiddenPeople` stay right. `Chat`, `Message` and `PlannedClass` are the types of the reader in `src/reader/chat.ts`.
*   **`hiddenPeople`** has one entry for each `[removido]` that stands for a person, in the order of the text. For `a Ana faltou` in the private chat it is `[{ at: 2, possible: ['Aluno7', 'Aluno12'] }]`. One possible person means: it is this person, or only an ordinary word. An entry without possible people means: nobody of this chat, or only an ordinary word. An unknown username and a code name that somebody typed have such an entry too. Everything else that was hidden has no entry, for example an email, an illness or a placeholder that somebody typed. The bot does not have the original afterwards, so it cannot find this out later. Cards #7 and #11 use it.
*   **`ForClaude` and `ForSaving` are normal texts** when the program runs. They exist so that TypeScript refuses a program that saves the version for Claude, that makes a saved version from an original, or that cleans a text twice. `forClaude` and `forSaving` are declared with `declare const ... : unique symbol` and are not exported.
*   **`alreadyCleaned`** is the intended way around these types. A text loses its type when it is stored or changed, for example when card #9 removes the parts in `hide`. The function gives the type back, and does nothing else. It is also for the bot's own messages, which the bot writes with code names. It is never for a message that arrives. TypeScript also accepts `as ForClaude`. So whoever reviews a later card searches for both.
*   **If somebody is registered or gets a nickname,** the bot calls `createCleaning` again and uses the new cleaning for all chats.

The code of the reader does not change. It still accepts any text, so a caller that does not use `toReaderChat` can still send a real name. Card #7 has to show that every message goes through the cleaning.

### All kinds of text in one table

This table is the short form of all rules. The sections after it have the details.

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
| CPF, CNPJ, phone, card number, email, link, Pix key, "copia e cola" code, 10 digits or more in one piece, ten or more single digits in a row | `[removido]` | `[removido]` |
| The username of the bot, such as `@treino_bot` | `bot` | `bot` |
| Any other username | `[removido]`, with an entry in `hiddenPeople` | `[removido]` |
| Any other number with 8 digits or more | `[NUMERO]` | `[removido]` |
| A date, a time, an amount | stays | stays |
| A health detail | `[SAUDE]` | `[removido]` |
| Everything else | stays, apart from step 1 below | the same |

### How the rules work together

1.  The text is made uniform, in this order:
    1.  Styled and full-width letters and digits, such as `𝐀` and `７`, become normal ones. These are the letters and digits from U+FF10 on, and only they get the form NFKC. For the whole text, it would change `2ª feira` and `1º`.
    2.  Every other kind of line break becomes a normal one: a carriage return with or without a line feed, U+000B, U+000C, U+0085, and the Unicode groups `Zl` and `Zp`. If they were only removed, two words would become one.
    3.  Invisible characters disappear. These are the groups `Cc` and `Cf`, except line breaks and tabs. The joiner U+200D stays only in emoji: before it stands a character with the Unicode property `Extended_Pictographic`, a skin tone (`Emoji_Modifier`) or U+FE0F, and after it one with `Extended_Pictographic`.
    4.  Special spaces (`Zs`) become normal ones, and every kind of dash (`Pd` and U+2212) becomes `-`.
    5.  Accents get one form (Unicode NFC). This is the last step, because the others can leave a letter and its accent as two characters.
2.  Every rule looks at this text, and only **marks** what it wants to replace. No rule sees the result of another one.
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

Words are whole rows of letters, with accents. So `Ana` is not found in `banana`, and `dor` not in `treinador`. JavaScript's `\b` cannot be used for this, because it does not know letters with accents.

### Names

**What counts as a name of a person:**

*   the first name, alone or followed by other parts of the registered name: `Ana`, `Ana Dias`, `Ana Souza Dias`. A surname alone does not count. The other parts can stand in any order. A part that is in the list "Very common words", such as `da`, `dos` or `e`, counts in small letters only if another part of the name follows: all of `Bia da Silva` is replaced, but in `a Bia da academia` only `Bia`;
*   a nickname, as a whole. The words of a name or a nickname must be joined: only one or two spaces or dashes, or one apostrophe, stand between them. So in `só a Ana. Dias 22 e 24 viajo`, only `Ana` is a name, and all of `Ana D'Ávila` is one;
*   after an `@`: the bot itself, which becomes `bot`; a registered username, for people of this chat and of other groups, and every name. The longest name after the `@` counts, so `@Ana Lima` is Ana Lima. The exceptions below do not apply there, so `oi @vi` is about Vi. Everything else is somebody who is not known.

**How it is compared.** Capital letters and accents make no difference. One exception: `ç` in a message is not `c`, so `março` is not the name `Marco`. The other way round it fits: `conceicao` is `Conceição`.

**Who is meant,** in this order:

1.  The longest name wins. In the group of Ana Souza Dias, `a Ana Lima pediu` is about Ana Lima from another group.
2.  If it fits people of this chat, only they count. One person gives the code name, several give `[removido]`.
3.  If it fits only people from other groups, it becomes `[removido]`.

**Three exceptions,** because some names are also words:

| Which names | Rule | Example |
| :- | :- | :- |
| First names and nicknames in the list "Very common words", such as `Dê`, `Vi` or `Marco` | They count only if they are written exactly like the registered name. If they are, and they stand at the start of a sentence, they become `[removido]` | `paguei 900,50 de dezembro` stays, `a Dê não vai` is about Dê, `Dê não vai` gives `[removido] não vai`, and `vi a aula` stays |
| First names and nicknames of students **from other groups** in the list "Ordinary words", such as `Vitória` | They count only with a capital letter | `foi uma vitória esse treino` stays, `a Vitória vem comigo` is hidden |
| A surname that is a very common word, such as `Dias` | It counts only with a capital letter, or if another part of the name follows | `a Ana dias 22 e 24 não vem` becomes `a Aluno7 dias 22 e 24 não vem` |

**The start of a sentence** is the start of the message or of a line. It is also every place where the last character before the word, without the spaces, is not a letter, a digit or one of `, ; - / & )`. So after a full stop, a colon, a quotation mark or an emoji, a sentence starts. The first two exceptions are only for one word. If another part of the name follows, it is always the name, in any spelling: `Marco Pires não vai` and `o marco pires não vai` are about Marco, and `vitória rocha` from another group is hidden. A question of the bot that is not needed costs less than a class that is charged to the wrong person.

All other names are always replaced. A student of this chat who is called Rosa is found in `garrafa rosa` too.

### Typed code names and placeholders

`Aluno2`, `ALUNO2`, `aluna2`, `aluno-2`, `aluno_2`, `[SAUDE]`, `[saúde]`, `[NUMERO]`, `[removido]` and `[foto]` become `[removido]`. With a space, `aluno` is an ordinary word and the number is a number: `tenho outro aluno 18h`, `cobro de cada aluno 100 reais` and `aluno 2 cancelou` stay. That gives nobody a new way to speak for somebody else. The code name has no space, the author comes from Telegram and not from the text, and the instructions say that a code name is one word.

The bot's own `[foto]` comes from `toReaderChat`, after the cleaning.

### Fixed formats

All of these become `[removido]`:

| Kind | What is found |
| :- | :- |
| "Copia e cola" code | From `000201` to the last `6304` with four hexadecimal characters in the same paragraph. Without this end the code is damaged. Then it goes to the end of its line, if `br.gov.bcb.pix` is in it. If not, `000201` is an ordinary number: `recibo 000201, hoje não vou` stays. The first `6304` would be wrong: a phone number inside the code can contain it |
| Link | It starts with `http://`, `https://` or `www.`, or it is an address that ends with `.br`, or an address with a slash and an ending such as `.com`, for example `instagram.com/exemplo`. Signs around it stay, such as a full stop, quotation marks or the stars in `*www.exemplo.com*` |
| Email | Letters, digits, points, dashes and `_ % +`, then an `@`, and after it an address: letters, digits, points and dashes, with only letters after the last point. So `3x5@102.5kg` stays |
| Username | `@` and a letter, and then letters, digits, `_` and points. A point at the end does not belong to it. It is only a username if no letter or digit is before the `@`. `3x5@100kg` stays |
| Random Pix key | Five groups of hexadecimal characters, 8-4-4-4-12 |
| CPF | 11 digits in groups of 3-3-3-2 |
| CNPJ | 14 digits in groups of 2-3-3-4-2. With letters: with its usual points and slash, or in one piece if the check digits are right |
| Card number | Groups of 4-4-4-4 or 4-6-5. |
| Phone number | With area code, with or without `55`, brackets, spaces, points and dashes. Without area code: 9 digits that start with 9, or 4 and 4 digits with a dash, if the first digit is from 2 to 9. With a `+` and 8 to 15 digits, the number of any country |
| In one piece | 10 digits or more |
| One by one | 10 or more single digits, always with the same sign between them, as in a CPF that somebody dictates: `1 2 3 4 5 6 7 8 9 0 0` or `1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 0`. The sign is a space, a point, a comma, a dash or a slash, and a space can follow it. A row of dates such as `1/2 3/2 5/2` has two kinds of gaps and stays |

Between the groups there can be 1 to 3 characters: spaces, points, dashes, slashes or brackets. The table in part 5 of the implementation plan has the exact forms. A form does not begin or end in the middle of a longer number or a time, so `18:45 98765-4321` keeps its time. A date with a year is never a part of such a number: `paguei 12/2026 1640` and `dia 22/9/2026 1830` stay. If every group is a day and a month, it is a row of days and stays too: `2212-2912`, `0209 0509 0809`. A day and a month alone do not have this protection, because `11/9 8765 4321` can be a phone number.

Check digits are not checked, apart from the CNPJ with letters in one piece: without that check, `#DESAFIOVERAO26` would be a CNPJ.

A Pix key is a CPF, a CNPJ, a phone number, an email or a random key, so it needs no rule of its own.

### Other long numbers

Points, dashes and slashes join digits. A joined number begins and ends with a digit, so a full stop after it does not belong to it. Spaces and commas do not join, so `dias 22 24 26 28` and `1,8,15,22,29` are rows of small numbers. A joined number with 8 digits or more becomes `[NUMERO]`, except in these cases:

*   the dashes split it into parts, and every part is one of these:
    *   a number with one or two digits, or several of them with points or slashes: `22`, `22/12`, `22.24.26.28`;
    *   a year from 2020 to 2039, or a month with such a year: `2026`, `12/2026`;
    *   a date with points or slashes, in the order day, month, year or year, month, day: `22/12/2026`, `2026.12.22`;
    *   an amount with a point: one or two digits, a point and three digits, such as `1.640` or `10.000`.

    So `6/1-8/1-13/1`, `22-12-2026`, `2026-12-22`, `22.12.2026`, `22/12/2026-29/12/2026` and `1.640-1.480` all stay;
*   it is two years, two times, two days or two round amounts (multiples of 50), with a dash or a slash between them: `2026-2027`, `1830-1930`, `2212-2912`, `1000-1500`. This also applies to the phone numbers with 4 and 4 digits;
*   it is a date and an amount with 3 or 4 digits, in any order, with a dash between them: `22/12-1640`, `1640-22/12`, `22/12/2026-1640`;
*   it is a date in one piece, `22122026` or `20261222`.

### Health details

1.  A word of the list "Health words" or a phrase of the list "Phrases" starts a health detail. A word of the list "Only with a body part" does so only if a body part belongs to it: `travei a coluna`, but not `o app travou`.
2.  Body parts before and after it are hidden with it, also across linking words: `dor no joelho direito`, `meu joelho tá doendo`, `dor nas costas e no ombro`. A comma or a full stop ends it.
3.  A body part without a health word stays: `treino de joelho`.

Accents make no difference, except for `doída` and `doído`, because `tô doida pra treinar` is an ordinary sentence.

### The saved version and the way back

*   **`toSave`** puts names in place of whole code names, and `[removido]` in place of `[SAUDE]` and `[NUMERO]`. It knows nothing else, so it can bring back only these names. The name is the first name. If another person that the cleaning knows has the same first name, it is the full name. A code name that nobody has stays as it is.
*   **`whoIs`** looks up the whole code name in a list. `Aluno1` is never found in `Aluno12`, and `aluno1` gives nobody. The caller gets the student with number and name, and not only a name, because two students can be called Ana.

### If something is wrong

| What | What happens |
| :- | :- |
| A chat with a student who is not registered, or an error inside the cleaning. A text that is missing or longer than 10,000 characters is such an error | `clean` returns `cleaned: false` with one of two fixed reasons: `a student of the chat is not registered` or `the cleaning stopped with an error`. It never throws, and does not pass on the original error, because that could contain the text. An empty text is no failure, and stays empty |
| A mistake in the list of people | `createCleaning` throws an error. This happens when the bot starts or when somebody is registered, and never when a message arrives. The error has the number of the student and not the name, for example `student 7 has no name` |

Mistakes in the list are: a name or nickname without a letter, a number that is not a whole number above zero, a number that is there twice, and a nickname `Aluno`, `Aluna`, `Treinador` or `bot` for a student, in any spelling and also with an `@`.

The longest message in Telegram has 4,096 characters, so the limit of 10,000 is never reached in normal use. It keeps a very long text from blocking the bot.

### The instructions for Claude

`INSTRUCTIONS_VERSION` becomes 2. In every example, Ana becomes `Aluno901`, Bruno `Aluno902`, Carla `Aluno903` and Léo `Treinador`, also inside the messages. Sentences with "she", "her" and "he" for these people are written in another way. The numbers are high, because real students are numbered from 1 and a trainer does not have hundreds of them.

These rules are new or change:

| Part of the instructions | What it has to say |
| :- | :- |
| 1, the task | People have code names. A student is `Aluno` and a number in one word, and the number is part of the name. The trainer is `Treinador`. `a Aluno901` and `o Aluno901` are both normal. `treinador` in small letters is the ordinary word. Some names are also ordinary words, so a code name can stand where no person is meant, as in `garrafa Aluno901` |
| 3, when to answer `not_clear` | If only `ele` or `ela` says which person of a pair is meant, the answer is `not_clear`. If a message names somebody who is not in `students`, it can be a nickname. If a class or a payment depends on who it is, the answer is `not_clear`, and `person` is null |
| 8, what to hide | Everything private that the cleaning missed, and not only a CPF and health details: also names that are not code names, phone numbers, documents, addresses, bank accounts and passwords. Two examples show what still gets through |
| 11, placeholders | A code name is not a placeholder, and belongs in `person` and `ask`. `[removido]` in place of a person is never a reason to choose a student of this chat. In a group, a message that is only about this person changes nothing. In the private chat, it is `not_clear`, as today |
| 11, placeholders | At the start of a sentence, `[removido]` can also be an ordinary word. `[removido] a mensagem, amanhã fico em casa` is about the author |
| 11, placeholders | `[SAUDE]` is never the class. `cancelei o [SAUDE] de hoje` cancels no class, and a payment for `[SAUDE]` is not a payment to the trainer |

Whether Claude follows these rules is not tested here. Card #25 measures it.

### What this changes in design 0001

*   "What the instructions must say": the points 1, 3, 8 and 11, as in the table above. The version of the instructions is 2.
*   G7 there: `hide` had only a CPF and health details. Now Claude is asked for every private part. The form of the answer stays the same.

### Word lists

The owner approved these lists on 28 December 2026. They are the contract: a test reads them from this document and checks that every word works as its list says. They are changed here first, also later: a new card changes the word in this document, the test then fails, and the code follows. `dores` is the only health word that is also on a list for names. It counts there as a very common word, so `dores no joelho` is a health detail, and `a Dores não vai` is about Dores. In `a Dores tá doente e não vai`, the two marks overlap, so Claude gets `a Aluno18 e não vai`. The person and the cancellation are right, and the illness is hidden.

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
| Linking words | they connect health words and body parts | e, no, na, nos, nas, do, da, dos, das, de, em, o, a, os, as, meu, minha, meus, minhas, tá, ta, está, tão, estão, tô, com, muito, muita, bem, super, meio, ainda, ficou |
| Very common words | a name only if written exactly | a, e, o, as, os, ai, aí, bem, boa, bom, cá, ce, cê, com, da, dá, das, de, dê, dei, deu, di, dia, dias, diz, do, dó, dos, ela, ele, em, eu, fé, fez, foi, fui, gente, há, hj, ia, ir, já, la, lá, lê, ler, li, mas, má, me, meu, mi, mim, na, nas, né, no, nó, nos, nós, num, oi, ou, pai, mãe, pra, pro, que, quem, sá, sai, se, sé, sei, sem, ser, si, sim, so, só, sou, ta, tá, tão, te, tê, tem, ter, teu, tô, tu, um, uma, vai, vão, vem, ver, vi, via, vir, viu, vô, vó, vou, janeiro, fevereiro, março, marco, abril, maio, junho, julho, agosto, setembro, outubro, novembro, dezembro, segunda, terça, quarta, quinta, sexta, sábado, domingo, dores |
| Ordinary words | for other groups, a name only with a capital letter | alegria, alemão, amada, amor, anjo, aurora, baiano, baixinho, bárbara, bela, belo, bento, branca, branco, cândida, careca, carioca, celeste, clara, claro, coelho, cristal, divina, esperança, estrela, feliz, filho, fiel, flor, fofa, franco, gata, gato, gaúcho, gigante, glória, gordo, graça, grande, guerreira, íris, jade, jasmim, japa, júnior, justo, leão, linda, lindo, loira, loiro, lua, luz, magrão, margarida, marina, mel, mineiro, morena, moreno, natal, neto, paz, pequena, penha, pérola, pilar, preta, preto, primo, prima, professor, rosa, rubi, safira, salvador, santa, santo, serena, sereno, socorro, sol, valente, violeta, vitória |

### What still gets through, and what is hidden by mistake

These results come from a prototype with these rules. With the approval of this design, the owner accepts both lists. The feature file has some examples of each, so that nobody changes them without noticing. The notice in the group (card #5) has to name the first one.

**Private data that still reaches Claude**

Claude is asked to name all of it in `hide`, and card #9 then removes it before the text is saved. So it is saved only if Claude misses it too. How often that happens is not known. Card #25 measures it.

| What | Example |
| :- | :- |
| A health detail without a word of the list | `acordei mal`, `não tô legal` |
| A spelling mistake | `dengui`, `gripadaaa`, `anaaa` |
| A name that is not registered | `minha filha Paula tá com febre`, where only `febre` is hidden, and `o Pedro também não vai` |
| A nickname that is not registered, or the second part of a double name alone | `a Carlinha não vai`. `Paula` for Ana Paula |
| A surname alone, or an unknown surname after a known name | `o Souza não vem`. `Ana Costa` becomes `Aluno7 Costa` |
| A first name or nickname that is a very common word and is not written exactly | `o marco não vem hoje`, `O MARCO NÃO VEM`, `a dê não vai` |
| A surname that is a very common word, in small letters | `dias` in `a ana souza dias não vem` |
| A name from another group that is an ordinary word, in small letters | `a vitória não vai` |
| A number in words, or in unusual groups | `12 34 56 78 90 0` |
| Some phone numbers | `2000-2100` looks like two amounts, `2130-2245` like two times, `2212-2912` like two days, `11/2026 1234` like a month. `3333 4444` has a space in place of the dash. `0800 123 4567` |
| An internet address without a slash that does not end with `.br` | `example.com` |
| Documents such as RG and CNH with fewer than 8 digits, home addresses, bank accounts, passwords | `minha senha é treino`, `moro na rua das Flores 12` |

**Ordinary text that is hidden by mistake**

| What | Example | It becomes |
| :- | :- | :- |
| Rows of numbers in the form of a CPF or a card | `100 120 150 20` in `supino 100 120 150 20`, `1640 1480 1280 1000` | `[removido]` |
| Weights with slashes, amounts with a dash that are not round | `100/120/140` in `100/120/140 kg`, `1640-1480` | `[NUMERO]` |
| Two amounts with a dash that look like a phone number, or a month and an amount with a dash | `2480-2640`, `12/2026-1640` | `[removido]` |
| A day followed by two amounts with four digits | `9 1640 1480` in `dia 9 1640 1480` | `[removido]` |
| A health word in another meaning | `terapia` in `treino é minha terapia`, `mal o peito` in `treinei mal o peito` | `[SAUDE]` |
| Ten single digits in a row, for example repetitions | `5 5 5 5 5 5 5 5 5 5` | `[removido]` |
| Text after a damaged "copia e cola" code, on the same line | `hoje não vou` in `000201…br.gov.bcb.pix… hoje não vou` | `[removido]` |
| Text between two "copia e cola" codes in the same paragraph | `esse ou` in `000201…6304ABCD esse ou 000201…6304ABCD` | `[removido]` |
| A very common word at the start of a sentence, if a student is called like that, also in another group | `Vi` in `Vi a mensagem`, `Marco` in `Marco sexta às 19h` | `[removido]` |
| An ordinary word that is the name of a student of this chat | `rosa` in `garrafa rosa` | `Aluno15` |
| A place that is called like a student | `Paulo` in `São Paulo`, `Vitória` in `praia da Vitória` | `Aluno8`, or `[removido]` for a student from another group |

If a student is called Vi or Marco, the bot can ask a question that is not needed, for example after `Marco não vem hoje`. For a nickname, the trainer can avoid it by choosing another one. For a first name nobody can, so card #3 should warn about names in the list "Very common words".

**A name that points to the wrong person**

If a name fits a person of this chat, the cleaning takes this person, also if a student from another group has the same first name. So if the trainer writes `a Ana cancelou, então começo no horário` in the group of Ana Souza Dias and means Ana Lima, Claude reads that `Aluno7` cancelled. The other way would be a question after every `a Ana não vai` in both groups. This risk is accepted. The trainer sees every entry and can correct it, and the full name `a Ana Lima` is always clear.

### What was tried

The rules were built as a prototype outside the repository, with the same file names as in the implementation plan. They give the expected texts for all messages of the feature file. That shows that the rules fit together, and not how the cleaning does with new messages. [The review report](reviews/0026.md) has all results.

### What the other parts of the bot have to do

The cleaning keeps its promises only if the code around it follows these rules:

*   **Every message is cleaned once**, also an edited one, the text under a photo, and what the trainer writes in private. Every chat for the reader is made with `toReaderChat` (card #7).
*   **An entry in `hiddenPeople` is a question that is open.** If a new message has an entry with possible people, and this message is not the proof of an event, the bot asks, also if there are other events. Example: Rosa writes `Marco não vem hoje`, and then `paguei dezembro, 500`. Claude gives only the payment. Without the question, the cancellation of Marco would be lost (card #7).
*   **A message that was not cleaned counts as not read.** If nobody says anything about the class, that alone then does not make it count as given (cards #7 and #13).
*   **`hide` is removed before `toSave`.** The text gets its type back from `alreadyCleaned`, which is used for nothing else than texts that were cleaned before and the bot's own texts (card #9).
*   **A new cleaning is created after every registration**, and used for all chats (card #3).

The other notes, for example about backups, buttons and the notice in the group, are comments on the cards [#3](https://github.com/erkos-hq/trainer-bot/issues/3), [#5](https://github.com/erkos-hq/trainer-bot/issues/5), [#7](https://github.com/erkos-hq/trainer-bot/issues/7), [#8](https://github.com/erkos-hq/trainer-bot/issues/8), [#9](https://github.com/erkos-hq/trainer-bot/issues/9), [#11](https://github.com/erkos-hq/trainer-bot/issues/11), [#13](https://github.com/erkos-hq/trainer-bot/issues/13) and [#25](https://github.com/erkos-hq/trainer-bot/issues/25).

## Alternatives Considered

"Rejected by author" means that the owner decided it, on the card or while this design was made. The reason is the technical one that was given with the options. In the tables, it is the column "Against it". [The review report](reviews/0026.md) lists the decisions of the owner. "Not chosen in this design" means that the option was left out while writing.

### How the cleaning is built

#### Alternative A: An outside package, a second program, or a model on the Mac

*   **Pros**: A model on the Mac could find health details without a typical word, such as `acordei mal`, and names that nobody registered.
    An outside package or a second program would save some code for the fixed formats.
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
*   **Reason for Rejection**: Not chosen in this design: `toReaderChat` gives the same protection to every caller that uses it, for the names too, and no old test changes. Only two callers will exist, and card #7 has to show with a test that every message goes through the cleaning.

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
*   **Reason for Rejection**: Not chosen in this design: an order without these mistakes exists, but every new rule can break it without anybody noticing.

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
| Use what Telegram marks as link, email or phone | No patterns of our own | It has nothing for CPF, Pix keys and health, and nobody has checked it with Brazilian phone numbers | Not chosen in this design |
| Every text with a point in the middle is a link | Finds `example.com` | Many people leave out the space after a full stop: `hoje não vou.com chuva não dá` | Not chosen in this design |
| Leave links and usernames | No extra rule | Both often contain a name | Rejected by author |
| Only illnesses and symptoms on the health list | Fewer needless questions | `tenho médico às 17h` also says something about health | Rejected by author |
| Also vague words such as `mal`, `cansada` and `joelho` | Hides `acordei mal` | It also hides ordinary talk about training, such as `treino de joelho` | Rejected by author |
| Hide only the health word, or the whole rest of the sentence | Simpler | `[SAUDE] no joelho` still says what is wrong. Without the rest, `não vou` is lost | Rejected by author |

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
| S26 | Private data gets through because it is written in an unusual way: capital letters, no accents, accents as separate characters, invisible characters inside, special spaces, special dashes, styled letters and digits, other separators | The text is made uniform first, and each format allows several separators | Each of these ways, for a name, a CPF, a phone number and a health word |
| S27 | A student types `Aluno2`, `[SAUDE]` or `[foto]`, so that Claude reads something that the bot never wrote | Typed code names and placeholders become `[removido]` | CUJ 7, and all spellings under "Typed code names and placeholders" |
| S28 | A class is charged to the wrong student, because `Aluno1` is found in `Aluno12` | Code names are only compared as a whole, in both directions | For any two different numbers, `whoIs` and `toSave` never mix up the students |
| S29 | A class is charged to the wrong student, because two people have the same name, or because a name is also an ordinary word, and the bot guesses | The name becomes `[removido]`, and `hiddenPeople` has the possible people. This is complete only with the question of card #7. The same first name in another group is an accepted risk, see "What still gets through" | CUJ 2 and CUJ 11 |
| S30 | Somebody who reads the saved texts or a backup sees who is ill | The saved version is made from the version for Claude, which has no word of the lists "Health words" and "Phrases" | Random texts of names, health words and other words in the chat `Ana`: the saved version has no health word, and no placeholder other than `[removido]` |
| S31 | A message stands in a log or an error, because the cleaning failed | The result has one of two fixed reasons. The original error is dropped | An error that contains the message is forced inside the cleaning. Neither the result nor what `inspect` from `node:util` prints for it has the message |
| S32 | A name stands in a log, because the list of people has a mistake | These errors have the number of the student and not the name | Every mistake: the whole error text, and no registered name in it |
| S33 | Somebody sends a text that is made to be slow, and the bot stops responding | At most 10,000 characters. No pattern can match the same text in many ways | Each slow text under S33 in the Verification Plan, with 10,000 characters, takes less than 1 second |
| S34 | A date, a time or an amount is hidden, and a class or a payment is recorded wrong | The exceptions under "Other long numbers", and the rules for each format | The ordinary messages in the feature file, and random dates, times and amounts |
| S35 | A CPF, a card number or a phone number gets through in one of the listed forms | The forms under "Fixed formats" | The messages in the feature file, and random numbers in each form |
| S36 | Claude takes a real student for the one in an example of the instructions | The examples use the numbers 901 to 903 | The instructions have none of the four old names, and no code name except these three and `Treinador` |
| S37 | Claude takes `[removido]` in place of a person for the student of this group, and cancels the wrong class | A rule and an example in the instructions | Only that the rule is there. Card #25 measures if Claude follows it |
| S38 | The cleaning misses a name, a phone number or a document, and the bot saves it | The instructions ask Claude for every private part in `hide`, and card #9 removes it | Only that the rule is there. Card #25 measures how much Claude finds |
| S39 | A student is registered, but the bot still cleans with the old list, and the new name goes to Claude | A chat with a student who is not in the list is not cleaned | CUJ 9. That the bot makes a new cleaning after a registration is a test of card #3 |
| S40 | `alreadyCleaned` is used for a message that was never cleaned | Its name and its comment say what it is for | No test is possible. The security review of every later card looks at each `alreadyCleaned` and each `as ForClaude` |

**What stays open:** everything in the first table under "What still gets through" reaches Claude. S30 covers only the saved version: the version for Claude is stored for up to 7 days, and with the list of students it shows who is ill. Card #7 decides if it is in the backups. The version for Claude is not anonymous. Whoever has it and the list of students can put the names back.

Tests, scenarios and this document use only invented data. Email addresses end with `example.com`, and CPF numbers have wrong check digits.

### Speed and cost

*   An ordinary message takes about 0.1 milliseconds with 100 registered students, measured once on a Mac.
*   The cleaning uses no paid service. The instructions grow from 14,042 to 16,565 characters, which is 18% more. So each request to Claude costs a little more.

### Deletes, migrations and permission changes

None. The cleaning writes no files, reads no settings, sends nothing and changes no data. To undo the card, revert the pull request. Once card #7 is in use, the cleaning must not be removed without stopping the bot, because the bot would then send names.

--------------------------------------------------------------------------------

## Detailed Implementation Plan

The rules of the repo apply: imports have the ending `.ts`, types are imported with the word `type` and passed on with `export type`, and in `src/` a function has a complexity of at most 10 and at most 60 lines. No package is added.

From `src/`, the tests import only `cleaning/clean.ts` and `reader/instructions.ts`. The steps also import `reader/read-chat.ts` for CUJ 10. `clean.ts` imports only types from the reader. The other files in `src/cleaning/` are internal.

### Target Files to Create/Modify

#### 1. `src/cleaning/clean.ts` (Create)

*   **Type / Scope**: The entrance. Goals G1 to G8.
*   **Exports**: `createCleaning`, `toReaderChat`, `alreadyCleaned` and the types `Cleaned`, `Cleaning`, `ForClaude`, `ForSaving`, `Original`, `CleanedChat` and `CleanedMessage`, as under "The parts". The file also passes on the types `Student` and `Trainer` from `names.ts` and `HiddenPerson` from `text.ts`.
*   **What it does**: `clean` works in this order, and catches every error after step 1:
    1.  It checks that every number in `here` is registered. If not, it stops with the reason for that.
    2.  It refuses a text with more than 10,000 characters (`text.length`), and makes the text uniform. A missing text causes an error here.
    3.  It makes a new list of people for this call, with `here: true` for the trainer and the students of this chat. The list from `createPeople` is never changed, because all chats use it.
    4.  It collects the marks of all rules, with their rank from 1 to 7. The marks for typed code names, for placeholders and for the word `Treinador` are made in this file. For a typed code name, no letter stands before it, and all digits after it belong to it: `exaluno2` stays, and `aluno18h` becomes `[removido]h`.
    5.  It merges the marks and replaces them.
*   **Also in this file**: `toSave`, `whoIs`, and `toReaderChat`. A photo with a text gives `[foto] olha isso`, with one space. A photo without one gives `[foto]`.
*   **Rationale**: One place decides the order of the rules.

#### 2. `src/cleaning/text.ts` (Create)

*   **Type / Scope**: The tools that all rules share.
*   **Exports**:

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
}
export function makeUniform(text: string): string;
export function fold(text: string): string;                             // keeps the length of the text
export function trimStart(text: string, characters: string): string;    // without these characters at the start
export function trimEnd(text: string, characters: string): string;      // without these characters at the end
export function findWords(text: string): Word[];
export function mergeMarks(marks: readonly Mark[]): Mark[];             // sorted, and none overlaps another, see below
export function replaceMarks(text: string, merged: readonly Mark[]): { text: string; hiddenPeople: HiddenPerson[] };
export function toSet(list: string): ReadonlySet<string>;                // the words of a list in the form `plain`
```

*   **What it does**, where it is not clear from the rules:
    *   `HiddenPerson` is declared here too.
    *   `mergeMarks`: of two marks that overlap, the one with the lower rank gives `rank`, `to` and `possible`. If the rank is the same, the one that starts first does. If they also start at the same place, it is the one that comes first in `marks`, and `clean` puts links and emails before usernames. So a name inside an email or a link gives no hidden person.
    *   `fold` works character by character. If a character without its accent has another length, it stays as it is.
    *   Each word list is one long text that `toSet` splits. Otherwise mutation testing would empty hundreds of small texts one by one.
    *   The characters for the other line breaks stand in a string, and not in a pattern. ESLint refuses control characters in a pattern, and mutation testing stops with an error at `\v`.
*   **Rationale**: Places only fit together if every rule uses the same text and the same words.

#### 3. `src/cleaning/health-details.ts` (Create)

*   **Type / Scope**: Goal G4.
*   **Exports**: `findHealthDetails(words: readonly Word[]): Mark[]`
*   **Word lists**: "Health words", "Phrases", "Only with a body part", "Body parts", "Sides" and "Linking words". They stand at the top of the file, so that a word can be found without reading code. A word has one kind: health, needs a body part, body part, side, linking word, or other. Words are compared in the form `plain`, so `injecao` is found too. Only `doída` and `doído` are compared as they are written, in small letters.
*   **Phrases**: a phrase is found if all its words are there and joined. All of them then count as health words. So `mal` in `passei mal` needs no body part.
*   **What it does**: Words that are joined and have a kind other than `other` form a row. A row is a health detail if it has a health word, or a body part together with a word that needs one. The mark goes from the first word that is not a linking word or a side to the last word that is not a linking word.
*   **Rationale**: With rows, a body part is found before and after the health word by the same rule. The name is not `health.ts`, because `src/health.ts` exists and is about something else.

#### 4. `src/cleaning/addresses.ts` (Create)

*   **Type / Scope**: Goal G2, everything that is not only a number.
*   **Exports**: `findPixCodes`, `findAddresses` (links and emails), `findRandomKeys` and `findCnpjWithLetters`. Each takes the text and returns `Span[]`. Capital and small letters make no difference in this file.
*   **"Copia e cola" codes**: the paragraph ends at the next empty line. A line with only spaces is not empty.
*   **Links and emails** are found in these steps:
    1.  A piece is a row of letters, digits and the signs `. : / ? # @ ! $ & ' * + = % _ ~ -`. Everything else ends it, such as a space, a tab, a comma, a bracket, a curly quotation mark or an emoji.
    2.  It loses the signs `. : ! ? ' * _ ~` at its start and at its end.
    3.  If it has `http://` or `https://`, everything before the first one goes away. If not, everything up to the last colon goes away that stands before the first point, slash or `@`. So `chave:pix:ana@example.com` leaves the email, and `www.exemplo.com:8080` stays whole.
    4.  What is left has to be a link or an email as a whole. For a link without `http` and `www`, the ending is looked for in the part before the first slash, colon, `?` or `#`.
*   **Known endings** for an address with a slash: `com net org br me app io co ly gl be tv link site online page info dev store shop club fit pro bio ee to gg us pt`.
*   **Check digits of a CNPJ with letters**: letters become capital letters first. The value of a character is its character code minus 48. Its weight goes from 2 to 9, from right to left, and then starts at 2 again. Each value is multiplied by its weight, and the results are added. If the remainder of this sum divided by 11 is less than 2, the digit is 0. Otherwise it is 11 minus the remainder. The second digit is made in the same way, with the first one included. `12ABC34501DE35` is right.
*   **Rationale**: These formats have a clear start or a clear form, so each needs only a short search.

#### 5. `src/cleaning/numbers.ts` (Create)

*   **Type / Scope**: Goals G2 and G3.
*   **Exports**: `findKnownNumbers(text): Span[]`, `findSingleDigits(text): Span[]` and `findLongNumbers(text): Mark[]`. Only the last one returns marks, because its result is `[NUMERO]` and not `[removido]`.
*   **What it does**: `findSingleDigits` finds the form "One by one", and `findLongNumbers` follows "Other long numbers". `findKnownNumbers` first sets aside every date with a year, so that no form can use its digits. That is a row of digits, points, dashes and slashes that is exactly one date, without the signs at its end, such as `12/2026`, `22/12/2026`, `22-12-2026` or `2026-12-22`. A month and a year count only with a slash. If more is joined to it, as in `12/2026-1640`, it is not set aside. Then the function reads the groups of digits from left to right, and takes the first form that fits. A gap may only stand at the places in this table, and digits may also be written together. "Fixed formats" says which characters a gap can have.

| Form, in this order | A gap can stand after digit | Digits | Condition |
| :- | :- | -: | :- |
| Card | 4, 8, 12 | 16 | |
| Card | 4, 10 | 15 | |
| CNPJ | 2, 5, 8, 12 | 14 | |
| Mobile phone with 55 | 2, 4, 5, 9 | 13 | Starts with 55, and the fifth digit is 9 |
| Phone with 55 | 2, 4, 8 | 12 | Starts with 55 |
| Mobile phone with a zero | 1, 3, 4, 8 | 12 | Starts with 0, and the fourth digit is 9 |
| Phone with a zero | 1, 3, 7 | 11 | Starts with 0 |
| CPF | 3, 6, 9 | 11 | |
| Mobile phone | 2, 3, 7 | 11 | Neither of the first two digits is 0, and the third is 9 |
| Phone | 2, 6 | 10 | Neither of the first two digits is 0, and the third is 2 to 9 |
| Mobile phone without area code | 1, 5 | 9 | Starts with 9 |
| Phone without area code | 4 | 8 | Starts with 2 to 9, and the gap is one dash. The number is not two years, two times or two round amounts |
| Number of another country | any | 8 to 15 | A `+` before it, see below |

*   **Number of another country.** It takes one group after the other. The group that reaches 10 digits is the last one, so that the `900` in `+1 202 555 0143 900` stays. If there are more than 15 digits then, the form does not fit. If the groups end before that, 8 or 9 digits are enough. A gap has no slash here.
*   10 digits or more in one piece always fit, and the next rules do not apply to them.
*   A form without a `+` never fits if every group is a day and a month, such as `2212`. A form does not fit if a digit and one of `. , : / -` stand directly before it, or one of these and a digit directly after it. So `100 120 150 20` in `1.100 120 150 20` is no CPF. A `+` or `(` before the number is hidden with it.
*   A day is 1 to 31 and a month 1 to 12, with one or two digits. A year is 2020 to 2039. A time has four digits, with an hour from 05 to 23 and minutes from 00 to 59, so `1480` is no time. A round amount has 3 or 4 digits, does not start with 0, and can be divided by 50.
*   **Rationale**: Each row of the table can be compared with one test, and one small function reads all rows. The test for S33 checks its speed.

#### 6. `src/cleaning/names.ts` (Create)

*   **Type / Scope**: Goals G1 and G7.
*   **Exports**:

```ts
export interface Student { number: number; name: string; nicknames: readonly string[] }
export interface Trainer { name: string; nicknames: readonly string[] }
export interface Person {
  code: string;                               // Aluno7, or Treinador
  here: boolean;                              // in this chat. createPeople writes true, clean sets it in its own list
  student: Student | null;                    // null for the trainer
  name: readonly Word[];
  nicknames: readonly (readonly Word[])[];    // without the usernames
  usernames: readonly string[];               // without the @, in the form of fold
}
export const TRAINER = 'Treinador';
export function codeName(studentNumber: number): string;                                    // Aluno7 for 7
export function createPeople(trainer: Trainer, students: readonly Student[]): Person[];     // checks the list, see below
export function findNames(people: readonly Person[], words: readonly Word[], text: string): Mark[];
export function findUsernames(people: readonly Person[], words: readonly Word[], text: string, bot: string): Mark[];
export function nameToSave(person: Person, people: readonly Person[], fullName: string): string;
```

*   **What it does**, where it is not clear from the rules: `createPeople` uses `makeUniform` for every name and nickname, so that both sides of a comparison have the same form. The check for nicknames that are not allowed looks at the words of a nickname. A word has only letters, so `Aluno7` is refused too. In `possible`, the trainer comes first, and then the students in the order of the list. `findUsernames` looks for the bot first, then for a registered username of this chat, and then for the longest name. `nameToSave` gives the first name, or `fullName` if somebody else in `people` has the same first name. Capital letters and accents make no difference for that, so `André` and `Andre` are the same.
*   **Errors of `createPeople`**. `<n>` is the number of the student:
    *   `the trainer has no name`, `student <n> has no name`
    *   `the trainer has a nickname without a letter`, `student <n> has a nickname without a letter`
    *   `student <n> has a nickname that is not allowed`
    *   `two students have the number <n>`
    *   `a student has the number <n>, which is not a whole number above zero`, for example for `0`, `-1` or `1.5`
*   **Word lists**: "Very common words" and "Ordinary words", at the top of the file.
*   **Rationale**: Everything that knows people is in one file.

#### 7. `src/reader/instructions.ts` (Modify)

*   **Type / Scope**: Goal G9.
*   **Proposed Changes**: These steps, in this order. The rest of the text stays word for word.

1.  In the list of fields, `the trainer's name` becomes `the trainer's code name`, and `the students' names` becomes `the students' code names`. `The author is a name` becomes `The author is a code name`. For the fields `person` and `ask`, `the name of` becomes `the code name of`.
2.  Sentences with "she", "he" or "her" change:

| Now | New |
| :- | :- |
| `because her class has not happened yet` | `because this class has not happened yet` |
| `She wrote it ten minutes before the start` | `It was written ten minutes before the start` |
| `Her class was already cancelled in m1` | `This class was already cancelled in m1` |
| `but Bruno cancelled, and he did it before the start` | `but Bruno cancelled, and did it before the start` |
| `If she adds "mas já tô a caminho", it is nothing. If she adds "fico em casa dessa vez", it is cancelled.` | `If the message goes on with "mas já tô a caminho", it is nothing. If it goes on with "fico em casa dessa vez", it is cancelled.` |

3.  The sentence ` The trainer is Léo.` before `If an example does not say otherwise` goes away.
4.  These texts are added, and the last one takes the place of a paragraph:

    *   After the paragraph that ends with `All times are local times in America/Sao_Paulo.`, as a paragraph of its own:

```text
People have code names. The trainer is Treinador. A student is Aluno with a number, in one word, for example Aluno901. The number is part of the name, so always write it in full. A code name does not show if the person is a man or a woman: "a Aluno901" and "o Aluno901" are both normal. In small letters, treinador is only the ordinary word. Some names are also ordinary words in Portuguese, so a code name can stand where no person is meant, for example in "esqueci a garrafa Aluno901".
```

    *   In section 3, at the end of the list, as two more points:

```text
- A message is about one person of a pair, but only "ele" or "ela" says which one, and no other message shows it. person is null.
- A class or a payment depends on somebody who is named, but is not in students. It can be a nickname of a student. person is null.
```

    *   In section 11, at the end of the first paragraph:

```text
A code name is not a placeholder: write it into person and ask as usual.
```

    *   In section 11, at the end of the paragraph about `[SAUDE]`:

```text
[SAUDE] is never the class itself: "cancelei o [SAUDE] de hoje" cancels no class. A payment for [SAUDE] is not a payment to the trainer.
```

    *   In section 11, in place of the paragraph that starts with `[removido] is any other private part`, and before the example about the private chat:

```text
[removido] is any other private part. If it is not possible to know the class without it, the answer is not_clear.

[removido] can also stand for a person: somebody who is not in this chat, or a name that several people have. It is never a reason to choose a student of this chat. In a group, a message that is only about [removido] changes nothing. In the private chat, it is not_clear, with the trainer to ask. At the start of a sentence, it can also be an ordinary word: "[removido] a mensagem, amanhã fico em casa" is the author saying that they are not coming.

Example: message m1, at 2026-12-23T07:30 (Wednesday), from Treinador: o [removido] cancelou, então chego mais cedo
Answer: one event: result nothing, everything else null. The class of Aluno901 at 08:00 is not cancelled, because m1 is about somebody else.
```

5.  Section 8 gets this text in place of the old one:

```text
8. WHAT TO HIDE

Put into "hide" everything private that can still be read, from new and earlier messages:
- anything about somebody's health.
- the name of a person, also a nickname or a surname. A code name is not private.
- a CPF (the Brazilian tax number of a person), a phone number, or the number of another document.
- an email, a link, a home address, a bank account, or a password.

Dates, times, amounts, and the names of places and companies are not private. Each entry has two fields:
- text: the private text, word for word. The exact words, and no more than needed. Never a placeholder or a code name.
- message: the id of the message that it is in.

Example: message m1, from Aluno902: semana passada acordei mal um dia. meu CPF é 12 34 56 78 90 0
Answer: one event with the result nothing, everything else null. "hide" has two entries: the text "acordei mal" with the message m1, and the text "12 34 56 78 90 0" with the message m1.

Example: message m1, from Aluno901: a prima Paula tá com [SAUDE], o fixo dela é 2130-2245. mas hoje eu vou
Answer: one event with the result nothing, everything else null. "hide" has two entries: the text "Paula" with the message m1, and the text "2130-2245" with the message m1.
```

6.  At the end, everywhere: `Ana` becomes `Aluno901`, `Bruno` becomes `Aluno902`, `Carla` becomes `Aluno903` and `Léo` becomes `Treinador`.
7.  `INSTRUCTIONS_VERSION` becomes 2.

*   **Rationale**: Claude has to learn from the form that it really gets. The new passages are given word for word, because every word can change how Claude reads.

#### 8. `tests/instructions.test.ts` (Modify)

*   **Type / Scope**: Risks S36 to S38, and goal G9.
*   **Proposed Changes**:
    *   The version is 2.
    *   The comparison with the brief first replaces names and code names by the same word on both sides: `Ana`, `Bruno`, `Carla`, `Léo`, `Treinador` and `Aluno` with a number. Without that, `o Aluno902 pagou 500 de dezembro` would not be recognised as an example of the brief.
    *   New tests as in the Verification Plan.
    *   All other tests of the file stay.
*   **Rationale**: Card #25 measures Claude with chats from the brief, so Claude must not see them before.

#### 9. `tests/cleaning-people.test.ts` (Create)

*   **Type / Scope**: Names, hidden people, typed code names and placeholders, the way back, failures, and the chat for the reader. Risks S25 to S29, S31, S32 and S39.
*   **Rationale**: Everything that depends on who is in the chat. None of its texts needs a rule for health, numbers or addresses, so it passes after task 5. The message of CUJ 2 has a phone number, so it runs only as a scenario.

#### 10. `tests/cleaning-health.test.ts` (Create)

*   **Type / Scope**: The word lists for health, and the saved version. Risks S26 and S30.
*   **Rationale**: It passes after task 6.

#### 11. `tests/cleaning-formats.test.ts` (Create)

*   **Type / Scope**: Numbers and other formats, ordinary messages, known mistakes and gaps, and speed. Risks S26 and S33 to S35.
*   **Rationale**: It needs all rules, so it passes after task 7.

#### 12. `tests/spec-0026.ts` (Create)

*   **Type / Scope**: A helper for the three files, without tests of its own. Task 3 uses it and cannot change it, so it has exactly these exports:

```ts
export const BOT = 'treino_bot';
export const LEO: Trainer;                    // Léo Martins, without nicknames
export interface TestChat {
  clean: (text: string) => Cleaned;
  text: (text: string) => string;             // the version for Claude, or the reason if it was not cleaned
  save: (text: string) => string;             // the saved version, or the reason
}
export function chat(name: string): TestChat;                                                     // a row of the table of chats
export function chatWith(students: readonly Student[], here: readonly number[]): TestChat;        // a chat of its own, with LEO and BOT
export interface Row { name: string; message: string; claude: string; saved: string }             // name is the chat
export function rowsOf(scenario: string): Row[];                                                  // the rows of all scenarios whose title starts like this
export function resultOf(row: Row): Row;                                                          // what the chat gives for the message
export function wordsOf(list: string): string[];                                                  // the words and phrases of a list, by its exact name in the first column
```

*   **What it does**: It reads the word lists from this document, and the people, the chats and the messages from the feature file. For the lists, it reads only the table under the heading `### Word lists`, and takes the words from the third column. The Verification Plan has another table with the same names. It creates one cleaning for each row of the table of chats, because in some of these chats a student is not registered at all. The health words stand in four rows, such as `Health words: care`, so they are four lists for `wordsOf`. A table with only the columns `chat` and `message` belongs to messages that stay as they are: there, `claude` and `saved` are the message. Both files are read as plain text, line by line, because the parser for feature files is not a package of this repo.
*   **Rationale**: The lists and messages that the owner approved are then the ones that are tested. The messages run as scenarios and as unit tests, because mutation testing only runs unit tests. If a list or a scenario has no row, the helper throws an error, so that no test passes with an empty list.

#### 13. `features/steps/clean-message.steps.ts` (Create)

*   **Type / Scope**: The steps of `features/0026-hide-private-data.feature`. They share no state with the steps of the reader, and do not use `tests/spec-0026.ts`: they get the people and the chats from the tables of the feature file.
*   **Steps**: these expressions fit every line of the feature file, and only one fits each line. The steps of the other files do not fit any of them. Cucumber can check that only after task 5, because the steps do not load without `clean.ts`.

```text
Given  the trainer {string}, the bot {string} and these students are registered:
       these chats exist:
       only these students are registered:
       Ana has a class on {string} at {string} in the weekly plan
       Ana wrote {string} at {string}
When   {string} is cleaned in the chat {string}
       {string} is cleaned in a chat with the unknown student {int}
       a message without a text is cleaned in the chat {string}
       a message of {int} characters is cleaned in the chat {string}
       a message that causes an error is cleaned in the chat {string}
       Claude answers about {string}
       a second student gets the number {int}
       the message is cleaned, and the chat is made for the reader and read
Then   Claude gets {string}
       the bot saves {string}
       [removido] number {int} can be {string}, and no other person is hidden
       [removido] number {int} is nobody of this chat, and no other person is hidden
       the answer is about student {int}
       the answer is about the trainer
       the answer is about nobody
       the message is not cleaned, because {string}
       the result has nothing of the message
       the cleaning is not created, because {string}
       the request to Claude has {string}
       the request to Claude has no registered name
```

*   **What they do**, where it is not clear from the feature file:
    *   "a message that causes an error": `String.prototype.normalize` is replaced by a function that throws an error with the message in it, and is put back in a `finally`. `Object.getOwnPropertyDescriptor` and `Object.defineProperty` do both. Reading the method directly breaks the lint rule `unbound-method`.
    *   "a message of 10001 characters" and "a message that causes an error" start with `a Ana Souza Dias está com dengue`. "The result has nothing of the message" looks for `Ana`, `Souza` and `dengue` in what `inspect` from `node:util` prints for the result. For a message without a text, there is nothing to find, and only the reason counts.
    *   "[removido] number 1 can be ..., and no other person is hidden": the whole of `hiddenPeople` is compared, with the place of this `[removido]` in the version for Claude.
    *   "the chat is made for the reader and read": `toReaderChat` makes a group chat with student 7, the weekly plan and this one message. The time of the message is also `now`. The chat goes to `readChat` with `fakeModel` from `tests/fake-model.ts`, which keeps the request. What this model answers does not matter.
    *   "the request to Claude has no registered name": the instructions and the chat are split into words. None of them is a part of a registered name, a nickname or a username, written exactly like that. Parts with one or two letters, such as `da`, are left out.
*   **Rationale**: The cleaning and the reader have different people and chats, so their steps stay apart.

#### 14. Files created or changed together with this design, not by a task

*   `features/0026-hide-private-data.feature`: one scenario or more for each Critical User Journey, tagged `@card-26`, and the 125 invented messages.
*   `docs/designs/reviews/0026.md`: the report of the design review.
*   `docs/designs/0001-read-one-chat.md`: one line at the top that points to this document.

### Order of work

| Task | Who | Files |
| :- | :- | :- |
| 1 | Test engineer | `tests/instructions.test.ts` |
| 2 | Test engineer | `tests/spec-0026.ts`, `tests/cleaning-people.test.ts`, `features/steps/clean-message.steps.ts` |
| 3 | Test engineer | `tests/cleaning-health.test.ts`, `tests/cleaning-formats.test.ts` |
| 4 | Developer | `src/reader/instructions.ts` |
| 5 | Developer | `src/cleaning/text.ts`, `src/cleaning/names.ts`, `src/cleaning/clean.ts` |
| 6 | Developer | `src/cleaning/health-details.ts`, `src/cleaning/clean.ts` |
| 7 | Developer | `src/cleaning/addresses.ts`, `src/cleaning/numbers.ts`, `src/cleaning/clean.ts` |

After the tasks 1 to 3, the only errors of types and lint come from the missing file `src/cleaning/clean.ts`. Then every task of a developer ends with tests that pass:

| After task | These pass |
| :- | :- |
| 4 | `tests/instructions.test.ts` |
| 5 | `tests/cleaning-people.test.ts`. `clean.ts` is complete, apart from the lines that call the rules of the tasks 6 and 7 |
| 6 | `tests/cleaning-health.test.ts` |
| 7 | `tests/cleaning-formats.test.ts`, and all scenarios |

So the tasks 5, 6 and 7 are done in this order, and each one may change `clean.ts`. This was tried with the prototype and a first version of these tests: without the rules of the later tasks, the tests of the earlier ones pass.

### Verification Plan

*   **Types and lint**: `npx --no -- tsc --noEmit` and `npx --no -- eslint .`
*   **Unit tests**: `npx --no -- vitest run --coverage`. The tests must run at least 90% of the lines, functions and statements in `src/`, and 85% of the branches.
*   **Scenarios**: `npx --no -- cucumber-js`
*   **Mutation testing**: `npx --no -- stryker run --mutate 'src/cleaning/*.ts,src/reader/instructions.ts'`. The tests must notice at least 75% of the small changes that the tool makes. The factory runs it in QA.

In every test with random texts, `await` stands before `fc.assert`, as `tests/health.test.ts` explains. Without it, a test passes although its rule is broken.

`tests/instructions.test.ts` must show:

*   The version is 2. None of the texts that the test collects from the brief is in the instructions, even if names and code names count as the same word.
*   **S36.** None of the words `Ana`, `Bruno`, `Carla` and `Léo` is in the instructions, and the only code names of students are `Aluno901`, `Aluno902` and `Aluno903`.
*   **S37 and S38.** The five added texts and the new section 8 are there, word for word.
*   None of the words `she`, `he`, `her`, `him` and `his` is there, with or without a capital letter.

`tests/cleaning-people.test.ts` must show:

*   **The messages of the feature file** in the three scenarios whose titles start with "The name of a person", "The name of a student" and "A typed code name": the version for Claude and the saved version of each row.
*   **CUJ 2, CUJ 3, CUJ 11 and S29.** The whole of `hiddenPeople`, with places. In the private chat, `a Ana faltou` gives one entry with `Aluno7` and `Aluno12`, and `a Ana faltou, @Ana` gives two. A name from another group, an unknown username and a typed `Aluno2` give an entry without possible people. A typed `[SAUDE]` gives none. A trainer and a student with the same first name are unclear too.
*   **The start of a sentence.** With a student called Vi: `Vi a aula` alone, after `oi!` and a line break, after `ok.`, `ok 👍` and `aviso:`, and in quotation marks gives `[removido]` with one possible person. `a Vi não vai`, `oi, Vi não vai`, `22/12 Vi não vai`, `Rosa/Vi`, `Rosa - Vi`, `(oi) Vi não vai` and `oi;Vi` give the code name. `vi a aula` in small letters stays. `Marco Pires não vai` gives the code name too.
*   **Usernames.** A registered username of this chat gives the code name, and one from another group gives `[removido]`. `@Treino_Bot, hoje não vou` gives `bot, hoje não vou`. `oi @Marco`, `oi @marco` and `oi @vi` are all about Marco, and `@André não vem` is about André. `@Ana Lima cancelou` gives `[removido] cancelou` in the chat `Ana, two Anas`, and `Aluno12` in the private chat.
*   **S25.** `toReaderChat` for a chat with two students, a plan, and messages from the trainer, the bot and a student: the whole result. A photo gives `[foto]`, or `[foto] a Aluno7 veio`.
*   **A text that was cleaned before** does not fit into `clean`, also if it comes from `alreadyCleaned`. The line has `// @ts-expect-error a second cleaning would hide the code name` above it, so the check of the types fails if TypeScript ever accepts it. The lint rules ask for the words after `@ts-expect-error`.
*   **Where a name begins and ends.** With students called `Íris`, `Lia` and `Anaí`: in `a íris e a iris`, both become the code name. In `a família da Lia`, only `Lia` does. `Ana` is not `Anaí`.
*   **Words that belong together.** In the private chat, `hoje só a Ana. Dias 22 e 24 viajo` gives `hoje só a [removido]. Dias 22 e 24 viajo`. In the chat `Ana`, a line break between `Ana` and `Dias` also ends the name. With a student called `Ana D'Ávila`, `a Ana D'Ávila veio` and `a ana d’avila veio` have only the code name.
*   **More than one word.** `o marco pires não vem` is about Marco, and `a vitória rocha vem` in the chat `Ana` gives `a [removido] vem`.
*   **Small words in a name.** With `Bia da Silva` and `Bia da Costa` in one chat, each full name gives its own code name, and `a Bia da academia` gives `a [removido] da academia`.
*   **S26 for names.** `hoje` and `Ana` with each kind of line break between them, `Ana` with U+200B, U+00AD and U+200D inside, `𝐀𝐧𝐚` in styled letters, `André` with the accent as a separate character, also in styled letters, and `Ana Souza` with U+00A0 between the words. A student who is registered with a separate accent is found too. An emoji of several people keeps its joiners, and so do `🏃🏽‍♀️` and `❤️‍🔥`.
*   **S27.** Each spelling under "Typed code names and placeholders", and `aluno 2`, `aluno 18h`, `alunos 2`, `aluno 2,5`, `aluno 50 reais` and `exaluno2`, which stay.
*   **S28.** For any two different numbers from 1 to 9999: `whoIs` gives the right student for both, and `toSave` puts the right name for both into one text. `whoIs` gives `'trainer'` for `Treinador`, and `null` for `Aluno99`, `aluno7`, `Aluno07` and an empty text.
*   **S31.** `String.prototype.normalize` is replaced for one call by a function that throws an error with the message in it. The result is exactly `{ cleaned: false, reason: 'the cleaning stopped with an error' }`. `undefined`, `null`, a number and a text with 10,001 characters give the same result. A text with 10,000 characters is cleaned. An empty text gives an empty text.
*   **S32.** Each error of `createPeople`, with its whole text, and the numbers `0`, `-1` and `1.5`. The nicknames `Aluno`, `Aluno7`, `treinador`, `BOT` and `@Treinador` are not allowed, and `@7` has no letter.
*   **S39.** With the numbers 7 and 99 in `here`, and only 7 registered, the reason is `a student of the chat is not registered`.
*   **The words of the lists "Very common words" and "Ordinary words"**, as in the table below.

`tests/cleaning-health.test.ts` must show:

*   **The messages of the feature file** in the scenario whose title starts with "A health detail".
*   **A name that is also a health word.** In the chat `Dores`, `dores no joelho` is saved as `[removido]`, and `a Dores não vai` as it is.
*   **S26 for health details.** `DENGUE` with U+200B inside, `𝐝𝐞𝐧𝐠𝐮𝐞` in styled letters, `injecao`, `cólica` with the accent as a separate character, also in styled letters and with U+200B before the accent, `dor no joelho` with U+00A0 between the words, and `raio-x` with U+2011 as the dash.
*   **S30.** In the chat `Ana`, for any text of random words, names and health words: the saved version has no health word, and no placeholder other than `[removido]`.
*   **The word lists.** Every word is checked as its list says. `X` is the word. The rows for "Very common words" and "Ordinary words" belong to `tests/cleaning-people.test.ts`, and use `chatWith` with the student that the row describes. All other rows use the chat `Ana` of the feature file:

| List | Text | Result |
| :- | :- | :- |
| Health words, phrases | `hoje X sim`, also in capital letters | `hoje [SAUDE] sim` |
| Health words, phrases | `hoje X sim`, without accents and with `c` in place of `ç` | `hoje [SAUDE] sim`, but `doido` and `doida` stay |
| Only with a body part | `hoje X sim` | stays |
| Only with a body part | `X joelho` | `[SAUDE]` |
| Body parts | `hoje X sim` | stays |
| Body parts | `dor X` | `[SAUDE]` |
| Sides | `hoje X sim` | stays |
| Sides | `dor no joelho X` | `[SAUDE]` |
| Linking words | `dor X joelho` | `[SAUDE]` |
| Very common words | `oi X`, in small letters. A student of this chat has the nickname `X` with a capital letter | the same as without this student |
| Very common words | `oi X`, with a capital letter, and the same student | `oi` and the code name |
| Ordinary words | `oi X`, in small letters. The student belongs to another group | the same as without this student |
| Ordinary words | `oi X`, with a capital letter, and the same student | `oi [removido]` |

The `oi` is there because the start of a sentence has its own rule.

`tests/cleaning-formats.test.ts` must show:

*   **The messages of the feature file** in the four scenarios whose titles start with "A fixed format", "An ordinary message", "Known mistake" and "Known gap".
*   **S26 for numbers:**
    *   A CPF with U+200B and with U+200D inside.
    *   A CPF and a phone number in full-width digits.
    *   A CPF and a phone number with U+00A0 in or before them.
    *   A phone number, a CPF and the date `22-12-2026` with each of the dashes U+002D, U+2010 to U+2015, U+2212, U+FE63 and U+FF0D. The date stays, with a normal dash.
*   **Addresses.** `Https://exemplo.com/x`, `Www.exemplo.com`, `LOJA.COM.BR` and `cnpj 12abc34501de35` are hidden. `https://www.tiktok.com/@ana_souza` gives one `[removido]`, and `hiddenPeople` is empty. Nothing is left of the address in `“maria@example.com”`, `*maria@example.com*`, `_www.exemplo.com_`, `maria@example.com👍`, `www.exemplo.com/a:b`, `loja.com.br:8080/x`, `chave:pix:maria@example.com`, and between two tabs. `3x5@102.5kg` and `treino:peito/costas` stay.
*   **Single digits.** `cpf 1 2 3 4 5 6 7 8 9 0 0`, `1.2.3.4.5.6.7.8.9.0` and `1, 2, 3, 4, 5, 6, 7, 8, 9, 0` are hidden. `dias 1 2 3 4 5 6 7 8 9`, `dias 1 2 3 4 5 6 7 8 9 10` and `dias 1/2 3/2 5/2 8/2 9/2` stay.
*   **S35.** Random numbers in every form of the table in part 5, with a random sign from space, point, dash and slash in each gap, between two words: nothing of the number is left. These limits keep correct code from failing by chance:
    *   Numbers with a group from `2020` to `2039` are left out, because `11-9.2020 0000` begins with a date.
    *   Cards begin with `4` (16 digits) or `3` (15 digits). Phone numbers begin with `55119`, `55113`, `0119`, `0113`, `119`, `113` or `9`, in the order of the table.
    *   Phone numbers with 4 and 4 digits begin with `33` and have one dash, so they are neither times nor days. Those with a round first part are left out.
    *   Numbers of another country are `+351` and nine digits in groups of three, without slashes.
    *   Numbers in one piece have 10 to 19 digits and do not begin with `000201`.
*   **S35 for "copia e cola" codes.** A code is `000201` and then fields: two digits for the kind, two digits for the length, and the value. The test uses 26 (with the fields 00 `br.gov.bcb.pix` and 01, a phone number, inside), 52 `0000`, 53 `986`, 54 an amount, 58 `BR`, 59 a name, 60 a city, and at the end `6304` and four hexadecimal characters. The phone number and the name can also have `6304` in them.
*   **Damaged codes.** `recibo 000201, hoje não vou` stays. A code with `br.gov.bcb.pix` and without its end is hidden up to the end of the line, also if it is `BR.GOV.BCB.PIX`.
*   **S34:**
    *   A random date, followed by a space, a comma, a full stop, ` e ` or ` - ` and by another random date, time or amount, stays.
    *   These messages stay: `dia 22-9-2026 1830`, `dia 22/9/2026. 1830`, `paguei 12/2026. 1640 no pix`, `viajo 22/12/2026.`, `viajo 2212-2912`, `dias 0209 0509 0809 não vou`, `paguei 22/12-1640`, `paguei 1640-22/12`, `22/12/2026-1640`, `10.000-12.000`.
    *   Next to a date, a time or an amount, a phone number is hidden, and nothing else: `22/12 98765-4321`, `18:45 98765-4321`, `900,45 98765-4321`.
    *   `12/2026-1640` becomes `[removido]`, and `1640-1480` becomes `[NUMERO]`.
    *   One random date, time or amount between two words stays: `22/12`, `22/12/2026`, `22-12-2026`, `2026-12-22`, `18h`, `18h30`, `18:30`, `900`, `1.640`, `1.640,00`, `900,50`, and two days such as `22 24`.
*   **S33.** Each of these texts is repeated until it has 10,000 characters, and then takes less than 1 second: `mal o `, `1 `, `1.`, `1/2 `, `Vi. `, `dor no `, `Ana `, `000201`, `@a.`, `(11) `, `www.`, `[saude`, `6304AAAA` and `a-`. The test measures with `performance.now()`. It is the only one with a real clock. In the prototype, the slowest took less than 0.1 seconds.

--------------------------------------------------------------------------------

### Additional Resources

*   [Design 0001](0001-read-one-chat.md) and [design 0030](0030-harden-the-reader.md), the reader
*   [The brief](../brief.md), version 7
*   The kinds of Pix keys: https://www.bcb.gov.br/content/estabilidadefinanceira/pix/API-DICT.html
*   The form of a "copia e cola" code: https://www.bcb.gov.br/content/estabilidadefinanceira/spb_docs/ManualBRCode.pdf

--------------------------------------------------------------------------------

*Drafted with EGM*
