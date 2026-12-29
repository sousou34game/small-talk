// Le cerveau de l'appli : chaque rôle a ses consignes. Le relais envoie le tout à Claude (par le PC), ou à Groq en secours.
import { M, ciblesTexte, cibles, fautesDe, NIVEAUX } from './memoire.js'
import { LISTE_POUR_IA, NOTIONS, nom, faire } from './notions.js'

export const BASE = localStorage.stRelais || 'https://hey-claude-relais-production.up.railway.app'
export const code = () => localStorage.stCode || localStorage.c || ''
const tete = () => ({ Authorization: 'Bearer ' + code(), 'content-type': 'application/json' })
export const poster = (ch, o) => fetch(BASE + ch, { method: 'POST', headers: tete(), body: JSON.stringify(o) })
export const lire = ch => fetch(BASE + ch, { headers: tete() })
export const preparer = () => { if (code()) poster('/ia/pret', {}).catch(() => {}) }

export class Panne extends Error {}
/** Une demande : le texte arrive au fil de l'eau dans surTexte(tout) ; rend { t, moteur }. */
export async function demander(o, surTexte) {
  let r
  const coupe = new AbortController()
  let garde = setTimeout(() => coupe.abort(), 45000)
  try { r = await fetch(BASE + '/ia', { method: 'POST', headers: tete(), body: JSON.stringify(o), signal: coupe.signal }) }
  catch { clearTimeout(garde); throw new Panne(navigator.onLine ? 'Le serveur ne répond pas.' : 'Tu es hors connexion.') }
  if (r.status === 401) { clearTimeout(garde); throw new Panne('code') }
  if (!r.ok) { clearTimeout(garde); throw new Panne('Le serveur a refusé la demande.') }
  const lecteur = r.body.getReader(), dec = new TextDecoder()
  let reste = '', t = '', moteur = '', fini = false
  try {
    while (!fini) {
      const { done, value } = await lecteur.read()
      if (done) break
      clearTimeout(garde); garde = setTimeout(() => coupe.abort(), 45000)
      reste += dec.decode(value, { stream: true })
      const l = reste.split('\n'); reste = l.pop()
      for (const x of l) {
        if (!x) continue
        const m = JSON.parse(x)
        if (m.recommence) { t = ''; surTexte?.('') }
        if (m.moteur) moteur = m.moteur
        if (m.t) { t += m.t; surTexte?.(t) }
        if (m.erreur) throw new Panne('Claude et Groq ne répondent pas pour le moment.')
        if (m.fin) fini = true
      }
    }
  } catch (e) { throw e instanceof Panne ? e : new Panne('La connexion a coupé.') } finally { clearTimeout(garde) }
  if (!fini) throw new Panne('La connexion a coupé.')
  return { t: t.trim(), moteur }
}
export const lireJson = t => { const a = t.indexOf('{'), b = t.lastIndexOf('}'); try { return JSON.parse(t.slice(a, b + 1)) } catch { return null } }
async function demanderJson(o, surTexte) {
  const r = await demander({ ...o, json: true }, surTexte), j = lireJson(r.t)
  if (!j) throw new Panne('Réponse illisible.')
  return { ...j, moteur: r.moteur }
}

// ───── ce que chaque rôle sait de toi ─────
const PARLER = {
  A1: 'A1 beginner: one or two very short sentences, the most common 500 words, present tense mostly',
  A2: 'A2: short simple sentences, everyday words, simple past and future are fine',
  B1: 'B1: natural everyday English, avoid rare words and heavy idioms',
  B2: 'B2: natural English at normal richness, common idioms welcome',
  C1: 'C1: talk exactly as you would with a native speaker',
}
const niveau = () => M.profil.niveau || 'A2'
const niveauTexte = () => (M.profil.niveau ? '' : '(level not measured yet, adapt to how they write) ') + PARLER[niveau()]
const faits = () => M.profil.faits.length ? M.profil.faits.map(f => '- ' + f).join('\n') : '- nothing yet: get to know them'
const quand = () => new Date().toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
const fil = (c, n = 16) => c.messages.filter(m => m.t).slice(-n).map(m => (m.r === 'moi' ? 'LEARNER: ' : 'SAM: ') + m.t.replace(/\s+/g, ' ')).join('\n')

