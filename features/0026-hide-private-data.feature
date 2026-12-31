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

  # CUJ 1
  Scenario: A name that was registered in capital letters is found in its normal spelling
    Given only these students are registered:
      | number | name        | nicknames |
      | 16     | MARCO PIRES |           |
    And these chats exist:
      | chat  | students | not registered |
      | Marco | 16       |                |
    When "o Marco não vem hoje" is cleaned in the chat "Marco"
    Then Claude gets "o Aluno16 não vem hoje"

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

  # CUJ 3. Falto also means "I am not coming". Bruninho looks like Bruno.
  Scenario Outline: A nickname from another group is hidden only if it is clearly a name: <message>
    Given student 8 also has the nickname "Falto"
    And student 8 also has the nickname "Bruninho"
    When "<message>" is cleaned in the chat "Ana"
    Then Claude gets "<claude>"
    And the bot saves "<claude>"

    Examples:
      | message             | claude                |
      | hoje falto          | hoje falto            |
      | Falto hoje          | Falto hoje            |
      | o Falto cancelou    | o [removido] cancelou |
      | o bruninho cancelou | o [removido] cancelou |
      | Bruninho cancelou   | [removido] cancelou   |

  # CUJ 4
  Scenario Outline: A health detail is hidden, and the rest stays: <message>
    When "<message>" is cleaned in the chat "<chat>"
    Then Claude gets "<claude>"
    And the bot saves "<saved>"

    Examples:
      | chat  | message                             | claude                          | saved                            |
      | Ana   | não vou, estou com dengue           | não vou, estou com [SAUDE]      | não vou, estou com [removido]    |
      | Ana   | a Ana tá gripada                    | a Aluno7 tá [SAUDE]             | a Ana tá [removido]              |
      | Ana   | estou com dor no joelho, não vou    | estou com [SAUDE], não vou      | estou com [removido], não vou    |
      | Ana   | meu joelho tá doendo, não vou       | meu [SAUDE], não vou            | meu [removido], não vou          |
      | Ana   | dor no joelho direito desde ontem   | [SAUDE] desde ontem             | [removido] desde ontem           |
      | Ana   | dor nas costas e no ombro           | [SAUDE]                         | [removido]                       |
      | Ana   | febre e dor de garganta             | [SAUDE]                         | [removido]                       |
      | Ana   | dor e não vou                       | [SAUDE] e não vou               | [removido] e não vou             |
      | Ana   | que dor nas pernas kkkk             | que [SAUDE] kkkk                | que [removido] kkkk              |
      | Ana   | tô toda doída                       | tô toda [SAUDE]                 | tô toda [removido]               |
      | Ana   | travei a coluna                     | [SAUDE]                         | [removido]                       |
      | Ana   | passei mal a noite toda             | [SAUDE] a noite toda            | [removido] a noite toda          |
      | Ana   | tô com dor forte no joelho, não vou | tô com [SAUDE], não vou         | tô com [removido], não vou       |
      | Ana   | tô passando muito mal, não vou      | tô [SAUDE], não vou             | tô [removido], não vou           |
      | Ana   | minha pressão tá muito alta hoje    | minha [SAUDE] hoje              | minha [removido] hoje            |
      | Ana   | posso pegar leve no peito hoje?     | posso pegar leve no peito hoje? | posso pegar leve no peito hoje?  |
      | Ana   | cirurgia no joelho dia 22/12        | [SAUDE] dia 22/12               | [removido] dia 22/12             |
      | Ana   | tenho médico às 17h                 | tenho [SAUDE] às 17h            | tenho [removido] às 17h          |
      | Ana   | exame de sangue hoje cedo           | [SAUDE] hoje cedo               | [removido] hoje cedo             |
      | Ana   | a médica e o treino de perna        | a [SAUDE] e o treino de perna   | a [removido] e o treino de perna |
      | Dores | a Dores tá doente e não vai         | a Aluno18 e não vai             | a Dores e não vai                |

  # CUJ 4
  Scenario Outline: A body part is the person with this nickname only with a capital letter: <message>
    Given student 7 also has the nickname "Cabeça"
    When "<message>" is cleaned in the chat "Ana"
    Then Claude gets "<claude>"

    Examples:
      | message                       | claude                  |
      | tô com dor de cabeça, não vou | tô com [SAUDE], não vou |
      | o Cabeça tá com dor, não vem  | o Aluno7, não vem       |

  # CUJ 5
  Scenario Outline: A fixed format or another long number is hidden: <message>
    When "<message>" is cleaned in the chat "<chat>"
    Then Claude gets "<claude>"
    And the bot saves "<saved>"

    Examples:
      | chat | message                                                                                                                                                          | claude                                  | saved                                   |
      | Ana  | meu cpf é 123.456.789-00                                                                                                                                         | meu cpf é [removido]                    | meu cpf é [removido]                    |
      | Ana  | cpf12345678900                                                                                                                                                   | cpf[removido]                           | cpf[removido]                           |
      | Ana  | CPF 123 456 789 00 pro recibo                                                                                                                                    | CPF [removido] pro recibo               | CPF [removido] pro recibo               |
      | Ana  | nota no cnpj 12.345.678/0001-00                                                                                                                                  | nota no cnpj [removido]                 | nota no cnpj [removido]                 |
      | Ana  | cnpj 12.ABC.345/01DE-35 e 12ABC34501DE35                                                                                                                         | cnpj [removido] e [removido]            | cnpj [removido] e [removido]            |
      | Ana  | me liga (11) 98765-4321                                                                                                                                          | me liga [removido]                      | me liga [removido]                      |
      | Ana  | whats +55 11 98765-4321, hoje não vou                                                                                                                            | whats [removido], hoje não vou          | whats [removido], hoje não vou          |
      | Ana  | número novo 98765-4321                                                                                                                                           | número novo [removido]                  | número novo [removido]                  |
      | Ana  | liga 11 9 8765 4321 ou 98765 4321                                                                                                                                | liga [removido] ou [removido]           | liga [removido] ou [removido]           |
      | Ana  | fixo 3333-4444 e 11 3333 4444                                                                                                                                    | fixo [removido] e [removido]            | fixo [removido] e [removido]            |
      | Ana  | manda pra ana.souza@example.com                                                                                                                                  | manda pra [removido]                    | manda pra [removido]                    |
      | Ana  | pix maria.dores@example.com                                                                                                                                      | pix [removido]                          | pix [removido]                          |
      | Ana  | chave 123e4567-e12b-12d1-a456-426655440000                                                                                                                       | chave [removido]                        | chave [removido]                        |
      | Ana  | paga aqui 00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D hoje não vou | paga aqui [removido] hoje não vou       | paga aqui [removido] hoje não vou       |
      | Ana  | cartão 4111 1111 1111 1111                                                                                                                                       | cartão [removido]                       | cartão [removido]                       |
      | Ana  | olha instagram.com/exemplo, que legal                                                                                                                            | olha [removido], que legal              | olha [removido], que legal              |
      | Ana  | https://example.com/ana-souza me chama                                                                                                                           | [removido] me chama                     | [removido] me chama                     |
      | Ana  | fala com @exemplo_fit                                                                                                                                            | fala com [removido]                     | fala com [removido]                     |
      | Ana  | protocolo 48213377                                                                                                                                               | protocolo [NUMERO]                      | protocolo [removido]                    |
      | Ana  | rg 12.345.678-9                                                                                                                                                  | rg [NUMERO]                             | rg [removido]                           |
      | Ana  | pix maria@example.com/11987654321                                                                                                                                | pix [removido]/[removido]               | pix [removido]/[removido]               |
      | Ana  | maria@example.com- pode mandar                                                                                                                                   | [removido]- pode mandar                 | [removido]- pode mandar                 |
      | Ana  | email=maria@example.com                                                                                                                                          | email=[removido]                        | email=[removido]                        |
      | Ana  | ana.souza@example.com/Nubank                                                                                                                                     | [removido]/Nubank                       | [removido]/Nubank                       |
      | Ana  | manda pra maria.souza@gmail                                                                                                                                      | manda pra [removido]                    | manda pra [removido]                    |
      | Ana  | valor 1640.maria.souza@gmail                                                                                                                                     | valor 1640.[removido]                   | valor 1640.[removido]                   |
      | Ana  | insta=instagram.com/ana_souza                                                                                                                                    | insta=[removido]                        | insta=[removido]                        |
      | Ana  | meu insta@mariasilva                                                                                                                                             | meu [removido]                          | meu [removido]                          |
      | Ana  | fala com @_maria.souza                                                                                                                                           | fala com [removido]                     | fala com [removido]                     |
      | Ana  | me liga 11 98765 4321,18h                                                                                                                                        | me liga [removido],18h                  | me liga [removido],18h                  |
      | Ana  | 11 98765 4321/11 91234 5678                                                                                                                                      | [removido]/[removido]                   | [removido]/[removido]                   |
      | Ana  | às 18h45 98765-4321                                                                                                                                              | às 18h45 [removido]                     | às 18h45 [removido]                     |
      | Ana  | liga 98765_4321                                                                                                                                                  | liga [removido]                         | liga [removido]                         |
      | Ana  | cartão 4111 1111 1111 1111,12/28                                                                                                                                 | cartão [removido],12/28                 | cartão [removido],12/28                 |
      | Ana  | parcela 22/12,4111 1111 1111 1111                                                                                                                                | parcela 22/12,[removido]                | parcela 22/12,[removido]                |
      | Ana  | cpf 123 456 789 12.640                                                                                                                                           | cpf [removido]                          | cpf [removido]                          |
      | Ana  | pix 22/12-123.456.789-00                                                                                                                                         | pix 22/12-[removido]                    | pix 22/12-[removido]                    |
      | Ana  | dia 22/12,11 3333 4444                                                                                                                                           | dia 22/12,[removido]                    | dia 22/12,[removido]                    |
      | Ana  | 22/12-maria@example.com                                                                                                                                          | 22/12-[removido]                        | 22/12-[removido]                        |
      | Ana  | paguei 900,50-maria@example.com                                                                                                                                  | paguei 900,50-[removido]                | paguei 900,50-[removido]                |
      | Ana  | liga +351 91 234 56 78 hoje                                                                                                                                      | liga [removido] hoje                    | liga [removido] hoje                    |
      | Ana  | liga +49 3012 3456 789 hoje                                                                                                                                      | liga [removido] hoje                    | liga [removido] hoje                    |
      | Ana  | me liga 11 987 654 321                                                                                                                                           | me liga [removido]                      | me liga [removido]                      |
      | Ana  | vence 22/12/26, pix 22/12/26-123.456.789-00                                                                                                                      | vence 22/12/26, pix 22/12/26-[removido] | vence 22/12/26, pix 22/12/26-[removido] |
      | Ana  | fala com @maria.silva.22/12 não vou                                                                                                                              | fala com [removido].22/12 não vou       | fala com [removido].22/12 não vou       |
      | Ana  | hoje não.maria@example.com                                                                                                                                       | hoje não.[removido]                     | hoje não.[removido]                     |
      | Ana  | moro aqui https://www.google.com/maps/place/Rua+das+Flores,+77+-+Centro                                                                                          | moro aqui [removido]                    | moro aqui [removido]                    |
      | Ana  | meu site é www.fit-mariasilva.academy                                                                                                                            | meu site é [removido]                   | meu site é [removido]                   |
      | Ana  | nota no cnpj12.ABC.345/01DE-35                                                                                                                                   | nota no cnpj[removido]                  | nota no cnpj[removido]                  |
      | Ana  | cartão 3056 930902 5904                                                                                                                                          | cartão [removido]                       | cartão [removido]                       |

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
      | Ana            | 3x5@rpe8 hoje                              |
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
      | Ana            | viajo 15/12/2026, paguei 1640              |
      | Ana            | bom dia tod@s                              |

  # CUJ 7
  Scenario Outline: A typed code name or placeholder is hidden: <message>
    When "<message>" is cleaned in the chat "<chat>"
    Then Claude gets "<claude>"
    And the bot saves "<saved>"

    Examples:
      | chat | message                      | claude                         | saved                          |
      | Ana  | o Aluno2 faltou              | o [removido] faltou            | o [removido] faltou            |
      | Ana  | tô com [SAUDE] e [numero]    | tô com [removido] e [removido] | tô com [removido] e [removido] |
      | Ana  | oi d'Treinador, hoje não vou | oi d'treinador, hoje não vou   | oi d'treinador, hoje não vou   |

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
  Scenario: A message is not cleaned if nobody says who is in the chat
    When "a Ana não vai" is cleaned without the list of the students of the chat
    Then the message is not cleaned, because "the cleaning stopped with an error"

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
      | bom dia :) Vi a mensagem    | bom dia :) [removido] a mensagem    | Aluno16  |

  # CUJ 11. RS also stands for reais.
  Scenario: A nickname that is a short form next to a number leads to a question
    Given student 16 also has the nickname "RS"
    When "paguei RS 500" is cleaned in the chat "Rosa and Marco"
    Then Claude gets "paguei [removido] 500"
    And [removido] number 1 can be "Aluno16", and no other person is hidden

  # CUJ 12
  Scenario Outline: The word directly after a link, an email or a username stays, so a cancellation is not lost: <message>
    When "<message>" is cleaned in the chat "<chat>"
    Then Claude gets "<claude>"
    And the bot saves "<saved>"

    Examples:
      | chat | message                                      | claude                                   | saved                                 |
      | Ana  | maria@example.com.Não vou hoje               | [removido].Não vou hoje                  | [removido].Não vou hoje               |
      | Ana  | manda pra maria@example.com.Ana não vai hoje | manda pra [removido].Aluno7 não vai hoje | manda pra [removido].Ana não vai hoje |
      | Ana  | www.exemplo.com.Hoje não vou                 | [removido].Hoje não vou                  | [removido].Hoje não vou               |
      | Ana  | instagram.com/exemplo.não vou hoje           | [removido].não vou hoje                  | [removido].não vou hoje               |
      | Ana  | instagram.com/exemplo-não vou hoje           | [removido]-não vou hoje                  | [removido]-não vou hoje               |
      | Ana  | instagram.com/exemplo.desmarquei hoje        | [removido].desmarquei hoje               | [removido].desmarquei hoje            |
      | Ana  | fala com @maria.silva.Cancelei a aula        | fala com [removido].Cancelei a aula      | fala com [removido].Cancelei a aula   |
      | Ana  | instagram.com/exemplo.Nem vou hoje           | [removido].Nem vou hoje                  | [removido].Nem vou hoje               |
      | Ana  | hoje não@mariasilva                          | hoje não[removido]                       | hoje não[removido]                    |
      | Ana  | @ana_souza.22/12 não vou                     | Aluno7.22/12 não vou                     | Ana.22/12 não vou                     |
      | Ana  | hoje não vou.@ana_souza                      | hoje não vou.Aluno7                      | hoje não vou.Ana                      |
      | Pair | hoje só eu.@bruno_lima não vem               | hoje só eu.Aluno8 não vem                | hoje só eu.Bruno não vem              |

  # CUJ 13. Bruno has a registered username, so it is not Bruno.
  Scenario: The bot learns who can have a username that nobody has registered
    When "a @carla_reis99 não vem hoje" is cleaned in the chat "Pair"
    Then Claude gets "a [removido] não vem hoje"
    And the bot saves "a [removido] não vem hoje"
    And [removido] number 1 can be "Treinador, Aluno9", and no other person is hidden

  # CUJ 14
  Scenario Outline: A text that may not be registered is refused, and the error does not have it: <text>
    Given a cleaning was created with the registered students
    When student 7 also gets the nickname <text>
    Then it is refused as a "<what>" of student 7 at place 2, because of "<reason>"
    And the error has nothing of the names and nicknames
    And the cleaning from before still turns "a Ana não vai" into "a Aluno7 não vai" in the chat of student 7

    Examples:
      | text            | what     | reason     |
      | "Bia 2"         | nickname | sign       |
      | "J.P."          | nickname | sign       |
      | "Dona Zu "      | nickname | sign       |
      | "R"             | nickname | one letter |
      | "Ana N"         | nickname | one letter |
      | "Sexta-feira"   | nickname | word       |
      | "Zé Treinador"  | nickname | word       |
      | "@ana_souza "   | username | username   |
      | "@treino_bot"   | username | bot        |

  # CUJ 14
  Scenario: One refused nickname does not stop the other chats
    Given student 7 also has the nickname "Hoje"
    And student 8 also has the nickname "Bia 2"
    When every refused nickname is left out
    Then 2 nicknames were left out
    And "o Bruno não vem, a Aninha vem" is cleaned to "o Aluno8 não vem, a Aluno7 vem" for the students 7 and 8

  # CUJ 15
  Scenario Outline: Two students share a nickname: <chat>
    Given only these students are registered:
      | number | name          | nicknames |
      | 22     | Beatriz Souza | Bia       |
      | 23     | Beatriz Costa | Bia       |
    And these chats exist:
      | chat    | students | not registered |
      | Private | 22, 23   |                |
      | Beatriz | 23       |                |
    When "a Bia não vem" is cleaned in the chat "<chat>"
    Then Claude gets "<claude>"
    And the bot saves "<saved>"

    Examples:
      | chat    | claude               | saved                   |
      | Private | a [removido] não vem | a [removido] não vem    |
      | Beatriz | a Aluno23 não vem    | a Beatriz Costa não vem |

  # CUJ 15
  Scenario: The bot learns which two students share a nickname
    Given only these students are registered:
      | number | name          | nicknames |
      | 22     | Beatriz Souza | Bia       |
      | 23     | Beatriz Costa | Bia       |
    And these chats exist:
      | chat    | students | not registered |
      | Private | 22, 23   |                |
    When "a Bia 2 não vem" is cleaned in the chat "Private"
    Then Claude gets "a [removido] 2 não vem"
    And [removido] number 1 can be "Aluno22, Aluno23", and no other person is hidden

  # CUJ 16
  Scenario Outline: A username that looks like a code name stops no chat: <message>
    Given only these students are registered:
      | number | name           | nicknames   |
      | 7      | Ana Souza Dias | @aluno_2024 |
      | 8      | Bruno Lima     |             |
    And these chats exist:
      | chat  | students | not registered |
      | Ana   | 7        |                |
      | Bruno | 8        |                |
    When "<message>" is cleaned in the chat "<chat>"
    Then Claude gets "<claude>"

    Examples:
      | chat  | message                     | claude                  |
      | Ana   | a @aluno_2024 não vem hoje  | a Aluno7 não vem hoje   |
      | Bruno | o Bruno não vem hoje        | o Aluno8 não vem hoje   |

  # The mistakes and gaps that the owner accepted. If one of them changes, somebody has to decide it.
  # CUJ 6
  Scenario Outline: Known mistake, too much is hidden: <message>
    When "<message>" is cleaned in the chat "<chat>"
    Then Claude gets "<claude>"
    And the bot saves "<saved>"

    Examples:
      | chat           | message                             | claude                        | saved                         |
      | Rosa and Marco | esqueci a garrafa rosa aí           | esqueci a garrafa Aluno15 aí  | esqueci a garrafa Rosa aí     |
      | Ana            | supino 100 120 150 20               | supino [removido]             | supino [removido]             |
      | Ana            | remada 100/120/140 kg               | remada [NUMERO] kg            | remada [removido] kg          |
      | Ana            | treino é minha terapia              | treino é minha [SAUDE]        | treino é minha [removido]     |
      | Private        | viajo pra praia da Vitória          | viajo pra praia da Aluno14    | viajo pra praia da Vitória    |
      | Ana            | vence dia 11 4111 1111 1111 1111    | vence dia [removido]          | vence dia [removido]          |
      | Ana            | supino 100 120 150 18:30            | supino [removido]             | supino [removido]             |
      | Ana            | paguei dia 9 1640 1480,50           | paguei dia [removido]         | paguei dia [removido]         |
      | Ana            | supino 1.100 120 150 20             | supino 1.100 [removido]       | supino 1.100 [removido]       |
      | Ana            | dia 22/12 2640 2480                 | dia 22/12 [removido]          | dia 22/12 [removido]          |
      | Ana            | instagram.com/exemplo/18h           | [removido]                    | [removido]                    |
      | Ana            | instagram.com/exemplo,18h           | [removido]                    | [removido]                    |
      | Ana            | aula dia 22/9 1830-1930             | aula dia [removido]           | aula dia [removido]           |
      | Ana            | aula dia 22/12 2030-2130            | aula dia 22/12 [removido]     | aula dia 22/12 [removido]     |
      | Ana            | dias 22/12 2612 2912 não vou        | dias 22/12 [removido] não vou | dias 22/12 [removido] não vou |
      | Ana            | liga 11 98765-4321,22/12 98765-4321 | liga [removido],22/[removido] | liga [removido],22/[removido] |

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
      | Ana            | liga 22,11 98765 4321          | liga 22,11 [removido]            | liga 22,11 [removido]               |
      | Ana            | aula 18h@mariasilva            | aula 18h@mariasilva              | aula 18h@mariasilva                 |
      | Ana            | meu cpf é 123,456,789-00       | meu cpf é 123,456,789-00         | meu cpf é 123,456,789-00            |
      | Ana            | me liga 987 654 321            | me liga 987 654 321              | me liga 987 654 321                 |
      | Ana            | dor no joelho, ombro e costas  | [SAUDE], ombro e costas          | [removido], ombro e costas          |
      | Ana            | cartão 4111 1111 1111 111118h  | cartão 4111 1111 1111 111118h    | cartão 4111 1111 1111 111118h       |
      | Ana            | o R9 não vem                   | o R9 não vem                     | o R9 não vem                        |
      | Ana            | o J.P. não vem                 | o J.P. não vem                   | o J.P. não vem                      |
