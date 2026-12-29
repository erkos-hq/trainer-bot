@card-26
Feature: Hide private data before a message goes to Claude
  Every message is cleaned once, on the owner's Mac. Claude gets a version with code names
  and placeholders. The text that the bot saves is made from that version.

  These scenarios show that the cleaning follows its rules. They do not show how well Claude
  understands the cleaned messages. Card 25 measures that. All people and messages are invented.

  "Private" is the chat between the trainer and the bot. All students belong to it. In the other
  chats, the students who are not in the chat belong to other groups. Somebody under
  "not registered" is left out, so that there is only one Ana.

  Background:
    Given the trainer "Léo Martins", the bot "treino_bot" and these students are registered:
      | number | name            | nicknames          |
      | 7      | Ana Souza Dias  | Aninha, @ana_souza |
      | 8      | Bruno Lima      | @bruno_lima        |
      | 9      | Carla Reis      |                    |
      | 12     | Ana Lima        |                    |
      | 14     | Vitória Rocha   |                    |
      | 15     | Rosa Prado      | Dê                 |
      | 16     | Marco Pires     | Vi                 |
      | 17     | André Conceição |                    |
      | 18     | Dores Prado     |                    |
      | 19     | Bia da Silva    |                    |
    And these chats exist:
      | chat           | students                            | not registered |
      | Ana            | 7                                   | 12             |
      | Ana, two Anas  | 7                                   |                |
      | Pair           | 8, 9                                | 12             |
      | Rosa and Marco | 15, 16                              | 12             |
      | André          | 17                                  | 12             |
      | Private        | 7, 8, 9, 12, 14, 15, 16, 17, 18, 19 |                |
      | Dores          | 18                                  |                |
      | Bia            | 19                                  |                |

  # CUJ 1
  Scenario Outline: The name of a person in the chat becomes a code name: <message>
    When "<message>" is cleaned in the chat "<chat>"
    Then Claude gets "<claude>"
    And the bot saves "<saved>"

    Examples:
      | chat           | message                                   | claude                                      | saved                                     |
      | Ana            | a ana não vai hoje                        | a Aluno7 não vai hoje                       | a Ana não vai hoje                        |
      | Ana            | a Aninha não vai                          | a Aluno7 não vai                            | a Ana não vai                             |
      | Ana            | ANA SOUZA DIAS confirmada                 | Aluno7 confirmada                           | Ana confirmada                            |
      | Ana            | a Ana Dias não vem                        | a Aluno7 não vem                            | a Ana não vem                             |
      | Ana            | a Ana dias 22 e 24 não vem                | a Aluno7 dias 22 e 24 não vem               | a Ana dias 22 e 24 não vem                |
      | Ana            | a Ana dias de semana não vem              | a Aluno7 dias de semana não vem             | a Ana dias de semana não vem              |
      | Ana            | Ana18h confirmado                         | Aluno7 18h confirmado                       | Ana 18h confirmado                        |
      | Ana            | @ana_souza você vem?                      | Aluno7 você vem?                            | Ana você vem?                             |
      | Ana            | @Ana você vem?                            | Aluno7 você vem?                            | Ana você vem?                             |
      | Ana            | Léo, hoje não vou                         | Treinador, hoje não vou                     | Léo, hoje não vou                         |
      | Ana            | Treinador, hoje não vou                   | treinador, hoje não vou                     | treinador, hoje não vou                   |
      | Ana, two Anas  | a Ana não vai                             | a Aluno7 não vai                            | a Ana Souza Dias não vai                  |
      | Pair           | o Bruno e a Carla vão hoje                | o Aluno8 e a Aluno9 vão hoje                | o Bruno e a Carla vão hoje                |
      | Pair           | hoje foi só o Bruno, a Carla não apareceu | hoje foi só o Aluno8, a Aluno9 não apareceu | hoje foi só o Bruno, a Carla não apareceu |
      | Private        | a Ana Lima faltou                         | a Aluno12 faltou                            | a Ana Lima faltou                         |
      | Private        | o bruno pagou 500 de dezembro             | o Aluno8 pagou 500 de dezembro              | o Bruno pagou 500 de dezembro             |
      | Rosa and Marco | a Dê não vai                              | a Aluno15 não vai                           | a Rosa não vai                            |
      | Rosa and Marco | o Marco não vem                           | o Aluno16 não vem                           | o Marco não vem                           |
      | André          | o andre não vai, família viajando         | o Aluno17 não vai, família viajando         | o André não vai, família viajando         |
      | André          | andré conceicao confirmado                | Aluno17 confirmado                          | André confirmado                          |
      | Bia            | a Bia da Silva não vem                    | a Aluno19 não vem                           | a Bia não vem                             |
      | Ana            | a Ana Dias 22 e 24 não vem                | a Aluno7 22 e 24 não vem                    | a Ana 22 e 24 não vem                     |
      | Ana            | @treino_bot hoje não vou                  | bot hoje não vou                            | bot hoje não vou                          |

  # CUJ 2
  Scenario: A name that fits two people is not guessed
    When "a Ana faltou, liga pra ela (11) 98765-4321" is cleaned in the chat "Private"
    Then Claude gets "a [removido] faltou, liga pra ela [removido]"
    And the bot saves "a [removido] faltou, liga pra ela [removido]"
    And [removido] number 1 can be "Aluno7, Aluno12", and no other person is hidden

  # CUJ 3
  Scenario Outline: The name of a student from another group is hidden: <message>
    When "<message>" is cleaned in the chat "<chat>"
    Then Claude gets "<claude>"
    And the bot saves "<saved>"

    Examples:
      | chat          | message                                   | claude                                         | saved                                          |
      | Ana           | o Bruno cancelou, então começo no horário | o [removido] cancelou, então começo no horário | o [removido] cancelou, então começo no horário |
      | Ana           | a carla também não vai                    | a [removido] também não vai                    | a [removido] também não vai                    |
      | Ana           | a Vitória vem comigo hoje                 | a [removido] vem comigo hoje                   | a [removido] vem comigo hoje                   |
      | Ana, two Anas | a Ana Lima pediu seu horário              | a [removido] pediu seu horário                 | a [removido] pediu seu horário                 |
      | Ana           | fala com o @bruno_lima                    | fala com o [removido]                          | fala com o [removido]                          |

  # CUJ 3
  Scenario: The bot learns that somebody from another group is mentioned
    When "o Bruno cancelou, então começo no horário" is cleaned in the chat "Ana"
    Then [removido] number 1 is nobody of this chat, and no other person is hidden

  # CUJ 4
  Scenario Outline: A health detail is hidden, and the rest stays: <message>
    When "<message>" is cleaned in the chat "<chat>"
    Then Claude gets "<claude>"
    And the bot saves "<saved>"

    Examples:
      | chat  | message                           | claude                        | saved                            |
      | Ana   | não vou, estou com dengue         | não vou, estou com [SAUDE]    | não vou, estou com [removido]    |
      | Ana   | a Ana tá gripada                  | a Aluno7 tá [SAUDE]           | a Ana tá [removido]              |
      | Ana   | estou com dor no joelho, não vou  | estou com [SAUDE], não vou    | estou com [removido], não vou    |
      | Ana   | meu joelho tá doendo, não vou     | meu [SAUDE], não vou          | meu [removido], não vou          |
      | Ana   | dor no joelho direito desde ontem | [SAUDE] desde ontem           | [removido] desde ontem           |
      | Ana   | dor nas costas e no ombro         | [SAUDE]                       | [removido]                       |
      | Ana   | febre e dor de garganta           | [SAUDE]                       | [removido]                       |
      | Ana   | dor e não vou                     | [SAUDE] e não vou             | [removido] e não vou             |
      | Ana   | que dor nas pernas kkkk           | que [SAUDE] kkkk              | que [removido] kkkk              |
      | Ana   | tô toda doída                     | tô toda [SAUDE]               | tô toda [removido]               |
      | Ana   | travei a coluna                   | [SAUDE]                       | [removido]                       |
      | Ana   | passei mal a noite toda           | [SAUDE] a noite toda          | [removido] a noite toda          |
      | Ana   | cirurgia no joelho dia 22/12      | [SAUDE] dia 22/12             | [removido] dia 22/12             |
      | Ana   | tenho médico às 17h               | tenho [SAUDE] às 17h          | tenho [removido] às 17h          |
      | Ana   | exame de sangue hoje cedo         | [SAUDE] hoje cedo             | [removido] hoje cedo             |
      | Ana   | a médica e o treino de perna      | a [SAUDE] e o treino de perna | a [removido] e o treino de perna |
      | Dores | a Dores tá doente e não vai       | a Aluno18 e não vai           | a Dores e não vai                |

  # CUJ 5
  Scenario Outline: A fixed format or another long number is hidden: <message>
    When "<message>" is cleaned in the chat "<chat>"
    Then Claude gets "<claude>"
    And the bot saves "<saved>"

    Examples:
      | chat | message                                                                                                                                                          | claude                            | saved                             |
      | Ana  | meu cpf é 123.456.789-00                                                                                                                                         | meu cpf é [removido]              | meu cpf é [removido]              |
      | Ana  | cpf12345678900                                                                                                                                                   | cpf[removido]                     | cpf[removido]                     |
      | Ana  | CPF 123 456 789 00 pro recibo                                                                                                                                    | CPF [removido] pro recibo         | CPF [removido] pro recibo         |
      | Ana  | nota no cnpj 12.345.678/0001-00                                                                                                                                  | nota no cnpj [removido]           | nota no cnpj [removido]           |
      | Ana  | cnpj 12.ABC.345/01DE-35 e 12ABC34501DE35                                                                                                                         | cnpj [removido] e [removido]      | cnpj [removido] e [removido]      |
      | Ana  | me liga (11) 98765-4321                                                                                                                                          | me liga [removido]                | me liga [removido]                |
      | Ana  | whats +55 11 98765-4321, hoje não vou                                                                                                                            | whats [removido], hoje não vou    | whats [removido], hoje não vou    |
      | Ana  | número novo 98765-4321                                                                                                                                           | número novo [removido]            | número novo [removido]            |
      | Ana  | liga 11 9 8765 4321 ou 98765 4321                                                                                                                                | liga [removido] ou [removido]     | liga [removido] ou [removido]     |
      | Ana  | fixo 3333-4444 e 11 3333 4444                                                                                                                                    | fixo [removido] e [removido]      | fixo [removido] e [removido]      |
      | Ana  | manda pra ana.souza@example.com                                                                                                                                  | manda pra [removido]              | manda pra [removido]              |
      | Ana  | pix maria.dores@example.com                                                                                                                                      | pix [removido]                    | pix [removido]                    |
      | Ana  | chave 123e4567-e12b-12d1-a456-426655440000                                                                                                                       | chave [removido]                  | chave [removido]                  |
      | Ana  | paga aqui 00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D hoje não vou | paga aqui [removido] hoje não vou | paga aqui [removido] hoje não vou |
      | Ana  | cartão 4111 1111 1111 1111                                                                                                                                       | cartão [removido]                 | cartão [removido]                 |
      | Ana  | olha instagram.com/exemplo, que legal                                                                                                                            | olha [removido], que legal        | olha [removido], que legal        |
      | Ana  | https://example.com/ana-souza me chama                                                                                                                           | [removido] me chama               | [removido] me chama               |
      | Ana  | fala com @exemplo_fit                                                                                                                                            | fala com [removido]               | fala com [removido]               |
      | Ana  | protocolo 48213377                                                                                                                                               | protocolo [NUMERO]                | protocolo [removido]              |
      | Ana  | rg 12.345.678-9                                                                                                                                                  | rg [NUMERO]                       | rg [removido]                     |

  # CUJ 6
  Scenario Outline: An ordinary message stays as it is: <message>
    When "<message>" is cleaned in the chat "<chat>"
    Then Claude gets "<message>"
    And the bot saves "<message>"

    Examples:
      | chat           | message                                    |
      | Ana            | bom dia!                                   |
      | Ana            | hoje não vou conseguir, surgiu uma reunião |
      | Ana            | vou me atrasar 10 min                      |
      | Ana            | paguei 1.640                               |
      | Ana            | paguei 900,50 de dezembro                  |
      | Ana            | mandei R$ 1.640,00 agora                   |
      | Ana            | dias 22/12 26/12 29/12 eu viajo            |
      | Ana            | dias 22 24 26 28 não vou                   |
      | Ana            | dias 22 e 24 não vou                       |
      | Ana            | dias 2212 2612 2912 3012                   |
      | Ana            | treinei dias 1,8,15,22,29                  |
      | Ana            | folga 22.24.26.28                          |
      | Ana            | viajo de 22/12/2026 a 05/01/2027           |
      | Ana            | viagem 22122026                            |
      | Ana            | recesso 2026-2027 vocês param?             |
      | Ana            | semana que vem viajo, volto dia 4          |
      | Ana            | amanhã às 18h30 tá bom?                    |
      | Ana            | pode ser 18:30-19:30?                      |
      | Ana            | tenho outro aluno 18h                      |
      | Ana            | supino 3x12 com 40kg, evolui!              |
      | Ana            | 3x5@100kg hoje                             |
      | Ana            | treino de costas e bíceps hoje             |
      | Ana            | hoje foi treino de joelho kkk              |
      | Ana            | o app travou aqui                          |
      | Ana            | tô doida pra treinar                       |
      | Ana            | foi uma vitória esse treino                |
      | Ana            | o treinador novo da academia é bom         |
      | Ana            | saúde pra todo mundo nesse natal 🎄         |
      | Ana            | banana antes do treino pode?               |
      | Ana            | hoje não vou.com chuva não dá              |
      | Ana            | #DESAFIOVERAO26 bora                       |
      | Ana            | 😀👍🏽                                        |
      | Rosa and Marco | paguei 900,50 de dezembro                  |
      | Rosa and Marco | não vi a mensagem, paguei março            |
      | Rosa and Marco | eu marco pra sexta então                   |
      | Rosa and Marco | vi a mensagem, tô a caminho                |
      | Ana            | paguei 12/2026 1640                        |
      | Ana            | viajo 2212-2912                            |
      | Ana            | dias 0209 0509 0809 não vou                |
      | Ana            | cobro de cada aluno 100 reais              |
      | Ana            | aluno 2 cancelou                           |
      | Ana            | 2ª feira não vou, volto 1º de janeiro      |
      | Ana            | recibo 000201, hoje não vou                |

  # CUJ 7
  Scenario Outline: A typed code name or placeholder is hidden: <message>
    When "<message>" is cleaned in the chat "<chat>"
    Then Claude gets "<claude>"
    And the bot saves "<saved>"

    Examples:
      | chat | message                   | claude                         | saved                          |
      | Ana  | o Aluno2 faltou           | o [removido] faltou            | o [removido] faltou            |
      | Ana  | tô com [SAUDE] e [numero] | tô com [removido] e [removido] | tô com [removido] e [removido] |

  # CUJ 8
  Scenario Outline: A code name in the answer leads to one person: <code name>
    Given only these students are registered:
      | number | name      |
      | 1      | Ana Souza |
      | 12     | Ana Lima  |
    When Claude answers about "<code name>"
    Then the answer is about <person>

    Examples:
      | code name | person      |
      | Aluno1    | student 1   |
      | Aluno12   | student 12  |
      | Treinador | the trainer |
      | Aluno123  | nobody      |
      | aluno1    | nobody      |

  # CUJ 9
  Scenario Outline: A message that cannot be cleaned gives nothing away: <message>
    When <message> is cleaned in the chat "Ana"
    Then the message is not cleaned, because "the cleaning stopped with an error"
    And the result has nothing of the message

    Examples:
      | message                        |
      | a message without a text       |
      | a message of 10001 characters  |
      | a message that causes an error |

  # CUJ 9
  Scenario: A chat with a student who is not registered is not cleaned
    When "a Ana não vai" is cleaned in a chat with the unknown student 99
    Then the message is not cleaned, because "a student of the chat is not registered"

  # CUJ 9
  Scenario: A mistake in the list of people stops the bot at the start
    When a second student gets the number 7
    Then the cleaning is not created, because "two students have the number 7"

  # CUJ 10
  Scenario: The whole request to Claude has no registered name
    Given Ana has a class on "Tuesday" at "18:00" in the weekly plan
    And Ana wrote "a Aninha não vai hoje, Léo. O Bruno também não" at "2026-12-22T12:00"
    When the message is cleaned, and the chat is made for the reader and read
    Then the request to Claude has "a Aluno7 não vai hoje, Treinador. O [removido] também não"
    And the request to Claude has no registered name

  # CUJ 11
  Scenario Outline: A very common word at the start of a sentence can be a name or only a word: <message>
    When "<message>" is cleaned in the chat "Rosa and Marco"
    Then Claude gets "<claude>"
    And [removido] number 1 can be "<possible>", and no other person is hidden

    Examples:
      | message                     | claude                              | possible |
      | Vi a mensagem, hoje não vou | [removido] a mensagem, hoje não vou | Aluno16  |
      | tá bom! Marco sexta às 19h  | tá bom! [removido] sexta às 19h     | Aluno16  |
      | 👍 Dê não vai                | 👍 [removido] não vai                | Aluno15  |

  # The mistakes and gaps that the owner accepted. If one of them changes, somebody has to decide it.
  # CUJ 6
  Scenario Outline: Known mistake, too much is hidden: <message>
    When "<message>" is cleaned in the chat "<chat>"
    Then Claude gets "<claude>"
    And the bot saves "<saved>"

    Examples:
      | chat           | message                    | claude                       | saved                      |
      | Rosa and Marco | esqueci a garrafa rosa aí  | esqueci a garrafa Aluno15 aí | esqueci a garrafa Rosa aí  |
      | Ana            | supino 100 120 150 20      | supino [removido]            | supino [removido]          |
      | Ana            | remada 100/120/140 kg      | remada [NUMERO] kg           | remada [removido] kg       |
      | Ana            | treino é minha terapia     | treino é minha [SAUDE]       | treino é minha [removido]  |
      | Private        | viajo pra praia da Vitória | viajo pra praia da Aluno14   | viajo pra praia da Vitória |

  # CUJ 1 and CUJ 4
  Scenario Outline: Known gap, this still reaches Claude: <message>
    When "<message>" is cleaned in the chat "<chat>"
    Then Claude gets "<claude>"
    And the bot saves "<saved>"

    Examples:
      | chat           | message                        | claude                           | saved                               |
      | Ana            | acordei mal, não vou           | acordei mal, não vou             | acordei mal, não vou                |
      | Pair           | a Carlinha não vai             | a Carlinha não vai               | a Carlinha não vai                  |
      | Ana            | minha filha Paula tá com febre | minha filha Paula tá com [SAUDE] | minha filha Paula tá com [removido] |
      | Ana            | a vitória não vai              | a vitória não vai                | a vitória não vai                   |
      | Ana            | meu cpf é 12 34 56 78 90 0     | meu cpf é 12 34 56 78 90 0       | meu cpf é 12 34 56 78 90 0          |
      | Rosa and Marco | o marco não vem hoje           | o marco não vem hoje             | o marco não vem hoje                |