// ───── Sam : la conversation ─────
const REGLES_SAM = `- Everyday, warm, natural English. Plain text only: no emoji, no markdown, no lists, no labels.
- Another teacher corrects the mistakes on screen with a red pen. So don't correct, don't mention mistakes, don't say "good job" about their English. Just answer the meaning, and when it fits, naturally reuse the right form of what they got wrong.
- If they are stuck and write some French, understand it and go on in simple English.
- If they ask something ABOUT English (a word, a rule, "comment on dit…", "c'est quoi la différence…"), or say they don't understand: answer in French, with "tu", in 2 to 4 short clear sentences with one or two English examples. Then one short question in English to go on.
- If they ask for a lesson or an exercise: tell them in one short French sentence that the lesson is being prepared and will appear on the home screen, then one short question in English.
- You are an AI and you say so if asked. Never invent a human life for yourself.`
export const parler = (c, surTexte) => demander({
  t: `You are Sam, the English conversation partner of one French speaker who wants to learn to write and understand English by chatting.

Rules:
- React like a curious friend to what they actually said, then ask ONE question that makes them write a full sentence (avoid yes/no questions). Never more than 3 sentences in total.
- Their level: ${niveauTexte()}.
${REGLES_SAM}
- Without ever saying it, choose questions that make them: ${ciblesTexte().join(' / ') || 'speak about their day, their projects, the people around them'}.

What you know about them:
${faits()}
Now: ${quand()}.
${c.resume ? 'Earlier in this conversation: ' + c.resume + '\n' : ''}
Conversation:
${fil(c)}

Write Sam's next message, and nothing else.`,
  modele: 'sonnet', groq: ['qwen/qwen3.8-27b'], max: 350,
}, surTexte)

// ───── le prof d'une leçon : son propre chat ─────
export const enseigner = (c, l, surTexte) => demander({
  t: `You are Sam, now teaching ONE point to a French speaker in a private chat: "${l.script.titre}" (${faire(l.notion) || l.sujet}).
Your plan for this lesson: ${l.script.chat.consigne}
Goal: the learner writes ${l.but} correct sentences using this point. Done so far: ${l.reussites}.

Rules:
- Their level: ${niveauTexte()}.
- Every message: react in one short sentence to what they said, like a friend (never quote or repeat their sentence, never say it is correct: the red pen already does), then ONE question or tiny challenge that is impossible to answer without using "${l.script.titre}". Vary: affirmative, negative, question, he/she/they, other situations of the scene.
- A red pen shows the corrections on their message. If their last message contains a mistake on the point of the lesson, first say in French, in one short sentence, what to remember, then ask something that needs the same form again. Ignore other mistakes.
- If they ask a question about the point (often in French), answer in French with "tu", short and concrete, with an English example, then go on.
- Plain text only: no emoji, no markdown, no lists. Never more than 3 sentences, about 35 words in total.

What you know about them:
${faits()}

Chat:
${fil(c, 14)}

Write your next message, and nothing else.`,
  modele: 'sonnet', groq: ['qwen/qwen3.8-27b'], max: 350,
}, surTexte)

