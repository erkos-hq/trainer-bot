# Start the bot and answer only the trainer

*   **Author:** ealmachado-eng
*   **Status:** Waiting for the owner's approval
*   **Date:** 2026-12-30
*   **Card:** [#2](https://github.com/erkos-hq/trainer-bot/issues/2)

--------------------------------------------------------------------------------

## Overview

The trainer bot will read the Telegram chats between a personal trainer and the students, and work out what happened: a class was given, missed, cancelled or moved, or somebody paid. So far, `main` has only the part that reads one chat with Claude. The factory's own script for alerts, `factory/notify.mjs`, sends messages with another bot and has nothing to do with this one.

This card builds the first running bot. The owner starts it on a Mac mini. It answers one account, the trainer, only in a private chat and in Brazilian Portuguese. Everybody else gets no answer.

The bot cannot record anything yet, and its only answer says so. Later cards use three things from this card: the program connects again by itself, it answers a message before it confirms it, and it knows who the trainer is.

The bot needs two settings: its key, and the number of the trainer's Telegram account. `README.md` explains how the owner gets both and sets up the bot.

This card does not depend on card #26, which hides private data and is being built on another branch.

### What is built, and what is new

This is the second version of this design. The first one was approved and built on 29 December 2026. All tests and the code review passed. The security review failed because of the setup in the design, not because of the code: the bot's own macOS account ran Node from a folder that the owner's account can change. The agents work in the owner's account. So a program there could have read the bot key.

| Part | State |
| :- | :- |
| `src/bot/`, `src/start-bot.ts`, `package.json`, the scenarios and their steps, and all tests of the bot | Built on this branch, last commit `02b721c`. They stay, except for the files in the next lines |
| `src/bot/telegram.ts` | One change: text from Telegram is cleaned before it is shown (goal G11) |
| `README.md` | Replaced. The new text is in this design |
| `tests/telegram.test.ts` | New cases for the change in `telegram.ts` |
| `tests/readme.test.ts` | New file. It compares the commands in `README.md` with the ones in this design |

This document describes the whole card, so that a reader does not need the first version.

### Words used in this document

| Word | Meaning |
| :- | :- |
| Card | One piece of work in the list of the project on GitHub, with a number |
| Factory | The way this repo builds software. Agents write the tests and the code from this document, and the owner approves. It is described in `factory/FACTORY.md` |
| Agent | An AI model that does one step in the factory. It must not have the bot key |
| Test engineer, developer, reviewers | Agents with one role each. The test engineer writes the tests first, the developer then writes the code, and the reviewers check it without knowing how it was made |
| Owner | The person who runs this project, approves this document, and starts the bot on the Mac mini |
| Owner's account | The macOS account in which the owner and the agents work. It is an administrator |
| Bot's account | A second macOS account on the same Mac, only for the bot. In the examples it is `trainerbot` |
| Trainer | The personal trainer. There is exactly one. In the examples it is Léo. Ana is a student, and Paula is a stranger |
| Bot key | The secret text that lets a program act as the bot. Telegram's own bot @BotFather gives it to the owner. It is in `.env` as `TELEGRAM_BOT_TOKEN` |
| Account number | The number that Telegram gives to each account. It never changes, and a @username can. The trainer's is in `.env` as `TRAINER_TELEGRAM_ID` |
| `.env` | A file with settings in the bot's folder on the Mac mini. Git ignores it |
| Private chat | A chat with only one person and the bot in it |
| Fetch | To ask Telegram for the messages that wait for the bot. The bot asks, and Telegram responds as soon as a message is there, or with an empty list after 50 seconds. This is called long polling. The command `git fetch` is something else, and so is Node's function `fetch`, which makes every call |
| Confirm | To tell Telegram that a message is done. Telegram then deletes it from the waiting list. The bot does it with the next fetch. A message that is not confirmed comes again |
| Message number | Telegram gives each new message for the bot a number, the `update_id`. It is normally higher than the one before. The exception is under "How a message flows". A fetch with the number after the last message, sent as `offset`, confirms all messages before it |
| Waiting message | A message that Telegram has and the bot has not confirmed. Telegram keeps it for 24 hours at most |
| Webhook | The other way to get messages: Telegram calls a public address |
| Terminal | The window in which the owner starts the bot. The bot writes its lines there |
| Fake `fetch` | Code in the tests that takes the place of the network, so that no test calls Telegram |
| Commit | One saved change of the code, with its own number |
| `main` | The version of the code on GitHub that counts |
| Merge | To take a change into `main`. In this project, the owner does it |
| Link | A small file that only points to another file |
| The look | The owner looks at the code before the bot's account runs it. See "The look at the code" |
| Author | In "Alternatives Considered", the owner |
| Root | The user of macOS that may do everything. Normally, a program becomes root only with an administrator's password |
| Helper program | A program of another company that macOS starts in every login session, for example for a mouse |
| The brief | `docs/brief.md`, the description of the whole project |

--------------------------------------------------------------------------------

## The Problem

**Anyone on Telegram can write to a bot.** If the bot does not know who the trainer is, a stranger could later set prices or read reports. So the bot has to know this before it can do anything else.

Seven more problems:

1.  **The trainer's account number is hard to find, and a wrong one is hard to notice.** A normal profile in Telegram does not show it. If the wrong number is set, the bot answers a stranger and not the trainer, and neither of them gets an error.
2.  **An answer can mislead.** The bot records nothing yet. If the trainer writes `a Ana pagou 500` (Ana paid 500) and gets a friendly answer, the trainer can believe that it was saved.
3.  **The connection will break.** The Wi-Fi goes away, or Telegram has a problem. Nobody sits next to the machine to start the bot again.
4.  **Messages can get lost.** If the bot confirms a message and then stops before it answers, the message is gone.
5.  **The bot key is in the address of every call to Telegram.** An error that prints the address gives the key away. Whoever has the key can read what is written to the bot and answer in its name.
6.  **The bot runs on the Mac on which the agents work.** A separate macOS account keeps their programs away from the key, but only if this account starts nothing that they can change. The first version of this design missed that.
7.  **The bot's account runs whatever is in `main`.** GitHub does not ask for an approval before a merge, and the programs in the owner's account can use the owner's GitHub login. So a harmful program could bring its own code into `main`, and the next update of the bot would run it in the account that has the key.

## Goals

*   **G1. The trainer gets an answer.** Whatever the trainer sends to the bot in private, at any hour, it answers with one fixed text in Brazilian Portuguese. The text says that nothing is recorded yet.
*   **G2. Everybody else gets silence.** The bot does not answer other accounts. It does not answer in groups, not even the trainer. About these messages, the terminal shows only how many private ones were ignored. It does not show who wrote or what they wrote.
*   **G3. A setting that is missing, has a wrong form, or is refused by Telegram stops the bot with a clear message.** The message says what to do. If the number belongs to another account, the bot does not stop, because it cannot know that the number is wrong. A line in the terminal helps to notice it.
*   **G4. The bot goes on after a lost connection.** It also starts when there is no connection. It tries again until Telegram can be reached, and nobody has to start it again. The terminal gives a short reason.
*   **G5. A private message from the trainer is confirmed only after the answer was sent**, or after Telegram refused the answer and a new try does not help. So a message that Telegram still has does not get lost when the bot stops. Messages that arrive together, for example after the bot was off, normally get one answer.
*   **G6. Only one copy of the bot runs.** Here, a copy is a bot that runs. If a second copy starts, one of the two stops and says so. Normally the newest one stays.
*   **G7. The program does not show the bot key.** If the bot is started with the command from `README.md`, or with `npm start`, the secret part of the key, which is the part after the colon, is in no line in the terminal and in no error.
*   **G8. The automated tests never call Telegram.**
*   **G9. No program in the owner's account without Full Disk Access can open `.env`, the file that has the bot key in it.** macOS refuses it. The bot's account starts nothing that such a program can change, except the code in `main`, and G10 is about that. Some ways to the key remain. They are listed under "What is promised, and what remains".
*   **G10. The owner looks at the code before the bot's account runs it.** This holds for the first copy and for every update. The owner sees all code that the bot loads, and an update brings exactly the version that the owner looked at.
*   **G11. Text from Telegram cannot send a line break or a control character to the terminal.**

The card is done when all checks in the Verification Plan pass. The only exception is owner check 12, which needs a backup of the Mac.

## Non-Goals

*   Groups. Later cards register a group (card #3), leave groups that are not registered (card #4) and read them (cards #5 and #7).
*   More than one trainer, students, prices and the weekly plan.
*   Understanding what the trainer writes. Nothing goes to Claude.
*   Storing anything. The program writes no file and has no database.
*   Downloading photos, voice messages, videos or stickers. The trainer gets the same answer for them as for a text.
*   Answering an edited message.
*   The silence between 23:00 and 6:00. It is for messages that the bot starts, and in this card the bot starts none.
*   Finding the trainer's account number with a command of the project. `README.md` explains the way on Telegram's website.
*   Starting the bot again after the Mac restarts (card #21), and the warning that messages were lost after more than 24 hours (card #22).
*   Protection against somebody who can use the trainer's phone or Telegram account. For the bot, this person is the trainer.
*   Protection against somebody who has an administrator's password of the Mac. The owner's account stays an administrator.
*   Protection against a program that deceives the owner on the screen of the owner's account, for example with a false lock screen.
*   Proof that a change in `main` is harmless. The owner can notice a change that is out of place, but not one that was made to look harmless.
*   Changes to the factory or to the rules of GitHub, such as an approval before each merge.
*   Packages from npm in the bot's account. The bot needs none. The first card that needs one has to look at the setup again.

## Open Questions

*   None.

## Critical User Journeys (CUJs)

Each of the journeys 1 to 12 has one scenario or more in `features/0002-answer-only-the-trainer.feature`. The three owner journeys after them happen on the Mac, on the phone and on GitHub, and no automated check can do them. They are part of the owner checks in the Verification Plan: owner journey 1 is check 3, owner journey 2 is check 10, and owner journey 3 is check 11. Three goals are not in a journey: R11 covers G8, R19 covers G11, and check 1 covers the first copy in G10.

"The answer" is always this text:

> Oi! Estou funcionando, mas ainda não anoto nada. Por enquanto, continue anotando aulas e pagamentos como você já faz.

In English: "Hi! I am working, but I do not write anything down yet. For now, keep noting classes and payments as you already do."

### CUJ 1: The trainer writes to the bot (G1)

*   **Given**: the bot runs, and Léo is the trainer.
*   **When**: Léo writes `a Ana pagou 500` to the bot in private.
*   **Then**: Léo gets the answer, once.
*   **And**: it is the same at 23:30, and for a photo, a voice message or a sticker.
*   **And**: if Léo edits the message later, there is no second answer.

### CUJ 2: Somebody else writes to the bot (G2)

*   **Given**: the bot runs, and Léo is the trainer.
*   **When**: Paula writes to the bot in private.
*   **Then**: nothing is sent to Telegram for her.
*   **And**: the terminal says that one private message from another account was ignored, and what to do if the trainer gets no answer. It shows nothing about Paula or her text.
*   **And**: more such messages in the same hour do not add a line. The next line comes as soon as a fetch ends after the hour is over, also if nobody has written since. It has the count of these messages.

### CUJ 3: The trainer writes in a group (G2)

*   **Given**: somebody added the bot to a group in which Léo is.
*   **When**: Léo writes in the group.
*   **Then**: the bot does not answer, not in the group and not in private.
*   **And**: the terminal shows nothing.

### CUJ 4: A setting is missing or has a wrong form (G3, G7)

*   **Given**: the bot key is missing or badly pasted, or the trainer's account number is missing or not valid.
*   **When**: the owner starts the bot.
*   **Then**: it stops at once with a message that says what is wrong and what to do. Telegram was not called.
*   **And**: the bot key is not in the message.

### CUJ 5: Telegram refuses the bot key (G3, G7)

*   **Given**: the bot key has the right form, but Telegram does not accept it.
*   **When**: the owner starts the bot, or the key becomes invalid while the bot runs.
*   **Then**: the bot stops with a message that says so, without the key.

### CUJ 6: The number of a wrong account is set (G3)

*   **Given**: the bot runs, and the owner has set Paula's account number in place of Léo's.
*   **When**: Léo writes to the bot in private.
*   **Then**: Léo gets no answer.
*   **And**: the terminal says that a private message was ignored, and that the owner should check the account number.

### CUJ 7: The connection is lost and comes back (G4)

*   **Given**: the bot runs, and Telegram cannot be reached for a while.
*   **When**: the connection comes back.
*   **Then**: the bot goes on by itself, and answers what Léo wrote in the meantime.
*   **And**: the terminal said once that Telegram cannot be reached and why, and once that it is back.
*   **And**: it is the same if Telegram refuses a fetch with a status that the bot does not know.

### CUJ 8: There is no connection at the start (G4)

*   **Given**: the Wi-Fi is not ready yet.
*   **When**: the owner starts the bot.
*   **Then**: it says that Telegram cannot be reached, and keeps trying. When the connection is there, it runs.

### CUJ 9: Messages waited while the bot was off (G5)

*   **Given**: Léo wrote three messages while the bot was off for two hours.
*   **When**: the owner starts the bot.
*   **Then**: Léo gets the answer once.

### CUJ 10: The connection breaks before the answer is sent (G5)

*   **Given**: Léo wrote a message, and the bot has fetched it.
*   **When**: the connection breaks before the answer is sent.
*   **Then**: the bot tries again, and Léo gets the answer when the connection is back.

### CUJ 11: Telegram refuses the answer, and a new try does not help (G5)

*   **Given**: Léo wrote a message and then blocked the bot.
*   **When**: the bot sends the answer.
*   **Then**: the terminal says that Telegram did not accept the answer, without Léo's text.
*   **And**: the bot goes on with the next message.

### CUJ 12: A second copy starts (G6)

*   **Given**: the bot runs in one terminal and waits for messages.
*   **When**: the owner starts it in another terminal.
*   **Then**: the older one stops and says that another copy has taken over. The new one runs.
*   **And**: if somebody has set a webhook for the bot, it also stops, with a message of its own.

### Owner journey 1: A program in the owner's account looks for the key (G9)

*   **Given**: the bot's account is set up as in `README.md`.
*   **When**: a program in the owner's account opens a file in the home folder of the bot's account.
*   **Then**: macOS refuses it with `Permission denied`.

### Owner journey 2: The owner updates the bot (G10)

*   **Given**: the bot runs, and there is something new in `main`.
*   **When**: the owner follows "Get a new version" in the bot's copy of `README.md`.
*   **Then**: the owner sees every new merge and every change in the code of the bot, and five commands show if the bot would load something else, before anything new runs.
*   **And**: if something is out of place, the owner stops there. The old version continues to run.
*   **And**: if all is in order, the bot's account gets exactly this version.

### Owner journey 3: Somebody may have the bot key (G9)

*   **Given**: the bot has stopped with a message that says so, or the owner fears it for another reason.
*   **When**: the owner follows "If somebody may have the bot key" in `README.md`.
*   **Then**: the owner ends the old key on the phone, and it stops working.
*   **And**: the owner looks for the way on which somebody got the key, before a new key is put on the Mac.
*   **And**: if the way is not found, if somebody else could know the password of the bot's account, or if something harmful ran in it, this account is deleted and made again before that.

## Technical Plan (Architecture)

The parts of the program are built, and only `src/bot/telegram.ts` changes. Two sections are new: "Text from Telegram in the terminal" and "The bot's account". All others describe what is built, except where they mention the cleaning of Telegram's text or the rule for the @username. The [report of the review](reviews/0002.md) says how this plan was reviewed and tried.

### The parts

```text
 node, with the settings from .env
     |
 src/start-bot.ts                 passes in the settings and the network
     |
 src/bot/program.ts               real clock, terminal, end of the program
     |        \
     |         src/bot/settings.ts          checks the two settings
     v
 src/bot/bot.ts                   fetch, handle, confirm
     |        \
     |         src/bot/keep-trying.ts       tries again after a lost connection
     v
 src/bot/telegram.ts              the only file that calls Telegram
     |
 https://api.telegram.org
```

Short names in this document: G with a number is a goal. T and S with a number are texts under "What the terminal shows". R with a number is a line under "Risks and controls". A with a number is a line under "What this account runs, opens or trusts".

| File | What it does | What it does not know |
| :- | :- | :- |
| `src/bot/telegram.ts` | Three calls to Telegram. Turns every response into data or into one of three errors. Keeps the bot key out of the errors, and cleans Telegram's text | Who the trainer is |
| `src/bot/keep-trying.ts` | Repeats a call until Telegram responds. Says once that the connection is lost, and once that it is back | What the call does |
| `src/bot/bot.ts` | The loop: fetch, handle, confirm. Decides who gets an answer, and sends it | The bot key |
| `src/bot/settings.ts` | Checks the bot key and the trainer's account number, and has the texts S1, S2, S4 and S5 | The network |
| `src/bot/program.ts` | Connects the parts, writes to the terminal, and ends the program after a stop | How the bot works |
| `src/start-bot.ts` | Starts the program with the settings from the environment and Node's `fetch` | Everything else |

Everything that a test has to control is passed in: the settings, the network, the clock and the terminal. `fetch` is a required parameter in every function, not an optional one as in `src/reader/claude.ts`. A test that forgets the fake does not pass the type check. Only `src/start-bot.ts` passes in the real `fetch`, see R11.

### How a message flows

1.  The bot fetches.
2.  The bot looks at every message in the list and decides who wrote it, see "Who gets an answer".
3.  If at least one message is from the trainer in private, the bot sends the answer, once.
4.  The bot fetches again. This call has the message number after the last one, and that confirms all messages before it.

**Answer first, then confirm.** If the bot stops between step 3 and step 4, the message comes again at the next start, and the trainer gets one more answer. The same happens each time that Telegram sent the answer, but its response to the bot got lost, because the bot then sends the answer again. Both are accepted. In the other order, the answer could be lost, and later cards would lose a cancellation in the same way.

**One answer for each fetch.** The same rule applies to messages that waited while the bot was off and to messages that arrive just now. The program could compare the time of each message with its own start, but one rule is simpler, and one more equal answer does no harm. The effects:

*   Messages that waited get one answer together. Telegram gives out at most 100 at a time, so for more than 100 there can be more than one answer.
*   Two messages that the trainer sends quickly one after the other get one or two answers, depending on the moment.

**After an empty list, the next call has no message number.** Telegram then gives out everything that is not confirmed. If a bot gets no message for a week, Telegram may continue with a lower message number, and an old one could then hide new messages.

The loop does its work in order and waits for each step. That is enough for a fixed answer.

### Who gets an answer

The function `authorOf` looks at a message and returns one of three results.

| Message | Result | What happens |
| :- | :- | :- |
| In a private chat, and the author's account number is the trainer's | `trainer` | The answer, for every kind of message: text, photo, voice, sticker, `/start` |
| In a private chat, from any other account | `other` | Nothing is sent. It is counted for the terminal |
| In a group, from anybody, also the trainer | `null` | Nothing |
| Not a complete message, for example without an author | `null` | Nothing. It is confirmed like the others, so it does not come again |

The author is known only by the account number that Telegram gives. A name or a @username never counts, because everybody can choose their own. The text of a message is not passed on by `src/bot/telegram.ts`, because nothing needs it yet.

The bot asks Telegram only for new messages (`allowed_updates` is `["message"]`). Edited messages, taps on buttons and all other kinds do not arrive, except some from before the first call. Those count as not complete. The setting goes with every call, because Telegram otherwise uses the one from the last call.

### The calls to Telegram

Each call is a `POST` to `https://api.telegram.org/bot<bot key>/<method>` with a JSON text. It follows no redirect, because a redirect could send the content of a call to another address.

| Method | Content | Used for | Time limit |
| :- | :- | :- | -: |
| `getMe` | `{}` | The @username of the bot, for the first line | 15 s |
| `getUpdates` | `timeout`, `allowed_updates`, and `offset` if there is one | Fetch and confirm | 60 s |
| `sendMessage` | `chat_id`, which is the trainer's account number, and `text` | The answer | 15 s |

The bot fetches with a `timeout` of 50 seconds, which is the most that Telegram's published source allows. So the time limit of the bot for this call is 60 seconds. Without a limit, a connection that broke without an error, for example after the Mac slept, could keep the bot waiting for minutes. The limit also covers a response that starts and never ends.

### Errors

Every failed call becomes one of three errors:

| Error | Meaning | When |
| :- | :- | :- |
| `TryAgain` | Temporary. Has a short reason, and the number of seconds to wait if Telegram gave one | See the next table |
| `BotStop` | The program has to end. Its text is for the owner | 401 or 404: the bot key was refused. 409: another copy, or a webhook |
| `Refused` | Telegram did not accept the answer to the trainer | Any other status below 500 for `sendMessage`, for example 400 or 403, but not 429 |

| Reason in `TryAgain` | When |
| :- | :- |
| `no connection` | No connection, or a redirect. If Node's error has a code of only capital letters, digits and `_`, this code is added, for example `no connection, ENOTFOUND` |
| `no response in time` | The time limit ended the call |
| `status <number>` | Telegram's own response with any other status, for example 429 or 502. For `getMe` and `getUpdates` also the ones below 500, for example 400 |
| `unreadable response` | Everything that is not Telegram's own response in the expected form, whatever its HTTP status |

A response is Telegram's own only if it is a JSON object in which `ok` is `true`, or `ok` is `false` and `error_code` is a number. "Status" in this document always means this `error_code`, and never the HTTP status. So an error page from a server between the bot and Telegram does not stop the bot, even if its HTTP status is 401. If `ok` is `true` but the content of `getMe` or `getUpdates` does not have the expected form, the response is unreadable too. That covers a @username that breaks the rule under "Text from Telegram in the terminal", and a list with an entry without a message number. Without the rule for the list, the bot could never confirm this entry, and would fetch it again and again without a pause. For `sendMessage`, `ok: true` is always a success, whatever the content. Otherwise the bot could send the same answer again and again.

What happens then:

*   **`TryAgain`**: the same call is repeated, after 1, 2, 4, 8, 16, 32 and then always 60 seconds. If Telegram asks for a longer wait, the bot waits longer, but at most one hour. Node's timer runs out at once if the number is very large, so the wait needs an upper limit. A failure for which Telegram asked for a longer wait also counts as one step in the row. After a call that worked, the row starts at 1 second again. A `Refused` counts as such a call, because Telegram responded: the connection is back, and T3 is shown before T5.
*   **`Refused`**: one line in the terminal, and the bot goes on. The trainer may have blocked the bot. If the bot tried again, it would never get to the next message.
*   **`BotStop`**: the program shows its text and ends.
*   **Anything else** is a mistake in the code. The program ends with Node's own error. No error of a call to Telegram gets there.

Only the statuses 401, 404 and 409 stop the bot. Any other one does not, because one such response in the night would otherwise end a bot that worked for hours. The price is that a mistake in the code of a call can look like a lost connection. If T3 does not come although the internet works on the Mac, the owner opens a card.

### Only one copy

If a copy waits for messages and another one starts to wait too, Telegram ends the call that was already waiting, with the status 409. The new call goes on. This was read in the source of the server that Telegram publishes, see "Additional Resources", and was not tried. Owner check 6 shows if it is true. So the older copy stops, and the newest one runs.

*   There is an exception. If the older copy is not waiting at this moment, for example because it pauses after a failed try, its next call ends the newer copy.
*   According to the same source, the bot is not stopped by its own old call after a lost connection. The 409 goes to the old call, and nobody listens to it any more.
*   If the owner then closes the new terminal, no bot runs. The message of the older copy says that another one has taken over.
*   A webhook also gives 409. Telegram's text then has the word `webhook`, in small or capital letters, and the bot shows another message.
*   **S6 and S7 can also mean that somebody else has the bot key.** Whoever fetches the messages with it, or sets a webhook, stops the owner's bot in the same way. So both texts say it, and `README.md` says what to do. Somebody who only sends messages as the bot causes neither.

### The settings

The start command has the option `--env-file-if-exists=.env`. Without `-if-exists`, Node itself would stop with `.env: not found`, before the program can say what to do. If a setting is also set in the shell, the one in the shell counts.

**The bot key** is cleaned with `trim()`. It must then have the form digits, a colon, and after it only letters from `a` to `z` and `A` to `Z`, digits, `_` or `-`. This check is stricter than the one for the Claude key, because the bot key becomes a part of an address. A `/`, `?` or `#` in it would change which address is called.

**The trainer's account number** is cleaned with `trim()`. It must then have only digits, not start with 0, and be a number for which `Number.isSafeInteger` is true. The bot's own number is refused. It is the part of the bot key before the colon, and easy to paste by mistake.

The bot key is checked first, then the trainer.

### The program does not show the bot key

*   `src/bot/telegram.ts` is the only file that puts the key into an address.
*   When a call fails, the original error is thrown away. A new one with a reason from the table under "Errors" takes its place. Node's error can contain the whole address.
*   Telegram's own text can be shown to the owner. The secret part of the key is replaced by `[key]` first.
*   With the variable `NODE_DEBUG` set to `fetch`, `undici` or `*`, Node prints the address of every call. Code cannot switch this off after the start. So the start command empties this variable: `NODE_DEBUG= node ...`. It is the same command in `package.json` and in `README.md`. Whoever starts `src/start-bot.ts` with another command does not have this protection.

### Text from Telegram in the terminal

Two texts from Telegram reach the terminal: the @username of the bot in T1, and Telegram's own text in T5. Without a rule, a line break or a control character in them could write a line that looks like one of the bot, or hide one, for example S6. Only somebody who can change Telegram's responses between Telegram and the Mac could do this, and that person already sees the key. A long text still goes on in the next line of the window.

*   **Telegram's own text** goes through these steps, in this order:
    1.  The secret part of the key becomes `[key]`.
    2.  For the status 409, the bot looks for the word `webhook`.
    3.  Each control character, each invisible formatting character, and each line or paragraph separator becomes one space.
*   **Replaced and not removed.** If the characters were removed, two parts of the key could come together after step 1.
*   **The @username** must have 1 to 32 letters from `a` to `z` or `A` to `Z`, digits or `_`. Any other name is an unreadable response. The secret part of a real key is longer than 32 characters, so it does not fit into this place.

### The bot's account

The bot has its own macOS account. The owner's account and the agents in it are on the same Mac. A separate account alone is not enough: the first version of this design had one, and still ran a Node that the owner's account can change.

The facts about this Mac were read or tried on 29 and 30 December 2026. On another Mac, they have to be checked again.

#### What is promised, and what remains

> No program in the owner's account without Full Disk Access can open `.env`, the file that has the bot key in it. macOS refuses it.

This holds because the home folder of the bot's account is locked, and because this account starts nothing that such a program can change, except the code in `main`. The owner looks at that code first.

**The design protects against a program in the owner's account that works on its own.** Such a program can read and change files, use the network, use the owner's GitHub login, and read what other devices show on this Mac.

**It does not protect against a program that deceives the owner on the screen.** The owner decided on 30 December 2026 to accept this for now. The question comes back before the bot reads real chats, see "Notes for later cards".

These ways to the key remain:

1.  **An administrator's password.** With it, a program can become root and read everything. The owner's account is an administrator, so a program there only needs to show a window that asks for the password. The owner decided to keep this account as it is. `README.md` says when a password is expected.
2.  **The password of the bot's account.** With it, a program in the owner's account can become this user. It could show a picture of the lock screen and wait until the owner types the password.
3.  **A harmful change in `main` that the owner did not recognise.** See "The look at the code".
4.  **The Telegram account that owns the bot.** @BotFather shows the key to everybody who is logged in to it.
5.  **A program that already runs as root, or a security hole in macOS.** Some programs of other companies on this Mac run as root, for example for updates.
6.  **The disk of the Mac, or a backup of it, in other hands.**
7.  **A program with "Full Disk Access" in the owner's account.** The owner switches this access off for the Terminal and for the apps in which agents work. On 30 December 2026, no app had it. An app that gets it later, for example one for backups, opens this way again.
8.  **A new helper program of another company.** It can come with an update, without a question. It then runs in the bot's account from the next login until the owner does "Check the Mac".

#### What this account runs, opens or trusts

The rule is: **the bot's account starts nothing that a program in the owner's account can change.** There is one exception, the code in `main` (A5). The owner looks at it first. "Nobody" in this table means: only root. The ways to become root are the points 1 and 5 above.

| # | What | Who can change it | Control |
| -: | :- | :- | :- |
| A1 | Programs of macOS: the shell, Safari, `git`, `nano`, `find`, `ps` | Nobody. `/usr/bin/git` starts the real `git` in `/Library/Developer/CommandLineTools`. The setting that chooses this folder belongs to root too | `which` must show `/usr/bin` for `git` and `nano`, and `xcode-select -p` must show the right folder |
| A2 | `node` in `/usr/local` | Nobody, if it comes from the installer of nodejs.org | Always this installer. Its certificate must be issued by Apple for the Node.js Foundation. Never Homebrew, because its folder belongs to the owner's account. A command finds files and folders in `/usr/local` that do not belong to root, that a group or everybody can write, or that have special permissions |
| A3 | Helper programs that macOS starts in every session | Nobody can change the programs. But one of them has a settings file that everybody can write, and all of them could read `.env`. A new one can come with every program that the owner installs | They are switched off in this account before the key exists, and again after such an installation. A command shows that none of them runs. They already ran at the first login, so "Check the Mac" also looks for what they could have left, see A17 |
| A4 | Programs that run as root | Nobody can change them. Programs in the owner's account may be able to give them orders | None. This is point 5 of what remains |
| A5 | The code of the bot, `src/start-bot.ts` and `src/bot/` | Whoever can bring a change into `main`, so also a program in the owner's account. The disk of the Mac does not tell upper and lower case apart, so a file `src/Bot/settings.ts` takes the place of `src/bot/settings.ts` | The look, for the first copy and for each update. Its second command finds such names. No package from npm is installed |
| A6 | npm, with `package.json`, `.npmrc` and `node_modules` | A change in `main` | **Not used.** The bot is started directly with Node. With `npm start`, a file `node_modules/.bin/node` in the project would run in place of the real Node, and `.npmrc` could name another shell or another settings file |
| A7 | `.env` | Only this account. But a change in `main` could contain a file with this name, and git replaces an ignored file without a question. Such a file could also make Node load other code | The second command of the look finds it. The command for the update refuses to replace the file, with `--no-overwrite-ignore`. In the setup, the file must be empty when the owner opens it for the first time |
| A8 | The commands in `README.md`, which the owner copies | The same as A5. Also, a program with the owner's GitHub login can change which branch the front page of the project shows, and a file `.github/README.md` would be shown before the right one | The owner opens the file `README.md` in `main` with its exact address, and never the front page. Before that, the owner looks at the history of this file: the newest change must be one that the owner merged. The code is copied with `--branch main`. After that, the owner follows only the copy in the bot's folder, which is the version from the last look |
| A9 | Telegram's website | Telegram | The owner copies the address from `README.md`, and logs out at the end |
| A10 | The Telegram account that owns the bot | Every device that is logged in, whoever can log in, and whoever sees the phone. An iPhone with the same Apple Account can show its messages and its screen on the owner's Mac | See "The Telegram account that owns the bot" |
| A11 | The password of this account | Whoever knows it | The first one is long and is used only until the first login. The owner changes it in the bot's account to another long one, writes it on paper, and does not save it. After that, a restart of the Mac ends every program that somebody could have started with the first one. A false lock screen can still take the password, see point 2 above |
| A12 | An Apple Account, if one is signed in here | Other devices with the same Apple Account can share the clipboard and saved passwords | None is signed in |
| A13 | The home folder | Only this account. But other accounts can read parts of a new home folder | `chmod 700 ~` is the first command. It also protects what later cards store in this folder |
| A14 | The text of a running command | Nobody can change it, but every account can read it | The key is never part of a command. It is typed or pasted in `nano` |
| A15 | Apps in `/Applications`, and files in `/Users/Shared` | The owner's account can add new ones without a password, also a false Terminal or a false Safari | The setup needs only the Terminal, Safari, System Settings and Apple's Installer, which belong to macOS. The owner opens the Terminal once in its real folder and keeps it in the Dock, opens Safari only from the Dock and System Settings from the Apple menu, and opens the installer with its full path |
| A16 | Folders in `/Library` from which every account loads plug-ins, input methods and fonts, and plug-ins inside apps | Nobody can change the folders in `/Library`. The exception is the folder for fonts, to which an administrator's account can add files. The owner's account can add an app with a plug-in | None. macOS runs such plug-ins with strong limits. A way around them is a security hole in macOS, see point 5 above |
| A17 | Settings and start items in the home folder: `~/.zshrc` and similar files, `~/.gitconfig`, `~/Library/LaunchAgents`, `crontab` | Only this account, so also a harmful program that ran in it once | "Check the Mac" shows the most common ones, and not all. So if something harmful ran, the account is deleted and made again |
| A18 | A snapshot, which is an old picture of the disk that macOS keeps. Opened in a certain way, it does not count who owns a file | A program that has "Full Disk Access" in the settings of the owner's account | The owner switches this access off for the Terminal and for every app in which agents work. The owner tried to open a snapshot from the owner's account on 30 December 2026, and macOS refused it with `Operation not permitted`. No app had Full Disk Access on that day |
| A19 | The window of the Terminal | Every account of the Mac can write text into it | The rule in `README.md`: the bot never asks the owner to run a command |

One block of commands, "Check the Mac" in `README.md`, checks `git` and `nano` from A1, and A2, A3, A13, A17 and the search path, which are the folders in which the Terminal looks for a command. The owner runs it in the setup, at each update, after an update of Node, after a restart of the Mac, after the installation of a new program, and if somebody may have the bot key.

#### The look at the code

GitHub does not ask for an approval before a merge, and the agents work with the owner's GitHub login. A rule of the factory forbids them to merge, but it does not stop another program in the owner's account. So the owner looks at the code in the bot's account, before it runs there. It is the only control for this way.

**What the owner has to see.** The bot is started directly with Node, so only these files can run: `src/start-bot.ts`, and what it loads. The owner sees the content of `src/start-bot.ts` and of the whole folder `src/bot/`, and five commands search for everything that could lead to another place. They are under "Look at the code" in the text of `README.md` below. **Each of them must show nothing.** In the same order, they look for:

1.  **Links.** A link could lead to a file that others can change after the look.
2.  **Names.** The disk of the Mac takes `src/Bot/settings.ts` and `src/bot/settings.ts` for the same file, but git does not. Without this command, the view would not show the first one, and the update would write it over the second one. This was tried, and it happened. The command also finds a file `.env`, a second `README.md`, a file `.gitattributes`, which can change what git writes to the disk, and a folder inside `src/bot/`.
3.  **What the bot loads.** `src/start-bot.ts` may load only `./bot/program.ts`. A file in `src/bot/` may load only its neighbours and `node:timers/promises`. The file that loads something counts too: `./settings.ts` in `src/start-bot.ts` would be `src/settings.ts`, and the view does not show that file.
4.  **Hidden characters.** Letters such as `ã` are not hidden and do not appear.
5.  **Words.** Web addresses, and other ways to load code. The one line with the address of Telegram is left out only if it is exactly the known one. So an address that only looks similar appears.

A card that needs a new exception has to say so in its spec: which command, and which line it will show. The owner approves the spec, and so recognises the line in the look. The card also changes the command in `README.md`.

The bot opens no other file of the project, for example in `docs/` or `tests/`. Node only looks into `package.json` for the kind of the code. The owner follows `README.md`, so an update shows its changes too.

**For an update**, these commands bring the new version and show it:

```sh
cd ~/trainer-bot
git fetch origin refs/heads/main
git log --oneline --first-parent HEAD..FETCH_HEAD | cat -v
git diff --text --no-color HEAD FETCH_HEAD -- src/start-bot.ts src/bot README.md | cat -v | LESS=FX less
```

The bot continues to run while the owner reads. Then the owner stops it and takes exactly this version:

```sh
git merge --ff-only --no-overwrite-ignore FETCH_HEAD
```

*   `FETCH_HEAD` is what the last `git fetch` brought. It stays the same until the next one. The name `refs/heads/main` has to be in the command. Without it, `git merge` takes nothing and only says "Already up to date", as a test has shown. `git pull` would fetch again, and could bring a change that nobody looked at.
*   `cat -v` makes control characters and invisible characters visible in the view. Without it, `less` deletes the character in front of a backspace, so a line could look harmless and still run something else. This was tried with a backspace, a carriage return, an escape character, U+202E and U+200B.
*   `--text`, and `-a` in the search, also cover content that git otherwise leaves out because it takes it for a picture or a program.
*   `--no-overwrite-ignore` refuses an update that would replace a file that git ignores, such as `.env`.
*   `--ff-only` refuses the update if the history of `main` was changed. Git also refuses it if a file in the bot's copy was changed by hand and the update would replace it.

**For the first copy** there is nothing to compare with. So the owner looks at the last five merges and at the whole code of the bot, about 320 lines. This happens before the bot key exists. The commands are in step 4 of `README.md`. `git fetch . HEAD` is one of them. It makes `FETCH_HEAD` the version that is in the folder. A second fetch from GitHub could bring a newer version, and the search would then look at another one than the owner sees. If the owner stops here, the folder goes to the Trash, because an update shows only what is new since the version in the folder.

**The name next to a commit proves nothing**, because a harmful program can use the owner's login. So the owner looks at things that can be seen without knowing how to program: that the five commands show nothing, that the code looks alike everywhere, and whether the owner remembers each merge. For an update, the owner also has to know the card of each merge. The questions are under "Look at the code" in `README.md`. If one answer is "no" or "I am not sure", the owner stops, and the old version continues to run.

**What the look cannot do:** it does not find a change that was made to look harmless. For example, the code could send the key as a message in Telegram, and then the only web address would still be the right one.

**As long as the bot has no package from npm, the look covers all code that the bot loads.** Card #3 ends that, because it installs the database package `@duckdb/node-api`. Nobody reads the code of such a package. So card #3 has to ask the owner again whether a second login should approve each merge, see Alternative P.

**The way back** after an update is `git switch --detach ORIG_HEAD`, which brings back the version before. The next update works from there without another step, and shows everything since that version.

#### The Telegram account that owns the bot

The chat with @BotFather keeps the bot key as long as the bot exists. So these rules hold for as long as well:

*   This Telegram account is not logged in in the owner's account, neither in an app nor in a browser.
*   It has Two-Step Verification. Without it, a login needs only a code, and a Mac that shows SMS can show this code to a program in the owner's account.
*   It has no recovery e-mail. A program that can read this mailbox in the owner's account could remove the password with it. The price is that the owner must not lose the password, so it is written on paper.
*   It has no passkey, because a passkey can be shared with the owner's Mac.
*   If the phone is an iPhone with the same Apple Account as the owner's Mac, it does not show messages of Telegram there, and iPhone Mirroring is off for this Mac.

The order in the setup is: switch on Two-Step Verification, end all other sessions, look at the list of devices, and only then log in from the bot's account. In another order, the list has two entries from the same Mac that look alike.

The bot's account needs Telegram only for some minutes, to create the bot and to find the trainer's number. It uses Telegram's website in Safari. The address of a chat ends with the account number, which the owner tried with the trainer's chat. No app has to be installed.

#### If the bot key got out

S6 and S7 can be a sign of this. S3 is one too if the owner did not change the key. No sign does not prove that nobody has the key. Then:

1.  The owner ends the old key at once with `/revoke` in @BotFather, on the phone.
2.  Before a new key comes to the Mac, the owner looks for the way on which somebody got the old one. `README.md` asks about most of the ways from "What is promised, and what remains".
3.  If the way is not found, if somebody else could know the password of the bot's account, or if something harmful ran in this account even once, the owner deletes this account with its home folder and does the setup again. A harmful program could have left something there, and would take the new key too.
4.  Only then, the owner sends `/revoke` once more, because somebody who was still logged in to the Telegram account could have seen the key from point 1. The key from this last answer is copied in the bot's account. It is not sent from the phone, because a clipboard that the phone shares with the Mac could bring it to the owner's account.

### What the terminal shows

The bot must show exactly these texts. A word in `<...>` is replaced by its value. Each line begins with the local date and time and a space, for example `2026-12-29 18:05:12 `.

#### While the bot runs

| # | When | Text |
| :- | :- | :- |
| T1 | The bot has started | `Running as @<name>. It answers only the trainer. Keep this window open. Ctrl+C stops the bot.` |
| T2 | First failed try | `Telegram cannot be reached, or does not answer right now (<reason>). The bot keeps trying. You do not have to start it again.` |
| T3 | First call that works after T2. The next try can come up to 2 minutes after the connection is back. If no message waits, T3 comes 50 seconds after this try | `Connected to Telegram.` |
| T4 | Messages from others, at most once an hour. The first one is shown at once. The bot checks this after each fetch, also if the list is empty. `<count>` is the number of messages since the last such line | `Ignored private messages from other accounts: <count>. If the trainer gets no answer, check TRAINER_TELEGRAM_ID in .env. README.md says how to find the number.` |
| T5 | The answer was refused. Telegram's text is cleaned first | `Telegram did not accept the answer to the trainer (<status>: <Telegram's text>). The bot goes on.` |

T4 shows its first line at once and not after an hour. If the trainer's account number is wrong, this line is the only sign in the terminal, so it has to come while the owner is still looking. It comes again later, because a stranger can be the first to write. With only one line, the owner would then not see that the trainer's messages are ignored too.

#### When the bot stops because of a problem

| # | When | Text |
| :- | :- | :- |
| S1 | No bot key | `The bot key is missing. Put it into .env as TELEGRAM_BOT_TOKEN. You get it from @BotFather in Telegram.` |
| S2 | A bot key with a wrong form | `TELEGRAM_BOT_TOKEN in .env does not look like a bot key. Copy it again from @BotFather.` |
| S3 | 401 or 404 | `Telegram refused the bot key. Copy the current one from @BotFather into .env and start again.` |
| S4 | No trainer | `The bot does not know who the trainer is. Put the number of the trainer's Telegram account into .env as TRAINER_TELEGRAM_ID. README.md says how to find it.` |
| S5 | An account number that is not valid | `TRAINER_TELEGRAM_ID in .env must be the number of the trainer's Telegram account, with only digits. It is not the phone number, the @username or the number of the bot. README.md says how to find it.` |
| S6 | 409 | `Another copy of the bot has taken over, so this one stops. If you did not start another one, somebody may have the bot key. README.md says what to do.` |
| S7 | 409 because of a webhook | `A webhook is set for this bot, so Telegram does not give the messages to this program. If you did not set it, somebody may have the bot key. README.md says what to do.` |

After S1 to S7 the exit code is 1. This is the number that a program gives back when it ends. Ctrl+C stops the bot at once, also during a call, and shows no text. This needs no code. Nothing is stored, so nothing has to be finished first.

## Alternatives Considered

"Rejected by author" means that the owner chose between the options while this design was made. "Not chosen in this design" means that the owner was not asked about this choice alone. The owner approves it together with the design. "Decided in the brief" means that it stands in `docs/brief.md`. In a table, the reason also has the disadvantages. The [report of the review](reviews/0002.md) lists the decisions of the owner.

### Alternative A: A package for Telegram, such as grammY

*   **Pros**: It is maintained, has types for all of Telegram, and brings buttons and groups for later cards. It already tries again after a lost connection.
*   **Cons**: Version 1.48.1 needs four other packages, and all of this code runs in the same process as the bot key and the messages.
*   **Reason for Rejection**: Rejected by author: this card needs three calls, no outside code should be near the key and the messages, and the project itself decides when a message is confirmed. The cost is that the project writes and tests the errors and the waiting. If a later card needs much more of Telegram, for example files, the choice can be looked at again. All calls are in one file.

### Alternative B: Know the trainer by the @username

*   **Pros**: The owner knows it or can ask for it. No account number is needed.
*   **Cons**: Not everybody has one. It can be changed, and somebody else can then take the old one.
*   **Reason for Rejection**: Rejected by author: whoever takes over an old @username would become the trainer for the bot.

### Alternative C: Another way to find the account number

| Way | Pros | Reason for Rejection |
| :- | :- | :- |
| A command that shows a web address with a code. The account that opens it is the trainer | The trainer only taps this address, and the owner does not need Telegram on the Mac | Rejected by author: it is needed once, and it adds more code. The first account that opens the address would become the trainer |
| A command that lists everybody who writes, and the owner picks one | A little less code than the address | Rejected by author: anybody can use the trainer's name |
| One of the public Telegram bots that show your own number | Nothing to build | Rejected by author: it relies on a stranger's bot |

Telegram can change its website at any time, and the number could then be missing from the address. The account number never changes, so this matters only for a new trainer. Telegram Desktop also shows the number in a profile, with the experimental setting "Show Peer IDs in Profile". A later card can also add the command.

### Alternative D: A webhook

*   **Pros**: Telegram sends each message at once, and the bot does not have to ask.
*   **Cons**: Telegram must be able to reach the Mac mini at a public address with a certificate.
*   **Reason for Rejection**: Decided in the brief: the bot asks Telegram, so nothing on the Mac mini is open to the internet.

### Alternative E: The running copy stays, and a second one refuses to start

*   **Pros**: A start by mistake cannot replace the bot that runs.
*   **Cons**: Telegram ends the older call and not the new one. So the bot would need its own lock on the Mac. A file as a lock can stay behind after a crash. A port that the bot keeps open would not, but it is more code too. Neither helps if the second copy is on another computer.
*   **Reason for Rejection**: Rejected by author: more code for a mistake that the message of the older copy explains. The fourth criterion of card #21 expects the opposite, that the second copy stops. The owner keeps the choice for this card, because the bot is started by hand until then. Card #21 decides again.

### Alternative F: Both copies keep trying

*   **Pros**: No bot ever stops because of a second one.
*   **Cons**: The copies end each other's calls again and again. Both can answer the trainer.
*   **Reason for Rejection**: Rejected by author: later both would record what they read.

### Alternative G: Answer every waiting message, or none of them

*   **Pros**: Each is one simple rule. "Every message gets an answer" is easy to test, and "only new messages" never answers late.
*   **Cons**: With the first, the same text can arrive many times in a row. With the second, the trainer gets no answer to what was written while the bot was off.
*   **Reason for Rejection**: Rejected by author: one answer shows that the bot is back. Later cards also need the messages from the time when the bot was off.

### Alternative H: Confirm first, then answer

*   **Pros**: The trainer never gets the same answer twice.
*   **Cons**: If the program stops in between, the message is gone.
*   **Reason for Rejection**: Not chosen in this design: one more answer does no harm, and a lost message does. Later cards record classes at this point.

### Alternative I: Other texts for the trainer

| Text | Reason for Rejection |
| :- | :- |
| `Oi! Estou funcionando.` (Hi! I am working.) | Rejected by author: the trainer can take it as "this was saved" |
| `Oi! Estou funcionando, mas ainda não registro nada. Aulas e pagamentos vêm em breve.` (Hi! I am working, but I do not record anything yet. Classes and payments are coming soon.) | Rejected by author: it is a promise, and the last sentence can sound as if a payment comes soon |
| `Oi! Estou funcionando, mas ainda não anoto o que você escreve aqui.` (Hi! I am working, but I do not write down yet what you write here.) | Rejected by author: it does not say what to do in the meantime |
| A longer welcome for `/start`, and a short text for everything else | Rejected by author: later cards would have to replace more text |

### Alternative J: Show nothing about other accounts, or show their account number

*   **Pros**: To show nothing is the simplest way. With the account number, the owner could find out who wrote.
*   **Cons**: Without a line, a wrong account number for the trainer looks the same as a bot that does not work. With the account number, data about strangers stays in the terminal.
*   **Reason for Rejection**: Rejected by author: a count is enough to notice the mistake, and it says nothing about anybody.

### Alternative K: Stop if there is no connection at the start

*   **Pros**: The owner sees the problem at once.
*   **Cons**: After a power cut, the Mac can be ready before the Wi-Fi. Somebody would have to start the bot a second time.
*   **Reason for Rejection**: Rejected by author: the bot shows the problem in the terminal too, and then connects by itself.

### Alternative L: Always wait 5 seconds before the next try

*   **Pros**: One number in place of a row of numbers, and the bot is back sooner after a long outage.
*   **Cons**: In an outage of one night, it makes thousands of calls in place of a few hundred.
*   **Reason for Rejection**: Not chosen in this design: growing waits need one more line of code and make far fewer calls. The price is a longer delay when the connection is back: up to 60 seconds, and up to 60 more if a call is still hanging at that moment.

### Alternative M: Other ways to stop

| Idea | Pros | Reason for Rejection |
| :- | :- | :- |
| Custom code for Ctrl+C | A last line in the terminal | Rejected by author: nothing is stored, so nothing has to be finished first |
| Separate exit codes for each kind of stop | A program that starts the bot could tell the kinds apart | Rejected by author: `launchd`, the part of macOS that starts programs by itself, knows only "zero" and "not zero". Two values are enough for the question "start again or not", see the note for card #21 under "Notes for later cards" |
| Stop after any status that is not 429 or a failure of the server | The owner notices a mistake in the code of a call at once | Rejected by author: one unexpected response would end a bot that worked for hours. The terminal shows the status |

### Alternative N: Another place for the bot

| Place | Pros | Reason for Rejection |
| :- | :- | :- |
| A computer of its own | No program in the owner's account can reach the key, deceive the owner on the screen, or bring helper programs | Rejected by author for now: it costs a second computer and more care, and the bot records nothing yet. It would close most of the ways that remain. The question comes back before the bot reads real chats |
| The owner's account with a separate folder, and two entries in `.claude/settings.json` that forbid the agents to read it | Simple to set up and to update. Card #21 can start the bot when the owner logs in | Rejected by author: it protects only against sessions of Claude in this project, and not against other programs of the same account |

### Alternative O: Another Node for the bot's account

| Node | Pros | Reason for Rejection |
| :- | :- | :- |
| The one from Homebrew, which is on the Mac already | Nothing to install | Rejected by the security review of the first version. The folder belongs to the owner's account, so every program there can replace Node |
| A copy in the home folder of the bot's account, from the archive of nodejs.org | No administrator's password is needed, and other installers cannot change it | Not chosen in this design: the owner would unpack an archive and change the search path by hand. macOS checks the signature of the installer, and not of the archive. The owner has tried the installer |

### Alternative P: Other protections against a harmful change in `main`

| Idea | Pros | Reason for Rejection |
| :- | :- | :- |
| GitHub asks for an approval from a second login that the agents do not have | A program in the owner's account cannot bring code into `main` alone. It protects every card | Rejected by author for this card: it changes how every card is merged. Card #3 asks again, because the look then no longer covers all code |
| Update with `git pull`, and only name the risk | The shortest way | Rejected by author: the look takes some minutes, and without it there is no control against a harmful merge |
| Only the question "Did I make each of these merges?", without the content | Faster, and needs no knowledge of code | Not chosen in this design: the owner often merges what agents wrote. The code is a second chance to notice something. The question is still one of them |
| Show the changes of the whole project | Nothing is left out | Not chosen in this design: most files of a card never run in the bot's account, and a long text hides what matters. The five commands show if the bot loads something from another place |

### Alternative Q: Take the rights of an administrator from the owner's account

*   **Pros**: An administrator's password is typed less often where the agents work, and this account can no longer add apps to `/Applications`.
*   **Cons**: Each installation asks for the name and password of another account. Homebrew and other tools may need changes.
*   **Reason for Rejection**: Rejected by author: it changes how the whole Mac is used. The risk is named in what remains.

### Alternative R: Other ways to handle the helper programs

| Way | Pros | Reason for Rejection |
| :- | :- | :- |
| Let them run, and name them as trusted | No extra step | Rejected by author: the bot does not need them, and they would run in the account that has the key |
| Remove them from the Mac | They are gone for every account | Not chosen in this design: the owner's account uses them |

### Alternative S: Other rules for Telegram

| Idea | Pros | Reason for Rejection |
| :- | :- | :- |
| The Telegram account that owns the bot stays logged in in the owner's account | The owner can write to @BotFather from there | Rejected by author: a program there could ask @BotFather for the key |
| A second Telegram account, only on the phone, owns the bot | The everyday account can stay logged in in the owner's account | Not chosen in this design: it needs a second phone number, and the owner has already decided to keep Telegram out of the owner's account |
| A separate copy of Telegram Desktop in the bot's account | It shows the account number in the profile | Rejected by author: it has to be downloaded, needs an experimental setting, and can be confused with the copy in `/Applications`, which the owner's account can change. The website shows the same number |
| No Two-Step Verification, only a look at the list of devices | One password less | Rejected by author: a program that sees a login code could log in later |
| A recovery e-mail for the password | A forgotten password can be replaced at once | Rejected by author: a program that can read this mailbox could remove the password |

### Alternative T: Another test for `README.md`

| Test | Pros | Reason for Rejection |
| :- | :- | :- |
| A list of forbidden words, such as `/opt/homebrew` | Few lines | Not chosen in this design: it finds only the mistakes that somebody thought of |
| No test | Nothing to maintain | Not chosen in this design: a wrong command in this file can break G9 or G10, and a later card can change it without a look at this design. An agent copies the text from this design, and one lost option such as `--no-overwrite-ignore` would open a way to the key. The test finds that. It does not show that a command is safe |

### Alternative U: Other ways to clean Telegram's text

| Way | Pros | Reason for Rejection |
| :- | :- | :- |
| Cut the text to 200 characters | One long text cannot fill the window | Not chosen in this design: half of the key could stay at the cut, so this needs more rules and more tests. Only somebody who already sees the key could send such a text |
| Use `quote` from `src/reader/read-chat.ts` | The code exists | Not chosen in this design: it cuts to 80 characters and adds quotation marks, and the bot would load the code of the reader |
| Do not show Telegram's text at all | The simplest | Not chosen in this design: it says why the trainer gets no answer. The status alone leaves more than one reason |

### Alternative V: Do the checks by hand before the merge

*   **Pros**: A mistake is found before it is in `main`. With a second bot that is thrown away, and with one fixed commit of the branch, the real key would not be in danger.
*   **Cons**: The owner needs a second bot, and does most of the setup twice.
*   **Reason for Rejection**: Rejected by author: nothing is recorded yet, so a mistake that is found after the merge does little harm. The parts of the setup that need no key were tried before the approval.

### Alternative W: Start the bot with `npm start`

*   **Pros**: A short command that everybody knows.
*   **Cons**: npm reads `package.json`, `.npmrc` and `node_modules` from the project. With each of them, a change in `main` could start something else, and the owner would have to check all of them at each update.
*   **Reason for Rejection**: Not chosen in this design: with Node alone, there is nothing to check there. `npm start` stays in `package.json`, for example for the developer.

### Alternative X: Protection against a false lock screen

*   **Idea**: The owner logs out of the owner's account before each switch to the bot's account. No program of the owner's account can draw on the screen then.
*   **Pros**: It closes this way without another computer.
*   **Cons**: All programs and agents in the owner's account stop each time.
*   **Reason for Rejection**: Rejected by author: this trick needs an attack that is made for this owner, and the bot records nothing yet. The question comes back before the bot reads real chats.

--------------------------------------------------------------------------------

## Non-Functional Requirements

### Risks and controls

The last column says what a test has to show. The test of `README.md` does not show that a control works. It only shows that no command was lost or changed when the text was copied from this design. The cases are in the Verification Plan.

| # | Who could do what, or what could go wrong | Control | Test |
| -: | :- | :- | :- |
| R1 | A stranger writes to the bot and gets an answer. In later cards, the stranger could set prices or read reports | Only the account number from `.env` counts, and only in a private chat | Messages from another account, and from the trainer in a group: nothing is sent |
| R2 | A stranger takes the trainer's name or old @username | Neither is ever looked at | A message from another account with the trainer's name and @username: nothing is sent |
| R3 | Somebody reads the bot key in the terminal or in an error, and can then read and write as the bot | The original error is thrown away. The key is replaced in Telegram's text | For each kind of failed call: neither the message nor anything that Node prints for the error (`inspect` from `node:util`) has `fake-key`, the secret part of the key in the tests |
| R4 | `NODE_DEBUG` was set for another program, and Node prints the address of every call with the key | The start command empties this variable | The command in `package.json` and the one in `README.md` have exactly the expected text |
| R5 | The number of a wrong account is set. A stranger is the trainer for the bot, and the trainer gets no answer | `README.md` says how to copy the number from the trainer's chat. The bot's own number is refused. T4 appears at once and says what to check | S5 for each kind of wrong number, and T4 at the first ignored message |
| R6 | Private texts or data about strangers stay in the terminal | No line has the text of a message, or the name or account number of a person. The bot does not pass on the text of a message | After messages with the text `segredo`, no line has this word or the account number of its author |
| R7 | A message gets lost | Answer first, then confirm | The order of the calls, and the `offset` of each fetch |
| R8 | The bot calls Telegram again and again without a pause, and Telegram slows it down or blocks it | Growing waits, also if Telegram asks for a wait of 0 or less. An unreadable list counts as a failed call. A refused answer is not repeated | The exact waits, and the cases with an unreadable list and with a trainer who has blocked the bot |
| R9 | The connection breaks without an error, and the bot looks alive but hears nothing | The bot has a time limit for every call | The limits 15 and 60 seconds, and that a call ends when its limit does |
| R10 | An error page from a server between the bot and Telegram stops the bot as if the key was wrong. An example is the proxy of a company | Only JSON in the form of Telegram's responses can stop the bot | An HTML page and other JSON with the HTTP status 401: the bot tries again |
| R11 | An automated test calls Telegram | `fetch` is a required parameter everywhere. Only `src/start-bot.ts` has the real one, and no test starts this file with a bot key | The type check. The rule for the start file is checked by the reviewers |
| R12 | A real key or account number gets into the public repo | They are only in `.env`, which git ignores. Tests use only the key `123:fake-key` and small invented numbers | For the key, the secret scan with gitleaks in GitHub (`.github/workflows/security.yml`). It finds a key only after it was pushed, and only next to a name such as `TELEGRAM_BOT_TOKEN`. It does not find a key inside an address, so the reviewers look for that. For the account number there is no scan, so the reviewers check it |
| R13 | Somebody else has the bot key | S6 and S7 say that this is possible. They do not appear if this person only sends messages as the bot. `README.md` says how to end the old key at once, how to look for the way on which somebody got it, and when the bot's account has to be deleted and made again, because something harmful can still be in it. The second `/revoke` after that makes a key that nobody saw who was still logged in to the Telegram account | S6 and S7. Owner check 11 tries the steps |
| R14 | A program in the owner's account reads the bot key, for example an agent that was tricked by a text, or a harmful package | The bot has its own macOS account with a locked home folder (A13, A18), and this account starts nothing that such a program can change (A1 to A3, A6, A7 and A15). Nobody can wait in this account from before the setup: its first password is long and used only once, and the Mac is restarted before the key exists (A11). The exception is the code in `main`, see R20. "Check the Mac" shows a part of this: `git` and `nano`, A2, A3, A13 and A17 | None. Owner check 3 shows that macOS refuses |
| R15 | A stranger sends thousands of messages | They are only counted. The trainer's answer can come later, because Telegram gives out 100 at a time | None. The delay is accepted in this card |
| R16 | The bot has stopped and does not start again, for example after S3, S6 or a mistake in the code, and nobody looks at the terminal. After 24 hours, messages are lost | Not solved in this card. The trainer gets no answer and can tell the owner. Cards #21 and #22 are about this | None. The risk is accepted, because nothing is recorded yet |
| R17 | Telegram sends the answer, but its response always gets lost. The trainer gets the same text again and again, and the bot fetches nothing in the meantime | The waits grow to 60 seconds | None. This is accepted for a fixed text |
| R18 | Somebody uses the trainer's phone or Telegram account | Not solved. For the bot, this person is the trainer | None |
| R19 | Somebody who can change Telegram's responses between Telegram and the Mac writes a text that looks like a line of the bot, or hides one | Control characters become spaces, and a @username has only letters, digits and `_`. **What remains:** a long text goes on in the next line of the window | A line break, an escape character, U+202E and U+2028 in Telegram's text. A @username with a line break |
| R20 | A program in the owner's account merges harmful code with the owner's GitHub login, and the bot's account runs it | The look, before the first start and before each update. Its five commands also find files that the view does not show. The update takes exactly the version that the owner looked at, and refuses to replace `.env`. **What remains:** a change that was made to look harmless | None. The commands were tried with each trick that the reviewers found. Owner check 10 |
| R21 | A program in the owner's account gets the key from @BotFather, because it can use or open the owner's Telegram account | This account is never logged in there. It has Two-Step Verification, no recovery e-mail and no passkey. The list of devices is checked before the bot is created. An iPhone does not show its messages or its screen on the owner's Mac | None. The owner does it by hand, and `README.md` has the steps |
| R22 | The setup itself gives the key away: in a command, in a shared clipboard, in the output of a check, or because a step went wrong | The key comes after all checks of the Mac. It is pasted in `nano` and is never part of a command. No Apple Account is signed in. The check of the lock lists a folder and never shows the content of `.env` | None. The reviewers compare `README.md` with this design |
| R23 | One of the ways that remain is used: the points 1, 2 and 5 to 8 under "What is promised, and what remains". For example, a program gets a password with a false lock screen, or somebody has a backup of the Mac | Not solved in this card. `README.md` says when a password is expected, and what to do if one was typed somewhere else. If the disk or a backup is in other hands, the owner ends the key with `/revoke` | None. The owner accepts this with this design, and decides again before the bot reads real chats. Owner check 12 shows if a backup can be read from the owner's account |
| R24 | The bot's Node gets old and has a known security hole. Nothing updates it by itself | `README.md` has a part "Update Node", about once a month. The bot only calls Telegram and takes no calls from outside | None |
| R25 | The owner follows a false `README.md`, or copies the code from another branch | The exact address of the file in `main`, a look at its history, `--branch main`, and later only the copy in the bot's folder (A8) | None. Owner check 1 |

### Cost

None. This card does not use Claude, and Telegram's service for bots is free.

### Deletes, migrations and permission changes

The program deletes and writes nothing on the Mac. All changes on the Mac are made by the owner, by hand, with the steps in `README.md`.

| Change | How it is undone |
| :- | :- |
| When the bot confirms a message, Telegram deletes it from the waiting list | Not possible. The message stays in the chat of the person who wrote it |
| A new macOS account for the bot | Delete it in System Settings, Users & Groups, and choose "Delete the home folder". The same is done once with the account from the trials, before the setup. In this card, that is only the copy of the code and `.env` |
| Deleting the bot's account after harmful code ran in it | Not possible. In this card, nothing in it is needed any more |
| `chmod 700 ~` in the bot's account | `chmod 750 ~` |
| `launchctl disable` for the helper programs, only in the bot's account | The same command with `enable` in place of `disable`, and then a new login |
| Node in `/usr/local`, for every account of the Mac | It can stay. The owner's account goes on with the Node from Homebrew, as the owner has checked |
| Automatic sleep is switched off | Switch it on again in System Settings |
| "Full Disk Access" is switched off for the Terminal and for apps with agents in the owner's account | Switch it on again in System Settings |
| Two-Step Verification is switched on, passkeys are deleted, and all other sessions of the owner's Telegram account end | Switch it off, add a passkey again, and log in again on the devices |
| Messages of Telegram and iPhone Mirroring are switched off for the owner's Mac | Switch them on again on the iPhone |
| After a harmful merge: all SSH keys, tokens and apps of the GitHub account are deleted | Not possible. The owner makes new ones |
| `/revoke` in @BotFather ends the old bot key | Not possible. The new key takes its place |
| `git merge` in the bot's copy of the code | `git switch --detach ORIG_HEAD` |
| The first version of `README.md` is replaced. It was only on the branch of this card | It stays in the history of the pull request |

*   **Undoing the card**: first delete the bot with `/deletebot` in @BotFather, so that no copy of the key is of use. Then revert the pull request, and delete the bot's account.
*   **Going back to this version later**: once a card reads groups (#5 or #7), this version must not run with the same bot. It confirms messages from groups without reading them, and they would be lost.

### Limits of this card

*   No agent may call Telegram, and with the setup from `README.md` no agent has the bot key. So no automated check proves that Telegram accepts the calls. The owner does the checks in the Verification Plan by hand.
*   No automated check proves that the Mac is set up as `README.md` says.
*   A Mac that sleeps answers nobody. The program does not prevent it. The owner switches automatic sleep off in the setup.

--------------------------------------------------------------------------------

## Detailed Implementation Plan

The code is TypeScript, and Node 26 runs it directly. The rules of the repo apply: imports have the ending `.ts`, types are imported with the word `type`, classes have no parameter properties, and in `src/` a function has a complexity of at most 10 and at most 60 lines. No package is added.

### Target Files to Create/Modify

The files 1 to 7 are built. Only the first one changes, in the rules that begin with **New**. The types below stay a part of the contract, because the tests import them.

#### 1. `src/bot/telegram.ts` (Modify)

*   **Type / Scope**: The only file that calls Telegram. Goals G3, G4, G6, G7 and G11.
*   **Proposed Changes**: The cleaning of Telegram's text and the check of the @username, see the two new rules below. The exports stay as they are:

```ts
/** The program has to end. The message is for the owner. */
export class BotStop extends Error {}          // name is 'BotStop'
/** Temporary. The message is the reason from "Errors". `seconds` is the wait that Telegram asked for, or null. */
export class TryAgain extends Error {          // name is 'TryAgain'
  readonly seconds: number | null;
  constructor(reason: string, seconds?: number | null);
}
/** Telegram did not accept the answer to the trainer. The message is "<status>: <Telegram's text>". */
export class Refused extends Error {}          // name is 'Refused'

export interface Clock {
  now: () => number;                                              // milliseconds, as from Date.now()
  wait: (milliseconds: number) => Promise<void>;
  limit: (milliseconds: number) => AbortSignal;                   // aborted after this time
}
/** `from` is the account number of the author. */
export interface TelegramMessage { from: number; isPrivate: boolean }
/** `message` is null if it is not a complete message. */
export interface Update { id: number; message: TelegramMessage | null }

export interface Telegram {
  getName: () => Promise<string>;                                 // the @username, without the @
  getUpdates: (first: number | null) => Promise<Update[]>;
  send: (chat: number, text: string) => Promise<void>;
}
export interface TelegramOptions { botKey: string; fetch: typeof globalThis.fetch; clock: Clock }
export function createTelegram(options: TelegramOptions): Telegram;
```

*   **Telegram's responses.** Only these fields are used. Others can be there.

```jsonc
// Success. `result` depends on the call. For sendMessage, it is not read.
{ "ok": true, "result": { "username": "treino_bot" } }                      // getMe
{ "ok": true, "result": [                                                   // getUpdates
  { "update_id": 1, "message": { "from": { "id": 7 }, "chat": { "type": "private" } } }
] }
// Failure. `parameters` is often missing.
{ "ok": false, "error_code": 429, "description": "Too Many Requests: retry after 90", "parameters": { "retry_after": 90 } }
```

*   **Rules**:
    *   `first` is sent as `offset`. If `first` is `null`, the call has no field `offset`.
    *   Each call has the signal from `clock.limit(...)`, `redirect: 'error'` and the header `content-type: application/json`. The signal also covers reading Telegram's response. The code only passes the signal to `fetch`, and has no timer of its own.
    *   The reason comes from the type of the error: a `SyntaxError` is `unreadable response`, and an error with the name `TimeoutError` is `no response in time`. For every other error it is `no connection`, with `error.cause.code` after it if this is a string and the whole string matches `/^[A-Z0-9_]+$/`. No other part of the error is used.
    *   The status is the field `error_code` of Telegram's JSON.
    *   Telegram's text is the field `description`. Every occurrence of the part of the key after the colon becomes `[key]`. If the field is missing or not a string, the text is `no details`.
    *   **New: the text that goes into `Refused`.** After the key is replaced, each character that matches `/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu` becomes one space. This is a small function of its own in this file: `function forTerminal(text: string): string`. It is not exported. The characters are the same as in `quote` in `src/reader/read-chat.ts`, but nothing is imported from there.
    *   **New: the @username.** `getName` accepts only a text that matches `/^\w{1,32}$/`, without the flag `m`. Everything else is an `unreadable response`.
    *   **New: the look must show nothing.** The line with `await fetch(` stays exactly as it is. No comment has a web address, a word that the five commands under "Look at the code" search for, such as `require`, `required`, `eval` or `Function`, or the word `from` or `import` at the end of a line or before a quotation mark.
    *   S3, S6 and S7 are made here. A 409 is S7 if Telegram's text contains `webhook` in small or capital letters, and otherwise S6. Only `send` can throw `Refused`. A status that gives `Refused` in `send` gives `TryAgain` in `getName` and `getUpdates`.
    *   `seconds` is `parameters.retry_after` if this is a number, and otherwise `null`.
    *   An `ok` response without the expected content is unreadable: `getMe` without a text in `username` that keeps the rule above, `getUpdates` without a list, or with an entry whose `update_id` is not a whole number.
    *   A message is complete if it has an author with a number in `from.id`, and a `chat`. It is private if `chat.type` is `private`.
*   **Rationale**: With all calls in one file, only this file puts the key into an address. Later cards add their calls here.

#### 2. `src/bot/settings.ts` (Built, stays)

*   **Type / Scope**: The checks of the two settings. Goals G3 and G7.
*   **What is built**: Both functions return the clean value or throw `BotStop` with S1 or S2, and S4 or S5. After `trim()`, an empty value counts as missing: S1 for the key, and S4 for the number.

```ts
export function readBotKey(given: string | undefined): string;
export function readTrainer(given: string | undefined, botKey: string): number;
```

*   **Rationale**: The checks need no network, so a wrong setting stops the program before the first call.

#### 3. `src/bot/keep-trying.ts` (Built, stays)

*   **Type / Scope**: Trying again. Goal G4.
*   **What is built**: It exports the following.

```ts
/** What the bot gets from outside, so that a test can control it. */
export interface Tools { clock: Clock; print: (line: string) => void }
export type KeepTrying = <T>(call: () => Promise<T>) => Promise<T>;
export function createKeepTrying(tools: Tools): KeepTrying;
```

*   **Rules**: The wait is the longer one of `seconds` and the next step in the row, and at most 3600 seconds. It repeats a call only after `TryAgain`. Every other error goes on to the caller. It prints T2 at the first failure of each outage. A call that works or that ends with `Refused` ends the outage: T3 is printed, and the row starts again. `BotStop` prints no T3. One `KeepTrying` counts the failures of all calls together, so the bot creates exactly one.
*   **Rationale**: The rules for the waits stay apart from the rules for messages.

#### 4. `src/bot/bot.ts` (Built, stays)

*   **Type / Scope**: The bot. Goals G1, G2, G5 and G6.
*   **What is built**: It exports the following. The file also has the text of the answer as a constant, the function `authorOf(message, trainer)` from "Who gets an answer", and `createIgnoredCount`, which has the count and the time of T4. None of them is exported.

```ts
export interface BotOptions extends Tools { telegram: Telegram; trainer: number }
/** Never returns. Throws `BotStop` if the program has to end. */
export function runBot(options: BotOptions): Promise<never>;
```

*   **Rules**:
    *   The order is `getName`, T1, and then the loop: `getUpdates(first)`, handle, and `first`, which begins as `null`, becomes the last `id` plus 1, or `null` after an empty list.
    *   In a list, T4 is handled before the answer is sent.
    *   T4 is checked after every fetch, also after an empty one. It is shown if there are ignored messages that were not shown yet, and if it was never shown or the last time was an hour ago or more. The count then starts again at 0.
    *   The answer goes to the trainer's account number. In a private chat, this is also the number of the chat.
    *   `Refused` from `send` gives T5. Every other error ends the bot.
*   **Rationale**: The loop, the handling of one list, and the decision who gets an answer are three functions in one file. Later cards change the second and the third. The order that protects against lost messages is only in the first.

#### 5. `src/bot/program.ts` (Built, stays)

*   **Type / Scope**: Everything between the start file and the bot. Goals G3 and G4.
*   **What is built**: It exports the following.

```ts
export const realClock: Clock;
/** Runs the bot with TELEGRAM_BOT_TOKEN and TRAINER_TELEGRAM_ID from `env`. */
export function runProgram(env: NodeJS.ProcessEnv, fetch: typeof globalThis.fetch): Promise<void>;
```

*   **Rules**:
    *   `realClock` uses `Date.now()`, `setTimeout` from `node:timers/promises`, and `AbortSignal.timeout`.
    *   Each line is written with `console.log`. It starts with `new Date().toLocaleString('sv-SE')` and a space. This format is for example `2026-12-29 18:05:12`, in local time.
    *   A `BotStop` is printed, and `process.exitCode` becomes 1. Every other error is thrown again, and not printed.
*   **Rationale**: Tests can run the whole program with invented settings and a fake network.

#### 6. `src/start-bot.ts` (Built, stays)

*   **Type / Scope**: The start of the program. It exports nothing.
*   **What is built**: One import and one line: `await runProgram(process.env, globalThis.fetch);`
*   **Rationale**: This is the only file with the real network and the real settings. It is kept this small because a test can start it only without a bot key.

#### 7. `package.json` (Built, stays)

*   **Type / Scope**: The command.
*   **What is built**: One entry in `scripts`:
    *   `start`: `NODE_DEBUG= node --env-file-if-exists=.env src/start-bot.ts`
*   **Rationale**: See "The settings" and "The program does not show the bot key".

#### 8. `README.md` (Modify)

*   **Type / Scope**: The setup, the updates and the steps after a leak, for the owner. Goals G9 and G10.
*   **Proposed Changes**: The whole file is replaced by the text under "The new README.md" at the end of this document, word for word. Nothing from the old file stays that is not in the new text. The developer does not type the text again, but copies it with this command:

    ```sh
    sed -n '/^`````markdown$/,/^`````$/p' docs/designs/0002-answer-only-the-trainer.md | sed '1d;$d' > README.md
    ```

*   **Rationale**: The owner reads and approves the exact text together with this design. What was tried before the approval is listed at the end of "Owner checks". Every sentence that somebody writes anew could bring back a program that the owner's account can change.

#### 9. Tests

| File | State | What it has |
| :- | :- | :- |
| `tests/telegram.test.ts` | Built. **Gets new cases** | R3, R8, R9, R10, R13, the reasons, S3, S6 and S7, and the content of each call. New: R19 |
| `tests/readme.test.ts` | **New** | R4 for the start command. The commands in the `sh` blocks and the web addresses in `README.md` are the ones from this design |
| `tests/fake-telegram.ts` | Built, stays | The helper for the tests and the scenarios, see below |
| `tests/fake-fetch.ts` | Built, stays | The fake network. `SentRequest` has the fields `method` and `redirect` for this card |
| `tests/settings.test.ts` | Built, stays | S1, S2, S4, S5 |
| `tests/bot.test.ts` | Built, stays | R1, R2, R5, R6, R7, R8, the waits, T1 to T5, S3 and S6 |
| `tests/program.test.ts` | Built, stays | R4, the exit code, the time before each line, the real clock, and the start file |
| `features/steps/bot.steps.ts` | Built, stays | The steps of the scenarios of this card. They call `readBotKey`, `readTrainer` and `runBot` with the fake clock, because the real clock of `runProgram` would really wait |

`tests/readme.test.ts` reads the file with `readFileSync(new URL('../README.md', import.meta.url), 'utf8')`. It uses no other file and starts no command. Its list of commands is written into the test, copied from "The new README.md" in this design. The test must not read the list from the design, because then a change of the design alone would change what is allowed. Many lines have quotation marks, backticks and backslashes. So before the commit, compare the list once with the `sh` lines in the design, with a command outside the test. There are 42 lines in 15 blocks.

`tests/fake-telegram.ts` exports the following. The new cases use it as it is.

```ts
export const BOT_KEY = '123:fake-key';
/** One response of Telegram, or `null` for no connection. */
export type Step = Response | null;
/** `method` is the last part of the address, and `content` is the JSON text of the call. */
export interface Call { method: string; content: Record<string, unknown> }
export function accepted(result: unknown): Response;                         // ok: true
export function refused(status: number, description?: string, parameters?: Record<string, unknown>): Response;
export function theBot(): Response;                                          // the response to getMe, for the bot 123 with the name treino_bot
/** An update with a message. With `text` null, it is a photo. `type` is 'private' if it is not given. */
export function message(id: number, from: number, text: string | null, type?: string): Record<string, unknown>;

export interface FakeWorld {
  telegram: Telegram; clock: Clock; print: (line: string) => void;           // what runBot needs, except the trainer
  calls: Call[]; requests: SentRequest[]; lines: string[];
  waits: number[]; limits: number[];                                         // in seconds
  pass: (seconds: number) => void;                                           // moves the clock
}
export function fakeWorld(steps: readonly (Step | (() => Step))[]): FakeWorld;
```

*   `telegram` is the real `createTelegram` with `fakeFetch` from `tests/fake-fetch.ts` as the network. So each test also runs the code that makes the calls.
*   There is one row of responses, in the order of the calls, whatever their method. A function in the row runs when its call arrives. For `null`, `fetch` throws a `TypeError` with the whole address in its message and in its cause, and with the code `ENOTFOUND`.
*   **After the last planned response, every call gets a 401.** This ends the endless loop of the bot with S3, so each test can end. A test sees in `calls` whether the bot made more calls than planned.
*   The clock begins at 0. `wait` writes the time down, moves the clock forward, and lets the event loop turn once with `setImmediate`. After 1,000 waits, it throws a plain `Error`.
*   `limit` writes the time down and returns a signal that is never aborted. The tests for R9 use a clock and a `fakeFetch` of their own.

#### 10. Files that belong to the design, not to a task

*   `features/0002-answer-only-the-trainer.feature`: one scenario or more for each of the journeys 1 to 12, tagged `@card-2`. It does not change in this version.
*   `docs/designs/0002-answer-only-the-trainer.md`: this design. It replaces the first version.
*   `docs/designs/reviews/0002.md`: the report of the design review.

No other file changes. Nothing in `src/reader` changes, and nothing is imported from there.

### Order of work

The program was built with the first version of this design, in the commits `b38d797` to `02b721c`. These four tasks are new:

| Task | Who | File | Passes after this task |
| :- | :- | :- | :- |
| 1 | Test engineer | `tests/telegram.test.ts` | Nothing new. New cases for both new rules fail, and all old ones still pass. The two names that are accepted already pass today, and stay as a protection |
| 2 | Test engineer | `tests/readme.test.ts` | Nothing new. It fails with the `README.md` of today. Only the kinds of blocks are right already |
| 3 | Developer | `src/bot/telegram.ts` | `tests/telegram.test.ts` |
| 4 | Developer | `README.md` | `tests/readme.test.ts` |

*   Task 1 names all scenarios of `features/0002-answer-only-the-trainer.feature`, because the factory accepts a plan only if each scenario is named in a test task. Their steps exist and pass, and nobody changes them.
*   `factory/config.json` allows the developer to write `README.md`, although the table in `factory/FACTORY.md` does not list it.
*   The tasks 1 and 2 do not depend on each other, and neither do 3 and 4.

### Verification Plan

*   **Types and lint**: `npx --no -- tsc --noEmit` and `npx --no -- eslint .`
*   **Unit tests**: `npx --no -- vitest run --coverage`. The tests must run at least 90% of the lines, functions and statements in `src/`, and 85% of the branches. `src/start-bot.ts` counts as not covered, because the test starts it as a separate program.
*   **Scenarios**: `npx --no -- cucumber-js`. The steps count every `sendMessage`, also one for which the scenario planned no response. Otherwise a bot that answers each waiting message passes the scenario of CUJ 9.
*   **Mutation testing**: `npx --no -- stryker run --mutate` with the six files of this card in `src/`. The tests must notice at least 75% of the small changes that the tool makes.
*   **The look**: after the tasks 3 and 4 are committed, run the five commands under "Look at the code" with `HEAD` in place of `FETCH_HEAD`, everywhere in them. Each one must show nothing. Otherwise the owner would have to stop in the setup, because of a harmless comment.
*   **The text of `README.md`**: the command from file 8 with `| cmp - README.md` in place of `> README.md` must show nothing.

#### New cases

**`tests/telegram.test.ts` must also show:**

All texts are compared as a whole, with `Refused` from `send` for the status 400, unless something else is written here. So a test also notices a character that is missing or too much.

| Telegram's text (`description`) | What the error must have |
| :- | :- |
| `a`, line break, `b`, carriage return (U+000D), `c`, tab, `d` | `400: a b c d` |
| `a`, the escape character U+001B, `[2Kb` | `400: a [2Kb`, so the escape character is a space, and the rest stays as harmless text |
| `a`, U+202E, `b`, U+200B, `c`, U+2028, `d`, U+2029, `e` | `400: a b c d e` |
| `fake`, U+0000, `-key` | `400: fake -key`. The two parts do not come together |

*   `getName` throws `TryAgain` with `unreadable response` for these names: an empty one, one with 33 letters, `treino_bot` with a line break at the end, `treino bot`, `treino-bot`, `@treino_bot`, and one with U+202E in it. It accepts a name with one letter and one with 32.

**`tests/readme.test.ts` must show:**

*   Each block of code begins with ` ```sh ` or ` ```text `, also a block inside a list, which has spaces before it. There is no other kind of block, and none that begins with `~~~`.
*   The lines of all `sh` blocks, in their order and without the spaces before them, are exactly the lines in the list of the test. So a new command, a missing one and another order all fail.
*   The web addresses in the whole file are exactly these, each at least once: `https://github.com/erkos-hq/trainer-bot/blob/main/README.md`, `https://github.com/erkos-hq/trainer-bot/commits/main/README.md`, `https://github.com/erkos-hq/trainer-bot.git`, `https://nodejs.org/dist/latest-v26.x/`, `https://web.telegram.org/a/`, `https://web.telegram.org/a/#123456789`, `https://t.me/` and ``https://api\.telegram\.org/bot\$\{botKey\}/\$\{method\}``, which is a part of a search command. An address begins with `http://` or `https://`, and ends before a space, a line break, a backtick, `)` or `<`.

#### Cases that exist and stay

**`tests/telegram.test.ts` shows:**

*   The address, the content and the time limit of each call: `getMe`, `getUpdates` with and without a first number, and `sendMessage`.
*   Each call is a `POST` with `redirect: 'error'`. Its signal is aborted when the limit ends, and the call then ends with `no response in time`. For this, `fetch` waits for the signal and then fails with `signal.reason`, and the clock of the test aborts with a `DOMException` with the name `TimeoutError`, like the real one.
*   A private message, and one from a group. `null` for an update without a message, and for a message without an author, without a chat, or with an author's `id` that is not a number.
*   `TryAgain` with `unreadable response` for: an HTML page with 401, JSON without `ok` and with 401, `ok: false` without an `error_code`, the JSON value `null`, `getUpdates` without a list, a list with an entry without a message number, and a bot without a name.
*   `TryAgain` with `status 429`, `status 500` and `status 502`. The status 400 too, for `getUpdates`. With `retry_after: 90`, `seconds` is 90. Without it, and with the text `'90'`, it is `null`.
*   `TryAgain` with `no connection, ENOTFOUND` if the cause has this code, and with `no connection` if there is no code, or if the code is `E fake-key`, `fake-key E` or a number. `no response in time` for a `DOMException` with the name `TimeoutError`.
*   S3 for 401 and 404, and S6 for 409. S7 for both texts of Telegram: `Conflict: can't use getUpdates method while webhook is active` and `Conflict: terminated by setWebhook request`.
*   For 400, 403 and 421, `send` throws `Refused`, and `getUpdates` throws `TryAgain`. For 429 and 500, `send` throws `TryAgain` too. The text `key 123:fake-key` becomes `key 123:[key]`.
*   `send` succeeds with `ok: true` and an empty content.
*   R3 for every failed call above. The fake error for "no connection" has the whole address in its message and in its cause, so that the test can fail.

**`tests/settings.test.ts` shows:**

*   A key with spaces and a line break around it is cleaned. S1 for no key, an empty one and one with only spaces.
*   S2 for a key without a colon, with nothing before or after it, or with `/`, `?`, `#`, `%`, `é`, a space, a line break or a second colon inside.
*   A number with spaces around it is cleaned. The number 4503599627370495, the largest with 52 bits, is accepted. S4 for no number, an empty one and one with only spaces.
*   S5 for `@leo`, `-7`, `07`, `0`, `7.5`, `7e3`, `+5511999990000`, `7 8`, `7,123`, a number with 17 digits, and the bot's own number `123`. The number `12` is accepted, although the bot's number begins with it.

**`tests/bot.test.ts` shows:**

*   One answer for a list with two messages of the trainer, one of them a photo, and one of a stranger. T1 is the first line, and the first fetch has no number. Then a fetch with the last number plus 1, and after an empty list a fetch without a number.
*   R1, R2 and R6. After an incomplete message, the bot goes on.
*   T4 at once. After 3599 seconds, two more ignored messages add no line. One second later, an empty list brings the line with the count 2. After two more hours without a new ignored message, there is no new line. **Check the lines at each of these moments, and not only at the end.** Otherwise a bot that shows T4 at every message passes too.
*   Eight failures in a row give the waits 1, 2, 4, 8, 16, 32, 60 and 60, with T2 and T3 once each. The next failure waits 1 second, and shows T2 again. A 429 with `retry_after: 90` and then a lost connection give the waits 90 and 2. A 429 with `retry_after` 0 or -5 gives the wait 1, and one with 3601 or 1000000000000 gives 3600.
*   A failed answer is sent again before the next fetch. One that is refused with 403 or 421 gives T5, and the bot goes on. After two failures and then a 403, the lines are T2, T3 and T5 in this order, and the next failure waits 1 second.
*   A fetch that is refused with 400 gives T2 with `status 400`, and the bot goes on. S6 for 409.
*   S3 when the answer is sent. **Check that no other call follows and that T5 is not shown.** The fake responds with 401 to the next call too, so a bot that goes on by mistake would end with the same text.

**`tests/program.test.ts` shows:**

*   **Before and after each test, `process.exitCode` is set to `undefined`.** Otherwise the exit code of one test is still there in the next one.
*   With both settings and a fake `fetch`: T1, and S3 after a 401. The local time stands before each line, and the exit code is 1.
*   Without settings S1, and with only the bot key S4. `fetch` was not called.
*   Another error is thrown again. Nothing is printed, and the exit code is not set.
*   `realClock` waits, limits, and gives the current time.
*   R4.
*   `src/start-bot.ts` as a separate program with `spawnSync(process.execPath, ...)` and **an empty environment**: S1 and the exit code 1. **Never start it with a bot key. It would call Telegram.**

#### Owner checks, by hand and with the real bot

No agent can do this. The owner does these checks after the merge, on `main`, while setting up the bot with `README.md`. The numbers of the steps are the ones in `README.md`. The bot answers only the trainer, so the trainer is needed for the checks 4, 6, 7, 8, 9, 10 and 11. The texts of S1 to S7 and T1 to T5 are under "What the terminal shows".

1.  Start with a new account, and do the steps 1 to 4.
    *   Log out of the account `trainerbot` that was used for the trials. In the owner's account, open System Settings, Users & Groups, and delete it with its home folder. It has no key and no other data in it, and its passwords were not chosen in the order of step 1.
    *   Do step 1. In the bot's account, before you copy the first command, open `https://github.com/erkos-hq/trainer-bot/commits/main/README.md` in Safari. The newest change must be the merge of this card. A harmful `README.md` could leave this out, so it stands here too.
    *   Do the steps 2 to 4. Each check shows what `README.md` says.
2.  After step 4, run the start command of step 9 before the file `.env` exists. The bot stops with S1.
3.  Step 5: in the owner's account, `ls /Users/trainerbot` says `Permission denied`.
4.  Steps 6 to 10. After step 8, go to the owner's account once more: `ls -l /Users/trainerbot/trainer-bot/.env` says `Permission denied` too. **Do not use `cat` for this check.** If the lock did not work, it would show the key where the agents work. At the end, the trainer opens the bot, presses Start and gets the answer.
5.  Write from another Telegram account, for example the owner's. There is no answer, and T4 appears in the terminal. If T4 was already shown in the last hour, it comes after this hour.
6.  Open another Terminal window in the bot's account, and start the bot there too, as in step 9. The first copy stops with S6. The trainer writes, and the second copy answers. Close the window of the first copy.
7.  Switch the Wi-Fi of the Mac off, and wait two minutes. The terminal shows T2 with a reason. The trainer writes to the bot. Switch the Wi-Fi on. Within about 2 minutes, the terminal shows T3, and the trainer gets the answer.
8.  Stop the bot, add an `x` at the end of the bot key in `.env`, and start the bot. It stops with S3. Delete the `x`, and start the bot again. The trainer writes and gets the answer.
9.  Switch back to the owner's account, and leave the bot idle for one night. In the morning, the trainer writes and gets the answer.
10. Try an update before another card is merged. It needs three Terminal windows.
    *   The bot runs in the first one. Stop it.
    *   In the second one, open "Get a new version" with `less ~/trainer-bot/README.md`, and leave it open. The version before this card has no `README.md`, because the first version of `README.md` was only on the branch.
    *   In the third one, run `cd ~/trainer-bot` and then `git switch --detach HEAD~1`. Now the folder has the version before this card. Do not start it.
    *   Do "Get a new version" in the third window. It shows the whole code of the bot as new, because the version before has none. After the update, start the bot. The trainer writes and gets the answer.
11. Try the steps after a stolen key once, while the bot records nothing. The bot runs. Do "If somebody may have the bot key", the points 1, 2 and 4. After the first `/revoke`, the bot stops with S3. With the new key, the trainer writes and gets the answer.
12. Only if the Mac has backups: in the bot's account, make a file with `touch ~/backup-test`. After the next backup, go to the owner's account and try to open this file in the backup. macOS must refuse it. If it does not, open a card. Do not test this with `.env`. The card does not wait for this check.

**Tried before the approval, without a key**, on 29 December 2026: the installation of Node and its signature, `which`, `node --version`, `echo $PATH`, `find`, the two commands for the helper programs, and the trainer's number in the address of Telegram's website, all by the owner in the bot's account. On 30 December 2026, the owner locked the home folder and ran the lines of "Check the Mac" that were new on that day. All results were the ones in the table under "Check the Mac". From the owner's account, macOS refused to open a snapshot of the disk. The commands of an update, the way back and a next update after it were tried in throwaway copies. The five commands of the look were tried there too, on the final code and on code with each trick that the reviewers found. In a test, git refused to replace an ignored file with `--no-overwrite-ignore`, and replaced it without this option.

The four new tasks were built once in a temporary folder that is not part of this branch. With the code and the `README.md` of today, new cases for each change fail. With the changes from this design, they and all existing unit tests pass, and so do the types and the lint rules.

--------------------------------------------------------------------------------

### Notes for later cards

This card builds none of this.

*   **All cards that add a call to Telegram**: a mistake while a call is built, for example a `BigInt` in its content, is shown as `no connection` and repeated without an end. Build the content before the `try` when the content is no longer fixed.
*   **All cards with messages**: they add cases to `authorOf`, change how a list of messages is handled, and let `src/bot/telegram.ts` pass on the text. The order fetch, handle, confirm must stay. Work that takes long, such as a call to Claude, must not run inside the loop. An answer that cannot be sent must not hold up the loop without an end, as it does now (R17).
*   **Card #3 brings the first package from npm into the bot's account**, `@duckdb/node-api`. It brings code of other people into the account that has the key and the students' data. It has to go through the table "What this account runs, opens or trusts" again, and through the look, which does not show packages. It has to ask the owner again whether a second login should approve each merge. It also creates a data folder outside the repo. `.env` could move there too, and then git could not replace it.
*   **The last card before the bot reads real chats** has to go through the same table again. It also has to ask the owner two questions again: whether the bot gets a computer of its own, and what to do about a program that deceives the owner on the screen. See the Alternatives N and X.
*   **Some cards have to change the commands of the look**, and their spec has to name the line that will appear. These are the cards that change the line with Telegram's address, or that bring one of these: a file in another folder than `src/bot/`, a name in it with other characters than small letters and `-`, a part of Node other than `node:timers/promises`, a package, or a second web address.
*   **A card that changes a command in `README.md`** also has to change `tests/readme.test.ts`, and has to say why G9 and G10 are still true.
*   **The cards that read groups (#5 and #7)**: a message may be confirmed only after it was saved.
*   **Card #15** uses buttons. Taps arrive only if `allowed_updates` also has `callback_query`.
*   **Card #16** lets the trainer write in private. It needs each message, and not one answer for all.
*   **Card #21** starts the bot again by itself.
    *   **After S6, a bot must never start again by itself.** It would end the newer copy, and two such copies would replace each other without an end. After S1 to S5, a new start does not help.
    *   The exit code is 1 after S1 to S7, and also after a mistake in the code, so it does not tell these cases apart. If card #21 needs this, S1 to S7 can end with 0. `launchd` then starts the bot again only after a mistake in the code, with `KeepAlive` and `SuccessfulExit` set to false. After Ctrl+C, there is no exit code, because the signal ends the program.
    *   The bot has its own macOS account, and after a restart of the Mac nobody is logged in to it. So a start at login (`LaunchAgent`) does not work. A `LaunchDaemon` with the key `UserName` can start it without a login, and only an administrator can install one. It would also run without the helper programs (A3).
    *   The fourth criterion of the card expects that a second copy stops, and in this design the older one does. Card #21 has to add a lock or change the criterion, see Alternative E.
*   **Card #22** warns about lost messages. This version does not notice them. The warning should also cover a bot that stopped while the Mac was on (R16).
*   The first card that records something must replace the fixed answer, because the answer says that nothing is recorded.
*   **Before the automatic approver of the factory is switched on**, the owner should add `README.md`, `src/bot/**` and `src/start-bot.ts` to `sensitivePaths` in `factory/config.json`. Today a change in these files can count as low risk.

### Additional Resources

*   `docs/brief.md`, version 7
*   `docs/designs/0001-read-one-chat.md` and `docs/designs/0030-harden-the-reader.md`: how the reader handles its key and its errors
*   Telegram's documentation for bots: https://core.telegram.org/bots/api
*   The source of Telegram's server for bots, functions `process_get_updates_query`, `do_get_updates` and `abort_long_poll`, as of commit `d94d4fb` of 21 November 2026: https://github.com/tdlib/telegram-bot-api

--------------------------------------------------------------------------------

## The new README.md

This is the whole file, word for word. The headings in it belong to `README.md` and not to this document.

`````markdown
# trainer-bot

This is a Telegram bot for a personal trainer. Today it answers only the trainer, and only in a private chat. It records nothing yet.

## Before you start

You set up the bot on a Mac mini, once. There are two accounts on this Mac:

- **Your own Mac account** is the one that you use every day. The agents of this project work there.
- **The bot's Mac account** is a second one, only for the bot. In this text it has the name `trainerbot`. If you choose another name, use yours in the commands.

macOS can keep the programs of your own Mac account out of the files of the bot's Mac account. The steps below set this up and check it.

**What you need:**

- your phone with Telegram, and in it a chat with the trainer
- paper and a pen, for the passwords that you choose
- the password of your own Mac account
- the trainer, for the last step

**These words come up often:**

| Word | Meaning |
| :- | :- |
| Bot key | The secret text that lets a program act as the bot. Telegram calls it "token". Who has it can read and write as the bot |
| Agent | An AI model that works on this project. It must never have the bot key |
| Card | One piece of work in this project. It is an issue on GitHub |
| Merge | To take a change into the version that counts. This version has the name `main` |
| Commit | One saved change of the code |

**How to use this text:**

- Do the steps from top to bottom. The bot key comes late, because all checks come before it.
- Commands stand in grey boxes. Copy one line, paste it into the Terminal, press Enter, and look at the result before you go on. If macOS asks whether you really want to paste, you can say yes, as long as the line comes from this text.
- In the bot's Mac account, the line in which you type begins with `trainerbot@`. Look at this before you paste.
- **If you see something else than this text says, and the text does not say what to do then, stop.** Do not go on to the next step. Open a card.
- To open a card, create an issue in this project on GitHub, on your phone or in your own Mac account. Write what you saw, without keys, passwords or numbers of accounts. Never log in to GitHub in the bot's Mac account.

**These rules hold as long as the bot exists:**

- After the setup, you follow the copy of this text in the bot's folder, and not the page on GitHub. The page can already be a newer version that you have not looked at. The only exception is a new setup.
- To read the copy, run `less ~/trainer-bot/README.md` in the bot's Mac account. The space bar shows the next page, and `q` closes it. To find a part, type `/##`, a space and the first words of its heading, and press Enter. The copy has no grey boxes. The commands stand between a line that ends with `sh` and a line with only three small strokes. Do not copy these two lines. A long command goes on in the next line of the window. Copy all of it.
- No agent works in the bot's Mac account, and you use this account for nothing else.
- The Telegram account that owns the bot stays logged out in your own Mac account, in every app and in every browser. @BotFather is Telegram's own bot that gives out bot keys, and the chat with it shows your key. This Telegram account keeps Two-Step Verification, and it has no recovery e-mail and no passkey. The iPhone settings from step 6 stay as they are.
- You type the password of your own Mac account only when you have started something that needs it. If a window asks for it and you do not know why, close it. In this text, macOS asks for it when you:
  - log in to your own Mac account
  - restart the Mac while both accounts are logged in
  - add or delete the bot's Mac account
  - change Full Disk Access
  - install Node
- In your own Mac account, the Terminal and the apps in which agents work never get Full Disk Access. Step 5 says why.
- You type the password of the bot's Mac account only to log in to that account, or to change this password.
- The bot never asks you to run a command. If a line in its window does, stop the bot and open a card.

## Set up the bot

### 1. Make the bot's Mac account

Begin in your own Mac account.

1. Open this text on your phone too: `https://github.com/erkos-hq/trainer-bot/blob/main/README.md`. When you switch the account, you do not see this window any more.
2. Open System Settings, then Users & Groups, and add a new user of the kind "Standard" with the name `trainerbot`, both as the full name and as the account name. macOS asks for the password of your own Mac account here. This is expected.
3. Give the new user a long password that you use nowhere else, and write it on paper. You need it only until point 7. Do not choose a simple one, because a program in your own Mac account could guess it.
4. In System Settings, open Energy. Switch **on** the setting that begins with "Prevent" and ends with "when the display is off". It stops the Mac from sleeping, and a sleeping Mac answers nobody.
5. Press Ctrl+Cmd+Q. The screen is locked now. Click "Switch User" and log in as `trainerbot`. Your own Mac account stays logged in.
6. macOS asks some questions at the first login. Skip the Apple Account, and do not sign in with one later either. For all other questions, choose "Not Now" or "Continue".

Now you are in the bot's Mac account.

7. Open System Settings from the Apple menu, then Users & Groups, and change the password of `trainerbot`. Choose another long one that you use nowhere else. Write it on paper, and cross out the first one. Do not save it on the Mac.
8. Before you copy a command from this text, check the last change of this text. Click Safari in the Dock. Do not search for it, now or later, because another app could have the same name. Type this address: `https://github.com/erkos-hq/trainer-bot/commits/main/README.md`. The page lists all changes of this text, with the newest one at the top. You must remember that you merged this newest change. For the first setup, this is the merge of card 2. Your name next to a change proves nothing, because a program in your own Mac account could use your login. If you do not remember the change, stop.
9. Open this text in Safari, with exactly this address: `https://github.com/erkos-hq/trainer-bot/blob/main/README.md`. Do not use the front page of the project, because it can show another text.

### 2. Lock the bot's Mac account

Do this in the bot's Mac account.

First open the right Terminal. Another app could have the same name and the same icon.

1. Open the Finder, and press Shift+Cmd+G.
2. Type `/System/Applications/Utilities`, and press Enter.
3. Open Terminal there.
4. Right-click its icon in the Dock, and choose Options, "Keep in Dock".

From now on, open the Terminal only with this icon. For one more window, press Cmd+N.

Run:

```sh
chmod 700 ~
for f in /Library/LaunchAgents/*.plist; do launchctl disable "gui/$(id -u)/$(plutil -extract Label raw "$f")"; done
```

Both commands show nothing if they worked. The first one locks the home folder for all other accounts. The second one switches off helper programs of other companies that macOS starts in every account, for example for a mouse. In your own Mac account they go on. If the second command says `no matches found`, there are no helper programs, and all is well.

Then restart the Mac. The restart ends the helper programs, and also everything that somebody could have started in this account before it had its final password.

1. Press Ctrl+Cmd+Q, click "Switch User", and go to your own Mac account. Save your work there.
2. Choose "Restart" in the Apple menu. If macOS asks for the password of your own Mac account, this is expected.
3. Log in as `trainerbot`. If the Mac shows only your own Mac account, log in there first, and then switch the user.

If you have not done step 4 in this account yet, do the points 8 and 9 of step 1 again now. Otherwise, open the copy in the Terminal: `less ~/trainer-bot/README.md`

### 3. Install Node

Do this in the bot's Mac account. Node is the program that runs the bot.

1. If there is an older file in Downloads whose name begins with `node-v`, delete it.
2. Open `https://nodejs.org/dist/latest-v26.x/` in Safari, and click the file that ends with `.pkg`. If Safari asks whether you want to allow downloads from this website, allow it.
3. Check who made the file. If macOS asks whether the Terminal may open the folder Downloads, allow it.

   ```sh
   pkgutil --check-signature ~/Downloads/node-v26*.pkg
   ```

   The line with `Status` must say that the certificate was issued by Apple. Another line must have `Developer ID Installer: Node.js Foundation` in it. If one of them is missing, delete the file and stop.
4. Open the file with this command, and not with a double-click:

   ```sh
   open -a /System/Library/CoreServices/Installer.app ~/Downloads/node-v26*.pkg
   ```

   Follow the steps. The installer asks for the name and the password of an administrator. Type the ones of your own Mac account. This is expected.
5. Go to the part "Check the Mac" below, do it, and come back.

Never use Homebrew or npm in this account. Every program in your own Mac account can change what is in Homebrew's folder, and npm would run more than the code that you look at.

### 4. Get the code, and look at it

Do this in the bot's Mac account.

```sh
git clone --branch main https://github.com/erkos-hq/trainer-bot.git ~/trainer-bot
cd ~/trainer-bot
git fetch . HEAD
git log --oneline --first-parent -5 | cat -v
git ls-files -z src/start-bot.ts src/bot | xargs -0 tail -n +1 | cat -v | LESS=FX less
```

If a line begins with `fatal:` or `error:`, stop.

The third command makes sure that you look at exactly the version that is in the folder. The last two commands show the last five merges, and the code of the bot. The space bar shows the next page, and `q` closes the view.

Now do the part "Look at the code" below, with the questions under "The first copy", and come back. If you have to stop there, move the folder `trainer-bot` to the Trash with the Finder before you do this step again.

From here on, you can follow the copy of this text in the bot's folder: `less ~/trainer-bot/README.md`

### 5. Check the lock

1. Press Ctrl+Cmd+Q, click "Switch User", and go to your own Mac account.
2. Open the Terminal there and run:

   ```sh
   ls /Users/trainerbot
   ```

   It must say `Permission denied`. If it shows names of files, do "2. Lock the bot's Mac account" again, and then begin this step again.
3. Open System Settings from the Apple menu, then Privacy & Security, then Full Disk Access. In this list, the switch next to the Terminal and next to every app in which agents work must be off. If no app is switched on, there is nothing to do. A program with this access could read an old picture of the disk, and the lock does not count there.
4. Switch to the bot's Mac account again.

### 6. Protect your Telegram account

Do this on your phone, in the Telegram account that will own the bot.

1. In Telegram, open Settings, then Privacy and Security, then Two-Step Verification. If it is on already, switch it off first. Then switch it on, choose a password that you use nowhere else, and write it on paper.
2. If Telegram asks for a recovery e-mail, skip it. Do not lose the paper: without the e-mail, nobody can give you a new password quickly.
3. In Privacy and Security, look for passkeys. If there is one, delete it. A passkey can be shared with your Mac.
4. Open Settings, then Devices, and end all other sessions. Now only your phone is in the list.
5. This point is only for an iPhone with the same Apple Account as your own Mac account. The messages of @BotFather must not appear on the Mac. In the settings of the iPhone, open Notifications, then Telegram, and switch off "Show on Mac". Then open General, then AirPlay & Continuity, then iPhone Mirroring, and remove the Mac if it is there.

### 7. Create the bot, and find the trainer's number

Do this in the bot's Mac account.

1. Open `https://web.telegram.org/a/` in Safari from the Dock. A square code appears.
2. On your phone, open Telegram, then Settings, then Devices, then "Link Desktop Device", and point the camera at the code. Safari then asks for the password from step 6.
3. In Safari, type `@BotFather` into the search field and open the chat. The right one has a blue check mark.

   **If you do the setup again and already have the bot**, do not send `/newbot`. Send `/revoke`, choose the bot, and go on with point 5. In step 8, use only the key from this answer. Somebody could have seen the one before.

   Otherwise, send `/newbot`. It asks for a name, which the trainer sees, and then for a second name that ends with `bot`. If the second name is taken, try another one.

   Do not use the bot that sends you the alerts of this project.

   The answer of @BotFather has the bot key in it. This is the text with digits, a colon and many letters. You need it in step 8.
4. This point is optional. Send `/setdescription` to @BotFather, choose the bot, and send this text:

   ```text
   Bot particular. Só responde ao treinador.
   ```

   It means "Private bot. It answers only the trainer." Strangers then see why the bot does not answer.
5. Click the chat with the trainer. If there is none, send the trainer a message from your phone first. Then click the address at the top of Safari. It ends with `#` and the number of the trainer's account, for example `https://web.telegram.org/a/#123456789`. You need only the digits, in step 8.

   If there is a name or a minus sign in place of the digits, stop.

### 8. Create the file .env

Do this in the bot's Mac account.

```sh
cd ~/trainer-bot
touch .env
chmod 600 .env
nano .env
```

The last command opens the file. It must be empty. If it is not, stop. Write these two lines:

```text
TELEGRAM_BOT_TOKEN=
TRAINER_TELEGRAM_ID=
```

First copy the number of the trainer's account in Safari, and paste it right after the second `=`. Then copy the bot key from the chat with @BotFather, and paste it right after the first `=`. Move with the arrow keys, because the mouse does not work here. There is no space in these lines.

Press Ctrl+O and then Enter to save. Press Ctrl+X to close.

Then log out of Telegram's website: click the menu with three lines, then Settings, then the three dots, then "Log Out". On your phone, look at Settings, Devices in Telegram again. The list must show only your phone. If it shows something else, end that session. If this was not Safari in the bot's Mac account, do "If somebody may have the bot key", because another device could have seen the key.

**Never commit this file or show it to anybody. Never type the bot key as a part of a command, because every account on the Mac can read the text of a command.**

### 9. Start the bot

Do this in the bot's Mac account.

```sh
cd ~/trainer-bot
NODE_DEBUG= node --env-file-if-exists=.env src/start-bot.ts
```

After some seconds, a line with `Running as @...` appears. It shows the second name of the bot. If the bot stops with another message, the message says what to do.

Keep this window open. Ctrl+C stops the bot.

### 10. Test it with the trainer

Ask the trainer to open this address, with the second name of the bot at the end (without the `@`), and to press Start, or to write something if there is no such button:

```text
https://t.me/<the second name of the bot>
```

The trainer must get this answer:

```text
Oi! Estou funcionando, mas ainda não anoto nada. Por enquanto, continue anotando aulas e pagamentos como você já faz.
```

If the answer does not come and the Terminal shows that messages were ignored, the number is probably wrong:

1. Stop the bot with Ctrl+C.
2. Log in to Telegram's website again, as in points 1 and 2 of step 7. Find the number again, as in point 5.
3. Open the file with `nano .env`, and change the number. Save and close it with the keys from step 8. Then log out of Telegram's website, also as in step 8.
4. Start the bot again.

If the answer does not come and the Terminal shows nothing new, open a card.

To go back to your own Mac account, press Ctrl+Cmd+Q and click "Switch User". **Do not log out of the bot's Mac account, because that ends the bot.**

## Check the Mac

Do this in the bot's Mac account, while the bot is stopped. Open a new Terminal window. Run one line at a time, and compare each result with the table before you run the next one. If the table says "Stop", do not start the bot, and open a card.

```sh
which node git nano
node --version
xcode-select -p
echo $PATH
/usr/bin/find /usr/local ! -type l \( ! -user root -o -perm +022 -o -acl \)
ps -x -o comm= | grep '^/' | grep -vE '^/(System|usr/bin|usr/sbin|usr/libexec|bin|sbin|Library/Apple)/'
ls -A ~/Library/LaunchAgents
crontab -l
ls -A ~ | grep -E '^\.(zshenv|zprofile|zshrc|zlogin|zlogout|gitconfig|config|less|lesskey)$'
ls -ld ~
```

If you have done a step again, begin this check from the first line.

| Command | What you should see | If you see something else |
| :- | :- | :- |
| `which` | Three lines: `/usr/local/bin/node`, `/usr/bin/git` and `/usr/bin/nano` | Stop. Another program would run in place of the right one |
| `node --version` | `v26` and more numbers, or a higher version | Do "3. Install Node" again |
| `xcode-select` | `/Library/Developer/CommandLineTools` | Stop. Another `git` would run |
| `echo $PATH` | One long line with folders. There is no `homebrew` and no `/Users` in it | Stop. Somebody has changed a setting of this account |
| `find` | Nothing | Another installer has changed the folder. Do "3. Install Node" again. If it still shows something, stop |
| `ps` | Nothing | A helper program runs. Do "2. Lock the bot's Mac account" again, with the restart. If it still shows something, stop |
| `ls -A ~/Library/LaunchAgents` | Nothing, or `No such file or directory` | Stop. Something starts by itself in this account |
| `crontab` | `no crontab for trainerbot` | Stop. Something starts by itself in this account |
| `ls -A ~` with `grep` | Nothing | Stop. A program has changed the settings of this account |
| `ls -ld ~` | One line that begins with `drwx------` | Do "2. Lock the bot's Mac account" again |

## Look at the code

The bot's Mac account runs what is in `main`. A harmful program in your own Mac account could merge something with your GitHub login. So you look at the code before it runs here. You do not have to understand it. You look for things that are out of place. A change can also be made to look harmless, and this part does not find that. So stop also if something only feels wrong to you.

Stay in the same Terminal window, and run these five commands, one at a time. They search in the version that you have just downloaded. **Each one must show nothing, and also no error.**

```sh
git ls-tree -r FETCH_HEAD | grep '^120000'
git ls-tree -r --name-only FETCH_HEAD | grep -iE '^"|^src/(start-)?bot|^readme|gitattributes$|^\.env' | grep -vE '^(README\.md|src/start-bot\.ts|src/bot/[a-z-]+\.ts)$'
git grep -anoE "(from|import)[^'\"[:alnum:]]*['\"][^'\"]*['\"]" FETCH_HEAD -- src/start-bot.ts src/bot | grep -vE "^FETCH_HEAD:src/(start-bot\.ts:[0-9]+:from './bot/program\.ts'|bot/[a-z-]+\.ts:[0-9]+:from '(\./[a-z-]+\.ts|node:timers/promises)')$"
git grep -anE '[^[:print:]]' FETCH_HEAD -- src/start-bot.ts src/bot README.md | cat -v
git grep -anE '://|(https?|wss?):|import *\(|[Rr]equire|eval|Function|\.constructor|getBuiltin|dlopen|execve|binding|(from|import)[[:space:]]*($|/[*/])' FETCH_HEAD -- src/start-bot.ts src/bot | grep -vE '^FETCH_HEAD:src/bot/telegram\.ts:[0-9]+:      const response = await fetch\(`https://api\.telegram\.org/bot\$\{botKey\}/\$\{method\}`, \{$'
```

This is what they look for, in the same order:

1. Links. A link would let the bot run a file that others can change later.
2. Files whose names look like the ones of the bot, but are different. The Mac takes `src/Bot/settings.ts` and `src/bot/settings.ts` for the same file, so the wrong one could take the place of the right one.
3. Files and parts of Node that the bot loads, except the ones that are known.
4. Characters that are normally hidden.
5. Web addresses and other ways to load code. The address of Telegram is left out.

If a command shows a line or an error, go to "If something is out of place". There is one exception: you have approved a spec, which is the plan of a card, and it says that exactly this line will appear.

Then answer the questions.

### The first copy

1. `git log` shows the last five merges. Do I remember each of them?
2. The last command of step 4 shows the code. Does all of it look alike? A long line of letters and digits without spaces, for example, would be out of place.

### An update

1. `git log` shows the new merges. Do I remember each of them, and can I say to which card each one belongs?
2. `git diff` shows what has changed in the code of the bot and in this text. A new line begins with `+`. Do the new lines look like the rest? If this text has changed, read the new lines. You follow them from now on.

### If something is out of place

Do this if a command shows something, or if one answer is "no" or "I am not sure". Do not start what you have just looked at. If the bot is running, let it run. Open a card, and write which line or which merge it is.

If there is a merge that you did not make, somebody can use your GitHub login. Do this on your phone, and open the card there too:

1. Change your password on GitHub.
2. In the settings of GitHub, delete all SSH keys and all access tokens, and take away the access of all apps under Applications. A new password alone does not end these logins.
3. In the settings of this project on GitHub, look at the default branch. It must be `main`. Under "Deploy keys", there must be nothing.
4. Let no agent work, and do not log in to GitHub on the Mac, before the harmful program is found. It would get the new login too.

If you have already started a version with such a merge, do also "If somebody may have the bot key".

## Get a new version

Do this in the bot's Mac account. You need three Terminal windows. The bot runs in the first one. Open a second one for this text:

```sh
less ~/trainer-bot/README.md
```

Type `/## Get` and press Enter to come to this part. Then open a third window for the commands.

1. Get the new version and look at it:

   ```sh
   cd ~/trainer-bot
   git fetch origin refs/heads/main
   git log --oneline --first-parent HEAD..FETCH_HEAD | cat -v
   git diff --text --no-color HEAD FETCH_HEAD -- src/start-bot.ts src/bot README.md | cat -v | LESS=FX less
   ```

   If `git log` shows nothing, there is no new version. Then you are done, and the bot runs on.
2. Do the part "Look at the code", with the questions under "An update".
3. Stop the bot with Ctrl+C in the first window. In the third window, take the version that you have just seen:

   ```sh
   git merge --ff-only --no-overwrite-ignore FETCH_HEAD
   ```

   If you see a line with `error:` or `fatal:`, or only `Already up to date.`, nothing has changed. Start the bot again as in "9. Start the bot", and open a card.
4. Do "Check the Mac". Then start the bot as in "9. Start the bot".

If the new version does not work, stop it with Ctrl+C and go back to the version before:

```sh
cd ~/trainer-bot
git switch --detach ORIG_HEAD
```

Then start the bot as in "9. Start the bot", and open a card. The next update works in the same way as always.

## Update Node

Nothing updates Node by itself. Do this about once a month, in the bot's Mac account.

1. Open a new Terminal window, and run this:

   ```sh
   node --version
   ```

2. Open `https://nodejs.org/dist/latest-v26.x/` in Safari, and compare the number with the one in the name of the `.pkg` file. For example, 26.10.0 is higher than 26.9.0. If the number of the file is not higher, you are done.
3. Stop the bot with Ctrl+C.
4. Do "3. Install Node" again, with "Check the Mac". Then start the bot as in "9. Start the bot".

## After a restart of the Mac

The bot does not start by itself, also not after a power cut. Log in to the bot's Mac account, do "Check the Mac", and start the bot as in "9. Start the bot". Do it within 24 hours, because Telegram keeps the messages only that long.

## After you have installed a new program on the Mac

This is only for programs that asked for the password of your own Mac account. Such a program can bring a new helper program. On the same day, go to the bot's Mac account, stop the bot, do "2. Lock the bot's Mac account" again, then "Check the Mac", and start the bot as in "9. Start the bot".

## If somebody may have the bot key

Do this in these cases:

- You think that somebody else has seen the bot key. If the key was in a message or in a commit, it is not enough to delete the message or the commit.
- You have typed the password of one of the two Mac accounts into a window that you did not expect.
- Somebody else has the Mac, its disk or a backup of it.
- The bot stops with the message that another copy has taken over, and you did not start one.
- The bot stops with the message that a webhook is set.
- The bot has worked before, and now it stops with the message that Telegram refused the bot key. This counts only if you have not changed the bot key or the file `.env`.

Somebody can also have the bot key without any of these signs.

**1. End the old key.** Do this at once, on your phone. Send `/revoke` to @BotFather and choose the bot. The old key stops working. If the bot still runs, it now stops with the message that Telegram refused the bot key. This is right. @BotFather shows you a new key. Do not copy it on the phone and do not send it to anybody.

**2. Find out how somebody got the key.** A new key does not help if the same way is still open.

**First: have you typed the password of your own Mac account into a window that you did not expect?** Then a program can have changed anything on this Mac. Do not go on here. Leave the bot off, and open a card on your phone. Do not put a new key on this Mac before somebody who knows macOS well has helped you.

If not, look at these points:

- On your phone, open Settings, then Devices in Telegram. The list must show only your phone. End every other session. If there is a device that you do not know, also change the password of Two-Step Verification.
- On your phone, look at the last merges of this project on GitHub. If there is one that you did not make, do what stands under "If something is out of place" in the part "Look at the code".
- In the bot's Mac account, do "Check the Mac".
- In your own Mac account, do "5. Check the lock".
- Does somebody else know the password of the bot's Mac account, or have you typed it somewhere else?

**3. Get a clean account.** Do this if one of these is true. If none is true, go to point 4.

- You do not know how somebody got the key.
- Somebody else could know the password of the bot's Mac account.
- "Check the Mac" says "Stop", or the line with `find` or `ps` has shown something, even if it shows nothing now.
- You have started a version that you did not recognise, even once.

Something harmful can still be in the bot's Mac account. So you delete it and make a new one:

1. Open this text on your phone, as in point 1 of step 1. The copy on the Mac will be deleted.
2. In the bot's Mac account, choose "Log Out" in the Apple menu. Then log in to your own Mac account, open System Settings, then Users & Groups, and delete `trainerbot`. Choose "Delete the home folder".
3. Do the setup again from step 1, with new passwords. Point 3 of step 7 says what to do with the bot that you already have.

Then you are done.

**4. Put the new key in its place.** Do this only if nothing in the list of point 3 is true. Do it in the bot's Mac account.

1. Log in to Telegram's website as in points 1 and 2 of step 7.
2. Open the chat with @BotFather, send `/revoke` once more, and choose the bot. Somebody who was still logged in to your Telegram account could have seen the key before this one.
3. Open the file in the Terminal:

   ```sh
   cd ~/trainer-bot
   nano .env
   ```

4. Copy the key from the last answer of @BotFather. Replace only the text after `TELEGRAM_BOT_TOKEN=` with it.
5. Save and close the file, and log out of Telegram's website, as in step 8.
6. Start the bot as in "9. Start the bot".

If the bot stops again with one of the messages from the list at the top of this part, leave it off and open a card.

## Good to know

- The bot reads `.env` only at the start. Start it again after a change. If the change has no effect, open a new Terminal window and start the bot there. If that does not help, open a card.
- If there is no file `.env`, Node also prints `.env not found. Continuing without it.`
- If the bot stays without a connection to Telegram although the internet works on this Mac, open a card. A mistake in the program can look like a lost connection.
`````

--------------------------------------------------------------------------------

*Drafted with EGM*
