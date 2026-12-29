// Les points d'anglais suivis par l'appli. Une liste fixe : c'est elle qui permet de reconnaître la même faute d'une
// conversation à l'autre. `faire` dit à Sam quoi demander pour que ce point revienne naturellement dans la discussion.
export const NOTIONS = {
  be: ['Le verbe be', 'say who/where they are, how they feel, their age, hunger, cold, being right (be, not have)'],
  have: ['Le verbe have', 'talk about what they own, their family, their routine meals'],
  present_s: ['Le -s de he, she, it', 'describe what a brother, friend or colleague does every day (third person -s)'],
  present_simple: ['Le présent simple', 'describe habits and routines'],
  present_continu: ['Le présent en -ing', 'say what is happening right now or these days'],
  questions: ['Poser une question', 'ask YOU questions (do/does/did, word order)'],
  negation: ['La négation', 'say what they don’t do, don’t like, didn’t do'],
  passe: ['Le prétérit', 'tell what they did yesterday, last weekend, when they were younger'],
  irreguliers: ['Les verbes irréguliers', 'tell a past story with go, buy, see, take, make, get'],
  present_perfect: ['Le present perfect', 'say what they have already done, never done, since when'],
  futur: ['Parler du futur', 'talk about plans and predictions (going to, will)'],
  conditionnel: ['Le conditionnel et if', 'imagine: what would you do if…'],
  modaux: ['Can, must, should', 'give advice, say what is possible or necessary'],
  infinitif_ing: ['To ou -ing après un verbe', 'say what they enjoy doing, want to do, decided to do'],
  articles: ['A, the ou rien', 'speak about things in general and about one precise thing'],
  pluriels: ['Le pluriel et les indénombrables', 'count things; use information, money, news, advice, people'],
  possessifs: ['My, his, her et le ’s', 'talk about other people’s things, their family'],
  pronoms: ['He, she, it, they', 'talk about people and objects with pronouns'],
  adjectifs: ['La place de l’adjectif', 'describe places, cars, clothes, people'],
  comparatifs: ['Comparer', 'compare two cities, cars, jobs'],
  adverbes: ['Always, often, very much', 'say how often and how well they do things'],
  ordre_mots: ['L’ordre des mots', 'write longer sentences with time and place'],
  there_is: ['There is, there are', 'describe what is in a room, a town, a photo'],
  prep_temps: ['On, in, at, for, since', 'give times, dates and durations'],
  prep_lieu: ['In, at, to', 'say where things are and where they go'],
  prep_verbes: ['Happy with, listen to…', 'use verbs with their preposition'],
  phrasal: ['Get up, find out…', 'use everyday phrasal verbs'],
  quantites: ['Much, many, some, any', 'talk about quantities'],
  relatifs: ['Who, which, that', 'define people and things'],
  passif: ['Le passif', 'say how something is made or was done'],
  make_do: ['Make ou do', 'talk about tasks, choices, mistakes, homework'],
  say_tell: ['Say ou tell', 'report what someone said'],
  faux_amis: ['Les faux amis', 'use actually, eventually, library, assist, sensible'],
  vocabulaire: ['Le mot juste', 'use precise everyday words'],
  orthographe: ['L’orthographe', 'write common words correctly'],
  registre: ['Dire naturellement', 'use natural everyday phrases rather than word-for-word French'],
}
export const nom = id => NOTIONS[id]?.[0] || 'Un point d’anglais'
export const faire = id => NOTIONS[id]?.[1] || ''
export const LISTE_POUR_IA = Object.entries(NOTIONS).map(([k, [n]]) => `${k} = ${n}`).join('; ')
export const IDS = Object.keys(NOTIONS)
