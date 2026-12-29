# Start the bot and answer only the trainer

*   **Author:** ealmachado-eng
*   **Status:** Waiting for the owner's approval
*   **Date:** 2026-12-29
*   **Card:** [#2](https://github.com/erkos-hq/trainer-bot/issues/2)

--------------------------------------------------------------------------------

## Overview

The trainer bot will read the Telegram chats between a personal trainer and the students, and work out what happened: a class was given, missed, cancelled or moved, or somebody paid. So far, the project has only the part that reads one chat with Claude. Nothing in `src/` talks to Telegram yet. The factory's own script for alerts, `factory/notify.mjs`, sends messages with another bot and has nothing to do with this one.

This card builds the first running bot. The owner starts it on a Mac mini with `npm start`. It answers one account, the trainer, only in a private chat and in Brazilian Portuguese. Everybody else gets no answer.

The bot cannot record anything yet, and its only answer says so. Later cards build on this one: a program that connects again by itself, answers a message before it confirms it, and knows who the trainer is.

The bot needs two settings: its key, and the number of the trainer's Telegram account. This card also creates `README.md`, which explains how the owner gets both and sets up the bot.

This card does not depend on card #26, which hides private data and is being built on another branch.

### Words used in this document

| Word | Meaning |
| :- | :- |
| Card | One piece of work in the list of the project on GitHub, with a number |
| Factory | The way this repo builds software. Agents write the tests and the code from this document, and the owner approves. It is described in `factory/FACTORY.md` |
| Agent | An AI model that does one step in the factory. It must not have the bot key |
| Owner | The person who runs this project, approves this document, and starts the bot on the Mac mini |
| Trainer | The personal trainer. There is exactly one. In the examples it is Léo. Ana is a student, and Paula is a stranger |
| Bot key | The secret text that lets a program act as the bot. Telegram's own bot @BotFather gives it to the owner. It is in `.env` as `TELEGRAM_BOT_TOKEN` |
| Account number | The number that Telegram gives to each account. It never changes, and a @username can. The trainer's is in `.env` as `TRAINER_TELEGRAM_ID` |
| `.env` | A file with settings in the bot's folder on the Mac mini. Git ignores it |
| Private chat | A chat with only one person and the bot in it |
| Fetch | To ask Telegram for the messages that wait for the bot. The bot asks, and Telegram answers as soon as a message is there, or with an empty list after 50 seconds. This is called long polling |
| Confirm | To tell Telegram that a message is done. Telegram then deletes it from the waiting list. The bot does it with the next fetch. A message that is not confirmed comes again |
| Message number | Telegram gives each new message for the bot a number, the `update_id`. It is normally higher than the one before. The exception is under "How a message flows". A fetch with the number after the last message, sent as `offset`, confirms all messages before it |
| Waiting message | A message that Telegram has and the bot has not confirmed. Telegram keeps it for 24 hours at most |
| Webhook | The other way to get messages: Telegram calls a public address |
| Terminal | The window in which the owner starts the bot. The bot writes its lines there |
| Fake `fetch` | Code in the tests that takes the place of the network, so that no test calls Telegram |
| The brief | `docs/brief.md`, the description of the whole project |

--------------------------------------------------------------------------------

## The Problem

**Anyone on Telegram can write to a bot.** If the bot does not know who the trainer is, a stranger could later set prices or read reports. So the bot has to know this before it can do anything else.

Five more problems:

1.  **The trainer's account number is hard to find, and a wrong one is hard to notice.** A normal profile in Telegram does not show it. Telegram Desktop shows it only with an experimental setting. If the wrong number is set, a stranger is let in and the trainer is locked out, and neither of them gets an error.
2.  **An answer can mislead.** The bot records nothing yet. If the trainer writes `a Ana pagou 500` (Ana paid 500) and gets a friendly answer, the trainer can believe that it was saved.
3.  **The connection will break.** The Wi-Fi goes away, or Telegram has a problem. Nobody sits next to the machine to start the bot again.
4.  **Messages can get lost.** If the bot confirms a message and then stops before it answers, the message is gone.
5.  **The bot key is in the address of every call to Telegram.** An error that prints the address gives the key away. Whoever has the key can read what is written to the bot and answer in its name.

## Goals

*   **G1. The trainer gets an answer.** Whatever the trainer sends to the bot in private, at any hour, it answers with one fixed text in Brazilian Portuguese. The text says that nothing is recorded yet.
*   **G2. Everybody else gets silence.** The bot does not answer other accounts. It does not answer in groups, not even the trainer. The terminal only shows how many private messages from other accounts were ignored, and nothing about who or what.
*   **G3. A setting that is missing, has a wrong form, or is refused by Telegram stops the bot with a clear message.** The message says what to do. The number of a wrong account does not stop the bot, because the bot cannot know it. A line in the terminal helps to notice it.
*   **G4. The bot survives a lost connection.** It also starts without one. It tries again until Telegram can be reached, and nobody has to start it again. The terminal gives a short reason.
*   **G5. A message is confirmed only after the answer was sent**, or after Telegram refused the answer for good. So a message that Telegram still has does not get lost when the bot stops. Messages that arrive together, for example after the bot was off, normally get one answer.
*   **G6. Only one copy of the bot runs.** If a second copy starts, one of the two stops and says so. Normally the newest one stays.
*   **G7. The bot key stays secret.** If the bot is started with `npm start`, the secret part of the key, which is the part after the colon, is in no line in the terminal and in no error.
*   **G8. The automated tests never call Telegram.**

The card is done when all checks in the Verification Plan pass.

## Non-Goals

*   Groups. Later cards register a group (card #3), leave groups that are not registered (card #4) and read them (cards #5 and #7).
*   More than one trainer, students, prices and the weekly plan.
*   Understanding what the trainer writes. Nothing goes to Claude.
*   Storing anything. The program writes no file and has no database.
*   Downloading photos, voice messages, videos or stickers. The trainer gets the same answer for them as for a text.
*   Answering an edited message.
*   The silence between 23:00 and 6:00. It is for messages that the bot starts, and in this card the bot starts none.
*   Finding the trainer's account number with a command of the project. `README.md` explains the way in Telegram Desktop.
*   Starting the bot again after the Mac restarts (card #21), and the warning that messages were lost after more than 24 hours (card #22).
*   Protection against somebody who can use the trainer's phone or Telegram account. For the bot, this person is the trainer.

## Open Questions

*   None.

## Critical User Journeys (CUJs)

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
*   **And**: the terminal says at once that a private message was ignored, and that the owner should check the account number.

### CUJ 7: The connection is lost and comes back (G4)

*   **Given**: the bot runs, and Telegram cannot be reached for a while.
*   **When**: the connection comes back.
*   **Then**: the bot continues by itself, and answers what Léo wrote in the meantime.
*   **And**: the terminal said once that Telegram cannot be reached and why, and once that it is back.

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

### CUJ 11: Telegram refuses the answer for good (G5)

*   **Given**: Léo wrote a message and then blocked the bot.
*   **When**: the bot sends the answer.
*   **Then**: the terminal says that Telegram did not accept the answer, without Léo's text.
*   **And**: the bot goes on with the next message.

### CUJ 12: A second copy starts (G6)

*   **Given**: the bot runs in one terminal and waits for messages.
*   **When**: the owner starts it in another terminal.
*   **Then**: the older one stops and says that another copy has taken over. The new one runs.

## Technical Plan (Architecture)

The plan was tried with a throwaway version, without sending anything to Telegram. The [report of the review](reviews/0002.md) has the results.

### The parts

```text
 npm start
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

| File | What it does | What it does not know |
| :- | :- | :- |
| `src/bot/telegram.ts` | Three calls to Telegram. Turns every response into data or into one of three errors. Keeps the bot key out of the errors | Who the trainer is |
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

Each call is a `POST` to `https://api.telegram.org/bot<bot key>/<method>` with a JSON text. It follows no redirect, because a redirect could send the content of a call to another address. That matters more when later cards send reports.

| Method | Content | Used for | Time limit |
| :- | :- | :- | -: |
| `getMe` | `{}` | The @username of the bot, for the first line | 15 s |
| `getUpdates` | `timeout`, `allowed_updates`, and `offset` if there is one | Fetch and confirm | 60 s |
| `sendMessage` | `chat_id`, which is the trainer's account number, and `text` | The answer | 15 s |

The bot fetches with a `timeout` of 50 seconds, which is the most that Telegram allows. So the time limit of the bot for this call is 60 seconds. Without a limit, a connection that died silently, for example after the Mac slept, could keep the bot waiting for minutes. The limit also covers a response that starts and never ends.

### Errors

Every failed call becomes one of three errors:

| Error | Meaning | When |
| :- | :- | :- |
| `TryAgain` | Temporary. Has a short reason, and the number of seconds to wait if Telegram gave one | See the next table |
| `BotStop` | The program has to end. Its text is for the owner | 401 or 404: the bot key was refused. 409: another copy, or a webhook |
| `Refused` | Telegram did not accept the answer to the trainer | Any other status below 500 for `sendMessage`, for example 400 or 403, but not 429 |

| Reason in `TryAgain` | When |
| :- | :- |
| `no connection` | No connection, or a redirect. If Node's error has a code of only capital letters, digits and `_`, it follows, for example `no connection, ENOTFOUND` |
| `no response in time` | The time limit ended the call |
| `status <number>` | Telegram's own response with any other status, for example 429 or 502. For `getMe` and `getUpdates` also 400 |
| `unreadable response` | Everything that is not Telegram's own response in the expected form, whatever its HTTP status |

A response is Telegram's own only if it is a JSON object in which `ok` is `true`, or `ok` is `false` and `error_code` is a number. "Status" in this document always means this `error_code`, and never the HTTP status. So an error page from a server between the bot and Telegram does not stop the bot, even if it has the status 401. If `ok` is `true` but the content of `getMe` or `getUpdates` does not have the expected form, the response is unreadable too. That covers a list with an entry without a message number. Otherwise the bot could never confirm this entry, and would fetch it again and again without a pause. For `sendMessage`, `ok: true` is always a success, whatever the content. Otherwise the bot could send the same answer again and again.

What happens then:

*   **`TryAgain`**: the same call is repeated, after 1, 2, 4, 8, 16, 32 and then always 60 seconds. If Telegram asks for a longer wait, the bot waits longer, but at most one hour. Node's timer runs out at once if the number is very large, so the wait needs an upper limit. That failure counts as one step in the row too. After a call that worked, the row starts at 1 second again. A `Refused` counts as such a call, because Telegram responded: the connection is back, and T3 is shown before T5.
*   **`Refused`**: one line in the terminal, and the bot goes on. The trainer may have blocked the bot. If the bot tried again, it would never get to the next message.
*   **`BotStop`**: the program shows its text and ends.
*   **Anything else** is a mistake in the code. The program ends with Node's own error. No error of a call to Telegram gets there.

A refusal with an odd status does not stop the bot, because one such response in the night would otherwise end a bot that worked for hours. The price is that a mistake in the code of a call looks like a lost connection. The reason in the terminal is then the only hint.

### Only one copy

If a copy waits for messages and another one starts to wait too, Telegram ends the call that was already waiting, with the status 409. The new call goes on. This is in the source of the server that Telegram publishes, see "Additional Resources". So the older copy stops, and the newest one runs.

*   There is an exception. If the older copy is not waiting at this moment, for example because it pauses after a failed try, its next call ends the newer copy.
*   According to the same source, the bot is not stopped by its own old call after a lost connection. The 409 goes to the old call, and nobody listens to it any more.
*   If the owner then closes the new terminal, no bot runs. The message of the older copy says that another one has taken over.
*   A webhook also gives 409. Telegram's text then has the word `webhook`, in small or capital letters, and the bot shows another message.
*   **S6 and S7 can also be the sign of a stolen key.** Somebody who has the bot key and fetches the messages, or sets a webhook, stops the owner's bot in the same way. So both texts say it, and `README.md` says what to do.

### The settings

`npm start` starts Node with `--env-file-if-exists=.env`. Without `-if-exists`, Node itself would stop with `.env: not found`, before the program can say what to do. If a setting is also set in the shell, the one in the shell counts.

**The bot key** is cleaned with `trim()`. It must then have the form digits, a colon, and after it only letters from `a` to `z` and `A` to `Z`, digits, `_` or `-`. This check is stricter than the one for the Claude key, because the bot key becomes a part of an address. A `/`, `?` or `#` in it would change which address is called.

**The trainer's account number** is cleaned with `trim()`. It must then have only digits, not start with 0, and be a number for which `Number.isSafeInteger` is true. The bot's own number is refused. It is the part of the bot key before the colon, and easy to paste by mistake.

The bot key is checked first, then the trainer.

### The bot key stays secret

*   `src/bot/telegram.ts` is the only file that puts the key into an address.
*   When a call fails, the original error is thrown away. A new one with a reason from the table above takes its place. Node's error can contain the whole address.
*   Telegram's own text can be shown to the owner. The part of the key after the colon is replaced by `[key]` first.
*   With the variable `NODE_DEBUG` set to `fetch`, `undici` or `*`, Node prints the address of every call. Code cannot switch this off after the start. So the command in `package.json` empties this variable: `NODE_DEBUG= node ...`. Whoever starts `src/start-bot.ts` without npm does not have this protection.
*   The owner sets up the bot with its own user account of macOS. The factory's agents work with the owner's account on the same Mac. The factory's guard refuses most shell commands that name a `.env`, but it does not see every way to read a file. With another user and a locked folder, macOS itself keeps every program of the owner's account away from the file, also outside this project. Later cards store students' data in the same place.

### What the terminal shows

These texts are part of the contract. A word in `<...>` is replaced by its value. Each line begins with the local date and time and a space, for example `2026-12-29 18:05:12 `.

#### While the bot runs

| # | When | Text |
| :- | :- | :- |
| T1 | The bot has started | `Running as @<name>. It answers only the trainer. Keep this window open. Ctrl+C stops the bot.` |
| T2 | First failed try | `Telegram cannot be reached, or does not answer right now (<reason>). The bot keeps trying. You do not have to start it again.` |
| T3 | First call that works after T2. If no message waits, this can be 50 seconds after the connection is back, because the bot is then waiting for messages | `Connected to Telegram.` |
| T4 | Messages from others, at once and then at most once an hour. The bot checks this after each fetch, also if the list is empty. `<count>` is the number of messages since the last such line | `Ignored private messages from other accounts: <count>. If the trainer gets no answer, check TRAINER_TELEGRAM_ID in .env. README.md says how to find the number.` |
| T5 | The answer was refused | `Telegram did not accept the answer to the trainer (<status>: <Telegram's text>). The bot goes on.` |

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

After S1 to S7 the exit code is 1. Ctrl+C ends the bot at once, also during a call, and shows no text. This needs no code. Nothing is stored, so nothing has to be finished first.

## Alternatives Considered

"Rejected by author" means that the owner chose between the options while this design was made. "Not chosen in this design" means that the owner approved the design with this choice in it, without a question of its own. The [report of the review](reviews/0002.md) lists the decisions of the owner.

### Alternative A: A package for Telegram, such as grammY

*   **Pros**: It is maintained, has types for all of Telegram, and brings buttons and groups for later cards. It already tries again after a lost connection.
*   **Cons**: Version 1.48.1 brings four direct dependencies, and all of this code runs in the same process as the bot key and the messages.
*   **Reason for Rejection**: Rejected by author: this card needs three calls, no outside code should be near the key and the messages, and the project itself decides when a message is confirmed. The cost is that the project writes and tests the errors and the waiting. If a later card needs much more of Telegram, for example files, the choice can be looked at again. All calls are in one file.

### Alternative B: Know the trainer by the @username

*   **Pros**: The owner knows it or can ask for it. No account number is needed.
*   **Cons**: Not everybody has one. It can be changed, and somebody else can then take the old one.
*   **Reason for Rejection**: Rejected by author: whoever takes over an old @username would become the trainer for the bot.

### Alternative C: Another way to find the account number

| Way | Pros | Reason for Rejection |
| :- | :- | :- |
| A command that shows a link with a code. The account that opens it is the trainer | The trainer only taps a link, and the owner does not need Telegram Desktop | Rejected by author: it is needed once, and it adds more code. The first account that opens the link would become the trainer. This was the plan until the review showed that Telegram Desktop can show the number |
| A command that lists everybody who writes, and the owner picks one | A little less code than the link | Rejected by author: anybody can use the trainer's name |
| One of the public Telegram bots that show your own number | Nothing to build | Rejected by author: it relies on a stranger's bot |

Telegram can remove the setting in Telegram Desktop in any version. The account number never changes, so this matters only for a new trainer. A later card can then add the command.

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
| `Oi! Estou funcionando, mas ainda não registro nada. Aulas e pagamentos vêm em breve.` (Hi! I am working, but I do not record anything yet. Classes and payments are coming soon.) | Rejected by author: it is a promise, and the last sentence can sound as if money were on its way |
| `Oi! Estou funcionando, mas ainda não anoto o que você escreve aqui.` (Hi! I am working, but I do not write down yet what you write here.) | Rejected by author: it does not say what to do in the meantime |
| A longer welcome for `/start`, and a short text for everything else | Rejected by author: later cards would have to replace more text |

### Alternative J: Show nothing about other accounts, or show their account number

*   **Pros**: Nothing is the simplest. With the account number, the owner could find out who wrote.
*   **Cons**: Without a line, a wrong account number for the trainer looks the same as a bot that does not work. With the account number, data about strangers stays in the terminal.
*   **Reason for Rejection**: Rejected by author: a count is enough to notice the mistake, and it says nothing about anybody.

### Alternative K: Stop if there is no connection at the start

*   **Pros**: The owner sees the problem at once.
*   **Cons**: After a power cut, the Mac can be ready before the Wi-Fi. Somebody would have to start the bot a second time.
*   **Reason for Rejection**: Rejected by author: the bot shows the problem in the terminal too, and then repairs itself.

### Alternative L: Always wait 5 seconds before the next try

*   **Pros**: One number in place of a row of numbers, and the bot is back sooner after a long outage.
*   **Cons**: In an outage of one night, it makes thousands of calls in place of a few hundred.
*   **Reason for Rejection**: Not chosen in this design: growing waits need one more line of code and make far fewer calls. The price is a longer delay when the connection is back: up to 60 seconds, and up to 60 more if a call is still hanging at that moment.

### Alternative M: Other ways to stop

| Idea | Pros | Reason for Rejection |
| :- | :- | :- |
| Custom code for Ctrl+C | A last line in the terminal | Rejected by author: nothing is stored, so nothing has to be finished first |
| Separate exit codes for each kind of stop | A program that starts the bot could tell the kinds apart | Rejected by author: `launchd`, the part of macOS that starts programs by itself, knows only "zero" and "not zero". Card #21 gets a warning in the notes |
| Stop after a refusal with an odd status | The owner notices a mistake in the code of a call at once | Rejected by author: one odd response would end a bot that worked for hours. The terminal shows the status |

### Alternative N: Another place for the bot

| Place | Pros | Reason for Rejection |
| :- | :- | :- |
| Another Mac | No agent can reach the key | Rejected by author: the bot runs on the same Mac as the factory |
| The same user with a separate folder, and two entries in `.claude/settings.json` that forbid the agents to read it | Simple to set up and to update. Card #21 can start the bot when the owner logs in | Rejected by author: it protects only against sessions of Claude in this project, and not against other programs of the same account |

--------------------------------------------------------------------------------

## Non-Functional Requirements

### Risks and controls

The last column says what a test has to show. The cases are in the Verification Plan.

| # | Who could do what, or what could go wrong | Control | Test |
| -: | :- | :- | :- |
| R1 | A stranger writes to the bot and gets an answer. In later cards, the stranger could set prices or read reports | Only the account number from `.env` counts, and only in a private chat | Messages from another account, and from the trainer in a group: nothing is sent |
| R2 | A stranger takes the trainer's name or old @username | Neither is ever looked at | A message from another account with the trainer's name and @username: nothing is sent |
| R3 | Somebody reads the bot key in the terminal or in an error, and can then read and write as the bot | The original error is thrown away. The key is replaced in Telegram's text | For each kind of failed call: neither the message nor anything that Node prints for the error (`inspect` from `node:util`) has `fake-key` |
| R4 | `NODE_DEBUG` was set for another program, and Node prints the address of every call with the key | `npm start` empties this variable | The command in `package.json` has exactly the expected text |
| R5 | The number of a wrong account is set. A stranger is the trainer for the bot, and the trainer gets no answer | `README.md` says how to copy the number from the trainer's profile. The bot's own number is refused. T4 appears at once and says what to check | S5 for each kind of wrong number, and T4 at the first ignored message |
| R6 | Private texts or data about strangers stay in the terminal | No line has the text of a message, or the name or account number of a person. The bot does not pass on the text of a message | After messages with the text `segredo`, no line has this word or the account number of its author |
| R7 | A message gets lost | Answer first, then confirm | The order of the calls, and the `offset` of each fetch |
| R8 | The bot calls Telegram again and again without a pause, and Telegram slows it down or shuts it out | Growing waits, also if Telegram asks for a wait of 0 or less. An unreadable list counts as a failed call. A refused answer is not repeated | The exact waits, and the cases with an unreadable list and with a trainer who has blocked the bot |
| R9 | The connection dies silently, and the bot looks alive but hears nothing | The bot has a time limit for every call | The limits 15 and 60 seconds, and that a call ends when its limit does |
| R10 | An error page from a server between the bot and Telegram stops the bot as if the key was wrong. An example is the proxy of a company | Only JSON in the form of Telegram's responses can stop the bot | An HTML page and other JSON with the status 401: the bot tries again |
| R11 | An automated test calls Telegram | `fetch` is a required parameter everywhere. Only `src/start-bot.ts` has the real one, and no test starts this file with a bot key | The type check. The rule for the start file is checked by the reviewers |
| R12 | A real key or account number gets into the public repo | They are only in `.env`, which git ignores. Tests use only the key `123:fake-key` and small invented numbers | For the key, the secret scan with gitleaks in GitHub (`.github/workflows/security.yml`). It finds a key only after it was pushed, and only next to a name such as `TELEGRAM_BOT_TOKEN`. A key inside an address is not found. For the account number there is no scan, so the reviewers check it |
| R13 | The bot key got out | S6 and S7 say that this is possible. `README.md` says what to do: get a new key from @BotFather at once, which ends the old one. To delete a commit is not enough | S6 and S7 |
| R14 | An agent of the factory reads the bot key | The bot has its own user account of macOS, and its folder and `.env` are locked for all others. `README.md` has the steps. The key is never set in the shell of the owner's account | Check 3 by hand. No agent tries it |
| R15 | A stranger sends thousands of messages | They are only counted. The trainer's answer can come later, because Telegram gives out 100 at a time | None. The delay is accepted in this card |
| R16 | The bot has stopped for good, for example after S3, S6 or a mistake in the code, and nobody looks at the terminal. After 24 hours, messages are lost | Not solved in this card. The trainer gets no answer and can tell the owner. Cards #21 and #22 are about this | None. The risk is accepted, because nothing is recorded yet |
| R17 | Telegram sends the answer, but its response always gets lost. The trainer gets the same text again and again, and the bot fetches nothing in the meantime | The waits grow to 60 seconds | None. This is accepted for a fixed text |
| R18 | Somebody uses the trainer's phone or Telegram account | Not solved. For the bot, this person is the trainer | None |

### Cost

None. This card does not use Claude, and Telegram's service for bots is free. An idle bot makes about one call every 50 seconds.

### Deletes, migrations and permission changes

*   **Files and data**: none. The program writes nothing.
*   **Messages at Telegram**: when the bot confirms a message, Telegram deletes it from the waiting list. This cannot be undone. The message stays in the chat of the person who wrote it.
*   **Undoing the card**: revert the pull request. Nothing has to be repaired.
*   **Going back to this version later**: once card #7 reads groups, this version must not run with the same bot. It confirms messages from groups without reading them, and they would be lost.

### Limits of this card

*   No agent may call Telegram, and with the setup from `README.md` no agent has the bot key. So no automated check proves that Telegram accepts the calls. The owner does the checks by hand in the Verification Plan.
*   Which copy Telegram stops was read on 29 December 2026 in the source of the server that Telegram publishes. It is not proof that `api.telegram.org` runs exactly this version. Check 5 by hand shows it.
*   `no connection` without a code can also be a mistake in the code of a call. The original error is thrown away to protect the key, so the terminal cannot tell them apart.
*   A Mac that sleeps answers nobody. This card does not prevent it. The setup steps in `README.md` say how to switch automatic sleep off.

--------------------------------------------------------------------------------

## Detailed Implementation Plan

The code is TypeScript, and Node 26 runs it directly. The rules of the repo apply: imports have the ending `.ts`, types are imported with the word `type`, classes have no parameter properties, and in `src/` a function has a complexity of at most 10 and at most 60 lines. No package is added.

### Target Files to Create/Modify

The types below are part of the contract, because the tests import them before the files exist.

#### 1. `src/bot/telegram.ts` (Create)

*   **Type / Scope**: The only file that calls Telegram. Goals G3, G4, G6 and G7.
*   **Proposed Changes**: It exports the following.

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
    *   S3, S6 and S7 are made here. A 409 is S7 if Telegram's text contains `webhook` in small or capital letters, and otherwise S6. Only `send` can throw `Refused`. A status that gives `Refused` in `send` gives `TryAgain` in `getName` and `getUpdates`.
    *   `seconds` is `parameters.retry_after` if this is a number, and otherwise `null`.
    *   An `ok` response without the expected content is unreadable: `getMe` without a text in `username`, `getUpdates` without a list, or with an entry whose `update_id` is not a whole number.
    *   A message is complete if it has an author with a number in `from.id`, and a `chat`. It is private if `chat.type` is `private`.
*   **Rationale**: With all calls in one file, only this file puts the key into an address. Later cards add their calls here.

#### 2. `src/bot/settings.ts` (Create)

*   **Type / Scope**: The checks of the two settings. Goals G3 and G7.
*   **Proposed Changes**: Both functions return the clean value or throw `BotStop` with S1 or S2, and S4 or S5. After `trim()`, an empty value counts as missing: S1 for the key, and S4 for the number.

```ts
export function readBotKey(given: string | undefined): string;
export function readTrainer(given: string | undefined, botKey: string): number;
```

*   **Rationale**: The checks need no network, so a wrong setting stops the program before the first call.

#### 3. `src/bot/keep-trying.ts` (Create)

*   **Type / Scope**: Trying again. Goal G4.
*   **Proposed Changes**: It exports the following.

```ts
/** What the bot gets from outside, so that a test can control it. */
export interface Tools { clock: Clock; print: (line: string) => void }
export type KeepTrying = <T>(call: () => Promise<T>) => Promise<T>;
export function createKeepTrying(tools: Tools): KeepTrying;
```

*   **Rules**: The wait is the longer one of `seconds` and the next step in the row, and at most 3600 seconds. It repeats a call only after `TryAgain`. Every other error goes on to the caller. It prints T2 at the first failure of each outage. A call that works or that ends with `Refused` ends the outage: T3 is printed, and the row starts again. `BotStop` prints no T3. One `KeepTrying` counts the failures of all calls together, so the bot creates exactly one.
*   **Rationale**: The rules for the waits stay apart from the rules for messages.

#### 4. `src/bot/bot.ts` (Create)

*   **Type / Scope**: The bot. Goals G1, G2, G5 and G6.
*   **Proposed Changes**: It exports the following. The file also has the text of the answer as a constant, and the function `authorOf(message, trainer)` from "Who gets an answer". Neither is exported.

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

#### 5. `src/bot/program.ts` (Create)

*   **Type / Scope**: Everything between the start file and the bot. Goals G3 and G4.
*   **Proposed Changes**: It exports the following.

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

#### 6. `src/start-bot.ts` (Create)

*   **Type / Scope**: The start of the program. It exports nothing.
*   **Proposed Changes**: One import and one line: `await runProgram(process.env, globalThis.fetch);`
*   **Rationale**: This is the only file with the real network and the real settings. It is kept this small because a test can start it only without a bot key.

#### 7. `package.json` (Modify)

*   **Type / Scope**: The command.
*   **Proposed Changes**: One new entry in `scripts`. Nothing else changes, and `package-lock.json` stays as it is.
    *   `start`: `NODE_DEBUG= node --env-file-if-exists=.env src/start-bot.ts`
*   **Rationale**: See "The settings" and "The bot key stays secret".

#### 8. `README.md` (Create)

*   **Type / Scope**: The setup, for the owner. In simple English, without real keys, names or numbers.
*   **Proposed Changes**: These steps, in this order, each with the full commands:
    1.  Give the bot its own user account. In System Settings, Users & Groups, add a new user of the kind "Standard", for example `trainerbot`. Then log in as this user. Your own account can stay logged in. Do all further steps as the new user. No agent may work in this account, because the bot key is there. Then open the Terminal and make a copy of the project that only this user can open:
        *   `node --version` must show 26 or higher. If it says `command not found` and Node was installed with Homebrew, run `echo 'export PATH="/opt/homebrew/bin:$PATH"' >> ~/.zprofile` and open a new Terminal window. Otherwise install Node from `nodejs.org`.
        *   `git clone https://github.com/erkos-hq/trainer-bot.git ~/trainer-bot`
        *   `chmod 700 ~/trainer-bot`, because other users of the Mac can otherwise look into the folder.
        *   `cd ~/trainer-bot`. No `npm ci` is needed here.
    2.  Create a bot with `/newbot` in @BotFather. Use a bot of its own, and not the one that sends the factory's alerts.
        *   Optional, also in @BotFather: give the bot the description `Bot particular. Só responde ao treinador.` (Private bot. It answers only the trainer.) with `/setdescription`. Strangers then see why it does not answer.
    3.  Find the number of the trainer's account with Telegram Desktop, the free app from `desktop.telegram.org`. Log in with your own Telegram account. It must be able to open the trainer's profile. Do not use the app with the name "Telegram" from the Mac App Store. It is a different one. Open Settings, Advanced, Experimental settings, and switch on "Show Peer IDs in Profile". Then open the trainer's profile. The number is in the line `id:`, and a click copies it. If the setting is not there any more, stop here and open a card in the project.
    4.  Create the file `.env` in the folder from step 1. Run `touch .env`, then `chmod 600 .env`, then `nano .env`. Write two lines: `TELEGRAM_BOT_TOKEN=` and the bot key, and `TRAINER_TELEGRAM_ID=` and the number. Save with Ctrl+O and Enter, and close with Ctrl+X. Then log out of Telegram Desktop ("Log out" in its settings), because the user of the bot does not need your Telegram account any more. Never commit this file, show it to anybody, or set the bot key in another way, for example with `export`.
    5.  Switch off automatic sleep in the Energy settings of the Mac. A sleeping Mac answers nobody.
    6.  Run `npm start` in the folder from step 1, and keep the window open. The line with `Running as @...` shows the name of the bot. Ctrl+C stops it. To go back to your own account, switch the user and do not log out, because that ends the bot.
    7.  Ask the trainer to open `https://t.me/` with the name of the bot after it, and to press Start. Ask if the answer came. If it did not, and the terminal shows that messages were ignored, check the number from step 3.
    *   Then a part "To get a new version": as the user of the bot, stop the bot, run `git pull`, and start it again.
    *   Then a part "If somebody may have the bot key", for S6 and S7 too: send `/revoke` to @BotFather and choose the bot. The old key stops working at once. Put the new one into `.env` and start the bot again. If the message about a webhook comes again, create a new bot. To delete a commit or a message with the key is not enough.
    *   Then three short notes. The bot reads `.env` only at the start, so start it again after a change. If the change still has no effect, look whether the setting is also set in the shell, because that one counts. If no `.env` is there, Node also prints `.env not found. Continuing without it.` And if the bot stops with an error, npm can print some lines of its own after the message.
*   **Rationale**: The repo has no README yet, and the setup has steps that no program can do. `npm ci` is left out because the bot uses no package. The first card that needs one adds the step.

#### 9. Tests (Create)

| File | What it has |
| :- | :- |
| `tests/fake-telegram.ts` | The helper for the tests and the scenarios, see below |
| `tests/telegram.test.ts` | R3, R8, R9, R10, R13, the reasons, S3, S6 and S7, and the content of each call |
| `tests/settings.test.ts` | S1, S2, S4, S5 |
| `tests/bot.test.ts` | R1, R2, R5, R6, R7, R8, the waits, T1 to T5, S3 and S6 |
| `tests/program.test.ts` | R4, the exit code, the time before each line, the real clock, and the start file |
| `features/steps/bot.steps.ts` | The steps of the scenarios of this card. They call `readBotKey`, `readTrainer` and `runBot` with the fake clock, because the real clock of `runProgram` would really wait |

`tests/fake-telegram.ts` exports the following. It is a part of the contract, because three tasks use it and only the first one can change it.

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
*   The clock begins at 0. `wait` writes the time down, moves the clock forward, and lets the event loop turn once with `setImmediate`. After 1,000 waits, it throws a plain `Error`. Without these two, a bot that tries again after a 401 by mistake would hang the whole test run.
*   `limit` writes the time down and returns a signal that is never aborted. The tests for R9 use a clock and a `fakeFetch` of their own.
*   It imports values only from `tests/fake-fetch.ts` and `src/bot/telegram.ts`. A helper that calls `runBot` belongs in `tests/bot.test.ts` or in `features/steps/bot.steps.ts`. Otherwise `tests/telegram.test.ts` could not pass after task 4.

Cucumber also shares the sentences of all step files. The sentences in the feature file of this card were compared with `features/steps/health.steps.ts`, `features/steps/read-chat.steps.ts` and the step file of card #26, and none of them fits two steps.

*   **Rationale**: Every file in `src/bot/` has its tests, except `keep-trying.ts`, which is tested through the bot.

#### 10. `tests/fake-fetch.ts` (Modify)

*   **Type / Scope**: The fake network that the tests of the reader already use.
*   **Proposed Changes**: `SentRequest` gets two more fields, both `string`: `method`, which is `GET` if the call names none, and `redirect`, which is `follow` if the call names none. The first comment becomes "One request that the code wanted to send.", because it is not only for Anthropic's package any more. Nothing else changes.
*   **Rationale**: One test has to show that each call is a `POST` that follows no redirect. The tests of the reader look only at single fields, so they do not change.

#### 11. Files created together with this design, not by a task

*   `features/0002-answer-only-the-trainer.feature`: one scenario or more for each Critical User Journey, tagged `@card-2`.
*   `docs/designs/reviews/0002.md`: the report of the design review.

No other file changes. Nothing in `src/reader` changes, and nothing is imported from there. Nothing is imported from `src/cleaning/`, which card #26 builds on another branch.

### Order of work

| Task | Who | Files | Passes after this task |
| :- | :- | :- | :- |
| 1 | Test engineer | `tests/fake-fetch.ts`, `tests/fake-telegram.ts`, `tests/telegram.test.ts` | Nothing new |
| 2 | Test engineer | `tests/settings.test.ts`, `tests/bot.test.ts`, `tests/program.test.ts` | Nothing new |
| 3 | Test engineer | `features/steps/bot.steps.ts` | Nothing new |
| 4 | Developer | `src/bot/telegram.ts`, `src/bot/settings.ts` | `tests/telegram.test.ts`, `tests/settings.test.ts` |
| 5 | Developer | `src/bot/keep-trying.ts`, `src/bot/bot.ts` | `tests/bot.test.ts` and all scenarios |
| 6 | Developer | `src/bot/program.ts`, `src/start-bot.ts`, `package.json` | `tests/program.test.ts` and the check of the types |
| 7 | Developer | `README.md` | Nothing new |

After tasks 1 to 3, all new tests fail because the files in `src/bot/` do not exist. The scenarios of all other cards fail too, because Cucumber loads all step files together. They pass again after task 5. The check of the types fails until task 6, because `tests/program.test.ts` imports `src/bot/program.ts`.

### Verification Plan

*   **Types and lint**: `npx --no -- tsc --noEmit` and `npx --no -- eslint .`
*   **Unit tests**: `npx --no -- vitest run --coverage`. The tests must run at least 90% of the lines, functions and statements in `src/`, and 85% of the branches. `src/start-bot.ts` counts as not covered, because the test starts it as a separate program.
*   **Scenarios**: `npx --no -- cucumber-js`. **The steps must count every `sendMessage`, also one for which the scenario planned no response.** Otherwise a bot that answers each waiting message passes the scenario of CUJ 9.
*   **Mutation testing**: `npx --no -- stryker run --mutate` with the six new files in `src/`. The tests must notice at least 75% of the small changes that the tool makes.

**`tests/telegram.test.ts` must show:**

*   The address, the content and the time limit of each call: `getMe`, `getUpdates` with and without a first number, and `sendMessage`.
*   Each call is a `POST` with `redirect: 'error'`. Its signal is aborted when the limit ends, and the call then ends with `no response in time`. For this, `fetch` waits for the signal and then fails with `signal.reason`, and the clock of the test aborts with a `DOMException` with the name `TimeoutError`, like the real one. `tests/claude.test.ts` has an example in "is given up after 5 tries".
*   A private message, and one from a group. `null` for an update without a message, and for a message without an author, without a chat, or with an author's `id` that is not a number.
*   `TryAgain` with `unreadable response` for: an HTML page with 401, JSON without `ok` and with 401, `ok: false` without an `error_code`, the JSON value `null`, `getUpdates` without a list, a list with an entry without a message number, and a bot without a name.
*   `TryAgain` with `status 429`, `status 500` and `status 502`. The status 400 too, for `getUpdates`. With `retry_after: 90`, `seconds` is 90. Without it, and with the text `'90'`, it is `null`.
*   `TryAgain` with `no connection, ENOTFOUND` if the cause has this code, and with `no connection` if there is no code, or if the code is `E fake-key`, `fake-key E` or a number. `no response in time` for a `DOMException` with the name `TimeoutError`.
*   S3 for 401 and 404, and S6 for 409. S7 for both texts of Telegram: `Conflict: can't use getUpdates method while webhook is active` and `Conflict: terminated by setWebhook request`.
*   For 400, 403 and 421, `send` throws `Refused`, and `getUpdates` throws `TryAgain`. For 429 and 500, `send` throws `TryAgain` too. The text `key 123:fake-key` becomes `key 123:[key]`.
*   `send` succeeds with `ok: true` and an empty content.
*   R3 for every failed call above. The fake error for "no connection" has the whole address in its message and in its cause, so that the test can fail.

**`tests/settings.test.ts` must show:**

*   A key with spaces and a line break around it is cleaned. S1 for no key, an empty one and one with only spaces.
*   S2 for a key without a colon, with nothing before or after it, or with `/`, `?`, `#`, `%`, `é`, a space, a line break or a second colon inside.
*   A number with spaces around it is cleaned. The number 4503599627370495, the largest with 52 bits, is accepted. S4 for no number, an empty one and one with only spaces.
*   S5 for `@leo`, `-7`, `07`, `0`, `7.5`, `7e3`, `+5511999990000`, `7 8`, `7,123`, a number with 17 digits, and the bot's own number `123`. The number `12` is accepted, although the bot's number begins with it.

**`tests/bot.test.ts` must show:**

*   One answer for a list with two messages of the trainer, one of them a photo, and one of a stranger. T1 is the first line, and the first fetch has no number. Then a fetch with the last number plus 1, and after an empty list a fetch without a number.
*   R1, R2 and R6. After an incomplete message, the bot goes on.
*   T4 at once. After 3599 seconds, two more ignored messages add no line. One second later, an empty list brings the line with the count 2. After two more hours without a new ignored message, there is no new line. **Check the lines at each of these moments, and not only at the end.** Otherwise a bot that shows T4 at every message passes too.
*   Eight failures in a row give the waits 1, 2, 4, 8, 16, 32, 60 and 60, with T2 and T3 once each. The next failure waits 1 second, and shows T2 again. A 429 with `retry_after: 90` and then a lost connection give the waits 90 and 2. A 429 with `retry_after` 0 or -5 gives the wait 1, and one with 3601 or 1000000000000 gives 3600.
*   A failed answer is sent again before the next fetch. One that is refused with 403 or 421 gives T5, and the bot goes on. After two failures and then a 403, the lines are T2, T3 and T5 in this order, and the next failure waits 1 second.
*   A fetch that is refused with 400 gives T2 with `status 400`, and the bot goes on. S6 for 409.
*   S3 when the answer is sent. **Check that no other call follows and that T5 is not shown.** The fake responds with 401 to the next call too, so a bot that goes on by mistake would end with the same text.

**`tests/program.test.ts` must show:**

*   **Before and after each test, `process.exitCode` is set to `undefined`.** Otherwise the exit code of one test is still there in the next one.
*   With both settings and a fake `fetch`: T1, and S3 after a 401. The local time stands before each line, and the exit code is 1.
*   Without settings S1, and with only the bot key S4. `fetch` was not called.
*   Another error is thrown again. Nothing is printed, and the exit code is not set. The easiest way is an `env` in which reading the bot key throws a `RangeError`.
*   `realClock` waits, limits, and gives the current time.
*   R4.
*   `src/start-bot.ts` as a separate program with `spawnSync(process.execPath, ...)` and **an empty environment**: S1 and the exit code 1. **Never start it with a bot key. It would call Telegram.**

**By hand, by the owner, with the real bot.** No agent can do this. `git clone` in the setup gets the branch `main`, so do these checks right after the merge. To do them before the merge, run `git switch worktree-card-2` in the bot's folder first, and after the merge `git switch main` and `git pull`:

1.  After step 1 of `README.md`, run `npm start` before the file `.env` exists. The bot stops with S1.
2.  The rest of the setup. The trainer opens the bot, presses Start and gets the answer.
3.  In the Terminal of your own account, run `cat /Users/trainerbot/trainer-bot/.env`, with the name of the user from step 1 of `README.md`. It must say `Permission denied`.
4.  Write from another Telegram account. There is no answer, and T4 appears in the terminal.
5.  Start a second copy in another terminal of the same user. The first one stops with S6, and the second one answers. Close the first terminal.
6.  Switch the Wi-Fi off, wait two minutes, write to the bot from the phone, and switch the Wi-Fi on. The terminal shows T2 with a reason, and then T3. The answer arrives.
7.  Stop the bot, change one letter of the bot key in `.env`, and start the bot. It stops with S3. Put the right letter back, and start the bot again.
8.  Switch back to your own account, and leave the bot idle for one night. In the morning, it answers.

--------------------------------------------------------------------------------

### Notes for later cards

This card builds none of this.

*   **All cards with messages**: they add cases to `authorOf`, change how a list of messages is handled, and let `src/bot/telegram.ts` pass on the text. The order fetch, handle, confirm must stay. Work that takes long, such as a call to Claude, must not run inside the loop. An answer that cannot be sent must not hold up the loop without an end, as it does now (R17).
*   **Card #7** reads groups. A message may be confirmed only after it was saved.
*   **Card #15** uses buttons. Taps arrive only if `allowed_updates` also has `callback_query`.
*   **Card #16** lets the trainer write in private. It needs each message, and not one answer for all.
*   **Card #21** starts the bot again by itself. **After S6, a bot must never start again by itself.** It would end the newer copy, and two such copies would replace each other without an end. After S1 to S5, a new start does not help. The exit code is 1 after S1 to S7, and also after a mistake in the code, so it does not tell these cases apart. After Ctrl+C, there is no exit code, because the signal ends the program. The bot has its own user of macOS, and after a restart of the Mac nobody is logged in as this user. So a start at login (`LaunchAgent`) does not work. A `LaunchDaemon` with the key `UserName` can start it without a login, and only an administrator can install one. The fourth criterion of the card expects that a second copy stops, and in this design the older one does. Card #21 has to add a lock or change the criterion, see Alternative E.
*   **Card #22** warns about lost messages. This version does not notice a gap. The warning should also cover a bot that stopped while the Mac was on (R16).
*   The first card that records something must replace the fixed answer, because the answer says that nothing is recorded.

### Additional Resources

*   `docs/brief.md`, version 7
*   `docs/designs/0001-read-one-chat.md` and `docs/designs/0030-harden-the-reader.md`: how the reader handles its key and its errors
*   Telegram's documentation for bots: https://core.telegram.org/bots/api
*   The source of Telegram's server for bots, functions `process_get_updates_query`, `do_get_updates` and `abort_long_poll`, as of commit `d94d4fb` of 21 November 2026: https://github.com/tdlib/telegram-bot-api
*   The source of Telegram Desktop, option `show-peer-id-below-about`, version 7.5.4: https://github.com/telegramdesktop/tdesktop

--------------------------------------------------------------------------------

*Drafted with EGM*