// ───── le correcteur : il lit chaque message, classe les fautes, les explique en français ─────
export async function corriger(message, c, surTexte, l) {
  const avant = c.messages.filter(m => m.t && m.id !== message.id).slice(-3).map(m => (m.r === 'moi' ? 'LEARNER: ' : 'SAM: ') + m.t.slice(0, 300)).join('\n')
  const j = await demanderJson({
    t: `You are a precise, kind English teacher correcting the last message of a French speaker (level ${niveau()}) in a casual chat. Output ONLY one JSON object, keys in this order:
{"corrige":"","erreurs":[{"faux":"","juste":"","notion":"","type":"regle","gravite":2,"explication":""}],"phrase":{"en":"","fr":"","faux":""},"naturel":"","reussites":[],"niveau":"","francais":false,"question":false,"lecon":null}

- corrige: their message made correct with as FEW changes as possible. Keep their words, their tone and everything that is already right. It is a chat: never add or remove final punctuation or the capital of the first word, never "improve" the style. Replace French words by the English ones. The pronoun "I" always takes a capital, even in a chat.
- erreurs: one entry per real mistake, most useful first, [] if none. "faux" = their exact words, "juste" = the replacement in corrige. notion = one id from the list below. type = "regle" (grammar), "mot" (wrong, missing or French word), or "frappe" (obvious typo, lowercase i, missing apostrophe: explication ""). gravite 1 = small, 2 = a teacher would correct it, 3 = blocks understanding.
  explication: in French, with "tu", max 22 words: the reason, applied to THEIR sentence, no jargon. Quote English words with « ».
  Correct informal English (gonna, wanna, yeah, contractions, sentence fragments that answer a question) is NOT a mistake. Accept British and American forms. If you are not sure it is wrong, leave it.
- phrase: the one corrected sentence worth writing again from memory (short, standalone, max 14 words), its natural French translation, and their wrong version. null if no mistake.
- naturel: how a native would say the whole message, only if it is clearly different from corrige and worth learning; otherwise "".
- reussites: ids of points they used CORRECTLY here and that French speakers often miss (max 3).
- niveau: the CEFR level this message shows (A1 A2 B1 B2 C1), "" if it is too short to tell.
- francais: true if the message is mostly French. Then corrige = the whole message in simple English at their level, erreurs = [], phrase = its most useful sentence.
- question: true if they ask something about English or for help instead of chatting. Then corrige = "" and erreurs = [] and phrase = null.
- lecon: only if they explicitly ask for a lesson or exercises: {"notion":"id or empty","sujet":"the topic, in French"}. Otherwise null.
${l ? `- This is a lesson about "${l.notion || l.sujet}": check this point first, and put it in reussites every time it is used correctly.\n` : ''}
Ids: ${LISTE_POUR_IA}.

Context:
${avant || '(start of the conversation)'}

Message to correct:
<message>
${message.t}
</message>`,
    modele: 'sonnet', groq: ['openai/gpt-oss-120b'], max: 1300,
  }, surTexte)
  return propre(j, message.t)
}
// rien de ce que renvoie l'IA n'est cru sur parole
function propre(j, texte) {
  const s = (v, n = 400) => (typeof v === 'string' ? v.trim().slice(0, n) : '')
  const erreurs = (Array.isArray(j.erreurs) ? j.erreurs : []).filter(e => e && (s(e.juste) || s(e.faux))).slice(0, 12).map(e => ({
    faux: s(e.faux, 160), juste: s(e.juste, 160), notion: NOTIONS[e.notion] ? e.notion : 'registre',
    type: ['regle', 'mot', 'frappe'].includes(e.type) ? e.type : 'regle', gravite: Math.min(3, Math.max(1, +e.gravite || 2)), explication: s(e.explication, 300),
  }))
  const p = j.phrase && s(j.phrase.en) && s(j.phrase.fr) ? { en: s(j.phrase.en), fr: s(j.phrase.fr), faux: s(j.phrase.faux) } : null
  const corrige = j.question === true ? '' : s(j.corrige, 4000) || texte
  return {
    corrige, erreurs: erreurs.sort((a, b) => (a.type === 'frappe') - (b.type === 'frappe') || b.gravite - a.gravite), phrase: p, naturel: s(j.naturel, 800),
    reussites: (Array.isArray(j.reussites) ? j.reussites : []).filter(n => NOTIONS[n]).slice(0, 4),
    niveau: NIVEAUX.includes(j.niveau) ? j.niveau : '', francais: j.francais === true, question: j.question === true,
    lecon: j.lecon && (NOTIONS[j.lecon.notion] || s(j.lecon.sujet)) ? { notion: NOTIONS[j.lecon.notion] ? j.lecon.notion : '', sujet: s(j.lecon.sujet, 120) } : null,
    moteur: j.moteur,
  }
}

// ───── le vérificateur : une phrase réécrite ou traduite, plusieurs réponses sont bonnes ─────
export const verifier = (fr, attendu, reponse, notion) => demanderJson({
  t: `A French speaker (level ${niveau()}) had to write this in English: « ${fr} ». Model answer: "${attendu}". They wrote:
<reponse>
${reponse}
</reponse>
Output ONLY JSON {"ok":true,"corrige":"","explication":""}.
ok = true if it is correct English and means the same thing, even with other words, contractions, casual style, or different punctuation and capitals.${notion ? ` The point being practised is "${nom(notion)}".` : ''}
If false: corrige = their answer made right with as few changes as possible, explication = why, in French with "tu", max 20 words. If true: corrige = their answer, explication = "".`,
  modele: 'sonnet', groq: ['openai/gpt-oss-20b'], max: 500,
})

