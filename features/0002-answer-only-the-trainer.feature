@card-2
Feature: Answer only the trainer
  The owner starts the bot. It answers the trainer in a private chat, and ignores everybody else.

  In these scenarios a fake takes the place of Telegram, the clock and the terminal.
  Nothing is sent, nobody has to wait, and no key is real. The checks by hand in the
  design show that the bot works with the real Telegram.

  The trainer is Léo. Paula is somebody else. The name of the bot is @treino_bot.
  The lines before "When the bot runs" happen in the order in which they are written.
  The date and the time before each line of the terminal are left out here.

  # CUJ 1
  Scenario Outline: The trainer writes to the bot: <kind>
    Given the bot is set up for "Léo"
    And "Léo" sends the bot a private message with <kind>
    When the bot runs
    Then "Léo" gets this answer, 1 time:
      """
      Oi! Estou funcionando, mas ainda não anoto nada. Por enquanto, continue anotando aulas e pagamentos como você já faz.
      """
    And the terminal shows exactly:
      """
      Running as @treino_bot. It answers only the trainer. Keep this window open. Ctrl+C stops the bot.
      """

    Examples:
      | kind                       |
      | the text "a Ana pagou 500" |
      | the text "/start"          |
      | a photo                    |
      | a voice message            |
      | a sticker                  |

  # CUJ 1
  Scenario: The trainer writes late in the evening
    Given the bot is set up for "Léo"
    And the clock of the bot shows "2026-12-29T23:30"
    And "Léo" sends the bot a private message with the text "a Ana pagou 500"
    When the bot runs
    Then "Léo" gets an answer 1 time

  # CUJ 1
  Scenario: The trainer edits the message later
    Given the bot is set up for "Léo"
    And "Léo" sends the bot a private message with the text "a Ana pagou 500"
    And "Léo" edits the message
    When the bot runs
    Then "Léo" gets an answer 1 time
    And the bot asks Telegram only for new messages

  # CUJ 2
  Scenario: Somebody else writes to the bot
    Given the bot is set up for "Léo"
    And "Paula" sends the bot a private message with the text "quanto custa a aula?"
    When the bot runs
    Then nobody gets an answer
    And the terminal shows exactly:
      """
      Running as @treino_bot. It answers only the trainer. Keep this window open. Ctrl+C stops the bot.
      Ignored private messages from other accounts: 1. If the trainer gets no answer, check TRAINER_TELEGRAM_ID in .env. README.md says how to find the number.
      """

  # CUJ 2
  Scenario: Somebody else writes many times
    Given the bot is set up for "Léo"
    And "Paula" sends the bot a private message with the text "oi"
    And 20 minutes later, "Paula" sends the bot a private message with the text "oi?"
    And 20 minutes later, "Paula" sends the bot a private message with the text "tem alguém aí?"
    And 20 minutes later, nobody writes
    And 120 minutes later, nobody writes
    When the bot runs
    Then nobody gets an answer
    And the terminal shows exactly:
      """
      Running as @treino_bot. It answers only the trainer. Keep this window open. Ctrl+C stops the bot.
      Ignored private messages from other accounts: 1. If the trainer gets no answer, check TRAINER_TELEGRAM_ID in .env. README.md says how to find the number.
      Ignored private messages from other accounts: 2. If the trainer gets no answer, check TRAINER_TELEGRAM_ID in .env. README.md says how to find the number.
      """

  # CUJ 3
  Scenario: The trainer writes in a group
    Given the bot is set up for "Léo"
    And "Léo" writes "a Ana pagou 500" in a group with the bot
    When the bot runs
    Then nobody gets an answer
    And the terminal shows exactly:
      """
      Running as @treino_bot. It answers only the trainer. Keep this window open. Ctrl+C stops the bot.
      """

  # CUJ 4
  Scenario Outline: A setting is missing or has a wrong form: <what>
    Given the bot has the setting TELEGRAM_BOT_TOKEN "<key>"
    And the bot has the setting TRAINER_TELEGRAM_ID "<number>"
    When the bot runs
    Then the bot stops with the message "<message>"
    And Telegram was not called
    And the secret part of the bot key is nowhere in the terminal

    Examples:
      | what                          | key           | number | message |
      | no bot key                    |               | 7      | The bot key is missing. Put it into .env as TELEGRAM_BOT_TOKEN. You get it from @BotFather in Telegram. |
      | half of the bot key           | fake-key      | 7      | TELEGRAM_BOT_TOKEN in .env does not look like a bot key. Copy it again from @BotFather. |
      | a bot key with a space inside | 123:fake -key | 7      | TELEGRAM_BOT_TOKEN in .env does not look like a bot key. Copy it again from @BotFather. |
      | no trainer                    | 123:fake-key  |        | The bot does not know who the trainer is. Put the number of the trainer's Telegram account into .env as TRAINER_TELEGRAM_ID. README.md says how to find it. |
      | a @username                   | 123:fake-key  | @leo   | TRAINER_TELEGRAM_ID in .env must be the number of the trainer's Telegram account, with only digits. It is not the phone number, the @username or the number of the bot. README.md says how to find it. |
      | the number of the bot itself  | 123:fake-key  | 123    | TRAINER_TELEGRAM_ID in .env must be the number of the trainer's Telegram account, with only digits. It is not the phone number, the @username or the number of the bot. README.md says how to find it. |

  # CUJ 5
  Scenario: Telegram refuses the bot key at the start
    Given the bot is set up for "Léo"
    And Telegram refuses the bot key at the start
    When the bot runs
    Then the bot stops with the message "Telegram refused the bot key. Copy the current one from @BotFather into .env and start again."
    And the secret part of the bot key is nowhere in the terminal

  # CUJ 5
  Scenario: The bot key becomes invalid while the bot runs
    Given the bot is set up for "Léo"
    And "Léo" sends the bot a private message with the text "oi"
    And Telegram refuses the next fetch with 401 and the text "Unauthorized"
    When the bot runs
    Then the bot stops with the message "Telegram refused the bot key. Copy the current one from @BotFather into .env and start again."
    And the secret part of the bot key is nowhere in the terminal

  # CUJ 6
  Scenario: The number of a wrong account is set
    Given the bot is set up for "Paula"
    And "Léo" sends the bot a private message with the text "a Ana pagou 500"
    When the bot runs
    Then nobody gets an answer
    And the terminal shows exactly:
      """
      Running as @treino_bot. It answers only the trainer. Keep this window open. Ctrl+C stops the bot.
      Ignored private messages from other accounts: 1. If the trainer gets no answer, check TRAINER_TELEGRAM_ID in .env. README.md says how to find the number.
      """

  # CUJ 7
  Scenario: The connection is lost and comes back
    Given the bot is set up for "Léo"
    And the next 3 tries to reach Telegram fail
    And "Léo" sends the bot a private message with the text "a Ana pagou 500"
    When the bot runs
    Then "Léo" gets an answer 1 time
    And the bot waited 1, 2 and 4 seconds before it tried again
    And the terminal shows exactly:
      """
      Running as @treino_bot. It answers only the trainer. Keep this window open. Ctrl+C stops the bot.
      Telegram cannot be reached, or does not answer right now (no connection, ENOTFOUND). The bot keeps trying. You do not have to start it again.
      Connected to Telegram.
      """

  # CUJ 7
  Scenario: Telegram refuses one fetch with an odd status
    Given the bot is set up for "Léo"
    And Telegram refuses the next fetch with 400 and the text "Bad Request"
    And "Léo" sends the bot a private message with the text "a Ana pagou 500"
    When the bot runs
    Then "Léo" gets an answer 1 time
    And the terminal shows exactly:
      """
      Running as @treino_bot. It answers only the trainer. Keep this window open. Ctrl+C stops the bot.
      Telegram cannot be reached, or does not answer right now (status 400). The bot keeps trying. You do not have to start it again.
      Connected to Telegram.
      """

  # CUJ 8
  Scenario: There is no connection at the start
    Given the bot is set up for "Léo"
    And the first 2 tries to reach Telegram fail
    And "Léo" sends the bot a private message with the text "a Ana pagou 500"
    When the bot runs
    Then "Léo" gets an answer 1 time
    And the terminal shows exactly:
      """
      Telegram cannot be reached, or does not answer right now (no connection, ENOTFOUND). The bot keeps trying. You do not have to start it again.
      Connected to Telegram.
      Running as @treino_bot. It answers only the trainer. Keep this window open. Ctrl+C stops the bot.
      """

  # CUJ 9
  Scenario: Messages waited while the bot was off
    Given the bot is set up for "Léo"
    And 3 private messages from "Léo" waited while the bot was off
    When the bot runs
    Then "Léo" gets an answer 1 time

  # CUJ 10
  Scenario: The connection breaks before the answer is sent
    Given the bot is set up for "Léo"
    And "Léo" sends the bot a private message with the text "a Ana pagou 500", but the answer does not get through 2 times
    When the bot runs
    Then "Léo" gets an answer 1 time
    And the bot confirmed the message only after the answer

  # CUJ 11
  Scenario: Telegram refuses the answer for good
    Given the bot is set up for "Léo"
    And "Léo" sends the bot a private message with the text "a Ana pagou 500", but Telegram refuses the answer with 403 and the text "Forbidden: bot was blocked by the user"
    And "Léo" sends the bot a private message with the text "voltei"
    When the bot runs
    Then "Léo" gets an answer 1 time
    And the terminal shows exactly:
      """
      Running as @treino_bot. It answers only the trainer. Keep this window open. Ctrl+C stops the bot.
      Telegram did not accept the answer to the trainer (403: Forbidden: bot was blocked by the user). The bot goes on.
      """

  # CUJ 12
  Scenario Outline: The bot stops because <what>
    Given the bot is set up for "Léo"
    And Telegram refuses the next fetch with 409 and the text "<text>"
    When the bot runs
    Then the bot stops with the message "<message>"

    Examples:
      | what                                | text                                                              | message |
      | a second copy starts                | Conflict: terminated by other getUpdates request                  | Another copy of the bot has taken over, so this one stops. If you did not start another one, somebody may have the bot key. README.md says what to do. |
      | a webhook is set                    | Conflict: can't use getUpdates method while webhook is active     | A webhook is set for this bot, so Telegram does not give the messages to this program. If you did not set it, somebody may have the bot key. README.md says what to do. |
      | a webhook is set while the bot runs | Conflict: terminated by setWebhook request                        | A webhook is set for this bot, so Telegram does not give the messages to this program. If you did not set it, somebody may have the bot key. README.md says what to do. |
