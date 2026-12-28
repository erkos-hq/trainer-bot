# Harden the reader before it gets a real key

*   **Author:** ealmachado-eng
*   **Status:** Waiting for the owner's approval
*   **Date:** 2026-12-28
*   **Card:** [#30](https://github.com/erkos-hq/trainer-bot/issues/30)

--------------------------------------------------------------------------------

## Overview

The trainer bot will read the chat between a personal trainer and the students, and work out what happened: a class was given, missed, cancelled or moved, or somebody paid. The part that does this is the **reader**. It gives one chat to a Claude model, checks the answer, and returns a list of events. [Card #1](https://github.com/erkos-hq/trainer-bot/issues/1) built it, and [design 0001](0001-read-one-chat.md) describes it.

Until now the reader has only run with fakes in place of Claude. [Card #25](https://github.com/erkos-hq/trainer-bot/issues/25) will be the first to use it with a real API key: a script that the owner runs by hand over 40 invented chats. After that, the bot will use the reader with chats of real people.

The reviews of card #1 left seven gaps. This card closes six of them before the real key arrives, and leaves the seventh to [card #18](https://github.com/erkos-hq/trainer-bot/issues/18). All changes to the source code are in two files that exist, `src/reader/claude.ts` and `src/reader/read-chat.ts`.

This document says everything about what changes, and describes the rest of the reader only as far as needed, under "How the reader works today". For what stays the same, read the code and design 0001. Where this document differs from design 0001, this document applies.

The card has seven criteria. Goals G1 to G6 cover the first six. In three places the owner decided differently from the card:

| Criterion | The card | This design |
| :- | :- | :- |
| 2 | Refuse a key with a character that a header cannot carry | Refuse a key with any character outside visible ASCII, for example `é` |
| 5 | Show characters that reverse the text direction as their code | Do the same for all invisible formatting characters |
| 6 | Do not call Claude if there is no new message | Also do not call it if all new messages are from the bot |

The card first asked to refuse an answer that has the same payment twice. The owner changed criterion 7 on 28 December 2026, during the review of this design: both payments stay in the reading, and card #18 has to ask the trainer if it was one payment or two, see the [note on that card](https://github.com/erkos-hq/trainer-bot/issues/18#issuecomment-8163515823).

### Words used in this document

| Word | Meaning |
| :- | :- |
| Card | One piece of work in the [list of the project](https://github.com/erkos-hq/trainer-bot/issues), with a number |
| Chat | What the reader gets each time: the time now, the people (exactly one trainer, and the students), the weekly plan, the new messages, and earlier messages that were already read and only give context. Each message has an `id`, a time, an author and a text. The author is one of the people, or `bot` for the bot itself |
| Weekly plan | The normal week. Each entry says who has a class, on which weekday and at what time |
| A mistake in the chat | Something in the chat that would make the checks compare the wrong things. For example two people with the same name, an author who is not in the chat, two messages with the same `id`, or a date that does not exist. It is a mistake of the caller, and the reader stops with an error |
| Caller | The code that uses the reader: the script of card #25, and later the bot |
| Create the reader | Call `createClaude` with the key. It returns the model, and sends nothing yet |
| Model | A function that sends one request to Claude and returns the answer. The caller gives it to `readChat`. In "a Claude model" and "the name of the model", it is one of Anthropic's AI models |
| Reading | What the reader returns for one chat. It is usable or unusable |
| Usable | The reading has a list of events, and the list `hide` |
| `hide` | The private texts that the model found in the messages, such as a health detail. The bot removes them before it saves a message |
| Unusable | Code refused the model's answer, for example because it is cut off or names somebody who is not in the chat. The reading has only the reason |
| Reason | The sentence that says why an answer was refused. If a value is wrong, it quotes the value |
| Event | One entry of a usable reading. It has one of seven results: `given`, `missed`, `cancelled`, `moved`, `payment`, `nothing` or `not_clear`. Its other fields are the student (`person`), the time of the class (`classAt`), who cancelled (`cancelledBy`), the `amount` and the `month` of a payment, the `proof`, and whom to ask (`ask`). A field without a value is `null`, which this document calls empty |
| `not_clear` | The result of an event that needs an answer from a person. The reader only returns the event, and the bot asks later |
| Proof | The field of an event with the `id` of the message that shows it. It has to be a new message from a person |
| Repairs | Small corrections that code makes in an answer before it checks the values. For example, a field that the result does not need becomes `null` |
| Key | The secret text with which the owner's account pays for Claude. The owner copies it from the Claude Console, which is Anthropic's website for managing the account |
| Trace | A record of what a program did, for finding problems. A tool named OpenTelemetry collects such records |
| Anthropic's package | `@anthropic-ai/sdk`, version 1.21.0, the code that sends requests to Claude |
| Owner | The person who runs this project, approves this document and pays for Claude |
| Fake model, fake `fetch` | Code in the tests that takes the place of Claude, or of the network. So no test calls the real Claude |
| The brief | [`docs/brief.md`](../brief.md), the description of the whole project with its rules about money |
| Factory, QA | The process that builds a card: AI agents write the tests first and then the code, and scripts check each step. QA is its last step before the owner merges |

In the examples, Léo is the trainer, and Ana, Bruno and Carla are students.

## The Problem

On 28 December 2026, each gap was reproduced on the current code, with fake keys and invented chats. Nothing was sent to Claude.

**The key**

1.  **A key can be printed.** If Claude's error text repeats the key, the reader replaces the key by `[key]`. That works only if the text has exactly the key that the caller gave. A key that was pasted with a line break at its end is sent without the line break, so Claude's text has the key without it, and the message shows the key in full. This can happen with every refusal whose message repeats Claude's text, for example with the status 400. For 401 and 403 the message is a fixed text.
2.  **A badly pasted key fails late and in technical words.** With a line break or an invisible character inside the key, the reader stops only when it reads the first chat, with a `TypeError` about a header. It does not show the key, but it does not say what to do either. A key with a letter such as `é` is sent.

**The chat**

3.  **A chat can get into traces.** If the environment variable `ANTHROPIC_OPEN_TELEMETRY_TRACES_CONTENT_MODE` is `content`, and the program collects traces, Anthropic's package puts the instructions, the whole chat and the answer into them.
4.  **Claude gets every field of the weekly plan.** If a later card adds a price or a note to an entry of the plan, it goes to Claude too, and nobody notices.
5.  **A reason can look different from what it says.** The reason is printed in a terminal. The character U+202E reverses the direction of the text after it, and other characters are invisible. Both come through as they are, so a wrong name can look right.

**The answer**

6.  **Claude is asked when there is nothing to ask.** If there is no new message, or only messages from the bot, no event is possible except `nothing`. The reader still makes a paid call, and the model can still give an answer that is then refused.
7.  **One payment can be there twice.** If the model repeats a payment, both are accepted. When card #18 is built, the trainer could be asked to confirm a payment that does not exist. This card does not close this gap, see "Two equal payments".

Gaps 1 and 2 matter for card #25, because the owner pastes the key by hand. Gaps 3, 4 and 5 matter most when the bot reads chats of real people. Gap 6 changes what a reading says, so it has to be closed before card #25 measures the readings.

## Goals

*   **G1. A key with spaces or line breaks around it works, and stays secret.** They are removed before the key is used. The clean key is sent, and the clean key is replaced by `[key]` in Claude's text. If nothing is left, the key counts as missing.
*   **G2. A badly pasted key is refused at once.** If a character inside the key does not belong there, the reader stops when it is created. The message says what to do and does not show the key. Nothing is sent.
*   **G3. No chat in traces.** No trace has the instructions, the chat or the answer, whatever the environment says.
*   **G4. Claude gets only the expected fields of the plan:** the students, the weekday and the time.
*   **G5. A reason shows hidden characters as their code,** for example `\u202e`. This covers control characters, invisible characters for formatting, such as the ones that change the text direction, and the line and paragraph separators.
*   **G6. Claude is asked only if a person wrote something new.** Otherwise the reading is usable, has the one event `nothing`, and its list `hide` is empty.

Everything else stays the same: a chat with a mistake still stops with an error, and a caller with a correct key and a correct chat gets what it got before, except for the changes in G5 and G6.

The card is done when all checks in the Verification Plan pass.

## Non-Goals

*   Changing the instructions for the model, the format of the answer, or the version of Anthropic's package.
*   Showing hidden characters in Claude's own error text as their code. That text comes from Anthropic, and not from the chat or the model.
*   Checking if a key looks like one of Anthropic's, for example by its first letters. A wrong key that has only visible ASCII characters is still sent, and Claude refuses it.
*   Repairing a key with a line break inside. Joining the parts could also join two different keys.
*   Finding a payment that the model reports twice. Card #18 lets the trainer confirm each payment, and compares them there.
*   Telling the caller if Claude was asked or not. A caller that needs to know can count the calls, because it gives the model to the reader as a function.
*   Asking a person. A later card builds the questions of the bot.

## Open Questions

*   None.

## Critical User Journeys (CUJs)

The user is the owner in CUJ 1 to 3. In the others it is the code of the script and of the bot, on behalf of the owner or the trainer.

### CUJ 1: A key with a space and a line break around it (G1)

*   **Given**: the owner pasted the key with a space at its start and a line break at its end. Claude refuses the request with the status 400, and its text repeats the key.
*   **When**: a chat is read.
*   **Then**: the key was sent without the space and the line break.
*   **And**: the reader stops with a message that has `[key]` in place of the key.

### CUJ 2: A badly pasted key (G2)

*   **Given**: the key has a line break, a space, an invisible character or a letter such as `é` inside.
*   **When**: the reader is created with this key.
*   **Then**: it stops at once, and the message says that the key has a character that does not belong there, and what to do.
*   **And**: the key is not in the message, and nothing was sent.

### CUJ 3: A key with nothing in it (G1)

*   **Given**: the key has only spaces and line breaks.
*   **When**: the reader is created with this key.
*   **Then**: it stops with the same message as for a missing key.

### CUJ 4: The environment asks for chats in traces (G3)

*   **Given**: `ANTHROPIC_OPEN_TELEMETRY_TRACES_CONTENT_MODE` is `content`, and the program collects traces.
*   **When**: a chat is read.
*   **Then**: the traces have nothing of the instructions, the chat or the answer.

### CUJ 5: The plan has a field that Claude does not need (G4)

*   **Given**: an entry of the weekly plan also has a price.
*   **When**: a chat is read.
*   **Then**: Claude gets the students, the weekday and the time of this entry, and not the price.

### CUJ 6: A hidden character in a wrong name (G5)

*   **Given**: the model names a person who is not in the chat, and the name has the character U+202E in it.
*   **When**: the answer is refused.
*   **Then**: the reason shows `\u202e` in its place, and does not have the character itself.

### CUJ 7: Nobody wrote anything new (G6)

*   **Given**: there is no new message, or all new messages are from the bot.
*   **When**: the chat is read.
*   **Then**: Claude is not called. The reading is usable, has one event `nothing` with all other fields empty, and its list `hide` is empty.
*   **And**: if the chat has a mistake, for example two people with the same name, the reader still stops with an error.

## Technical Plan (Architecture)

### How the reader works today

| Function | Gets | Gives |
| :- | :- | :- |
| `createClaude` in `claude.ts` | The key, the name of the model, and in the tests a fake `fetch` | The **model**: a function that sends one request to Claude and returns the answer. If Claude cannot be used, it throws `ModelUnavailable`, an error with a text for the owner |
| `readChat` in `read-chat.ts` | A chat and a model | A reading. It stops with a plain `Error` if the chat has a mistake |
| `describeChat` in `read-chat.ts` | A chat | The chat as JSON text for the model. `readChat` uses it |
| `checkAnswer` in `read-chat.ts` | The answer of the model and the chat | A reading. It checks the form of the answer, makes the repairs, and checks the values and if they fit the chat. The first problem makes the answer unusable. `readChat` uses it |
| `quote` in `read-chat.ts` | Any value | The value as a short text that is safe to print. Every value in a reason goes through it |

The caller reads the key from the environment variable `ANTHROPIC_API_KEY` and gives it to `createClaude`. The reader itself reads no environment variable. `MODELS` in `claude.ts` has the names of the two models that the owner can choose.

### Where the changes are

No part is added or removed. G1 to G6 are the goals.

```text
 the key ──► createClaude (claude.ts)
              │ clean the key, then check it            G1, G2
              │ connect, with tracing turned off        G3
              ▼
             model
              ▲ │
   the chat   │ │ the answer
              │ ▼
 a chat ───► readChat (read-chat.ts)
              │ 1. stop if the chat has a mistake       as today
              │ 2. nothing new from a person?           G6 ──► one event "nothing", no call
              │ 3. describe the chat for the model      G4
              │ 4. ask the model                        as today
              │ 5. check the answer (checkAnswer)       as today, and reasons with G5
              ▼
             a reading
```

### The key

`createClaude` gets the key from the caller. It works in this order, before it creates anything:

1.  **Clean it** with JavaScript's `trim()`. That removes spaces, tabs, line breaks, the no-break space U+00A0 and the byte order mark U+FEFF at both ends. Nothing inside the key changes.
2.  **Is it missing?** If no key was given, or nothing is left, it throws `ModelUnavailable` with the message for a missing key.
3.  **Does every character belong there?** Only visible ASCII characters are allowed, from `!` (U+0021) to `~` (U+007E). If the key has any other character, it throws `ModelUnavailable` with the message for a badly pasted key.

After that, only the clean key is used, in all three places: for Anthropic's package, for the header `authorization`, and to replace the key by `[key]` in Claude's text. No code after step 1 sees the key as it was given. If the third place used the given key, gap 1 would stay open without any sign.

A zero-width space (U+200B) at an end is not removed by `trim()`. Such a key is refused in step 3.

#### Errors

If Claude cannot be used, the reader throws `ModelUnavailable`. The table of its messages is in design 0001. One message is new, and the one for a missing key now also covers a key with only spaces and line breaks. The backticks are not part of a message:

| What happened | Message |
| :- | :- |
| No key, or only spaces and line breaks | The API key is missing. Put it in `ANTHROPIC_API_KEY`. |
| **A badly pasted key** | The API key has a character that does not belong there, such as a space, a line break, an accent or an invisible character. Paste it into `ANTHROPIC_API_KEY` again. If you no longer have it, create a new key in the Claude Console. |

The new message does not say "copy the key again", because the Claude Console shows a full key only once, when it is created. It also does not name the wrong character or its place, because that would say something about the key.

### What the environment cannot change

Anthropic's package reads settings from environment variables. Some of them could give away the key or a chat. So the reader sets in code what these variables could change:

| Variable | What it could do to the reader | Prevented since |
| :- | :- | :- |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN` | Make the package use another key than the one that the caller gave | card #1 |
| `ANTHROPIC_BASE_URL` | Send the key and the chat to another server | card #1 |
| `ANTHROPIC_LOG` | Print whole chats | card #1 |
| `ANTHROPIC_CUSTOM_HEADERS` | Replace the key, or add a second one. `createClaude` itself sets the two headers that can carry a key, `authorization` and `x-api-key`, and its values win. Other headers can still be added | card #1, but design 0001 did not name it |
| `ANTHROPIC_OPEN_TELEMETRY` and the three variables that start with `ANTHROPIC_OPEN_TELEMETRY_` | Put chats into traces | this card |

For the last row, `createClaude` gives the client of Anthropic's package the option `openTelemetry: false`. The package then does not read these variables, makes no trace at all, and sends no header for traces. No code of this project uses traces, so nothing is lost. If the bot needs them later, the code has to change.

The package knows more variables than these, for other ways to sign in and for features that the reader does not use. It reads the ones for signing in only if no key is given, which cannot happen here. On 28 December 2026, 15 of all these other variables were set with version 1.21.0, and the request stayed the same.

A new version of the package can bring new variables, and it will come: every week, GitHub's Dependabot looks for new versions and proposes them as a pull request. So a test records which variables are read, from just before `createClaude` is called until the answer is there. After this card there are two: `ANTHROPIC_CUSTOM_HEADERS`, and `ANTHROPIC_WEBHOOK_SIGNING_KEY`, which has no effect on a call. If a new version reads another one, the test fails, and so do the checks of that pull request. Somebody then finds out what the variable does, sets it in code if needed, and adds it to the list in the test, with a comment that says what it does. From then on, that list is the one to look at. The table above shows the state of this card.

The test covers a call that works and one that is refused. It does not see a variable that the package reads while it is loaded, before the test starts.

**Who sets the environment?** Only the owner, on the owner's computer. The danger is not an attacker, but a setting that was made for another program and is forgotten. That is why a header that has nothing to do with the key is accepted, and a chat in a trace is not.

### What Claude gets of the weekly plan

Each entry of `plan` is sent with `students`, `weekday` and `time`, in this order, and nothing else. The chat itself and the messages already work this way: only the fields that are named in `describeChat` are sent. The people are only names. If a caller gives only these three fields and in this order, the text for the model stays exactly the same.

### When Claude is not asked

After the check for mistakes in the chat, `readChat` looks at `newMessages`. If every new message is from the author `bot`, it returns a reading at once. This also covers an empty list. The reading is usable, `hide` is empty, and `events` has exactly this event:

```json
{ "result": "nothing", "person": null, "classAt": null, "cancelledBy": null, "amount": null, "month": null, "proof": null, "ask": null }
```

This loses no event. Every other result needs a proof, and a proof has to be a new message that is not from the bot. So `nothing` is already the only usable result for such a chat. Today, any other answer comes back as unusable.

Two things follow from this rule, and the caller has to know them:

*   **`nothing` does not show that messages were read.** If messages may be lost, for example because the bot was off, the caller must not take this reading as a sign that nothing happened. The brief says that a planned class counts as given and is charged if nobody writes about it.
*   **An empty `hide` does not show that there are no private texts.** Today the model looks for them in all messages of the chat, new and earlier. If Claude is not asked, nobody looks. For the messages from people, that is accepted: each of them was a new message once, and the model looked at it then. If that reading was unusable, card #9 treats all of its messages as private. For the messages from the bot, it may never happen. They are written by code of this project, so that code has to keep private texts out of them.

### How a wrong value is shown

`quote` makes a value safe to print. Every value in a reason goes through it, and also every value in an error about a mistake in the chat. Today it shows control characters as their code, for example `\u001b`. Now it does the same for three more groups of Unicode:

| Group | What it has | New |
| :- | :- | :- |
| `Cc` | control characters, for example U+001B | no |
| `Cf` | invisible characters for formatting, for example the ones that change the text direction, most zero-width characters, and the byte order mark | yes |
| `Zl`, `Zp` | the line separator U+2028 and the paragraph separator U+2029 | yes |

What stays as it is: other characters that are hard to see, such as the no-break space U+00A0, the variation selectors that many emoji have, the joiner U+034F, and the fillers U+3164 and U+2800. A wrong name with one of these can still look right. That is accepted, because a rule for them would also take common emoji apart. Emoji that are joined with U+200D look taken apart in a reason. Only the owner reads it, so that does no harm.

### Two equal payments

If an answer has two payments with the same person, amount, month and proof, both stay in the reading, as today. This card adds only a test, so that nobody changes it by mistake.

| Message from Ana | What happened | Payments in the answer |
| :- | :- | :- |
| `paguei 100` ("I paid 100") | One payment, and the model repeated it | Two equal ones |
| `mandei dois pix de 100` ("I sent two transfers of 100") | Two payments | Two equal ones |

The answers are the same, so code cannot tell them apart. Only the trainer can, because the trainer looks at the bank statement. Card #18 asks the trainer to confirm every payment, and nothing counts as paid before that. It already has the rule that the trainer gets only one question if a student mentions the same payment twice. So the reader passes on everything that the model found, and card #18 has to ask: was it one payment or two? What it has to know for that is in a [note on that card](https://github.com/erkos-hq/trainer-bot/issues/18#issuecomment-8163515823).

### What this changes in design 0001

Design 0001 stays as the description of card #1. This design adds a line at its top that points to this document, and adds `ANTHROPIC_CUSTOM_HEADERS` to risk S4. These parts of design 0001 are out of date:

| Part of design 0001 | Now |
| :- | :- |
| "The key" and "Errors": an empty or missing key is refused | The key is cleaned first, and a badly pasted key is refused too |
| "Calling Claude": the settings of the client | Tracing is off |
| `quote`: only `\p{Cc}` is replaced, with one code for each character | Four groups, with one code for each UTF-16 unit |
| `readChat` and risk S8: exactly one call for each reading | No call if nobody wrote anything new |
| "What the model receives": the plan | Only the three fields |

## Alternatives Considered

"Rejected by author" means that the owner chose between the options while this design was made. The reason is the technical one that was given with the options. "Not chosen in this design" means that the option was left out while writing. The decisions of the owner are listed in the [review of this design](reviews/0030.md).

### Alternative A: Refuse a key with spaces or line breaks around it, and clean nothing

*   **Pros**: One rule in place of two. A key that passes is sent exactly as it was given, so it is always replaced by `[key]`.
*   **Cons**: A line break at the end is easily pasted with the key, and removing it does no harm.
*   **Reason for Rejection**: Not chosen in this design: the card asks that such a key works.

### Alternative B: Accept every key that a header can carry

*   **Pros**: It is the exact wording of the card.
*   **Cons**: A header can carry `é`, so a key with this letter is sent. The owner finds out only when Claude refuses it.
*   **Reason for Rejection**: Rejected by author: a real key has only visible ASCII characters, so the narrower rule finds the mistake before anything is sent.

### Alternative C: Accept only keys that start with `sk-ant-`

*   **Pros**: It also finds a key of another service, and a whole pasted line such as `ANTHROPIC_API_KEY=...`.
*   **Cons**: If Anthropic changes the start of its keys, a valid key is refused until the code changes. The tests use `test-key`, so all of them would have to change.
*   **Reason for Rejection**: Rejected by author: a wrong key is refused by Claude anyway, with a message that says so.

### Alternative D: Keep the traces, but without the chat

The client can get `openTelemetry: { traces: { contentMode: 'metadata_only' } }`.

*   **Pros**: Traces would show times, the status and the number of tokens. The environment could not add the chat.
*   **Cons**: Nobody uses it. A later version of the package could add new fields to these traces, and somebody would have to notice.
*   **Reason for Rejection**: Not chosen in this design: nothing in this project collects traces, and with tracing off, a new field in a later version cannot carry the chat.

### Alternative E: Another set of hidden characters

Either only the characters that change the text direction, or a wider set with everything that is hard to see.

*   **Pros**: The narrow set is the exact wording of the card. The wide set also shows a no-break space or a filler in a name.
*   **Cons**: The narrow set needs a list of single characters, and zero-width characters stay invisible. The wide set also takes common emoji apart. And `quote` keeps only the first 80 characters, so less of the value would be shown.
*   **Reason for Rejection**: The narrow set was rejected by author, because one rule for all formatting characters also covers the invisible ones that do not change the direction. The wide set was not chosen in this design: only the owner reads the reasons, and the four groups cover all characters that reorder text and most of the invisible ones.

### Alternative F: An empty list of new messages is an error

*   **Pros**: If the caller loses messages or puts them into the wrong list, it stops at once. With the chosen rule, this mistake looks like "nothing happened".
*   **Cons**: Two rules instead of one, because messages from the bot alone are normal. The bot would have to check the list each time before it calls the reader.
*   **Reason for Rejection**: Rejected by author: a chat without a new message is normal, and not a mistake. The event `nothing` is also the only one that Claude could have given for such a chat. The warning for the caller is under "When Claude is not asked".

### Alternative G: The caller decides when to read

The reader always asks Claude. Card #7, which connects the reader to the groups in Telegram, makes sure that it is called only if a person wrote something.

*   **Pros**: No change in the reader.
*   **Cons**: If a caller forgets the rule, the bot pays for calls that can find nothing, or gets answers that are refused.
*   **Reason for Rejection**: Rejected by author: the reader already knows that a message from the bot is never a proof, so no caller can forget it there. A caller that measures or hides something still has to know that nobody looked. See the notes on the cards #9 and #25, under "Notes for later cards".

### Alternative H: Refuse the whole answer if it has two equal payments

*   **Pros**: It is what the card first asked for, before the owner changed criterion 7. The answer shows that the model may have misread the chat, so its other events are less certain too.
*   **Cons**: A true message such as `mandei dois pix de 100, e hoje não vou` is refused, and the cancellation is lost with it. The bot then has to ask Ana. The brief says that the time of her final reply decides if a cancellation was in time, so a late reply can cost her the class.
*   **Reason for Rejection**: Rejected by author: the trainer confirms every payment anyway, so a repeated one is no reason to lose the rest of the answer. This was the choice in the first draft.

### Alternative I: Code replaces two equal payments by one `not_clear` event for the trainer

*   **Pros**: The rest of the answer stays usable, and every caller is protected, not only card #18.
*   **Cons**: The answer of the trainer cannot settle it. If the trainer writes `isso, foram dois` ("yes, there were two"), the instructions for the model say that this is `nothing`, and both payments are lost without a sign. If the trainer writes `a Ana mandou dois pix de 100` ("Ana sent two transfers of 100"), the model gives two equal payments again, and the trainer is asked again.
*   **Reason for Rejection**: Rejected by author: it can lose real payments. This was the choice after the first stage of the review, until a later stage found these cases.

### Alternative J: Make two equal payments into one

*   **Pros**: The rest of the answer stays usable, and nobody is asked.
*   **Cons**: A real second payment disappears without a sign.
*   **Reason for Rejection**: Rejected by author: a person, and not code, has to decide if there was a second payment. An earlier draft of design 0001 had this rule and took it back for the same reason, see its [review](reviews/0001.md).

### Alternative K: Compare the variables of a new version by hand

*   **Pros**: No test that depends on the package. It cannot fail for a variable that has no effect.
*   **Cons**: Dependabot proposes new versions often, and somebody has to remember it each time. In card #1, the comparison by hand missed the variables for traces.
*   **Reason for Rejection**: Rejected by author: one look at a harmless variable costs less than a chat that gets out.

--------------------------------------------------------------------------------

## Non-Functional Requirements

### Risks and controls

The numbers continue those of design 0001, whose risks S1 to S15 still apply. Each risk gets a test, except where the table says how else it is checked. The table says what a test has to show. The Verification Plan has the exact cases.

| # | Who could do what, or what could go wrong | Control | Test |
| -: | :- | :- | :- |
| S16 | Somebody reads the API key in an error, because it was pasted with a space or a line break around it | The key is cleaned first. The clean key is the only one that is used after that, also to replace it by `[key]` | Keys with a line break, a space, a tab, U+00A0 and U+FEFF around them. The clean key is sent, and neither the message nor anything that Node prints for the error (`inspect` from `node:util`) has it |
| S17 | The owner pastes the key badly and does not understand the error, or a part of the key gets into the error | Only visible ASCII characters are allowed. The message is a fixed text that has nothing of the key | A key with one wrong character inside, for each kind. Nothing is sent, and the key is not in the error. A key with all 94 allowed characters is accepted |
| S18 | A setting that was made for another program puts whole chats of real people into traces, and everybody who can read the traces can read them | Tracing is off in code | With a trace collector registered and all variables set to record the content, no trace is started |
| S19 | A later card adds a price, a note or a health detail to the plan, and it goes to Claude without anybody noticing | Only three named fields are sent | An entry with more fields gives exactly the same text for the model as one without them |
| S20 | A student or the model writes a name with hidden characters, so that the owner reads something other than what is there | `quote` shows the characters of four groups as their code. A few other invisible ones stay, see "How a wrong value is shown" | Each character in the table of `quote` in the implementation plan, and any random text: the result has none of the four groups |
| S21 | Messages get lost, and the reading `nothing` looks like a sign that nothing happened. A class then counts as given and is charged | The reader cannot see this. The warning for the caller is under "When Claude is not asked", and there is a [note on card #7](https://github.com/erkos-hq/trainer-bot/issues/7#issuecomment-8163514506) | None for the lost messages. For the rule itself: no request, and the one event `nothing` |
| S22 | The model repeats a payment, the trainer confirms both, and the student owes too little | Not solved in this card. Before card #18, no payment counts, and the [note on card #18](https://github.com/erkos-hq/trainer-bot/issues/18#issuecomment-8163515823) says what it has to do | Two equal payments both stay in the reading, with the rest of the answer. This passes on today's code and has to stay so |
| S23 | A new version of Anthropic's package reads a new variable that sends or records chats | A test names the variables that the package may read during a call. A new version that reads another one fails the checks of its pull request | This is the test. On today's code it fails, because it finds the four variables for traces |
| S24 | A private text stays in a saved message, because `hide` was empty and nobody had looked | The reader cannot see this. The warning for the caller is under "When Claude is not asked", and there is a [note on card #9](https://github.com/erkos-hq/trainer-bot/issues/9#issuecomment-8163515199) | None for the private text. The rule itself is tested under S21 |

Tests use only invented data: the names Léo, Ana, Bruno and Carla, the name Paula for somebody who is not in the chat, and invented keys such as `test-key`.

### Cost

A chat without a new message from a person costs nothing. Without this card it would cost about US$0.001 with Haiku and US$0.02 with Sonnet, by the estimate in design 0001. No other cost changes.

### Deletes, migrations and permission changes

None. The reader writes no files and changes no data. To undo the card, revert the pull request. Once a real key is in use, a new fix is better than a revert, because the revert brings gap 1 back.

--------------------------------------------------------------------------------

## Detailed Implementation Plan

The code is TypeScript, and Node 26 runs it directly. The rules of the repo apply: imports have the ending `.ts`, types are imported with the word `type`, and in `src/` a function has a complexity of at most 10 and at most 60 lines.

No exported name is added, removed or renamed. The new tests use these: `createClaude` and `MODELS` from `src/reader/claude.ts`, and `readChat`, `describeChat`, `checkAnswer` and `quote` from `src/reader/read-chat.ts`. New functions are not exported, and no test uses them.

### Target Files to Create/Modify

#### 1. `src/reader/claude.ts` (Modify)

*   **Type / Scope**: The connection to Claude. Goals G1, G2 and G3.
*   **Proposed Changes**:
    *   A new function takes the key as it was given, `string | undefined`, and returns the clean key or throws `ModelUnavailable`. It works in the three steps under "The key".
    *   `createClaude` calls it first, and uses only its result: for `apiKey`, for the header `authorization`, and for `[key]`. The types of `createClaude` stay the same.
    *   The client gets `openTelemetry: false`, next to the other fixed settings.
    *   Two comments change: the one above `createClaude` also names a badly pasted key, and the one about environment variables also names traces.
*   **Rationale**: All three places have to use the same clean key. If one function returns the clean key, it is hard to use the given key by mistake.

#### 2. `src/reader/read-chat.ts` (Modify)

*   **Type / Scope**: The reader. Goals G4 to G6.
*   **Proposed Changes**:
    *   `describeChat` picks `students`, `weekday` and `time` from each entry of the plan, in this order.
    *   `readChat` returns the reading with the one event `nothing` if every new message is from `bot`. This comes after the check for mistakes in the chat, and before the call. An empty list is covered by the same condition. The reading is a new object each time.
    *   `quote` shows more characters as their code, see below.
    *   `checkAnswer` does not change.
    *   Change the comment "Points 1 and 2 of the spec: the form of the answer", so that it names design 0001 in place of "the spec". The other comments with numbers of points follow after it, and can stay.
    *   Two more comments change: the one above `quote` says "without control characters", and has to name all four groups. The one above `readChat` also says when the model is not asked.
*   **Rationale**: This file already checks the chat, describes it for the model and makes values safe to print. Each change belongs to one of these steps.

`quote` works in this order:

1.  It turns the value into JSON text. `undefined` becomes the text `undefined`.
2.  It replaces every character that matches `/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu` by its code: `\u` and four hexadecimal digits in small letters, for each UTF-16 unit. JavaScript stores a character above U+FFFF as two units, so it becomes two codes. Today's code writes only the first one. That was enough for `Cc`, but `Cf` has characters above U+FFFF, and each of them would lose its second code.
3.  It keeps the first 80 characters. The quotation marks count, and nothing shows that the text was cut.

What `quote` returns:

| Value | Result |
| :- | :- |
| `Paula` and then U+202E | `"Paula\u202e"` |
| `Pau`, U+200B and `la` | `"Pau\u200bla"` |
| U+2028 | `"\u2028"` |
| U+2029 | `"\u2029"` |
| U+FEFF | `"\ufeff"` |
| U+E0041 | `"\udb40\udc41"` |
| `Léo 💪` | `"Léo 💪"`, not changed |

#### 3. `tests/claude.test.ts` (Modify)

*   **Type / Scope**: Unit tests for S16, S17, S18 and S23.
*   **Proposed Changes**: New tests as in the Verification Plan. The test for S18 loads `@opentelemetry/api` itself, with `await import(...)`, and removes the trace collector with `trace.disable()` when it ends. At the top of the file, only types are imported from there.
*   **Rationale**: The file already runs Anthropic's real package with a fake `fetch`.

#### 4. `tests/read-chat.test.ts` (Modify)

*   **Type / Scope**: Unit tests for S19 to S22.
*   **Proposed Changes**: New tests as in the Verification Plan. Three existing ones change, because the rule for `quote` changes:
    *   "never returns a control character or more than 80 characters" checks all four groups.
    *   "keeps a short text readable" uses texts of at most 6 characters in place of 10. A character can now need 12 characters in the result, and 6 × 12 + 2 is less than 80. Its comment changes too.
    *   "escapes $name" checks that the reason has none of the four groups, and gets a case with U+202E.
    *   The first two of these tests use random characters, which are almost never hidden ones. So they also pick from a short list: U+001B, U+202E, U+200B, U+2028, U+2029, U+FEFF and U+E0041.
*   **Rationale**: With 10 characters, the second test could fail at random. Without the list, the first one would pass on today's code most of the time.

#### 5. `features/steps/read-chat.steps.ts` (Modify)

*   **Type / Scope**: The code that runs the scenarios. The new steps go into this file, because they share its state.
*   **Proposed Changes**:
    *   The new steps of `features/0030-harden-the-reader.feature`.
    *   The step "the chat is read at" catches an error in every scenario, and not only if Claude cannot be used. Three steps look at this error: "the reader stops with the message", "the API key is not in the message", and the new one about two people with the same name. If none of them ran, a hook after the scenario throws the error, and the scenario fails. Without that, a scenario of card #1 that checks only the request could pass although the reader stopped.
    *   The same step uses `createClaude` with a fake `fetch` if an earlier step set a key, a refusal by Claude, or the trace collector. In all other scenarios it uses the fake model, as today. The key and the answer of Claude can come from two steps, as in CUJ 1. The name `BrokenClaude` does not fit any more, because in CUJ 4 Claude works.
    *   **In the scenario for traces, the fake `fetch` gives the answer of the step "the model answers:"**, with `goodAnswer(JSON.stringify({ events, hide }))` from `tests/fake-fetch.ts`. That step comes later, so the answer is made when the request arrives. With the fake model, the package would never run, and the scenario would pass on today's code and prove nothing.
    *   A new step "the reader is created" only calls `createClaude`, and catches its error.
    *   The requests that reach the fake `fetch` are kept, so that one step can check which key was sent, and another can check that nothing was sent.
    *   The step that collects traces loads `@opentelemetry/api` itself, with `await import(...)`. It counts the started traces with a list, because `vi.fn` belongs to vitest. At the top of the file, only its types are imported. If a new version of Anthropic's package does not bring it any more, only this scenario fails, and not all of them.
    *   After each scenario, the trace collector and the variable `ANTHROPIC_OPEN_TELEMETRY_TRACES_CONTENT_MODE` are removed, before the hook throws an error.
*   **Rationale**: The scenarios need these steps. The scenarios of card #1 stay as they are and have to pass.

#### 6. Files created or changed together with this design, not by a task

*   `features/0030-harden-the-reader.feature`: one scenario or more for each Critical User Journey, tagged `@card-30`.
*   `docs/designs/reviews/0030.md`: the report of the design review.
*   `docs/designs/0001-read-one-chat.md`: one line at the top that points to this document, and `ANTHROPIC_CUSTOM_HEADERS` in risk S4.

No other file changes. `package.json` and `package-lock.json` stay as they are.

### Order of work

| Task | Who | Files |
| :- | :- | :- |
| 1 | Test engineer | `tests/claude.test.ts` |
| 2 | Test engineer | `tests/read-chat.test.ts`, `features/steps/read-chat.steps.ts` |
| 3 | Developer | `src/reader/claude.ts` |
| 4 | Developer | `src/reader/read-chat.ts` |

**After tasks 1 and 2, types and lint already pass without an error.** That is possible, because no exported name changes. The developer cannot change the tests, so an error that is found later sends the card back. At that point, only new and changed tests and scenarios fail. These new ones pass from the start, because they protect what has to stay:

*   the key with all 94 characters;
*   one request if a person also wrote;
*   `Léo 💪` in the table of `quote`, and "keeps a short text readable";
*   the two equal payments;
*   the scenario "A chat with a mistake still stops, also without a new message".

### Verification Plan

*   **Types and lint**: `npx --no -- tsc --noEmit` and `npx --no -- eslint .`
*   **Unit tests**: `npx --no -- vitest run --coverage`. The tests must run at least 90% of the lines, functions and statements in `src/`, and 85% of the branches.
*   **Scenarios**: `npx --no -- cucumber-js`
*   **Mutation testing**: `npx --no -- stryker run --mutate src/reader/claude.ts,src/reader/read-chat.ts`. The tool makes small changes in these files, and the tests must notice at least 75% of them. The factory runs it and checks the number in QA, after all tasks are done.

`tests/claude.test.ts` must show:

*   **S16.** These keys are tried: `test-key` with `\n` after it, with `\r\n` after it, with a space before it, and with U+FEFF and a tab before it and U+00A0 after it. Claude answers with the status 400 and the text `key test-key is not valid`. For each key, `authorization` is `Bearer test-key`, the message has `key [key] is not valid`, and what `inspect` from `node:util` prints for the error does not have `test-key`.
*   **CUJ 3.** Keys that have only spaces, tabs or line breaks give the message for a missing key, and nothing is sent.
*   **S17.** The key is `test-key`, then one of these characters, then `30`: a line break, a space, U+007F, U+00A0, `é`, U+200B and an emoji. For each key, `createClaude` itself throws, with the whole message. Nothing is sent, and what `inspect` prints for the error does not have `test-key`. The wrong character is never in the middle of `test-key`, because then this last check would always pass. The same message comes for `test-key` with U+200B at its end.
*   **S17, a correct key.** A key with all 94 characters from `!` to `~` is sent as it is.
*   **S18.** A trace collector is registered, and these variables are set: `ANTHROPIC_OPEN_TELEMETRY` to `true`, `ANTHROPIC_OPEN_TELEMETRY_PROPAGATION` to `true`, `ANTHROPIC_OPEN_TELEMETRY_TRACES_CONTENT_MODE` to `content`, and `ANTHROPIC_OPEN_TELEMETRY_TRACES_MAX_CONTENT_BYTES` to `1000000`. A call then starts no trace.
*   **S23.** The test starts to watch before it calls `createClaude`. It makes one call that works, and one that is refused with the status 400. Exactly these variables are read: `ANTHROPIC_CUSTOM_HEADERS` and `ANTHROPIC_WEBHOOK_SIGNING_KEY`.

`tests/read-chat.test.ts` must show:

*   **S19.** With the fields `price` and `note` in an entry of the plan, the text for the model is exactly the same as without them. It also contains the entry with its fields in the right order: `"plan":[{"students":["Bruno","Carla"],"weekday":"Monday","time":"19:00"}]`.
*   **S20.** Each example in the table of `quote`, and the three changed tests above.
*   **S21.** No request, and exactly the reading with one `nothing`: for no new message, for one message from the bot, and for two. If a person also wrote, there is one request.
*   **S22.** An answer with a payment, a `given` and the same payment again gives a reading with all three, in this order.

Hints for these tests. All were tried with the versions in this repo:

*   **A test of the header alone proves nothing for a line break after the key.** The header loses it by itself, so the test passes on today's code. Check the message too.
*   **The trace collector** is a small object. This call registers it: `trace.setGlobalTracerProvider({ getTracer: () => ({ startSpan, startActiveSpan }) })`, with `trace` from `@opentelemetry/api`. The call returns `false` if there is already a collector, so check that it returns `true`. `startSpan` returns `trace.wrapSpanContext({ traceId, spanId, traceFlags: 1 })`. `traceId` is 32 times the digit `1`, and `spanId` is 16 times the digit `1`. In the unit test, both functions are a `vi.fn`, and neither may be called. On today's code, `startSpan` is called. That shows that the test finds a trace if there is one.
*   **`@opentelemetry/api` is not in `package.json`,** and it does not have to be added. It is installed because Anthropic's package needs it. If a new version of that package does not bring it any more, the test and the scenario for traces fail, and so does the check of the types. Somebody then has to look at how the package makes traces.
*   **For S23, a `Proxy` around `process.env`** writes down every name that is read, and `process.env` is put back after the test. All names count, and not only those that start with `ANTHROPIC`. From the call of `createClaude` until the answer is there, the package reads no name that starts with anything else.
*   **For S19, the extra fields do not fit the type of an entry.** Written directly into the plan, they give the TypeScript error TS2353, which vitest does not show. Put the entry into a variable first, for example `const more = { ...entry, price: 160, note: 'dor no joelho' }`.
*   **For S21, the fake model answers `not_clear`** and not `nothing`. With `nothing`, today's code gives the same reading, and only the number of requests is different.
*   **In the scenarios, a badly pasted key has the same form as for S17.** The step "the API key is not in the message" looks for `test-key`, so what it checks stays the same.
*   **`{string}` in a step does not change `\u202e`.** The step gets these six characters, which is what the reason has to contain.

This plan was tried once before the approval. The results are in the [review of this design](reviews/0030.md).

--------------------------------------------------------------------------------

### Notes for later cards

What this design means for other cards is in comments on the cards [#7](https://github.com/erkos-hq/trainer-bot/issues/7#issuecomment-8163514506), [#9](https://github.com/erkos-hq/trainer-bot/issues/9#issuecomment-8163515199), [#18](https://github.com/erkos-hq/trainer-bot/issues/18#issuecomment-8163515823) and [#25](https://github.com/erkos-hq/trainer-bot/issues/25#issuecomment-8163516397). This card builds none of it.

### Additional Resources

*   [Design 0001](0001-read-one-chat.md), the reader
*   [The brief](../brief.md), version 7
*   Where a key is created, and that it is shown only once: https://platform.claude.com/docs/en/get-api-key

--------------------------------------------------------------------------------

*Drafted with EGM*