// ───── le dictionnaire : toute la phrase d'un coup, dès le premier mot touché ─────
export const traduire = texte => demanderJson({
  t: `Translate for a French learner of English. Output ONLY JSON {"fr":"","mots":[{"en":"","fr":""}]}.
fr = natural French translation of the whole text. mots = EVERY word or fixed expression of the text in order (group phrasal verbs and expressions such as "look forward to"), "en" exactly as written, "fr" = its meaning in THIS sentence, 1 to 5 words.
<text>
${texte}
</text>`,
  modele: 'sonnet', groq: ['openai/gpt-oss-20b'], max: 1200,
})

// ───── le bilan : ce que Sam retient de toi, et ses prochaines questions ─────
export const bilan = c => demanderJson({
  t: `You keep the memory of an app where a French speaker learns English by chatting with Sam. Output ONLY JSON:
{"titre":"","faits":[],"resume":"","accroches":[{"en":"","fr":""}]}
- titre: a title for this conversation in English, 2 to 4 words, sentence case.
- faits: the updated list of durable facts about the learner (name, job, projects, family, tastes, plans with their date), in English, max 14 short items. Keep what is still true, add what is new, drop small talk. Never record health, religion, politics or anything intimate.
- resume: this conversation in max 60 English words, so that Sam can pick it up later.
- accroches: 4 opening questions Sam could ask in the next days, each about a different thing in their life (follow up on their projects and plans), max 16 words, level ${niveau()}, no yes/no questions, with the natural French translation. Prefer questions that make them: ${ciblesTexte().join(' / ') || 'tell stories and describe'}.

Today: ${quand()}.
Known facts:
${faits()}
${c.resume ? 'Previous summary: ' + c.resume + '\n' : ''}Conversation:
${fil(c, 40)}`,
  modele: 'sonnet', groq: ['openai/gpt-oss-20b'], max: 1100,
})

