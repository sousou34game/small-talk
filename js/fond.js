// Ce qui se passe derrière : leçons préparées par Claude, bilan des conversations, copie sur le PC, notifications.
import { M, noter, id, leconUtile, lecon, remplacer, ecrire, surChangement, rappels, chat } from './memoire.js'
import { poster, lire, lireJson, demandeLecon, verifierLecon, bilan, code } from './ia.js'
import { nom, NOTIONS } from './notions.js'
import { dit, aller, ici, rafraichir } from './ui.js'

// ───── leçons en arrière-plan ─────
const vivantes = ['encours', 'prete', 'commencee']
export const titreLecon = l => l.script?.titre || (l.notion ? nom(l.notion) : l.sujet)
export function commander({ notion = '', sujet = '', auto = false }) {
  const deja = M.lecons.find(l => vivantes.includes(l.etat) && (notion ? l.notion === notion : l.sujet.toLowerCase() === sujet.toLowerCase()))
  if (deja) return deja
  const l = { id: id(), notion, sujet: sujet || nom(notion), auto, etat: 'encours', cree: Date.now(), cle: 'lecon-' + id(), essais: 0, etape: 'regle', exo: 0, justes: 0, reussites: 0, but: 5, chat: '' }
  M.lecons.unshift(l); noter(); envoyer(l); suivre()
  return l
}
async function envoyer(l) {
  const t = l.notion ? nom(l.notion) : l.sujet
  try { await poster('/ia/fond', { cle: l.cle, ...demandeLecon(l), notif: { titre: 'Ta leçon est prête', texte: `${t}. Huit minutes, à partir de tes propres phrases.` } }) } catch { /* hors ligne : renvoyée au prochain tour */ }
}
let tour = 0
export function suivre() { clearTimeout(tour); if (M.lecons.some(l => l.etat === 'encours')) tour = setTimeout(regarder, 3500) }
async function regarder() {
  for (const l of M.lecons.filter(l => l.etat === 'encours')) {
    let r; try { r = await (await lire('/ia/fond?cle=' + l.cle)).json() } catch { continue }
    if (r.etat === 'inconnu') { envoyer(l); continue }                       // serveur redémarré : on redemande
    if (r.etat === 'encours') continue
    const s = r.etat === 'pret' ? verifierLecon(lireJson(r.t)) : null
    if (s) { l.script = s; l.moteur = r.moteur; l.etat = 'prete'; noter(); if (!document.hidden) { dit(`Ta leçon « ${s.titre} » est prête.`, { action: 'Ouvrir', clic: () => aller('lecon', { id: l.id }), duree: 7000 }); if (['accueil', 'carnet'].includes(ici.nom)) rafraichir() } }
    else if (++l.essais < 3) { l.cle = 'lecon-' + id(); noter(); envoyer(l) }
    else { l.etat = 'ratee'; noter() }
  }
  suivre()
}
export const relancer = l => { Object.assign(l, { etat: 'encours', essais: 0, cle: 'lecon-' + id() }); noter(); envoyer(l); suivre() }
export const retirerLecon = i => { M.lecons = M.lecons.filter(l => l.id !== i); noter() }

/** après chaque correction : une leçon demandée, ou un point qui revient trop souvent */
export function penserLecon(c) {
  if (c.lecon) { const l = commander(c.lecon); return l.etat === 'encours' ? l : null }
  const n = leconUtile()
  return n ? commander({ notion: n, auto: true }) : null
}

