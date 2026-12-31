// Health details: the words that tell how somebody is, and the body parts that belong to them.
import { findWords, toSet, type Mark, type Word } from './text.ts';

// The six lists are copied from "Word lists" in design 0026. They are changed there first.

const HEALTH = toSet(`
  dengue, zika, chikungunya, covid, coronavírus, gripe, gripes, gripado, gripada, resfriado, resfriada, virose, vírus,
  pneumonia, bronquite, asma, rinite, sinusite, amigdalite, faringite, otite, conjuntivite, alergia, alergias,
  alérgico, alérgica, diabetes, diabético, diabética, hipertensão, hipertenso, hipertensa, colesterol, anemia, câncer,
  tumor, nódulo, cisto, mioma, endometriose, hérnia, artrose, artrite, bursite, canelite, condromalácia, epicondilite,
  tendinite, fascite, ciático, ciática, escoliose, lordose, fibromialgia, osteoporose, enxaqueca, labirintite,
  gastrite, refluxo, úlcera, hemorroida, infecção, inflamação, inflamado, inflamada, herpes, hiv, aids, sífilis, hpv,
  candidíase, hepatite, trombose, varizes, avc, infarto, arritmia, epilepsia, convulsão, depressão, deprimido,
  deprimida, ansiedade, burnout, tdah, autismo, autista, anorexia, bulimia, insônia, catapora, sarampo, caxumba,
  tuberculose, apendicite, catarata, doença, doenças, doente, doentes, doentinho, doentinha, dor, dores, dói, doem,
  doendo, doeu, doía, doído, doída, dolorido, dolorida, febre, febril, tosse, tossindo, vômito, vômitos, vomitei,
  vomitou, vomitando, vomitar, enjoo, enjoado, enjoada, náusea, náuseas, diarreia, cólica, cólicas, tontura, tonturas,
  tonto, tonta, desmaio, desmaiei, desmaiou, calafrio, calafrios, coriza, inchado, inchada, inchaço, sangrando,
  sangramento, cãibra, cãibras, câimbra, câimbras, lesão, lesões, lesionei, lesionou, lesionado, lesionada, machuquei,
  machucou, machucado, machucada, torcicolo, torção, entorse, luxação, fratura, fraturei, fraturou, fraturado,
  fraturada, contusão, distensão, estiramento, hematoma, ferimento, queimadura, grávida, gravidez, gestante, gestação,
  aborto, menstruação, menstruada, menstruei, tpm, menopausa, médico, médica, médicos, médicas, doutor, doutora,
  consulta, consultas, consultório, exame, exames, hospital, internado, internada, internação, uti, upa, ambulância,
  samu, cirurgia, cirurgias, cirurgião, operação, operado, operada, operei, operar, anestesia, remédio, remédios,
  medicação, medicamento, medicamentos, antibiótico, antibióticos, dipirona, ibuprofeno, paracetamol, dorflex,
  insulina, injeção, vacina, vacinas, fisioterapia, fisioterapeuta, fisio, psicólogo, psicóloga, psiquiatra,
  psicoterapia, terapia, terapeuta, dentista, ortopedista, cardiologista, ginecologista, dermatologista,
  oftalmologista, ressonância, tomografia, ultrassom, endoscopia, colonoscopia, biópsia, quimioterapia, quimio,
  radioterapia, atestado, laudo, gesso, muleta, muletas
`);

const PHRASES = `
  passando mal, passei mal, passou mal, passar mal, mal estar, pressão alta, pressão baixa, pressão caiu, pronto
  socorro, posto de saúde, problema de saúde, problemas de saúde, raio x, pré natal, anti inflamatório
`.split(',').map((phrase) => findWords(phrase).map(({ plain }) => plain));

const ONLY_WITH_A_BODY_PART = toSet(`
  mal, ruim, ruins, travei, travou, travada, travado, travados, travadas, torci, torceu, quebrei, quebrou, quebrado,
  quebrada, estourei, estourou, pedra, pedras, problema
`);

export const BODY_PARTS = toSet(`
  cabeça, olho, olhos, ouvido, ouvidos, nariz, boca, dente, dentes, garganta, pescoço, nuca, ombro, ombros, braço,
  braços, cotovelo, cotovelos, punho, punhos, pulso, pulsos, mão, mãos, dedo, dedos, peito, costas, coluna, lombar,
  cervical, barriga, estômago, abdômen, quadril, virilha, glúteo, glúteos, perna, pernas, coxa, coxas, joelho, joelhos,
  panturrilha, panturrilhas, canela, canelas, tornozelo, tornozelos, pé, pés, calcanhar, calcanhares, corpo, sangue,
  urina, coração, pulmão, rim, rins, fígado, intestino, útero, ovário, próstata, mama, seio, seios, pele, músculo,
  músculos, muscular, tendão, ligamento, menisco, osso
`);

