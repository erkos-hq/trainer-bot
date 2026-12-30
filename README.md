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
