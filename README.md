# trainer-bot

This is a Telegram bot for a personal trainer. Today it answers only the trainer, and only in a private chat. It records nothing yet.

## Set up the bot

You set up the bot on a Mac mini. Do the steps from top to bottom.

### 1. A user account and a folder of its own

The bot gets its own user account on the Mac.

1. Open System Settings, then Users & Groups.
2. Add a new user of the kind "Standard", for example `trainerbot`.
3. Log in as this new user. Your own account can stay logged in.

Do all further steps as the new user.

**No agent may work in this account, because the bot key is there.**

Open the Terminal. Check the version of Node:

```sh
node --version
```

It must show 26 or higher.

If it says `command not found` and Node was installed with Homebrew, run this command. Then open a new Terminal window.

```sh
echo 'export PATH="/opt/homebrew/bin:$PATH"' >> ~/.zprofile
```

Otherwise, install Node from `nodejs.org`.

Now make a copy of the project that only this user can open:

```sh
git clone https://github.com/erkos-hq/trainer-bot.git ~/trainer-bot
chmod 700 ~/trainer-bot
cd ~/trainer-bot
```

The `chmod` command is needed because other users of the Mac can otherwise look into the folder. You do not need `npm ci` here.

### 2. Create the bot in @BotFather

In Telegram, send `/newbot` to @BotFather and create a bot. @BotFather gives you the bot key. You need it in step 4.

Use a bot of its own. Do not use the bot that sends the factory's alerts.

This part is optional. Send `/setdescription` to @BotFather and give the bot this description:

```text
Bot particular. Só responde ao treinador.
```

It means "Private bot. It answers only the trainer." Strangers then see why the bot does not answer.

### 3. Find the number of the trainer's account

You find the number with Telegram Desktop, the free app from `desktop.telegram.org`. Do not use the app with the name "Telegram" from the Mac App Store. It is a different one.

1. Get Telegram Desktop and open it.
2. Log in with your own Telegram account. It must be able to open the trainer's profile.
3. Open Settings, Advanced, Experimental settings.
4. Switch on "Show Peer IDs in Profile".
5. Open the trainer's profile. The number is in the line `id:`. Click it to copy it.

If the setting is not there any more, stop here and open a card in the project.

### 4. Create the file .env

Create the file in the folder from step 1:

```sh
cd ~/trainer-bot
touch .env
chmod 600 .env
nano .env
```

Write these two lines in the file. Put your bot key and the number from step 3 in the places marked with `<` and `>`.

```text
TELEGRAM_BOT_TOKEN=<the bot key>
TRAINER_TELEGRAM_ID=<the number>
```

Press Ctrl+O and then Enter to save. Press Ctrl+X to close.

Then log out of Telegram Desktop ("Log out" in its settings). The user of the bot does not need your Telegram account any more.

**Warning: never commit this file, show it to anybody, or set the bot key in another way, for example with `export`.**

### 5. Switch off automatic sleep

In System Settings, open the Energy settings of the Mac and switch off automatic sleep. A sleeping Mac answers nobody.

### 6. Start the bot

```sh
cd ~/trainer-bot
npm start
```

Keep the window open. The line with `Running as @...` shows the name of the bot. Ctrl+C stops the bot.

To go back to your own account, switch the user. **Do not log out, because that ends the bot.**

### 7. Test it with the trainer

Ask the trainer to open this address, with the name of the bot at the end (without the `@`), and to press Start:

```text
https://t.me/<the name of the bot>
```

Ask the trainer if the answer came. If it did not, and the terminal shows that messages were ignored, check the number from step 3.

## To get a new version

Do this as the user of the bot.

1. Stop the bot with Ctrl+C.
2. Get the new version and start the bot again:

```sh
cd ~/trainer-bot
git pull
npm start
```

## If somebody may have the bot key

Do this if the bot key may be known to somebody else. Do it also if the bot stops with one of these messages and you did not cause it:

- Another copy of the bot has taken over.
- A webhook is set for this bot.

What to do:

1. Send `/revoke` to @BotFather and choose the bot. The old key stops working at once.
2. Put the new key into `.env`, as the user of the bot:

   ```sh
   cd ~/trainer-bot
   nano .env
   ```

3. Start the bot again:

   ```sh
   npm start
   ```

If the message about a webhook comes again, create a new bot.

To delete a commit or a message with the key is not enough.

## Good to know

- The bot reads `.env` only at the start. Start it again after a change. If the change still has no effect, look whether the setting is also set in the shell, because that one counts.
- If there is no `.env` file, Node also prints `.env not found. Continuing without it.`
- If the bot stops with an error, npm can print some lines of its own after the message.
