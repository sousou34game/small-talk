// La mémoire de l'appli : conversations, fautes, maîtrise de chaque point, phrases à réécrire, leçons.
// Tout vit sur le téléphone (IndexedDB) ; une copie part sur le PC après chaque changement (sauvegarde.js).
import { NOTIONS, faire } from './notions.js'

const JOUR = 86400000
const INTERVALLES = [1, 3, 7, 21]               // une phrase ratée revient à J+1, J+3, J+7, J+21 puis disparaît
export const NIVEAUX = ['A1', 'A2', 'B1', 'B2', 'C1']

const neuf = () => ({
  v: 1, maj: 0,
  profil: { niveau: '', faits: [], niveaux: [] },
  jours: {},                                    // '2026-12-29' → [phrases écrites, phrases sans faute]
  notions: {},                                  // id → { ok, faux, force 0..1, faute: date, vu: date, joursOk: [] }
  fautes: [],                                   // les dernières fautes, avec leur phrase
  cartes: [],                                   // phrases à réécrire de mémoire
  mots: [],                                     // mots gardés
  chats: [], lecons: [], accroches: [], heures: [],
  reglages: { accent: 'en-GB', notifs: false },
})
export let M = neuf()

// ───── rangement ─────
const base = new Promise((ok, non) => {
  const r = indexedDB.open('small-talk', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('kv')
  r.onsuccess = () => ok(r.result); r.onerror = () => non(r.error)
})
const kv = async (mode, f) => { const b = await base; return new Promise((ok, non) => { const t = b.transaction('kv', mode), q = f(t.objectStore('kv')); t.oncomplete = () => ok(q.result); t.onerror = () => non(t.error) }) }
const ecouteurs = new Set()
export const surChangement = f => ecouteurs.add(f)
let minuteur = 0
export function noter() {
  M.maj = Date.now()
  clearTimeout(minuteur); minuteur = setTimeout(ecrire, 250)
  for (const f of ecouteurs) f()
}
export async function ecrire() { clearTimeout(minuteur); try { await kv('readwrite', s => s.put(JSON.stringify(M), 'memoire')) } catch (e) { console.warn('mémoire', e) } }
export async function charger() {
  try { const t = await kv('readonly', s => s.get('memoire')); if (t) remplacer(JSON.parse(t)) } catch (e) { console.warn('mémoire', e) }
  navigator.storage?.persist?.()
}
export function remplacer(o) {
  const n = neuf()
  M = { ...n, ...o, profil: { ...n.profil, ...o.profil }, reglages: { ...n.reglages, ...o.reglages } }
}
addEventListener('pagehide', ecrire)
document.addEventListener('visibilitychange', () => { if (document.hidden) ecrire() })

// ───── petits outils ─────
export const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
export const jour = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const debutJour = t => { const d = new Date(t); d.setHours(4, 0, 0, 0); return +d }

// ───── conversations ─────
export function nouveauChat(o = {}) { const c = { id: id(), type: 'libre', titre: '', cree: Date.now(), maj: Date.now(), messages: [], resume: '', bilan: 0, ...o }; M.chats.unshift(c); return c }
export const chat = i => M.chats.find(c => c.id === i)
export const lecon = i => M.lecons.find(l => l.id === i)
function alleger() {
  // les vieilles conversations gardent leur titre et leur résumé, pas tous leurs messages
  M.chats.sort((a, b) => b.maj - a.maj)
  M.chats.slice(80).forEach(c => { if (c.messages.length > 6) c.messages = c.messages.slice(-6) })
  M.chats = M.chats.slice(0, 300)
  M.fautes = M.fautes.slice(0, 400); M.cartes = M.cartes.slice(0, 200); M.mots = M.mots.slice(0, 400)
}

// ───── maîtrise des points d'anglais ─────
const point = n => (M.notions[n] ||= { ok: 0, faux: 0, force: .5, faute: 0, vu: 0, joursOk: [] })
export function reussite(n, poids = 1) {
  if (!NOTIONS[n]) return
  const p = point(n), j = jour()
  p.ok++; p.vu = Date.now(); p.force = Math.min(1, p.force + (1 - p.force) * .16 * poids)
  if (!p.joursOk.includes(j)) p.joursOk = [...p.joursOk, j].slice(-6)
}
export function rate(n, gravite = 2) {
  if (!NOTIONS[n]) return
  const p = point(n)
  p.faux++; p.vu = p.faute = Date.now(); p.force = Math.max(0, p.force * (1 - .1 - gravite * .07))
}
/** 'acquis' | 'progres' | 'travail' : trois réussites sur des jours différents pour qu'un point soit acquis */
export function etatPoint(n) {
  const p = M.notions[n]
  if (!p) return ''
  if (p.force >= .72 && p.joursOk.length >= 3) return 'acquis'
  return p.faux >= 2 && p.force < .55 ? 'travail' : 'progres'
}
export const points = () => Object.keys(M.notions).filter(n => NOTIONS[n]).sort((a, b) => M.notions[a].force - M.notions[b].force)
/** les points que Sam doit faire pratiquer : les plus fragiles vus récemment */
export const cibles = (max = 3) => points().filter(n => M.notions[n].faux && etatPoint(n) !== 'acquis' && Date.now() - M.notions[n].vu < 30 * JOUR).slice(0, max)
export const ciblesTexte = () => cibles().map(n => faire(n)).filter(Boolean)
export const fautesDe = n => M.fautes.filter(f => f.notion === n)

/** Un point mérite sa leçon : trois fautes en deux semaines, pas de leçon en attente dessus, pas plus de deux d'avance. */
export function leconUtile() {
  const attente = M.lecons.filter(l => ['encours', 'prete', 'commencee'].includes(l.etat))
  if (attente.filter(l => l.auto && l.etat !== 'commencee').length >= 2) return null
  const t = Date.now()
  return points().map(n => ({ n, f: fautesDe(n).filter(f => t - f.t < 14 * JOUR) }))
    .filter(({ n, f }) => f.length >= 3 && !['vocabulaire', 'orthographe', 'registre'].includes(n)
      && !attente.some(l => l.notion === n) && !M.lecons.some(l => l.notion === n && t - (l.finie || l.cree) < 6 * JOUR))
    .sort((a, b) => b.f.length - a.f.length)[0]?.n || null
}

// ───── ce que le correcteur a trouvé ─────
export function apprendre(message, c, chatId) {
  const t = Date.now(), j = jour()
  const vraies = (c.erreurs || []).filter(e => e.type !== 'frappe')
  const d = (M.jours[j] ||= [0, 0]); d[0]++; if (!vraies.length && !c.francais) d[1]++
  if (NIVEAUX.includes(c.niveau)) { M.profil.niveaux = [...M.profil.niveaux, NIVEAUX.indexOf(c.niveau)].slice(-14); majNiveau() }
  M.heures = [...M.heures, new Date().getHours() + new Date().getMinutes() / 60].slice(-40)
  const ratees = new Set(vraies.map(e => e.notion))
  for (const e of vraies) {
    rate(e.notion, e.gravite)
    M.fautes.unshift({ id: id(), t, notion: e.notion, faux: e.faux, juste: e.juste, phrase: message, corrige: c.corrige, explication: e.explication, chat: chatId })
  }
  for (const n of new Set(c.reussites || [])) if (!ratees.has(n)) reussite(n)
  // une phrase courte et fautive revient les jours suivants, à réécrire de mémoire
  const pire = vraies.sort((a, b) => (b.gravite || 2) - (a.gravite || 2))[0]
  const p = c.phrase
  if ((pire || c.francais) && p?.en && p?.fr && p.en.split(/\s+/).length <= 16 && !M.cartes.some(k => egal(k.en, p.en) || egal(k.fr, p.fr)))
    M.cartes.unshift({ id: id(), en: p.en, fr: p.fr, notion: pire?.notion || '', faux: p.faux || '', etape: 0, due: debutJour(t + INTERVALLES[0] * JOUR) })
  alleger()
}
function majNiveau() {
  const l = [...M.profil.niveaux].sort((a, b) => a - b)
  if (l.length >= 3) M.profil.niveau = NIVEAUX[l[Math.floor(l.length / 2)]]
}

// ───── phrases à réécrire ─────
export const cartesDues = (t = Date.now()) => M.cartes.filter(k => k.due <= t).sort((a, b) => a.due - b.due)
export function noterCarte(k, juste) {
  if (k.notion) juste ? reussite(k.notion, 1.4) : rate(k.notion, 1)
  if (!juste) { k.etape = 0; k.due = debutJour(Date.now() + JOUR); return }
  k.etape++
  if (k.etape >= INTERVALLES.length) M.cartes = M.cartes.filter(x => x !== k)
  else k.due = debutJour(Date.now() + INTERVALLES[k.etape] * JOUR)
}

// ───── comparer deux phrases : majuscules, ponctuation et contractions ne comptent pas ─────
const LONGUES = [[/\bcan't\b/g, 'can not'], [/\bcannot\b/g, 'can not'], [/\bwon't\b/g, 'will not'], [/n't\b/g, ' not'], [/\bi'm\b/g, 'i am'], [/'re\b/g, ' are'], [/'ve\b/g, ' have'], [/'ll\b/g, ' will'],
  [/\b(it|he|she|that|there|what|where|who|how)'s\b/g, '$1 is'], [/\blet's\b/g, 'let us'], [/'d\b/g, ' would'], [/\bgonna\b/g, 'going to'], [/\bwanna\b/g, 'want to'], [/\bok\b/g, 'okay']]
export function lisse(t) {
  t = String(t || '').toLowerCase().replace(/[’‘`´]/g, "'")
  for (const [a, b] of LONGUES) t = t.replace(a, b)
  return t.replace(/[^\p{L}\p{N}' ]+/gu, ' ').replace(/\s+/g, ' ').trim()
}
export const egal = (a, b) => lisse(a) === lisse(b)

// ───── rappel du jour : à l'heure où tu pratiques d'habitude (19 h au début) ─────
export function heureHabituelle() {
  if (M.heures.length < 6) return 19
  const l = [...M.heures].sort((a, b) => a - b), h = Math.round(l[Math.floor(l.length / 2)] * 4) / 4
  return Math.min(21.5, Math.max(8.5, h))
}
export function rappels() {
  const h = heureHabituelle(), t = Date.now(), plan = []
  for (let i = 0; i < 7; i++) {
    const d = new Date(); d.setDate(d.getDate() + i); d.setHours(Math.floor(h), (h % 1) * 60, 0, 0)
    if (+d < t + 60000 || (i === 0 && M.jours[jour()]?.[0])) continue
    const dues = cartesDues(+d).length, a = M.accroches[i % Math.max(1, M.accroches.length)]
    plan.push(dues >= 3 && i % 2 === 1
      ? { at: +d, titre: 'Small Talk', texte: `${dues} phrases à réécrire de mémoire. Deux minutes.` }
      : { at: +d, titre: 'Sam', texte: a?.en || 'Hey! How was your day?' })
  }
  return plan
}
export const sansFaute = (jours = 7) => { let n = 0, ok = 0; for (let i = 0; i < jours; i++) { const j = M.jours[jour(Date.now() - i * JOUR)]; if (j) { n += j[0]; ok += j[1] } } return { n, ok } }