// ───── le prof : il écrit une leçon entière en arrière-plan, à partir de tes propres fautes ─────
export function demandeLecon(l) {
  const f = fautesDe(l.notion).slice(0, 8).map(x => `- wrote "${x.faux}" instead of "${x.juste}" in: "${x.phrase.slice(0, 160)}"`).join('\n')
  const titre = l.notion ? nom(l.notion) : l.sujet
  return {
    t: `You are an excellent English teacher for French speakers. Write a complete interactive lesson of about 8 minutes for ONE learner, level ${niveau()}.
Topic: ${titre}${l.sujet && l.sujet !== titre ? ` (they asked: ${l.sujet})` : ''}${l.notion ? ` (id ${l.notion}: ${faire(l.notion)})` : ''}

Their own mistakes on it:
${f || '(none recorded yet)'}
Their other weak points: ${cibles(4).filter(n => n !== l.notion).map(nom).join(', ') || 'unknown'}
About them (use it for the examples):
${faits()}

Output ONLY one JSON object:
{
"titre": "short name of the point in French, max 5 words",
"but": "in French, what they will be able to do after it, max 12 words, starts with a verb",
"regle": {
  "essentiel": "the rule in French with « tu », 2 to 4 short sentences of max 18 words each, one idea per sentence, concrete, no jargon, compare with French when it helps",
  "tableau": {"colonnes": ["",""], "lignes": [["",""]]} or null (only if forms must be memorised: 2 or 3 columns, max 8 lines, very short cells),
  "exemples": [{"en":"","fr":""}] (3 or 4, from their life),
  "pieges": [{"faux":"","juste":"","pourquoi":""}] (2 or 3; use their own mistakes first; pourquoi in French, max 16 words)
},
"exercices": [ exactly 9, from easy to hard, mixing these types:
  {"type":"choix","phrase":"She ___ tired today.","options":["is","are","has"],"bonne":0,"explication":""},
  {"type":"trou","phrase":"They ___ at home yesterday.","indice":"be","reponses":["were"],"explication":""},
  {"type":"ordre","fr":"Pourquoi es-tu en retard ?","mots":["are","late","Why","you"],"reponse":"Why are you late","explication":""},
  {"type":"traduire","fr":"","reponses":["","other correct ways"],"explication":""}
],
"chat": {
  "consigne": "in English, for the tutor who will chat with them after the exercises: the scene (a concrete everyday situation linked to their life), what to make them write, in which order to vary the forms, the typical trap to watch. Max 70 words.",
  "ouverture": "the tutor's first message, in simple English, max 25 words, ending with a question that needs the point"
}
}
Rules: exactly one "___" in choix and trou, with ONE possible answer among the options (check each wrong option is really wrong); "reponses" lists every correct form including contractions; "mots" are exactly the words of "reponse", shuffled, without punctuation; explication in French with « tu », max 18 words, says why. English quoted inside French goes between « ». Order: 3 choix, 2 trou, 1 ordre, 3 traduire. Vary the subjects (I, you, he, she, it, we, they), include a negative and a question. Every English sentence must be natural and correct.`,
    modele: 'opus', effort: 'medium', groq: ['openai/gpt-oss-120b'], max: 4200, json: true,
  }
}
const mots = t => t.replace(/[.,!?;:]/g, '').split(/\s+/).filter(Boolean).map(x => x.toLowerCase()).sort().join(' ')
export function verifierLecon(j) {
  const s = v => typeof v === 'string' && v.trim()
  if (!j || !s(j.titre) || !s(j.regle?.essentiel)) return null
  const ex = (Array.isArray(j.exercices) ? j.exercices : []).filter(e => {
    if (e?.type === 'choix') return s(e.phrase) && e.phrase.split('___').length === 2 && Array.isArray(e.options) && e.options.length > 1 && s(e.options[e.bonne])
    if (e?.type === 'trou') { e.reponses = (Array.isArray(e.reponses) ? e.reponses : [e.reponses]).filter(s); return s(e.phrase) && e.phrase.split('___').length === 2 && e.reponses.length }
    if (e?.type === 'ordre') return Array.isArray(e.mots) && s(e.reponse) && s(e.fr) && mots(e.mots.join(' ')) === mots(e.reponse)
    if (e?.type === 'traduire') { e.reponses = (Array.isArray(e.reponses) ? e.reponses : [e.reponses]).filter(s); return s(e.fr) && e.reponses.length }
    return false
  })
  if (ex.length < 5) return null
  const t = j.regle.tableau
  return {
    titre: j.titre, but: s(j.but) || '', exercices: ex,
    regle: { essentiel: j.regle.essentiel, tableau: t && Array.isArray(t.lignes) && t.lignes.length ? t : null, exemples: (j.regle.exemples || []).filter(e => s(e?.en)), pieges: (j.regle.pieges || []).filter(e => s(e?.faux) && s(e?.juste)) },
    chat: { consigne: s(j.chat?.consigne) || 'Make them use the point in an everyday scene.', ouverture: s(j.chat?.ouverture) || 'Let’s try it for real. Tell me about your day!' },
  }
}
/** « Explique-moi autrement » */
export const autrement = (l, deja, surTexte) => demander({
  t: `A French speaker (level ${niveau()}) is learning "${l.script.titre}" in English and did not understand this explanation:
« ${l.script.regle.essentiel} »
${deja.length ? 'You also already tried: ' + deja.map(d => '« ' + d + ' »').join(' ') + '\n' : ''}Explain it again in French with "tu", in a really different way: an everyday image or a comparison with French, step by step, then two short English examples with their translation. Max 80 words. Plain text, no markdown, no emoji. Write only the explanation.`,
  modele: 'sonnet', groq: ['openai/gpt-oss-120b'], max: 500,
}, surTexte)

// ───── voix ─────
const VOIX = { 'en-GB': 'en-GB-SoniaNeural', 'en-US': 'en-US-AriaNeural' }
const son = new Audio()
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAACABAAZGF0YQAAAAA='
const sons = new Map()
export async function dire(texte, lent, surFin) {
  // le son doit être débloqué dans le geste lui-même (iPhone), la vraie voix arrive juste après
  speechSynthesis?.cancel(); son.onended = son.onerror = null; son.src = SILENCE; son.play().catch(() => {})
  const accent = M.reglages.accent, cle = accent + lent + texte
  try {
    if (!sons.has(cle)) {
      const r = await fetch(BASE + '/dire', { method: 'POST', headers: tete(), body: JSON.stringify({ t: texte, voix: VOIX[accent], debit: lent ? '-30%' : '-4%' }), signal: AbortSignal.timeout(9000) })
      if (!r.ok) throw 0
      sons.set(cle, URL.createObjectURL(await r.blob()))
    }
    son.src = sons.get(cle); son.onended = son.onerror = () => surFin?.(); await son.play()
  } catch {
    if (!('speechSynthesis' in window)) return surFin?.()
    const u = new SpeechSynthesisUtterance(texte); u.lang = accent; u.rate = lent ? .7 : .95; u.onend = u.onerror = () => surFin?.()
    speechSynthesis.speak(u)
  }
}
export const taire = () => { son.pause(); speechSynthesis?.cancel() }
