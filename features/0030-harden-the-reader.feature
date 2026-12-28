@card-30
Feature: Harden the reader before it gets a real key
  The reader keeps the API key secret, sends Claude only what it needs, and
  shows hidden characters in its reasons.

  In these scenarios a fake takes the place of Claude. Nothing is sent, and no key is real.

  The trainer is Léo. The messages are called m1, m2 and so on, in the order in which they
  are written, and all of them are new. In the tables, an empty cell and a field that is
  not in the table are null.

  # CUJ 1
  Scenario: A key with a space and a line break around it
    Given a group chat with "Ana", who has a class on "Tuesday" at "18:00"
    And "Ana" writes "hoje não vou" at "2026-12-22T12:00"
    But the API key has a space before it and a line break after it
    And Claude refuses the request with a text that repeats the key
    When the chat is read at "2026-12-22T12:06"
    Then the key was sent without the space and the line break
    And the reader stops with the message "Claude refused the request (400): the key [key] is not valid. Check the payment, the limits and the model claude-haiku-5-5 in the Claude Console. If they are fine, the code has to be fixed."
    And the API key is not in the message

  # CUJ 2
  Scenario Outline: A badly pasted key is refused at once: <what>
    Given the API key has <what> inside
    When the reader is created
    Then the reader stops with the message "The API key has a character that does not belong there, such as a space, a line break, an accent or an invisible character. Paste it into ANTHROPIC_API_KEY again. If you no longer have it, create a new key in the Claude Console."
    And the API key is not in the message
    And nothing was sent to Claude

    Examples:
      | what                   |
      | a line break           |
      | a space                |
      | an invisible character |
      | the letter é           |

  # CUJ 3
  Scenario: A key with nothing in it counts as missing
    Given the API key has only spaces and line breaks
    When the reader is created
    Then the reader stops with the message "The API key is missing. Put it in ANTHROPIC_API_KEY."
    And nothing was sent to Claude

  # CUJ 4
  Scenario: The environment asks for chats in traces
    Given a group chat with "Ana", who has a class on "Tuesday" at "18:00"
    And "Ana" writes "hoje não vou" at "2026-12-22T12:00"
    And the program collects traces, and the environment asks for chats in them
    And the model answers:
      | result    | person | classAt          | cancelledBy | proof |
      | cancelled | Ana    | 2026-12-22T18:00 | student     | m1    |
    When the chat is read at "2026-12-22T12:06"
    Then the reading has exactly these events:
      | result    | person | classAt          | cancelledBy | proof |
      | cancelled | Ana    | 2026-12-22T18:00 | student     | m1    |
    And no trace was started

  # CUJ 5
  Scenario: Claude does not get a field of the plan that it does not need
    Given a group chat with "Ana", who has a class on "Tuesday" at "18:00"
    And the weekly plan also has the price 100
    And "Ana" writes "bom dia!" at "2026-12-22T12:00"
    And the model answers:
      | result  |
      | nothing |
    When the chat is read at "2026-12-22T12:06"
    Then the model gets a weekly plan with only the students, the weekday and the time

  # CUJ 6
  Scenario: A character that reverses the text is shown as its code
    Given a group chat with "Ana", who has a class on "Tuesday" at "18:00"
    And "Ana" writes "hoje não vou" at "2026-12-22T12:00"
    And the model cancels the class of "Paula", with the character U+202E in the name
    When the chat is read at "2026-12-22T12:06"
    Then the reading is unusable, and the reason contains "\u202e"
    And the reason does not have the character U+202E

  # CUJ 7
  Scenario: There is no new message
    Given a group chat with "Ana", who has a class on "Tuesday" at "18:00"
    And the model answers:
      | result    | person | classAt          | proof |
      | not_clear | Ana    | 2026-12-22T18:00 | m1    |
    When the chat is read at "2026-12-22T12:06"
    Then the model is not asked
    And the reading has exactly these events:
      | result  |
      | nothing |
    And the reading hides nothing

  # CUJ 7
  Scenario: Only the bot wrote something new
    Given a group chat with "Ana", who has a class on "Tuesday" at "18:00"
    And "bot" writes "Ana, você vem hoje às 18h?" at "2026-12-22T17:00"
    And the model answers:
      | result    | person | classAt          | proof |
      | not_clear | Ana    | 2026-12-22T18:00 | m1    |
    When the chat is read at "2026-12-22T17:06"
    Then the model is not asked
    And the reading has exactly these events:
      | result  |
      | nothing |
    And the reading hides nothing

  # CUJ 7
  Scenario: A chat with a mistake still stops, also without a new message
    Given a group chat with "Ana" and "Ana", who have a class on "Tuesday" at "18:00"
    When the chat is read at "2026-12-22T12:06"
    Then the reader stops with an error about two people with the name "Ana"
    And the model is not asked