const SIDES = toSet('direito, direita, direitos, direitas, esquerdo, esquerda, esquerdos, esquerdas');

const LINKING_WORDS = toSet(`
  e, no, na, nos, nas, do, da, dos, das, de, em, o, a, os, as, meu, minha, meus, minhas, tá, ta, está, tão, estão, tô,
  com, muito, muita, bem, super, meio, ainda, ficou, um, uma, pouco, bastante, demais, forte, fortes, leve, leves, feio,
  horrível, terrível, insuportável, agudo, aguda, crônico, crônica
`);

/** Without the accent they are ordinary words, as in `tô doida pra treinar`. */
const ONLY_WITH_ACCENT = toSet('doida, doido');
const WITH_ACCENT: ReadonlySet<string> = new Set(['doída', 'doído']);

/** The place of the rule in the list under "How the rules work together". */
const HEALTH_RANK = 7;
const HIDDEN = '[SAUDE]';

type Kind = 'health' | 'needsBodyPart' | 'bodyPart' | 'side' | 'linking' | 'other';
interface Sorted { word: Word; kind: Kind }

export function findHealthDetails(words: readonly Word[]): Mark[] {
  return findRows(markPhrases(words)).filter(isHealthDetail).flatMap(markRow);
}

function kindOf({ raw, plain }: Word): Kind {
  if (ONLY_WITH_ACCENT.has(plain)) return WITH_ACCENT.has(raw.toLowerCase()) ? 'health' : 'other';
  if (HEALTH.has(plain)) return 'health';
  if (ONLY_WITH_A_BODY_PART.has(plain)) return 'needsBodyPart';
  if (BODY_PARTS.has(plain)) return 'bodyPart';
  if (SIDES.has(plain)) return 'side';
  return LINKING_WORDS.has(plain) ? 'linking' : 'other';
}

/** Every word with its kind. The words of a phrase are health words, whatever they are alone. */
function markPhrases(words: readonly Word[]): Sorted[] {
  const sorted = words.map((word) => ({ word, kind: kindOf(word) }));
  for (const index of words.keys()) {
    for (const phrase of PHRASES) {
      const covered = wordsOfPhrase(words, index, phrase);
      for (const part of sorted.slice(index, index + covered)) part.kind = 'health';
    }
  }
  return sorted;
}

/** How many words the phrase covers from this place on, with the linking words inside it. 0 if it is not here. */
function wordsOfPhrase(words: readonly Word[], index: number, [first, ...others]: readonly string[]): number {
  if (words.at(index)?.plain !== first) return 0;
  let last = index;
  for (const plain of others) {
    const found = findNextOfPhrase(words, last + 1, plain);
    if (found === undefined) return 0;
    last = found;
  }
  return last - index + 1;
}

/**
 * Where the next word of a phrase is: at `from`, or after linking words. All of them are joined. It is looked for first,
 * because `de` in `posto de saúde` is a linking word too.
 */
function findNextOfPhrase(words: readonly Word[], from: number, needed: string): number | undefined {
  for (let index = from; index < words.length; index += 1) {
    const word = words.at(index);
    if (!word?.joined) return undefined;
    if (word.plain === needed) return index;
    if (!canStandInPhrase(word)) return undefined;
  }
  return undefined;
}

function canStandInPhrase({ plain }: Word): boolean {
  return plain !== 'e' && LINKING_WORDS.has(plain);
}

/** Words that are joined and are not `other`. */
function findRows(sorted: readonly Sorted[]): Sorted[][] {
  const rows: Sorted[][] = [];
  let row: Sorted[] = [];
  for (const entry of sorted) {
    if (entry.kind === 'other' || !entry.word.joined) row = [];
    if (entry.kind === 'other') continue;
    if (row.length === 0) rows.push(row);
    row.push(entry);
  }
  return rows;
}

function isHealthDetail(row: readonly Sorted[]): boolean {
  const kinds = new Set(row.map(({ kind }) => kind));
  return kinds.has('health') || (kinds.has('bodyPart') && kinds.has('needsBodyPart'));
}

/** Linking words at the two ends stay, and so does a side at the start. */
function markRow(row: readonly Sorted[]): Mark[] {
  const first = row.find(({ kind }) => kind !== 'linking' && kind !== 'side');
  const last = row.findLast(({ kind }) => kind !== 'linking');
  if (first === undefined || last === undefined) return [];
  return [{ start: first.word.start, end: last.word.end, rank: HEALTH_RANK, to: HIDDEN }];
}