// ───── bilan : ce que Sam retient, toutes les 6 phrases et en quittant une conversation ─────
const enCours = new Set()
export async function faireBilan(c, mini = 6) {
  const n = c.messages.filter(m => m.r === 'moi').length
  if (n - (c.bilan || 0) < mini || enCours.has(c.id)) return
  enCours.add(c.id)
  try {
    const j = await bilan(c), s = (v, k) => (typeof v === 'string' ? v.trim().slice(0, k) : '')
    c.bilan = n; c.resume = s(j.resume, 600) || c.resume
    if (c.type === 'libre' && s(j.titre, 60)) c.titre = s(j.titre, 60)
    if (Array.isArray(j.faits)) M.profil.faits = j.faits.map(f => s(f, 160)).filter(Boolean).slice(0, 14)
    const a = (Array.isArray(j.accroches) ? j.accroches : []).filter(x => s(x?.en) && s(x?.fr)).map(x => ({ en: s(x.en, 200), fr: s(x.fr, 240) }))
    if (a.length) M.accroches = a.slice(0, 5)
    noter()
  } catch { /* la prochaine fois */ } finally { enCours.delete(c.id) }
}

// ───── copie des progrès sur le PC ─────
let tCopie = 0, derniere = +localStorage.stCopie || 0
const copier = async () => {
  if (!code() || M.maj <= derniere || !M.chats.length) return
  const maj = M.maj
  try { if ((await poster('/garde', { nom: 'small-talk', maj, t: JSON.stringify(M) })).ok) localStorage.stCopie = derniere = maj } catch { /* plus tard */ }
}
surChangement(() => { clearTimeout(tCopie); tCopie = setTimeout(copier, 12000) })
document.addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(tCopie); copier() } })
/** à l'ouverture : une copie plus récente existe (nouveau téléphone, appli ouverte ailleurs) → on la reprend */
export async function retrouver() {
  try {
    const r = await (await lire('/garde?nom=small-talk')).json()
    if (r.ok && r.t && r.maj > M.maj + 1000) { remplacer(JSON.parse(r.t)); localStorage.stCopie = derniere = r.maj; await ecrire(); return true }
  } catch { /* pas de copie */ }
  return false
}

// ───── notifications ─────
const CLE = 'BL-QM0YVhMF9sP7U6uFkMUfTxJ5tzpCZJZVIUX6v4HAxzhrDR9bRxt5jgjwnj5lNutBAH42VY8zqd-QTWjAzI6w'
export const notifPossible = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
let sub = null
export const notifActive = () => M.reglages.notifs && notifPossible && Notification.permission === 'granted'
const envoyerNotif = (u, o) => poster('/notif/anglais' + u, o).then(r => r.json()).catch(() => ({ ok: false }))
const signe = plus => sub && code() ? envoyerNotif('', { sub, present: !document.hidden, plan: rappels(), ...plus }) : Promise.resolve({ ok: false })
async function abonner() {
  const reg = await navigator.serviceWorker.ready
  const s = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(CLE.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)) })
  sub = s.toJSON()
}
export async function basculerNotifs() {
  if (!notifPossible) return dit('Ouvre Small Talk depuis ton écran d’accueil : Partager, puis « Sur l’écran d’accueil ».', { duree: 5500 })
  if (notifActive()) {
    const e = sub?.endpoint; sub = null; M.reglages.notifs = false; noter(); if (e) envoyerNotif('/stop', { endpoint: e })
    try { await (await (await navigator.serviceWorker.ready).pushManager.getSubscription())?.unsubscribe() } catch { /* déjà coupé */ }
    return
  }
  // iOS : la demande doit partir de l'appui lui-même
  if (await Notification.requestPermission() !== 'granted') return dit('Autorise Small Talk dans Réglages, Notifications.', { duree: 5000 })
  M.reglages.notifs = true
  let r; try { await abonner(); r = await signe({ essai: true }) } catch { r = { ok: false } }
  if (!r.ok) { sub = null; M.reglages.notifs = false }
  noter(); dit(r.ok ? 'Un essai arrive dans 5 secondes.' : 'Les notifications ne se sont pas activées. Réessaie.')
}
export function brancherNotifs() {
  if (notifActive()) abonner().then(() => signe()).catch(() => {})
  document.addEventListener('visibilitychange', () => signe())
  setInterval(() => { if (!document.hidden) signe() }, 20000)
}
export { chat, lecon, NOTIONS }
