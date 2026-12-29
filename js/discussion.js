// Discuter avec Sam. Ta phrase part à deux IA en même temps : Sam répond au sens, le correcteur passe son stylo.
import { M, noter, id, apprendre, nouveauChat, chat, lecon, egal, reussite, NIVEAUX } from './memoire.js'
import { parler, enseigner, corriger, verifier, preparer } from './ia.js'
import { nom } from './notions.js'
import { main, el, esc, fra, typo, ic, tete, saisie, ecran, aller, ici, retour, enMots, motsTouchables, sens, bEcouter, enClair, corrigee, attente, bravo, paire, dit, ouvrirFeuille } from './ui.js'
import { tropChange, dureeTotale, typoSam } from './stylo.js'
import { penserLecon, faireBilan, commander, titreLecon } from './fond.js'

const vues = new Map()                          // message → son élément à l'écran, s'il est affiché
const enVol = new Set()                         // messages en cours de traitement
const caches = new Set() // corrections cachées pendant la réécriture : jamais enregistré, sinon elles le resteraient si l'appli se ferme
const redessiner = m => vues.get(m.id)?.dessiner()

// ───── un message de Sam ─────
function vueSam(m, dernier) {
  const v = el('<div class="sam"></div>')
  v.dessiner = () => {
    if (!m.t && !m.panne) { v.innerHTML = attente; return }
    if (m.panne) {
      v.innerHTML = `<p class="panne">${esc(m.panne)}</p>`
      const b = el('<button class="lien">Réessayer</button>'); b.onclick = () => { const c = chatDe(m), a = c.messages[c.messages.indexOf(m) - 1]; repondre(c, m); if (a?.panneC) passerStylo(c, a) }; v.append(b); return
    }
    const p = el(`<p lang="en">${m.fini ? enMots(m.t) : esc(typoSam(m.t))}</p>`); v.replaceChildren(p)
    if (!m.fini) return
    motsTouchables(p, m)
    if (m.montre) v.append(el(`<p class="fr">${m.tr ? fra(m.tr.fr) : '…'}</p>`))
    if (dernier()) {
      const a = el('<div class="actions"></div>'); a.append(bEcouter(m.t))
      const b = el(`<button class="lien">${m.montre ? 'Cacher' : 'Traduire'}</button>`)
      b.onclick = async () => { m.montre = !m.montre; v.dessiner(); if (m.montre && !m.tr) { try { await sens(m) } catch (e) { m.montre = false; dit(enClair(e)) } v.dessiner() } descendre() }
      a.append(b); v.append(a)
    }
    if (m.moteur === 'groq' && dernier()) v.append(el('<p class="secours">Réponse de Groq : Claude se repose.</p>'))
  }
  return v
}
const chatDe = m => M.chats.find(c => c.messages.includes(m))

// ───── ton message, corrigé au stylo ─────
export function vueMoi(m, { neuf, leconDe, seul } = {}) {
  const v = el('<div class="moi"></div>')
  let ecrire = false
  v.ecrire = () => { ecrire = true; v.dessiner() }
  v.dessiner = () => {
    const c = m.c, rate = c && c.corrige && !c.question && !egalStrict(m.t, c.corrige)
    const refait = c?.francais || (rate && tropChange(m.t, c.corrige))
    let html = esc(m.t), pied = ''
    if (rate && !refait) html = corrigee(m.t, c.corrige)
    const notee = rate && !refait && html.includes('class="note"')
    v.innerHTML = `<div class="bande${notee ? ' notee' : ''}${ecrire ? ' ecrit' : ''}${caches.has(m.id) ? ' cache' : ''}" lang="en">${html}</div>`
    const p = el('<div class="pied"></div>')
    if (enVol.has(m.id) && !c) { p.innerHTML = '<div class="relit" role="img" aria-label="Correction en cours"></div>'; v.append(p); return }
    if (m.panneC) {
      const c = chatDe(m), apres = c?.messages[c.messages.indexOf(m) + 1]
      if (apres?.panne) return // déjà dit par la réponse, son bouton relance les deux
      p.append(el(`<span class="fr">${esc(m.panneC)} </span>`)); const b = el('<button class="lien">Corriger maintenant</button>'); b.onclick = () => passerStylo(chatDe(m), m); p.append(b); v.append(p); return
    }
    if (!c || c.question) return
    const vraies = c.erreurs.filter(e => e.type !== 'frappe')
    if (refait) p.append(el(`<p>${c.francais ? 'En anglais :' : 'Plutôt :'} <span class="note" style="white-space:normal;font-size:20px;line-height:1.35" lang="en">${esc(c.corrige)}</span></p>`))
    else if (!vraies.length && !rate) p.innerHTML = bravo(m.id.charCodeAt(m.id.length - 1), ecrire)
    const montrees = m.tout ? vraies : vraies.slice(0, 1)
    for (const [i, e] of montrees.entries()) if (e.explication) p.append(el(`<div class="${i || refait ? 'detail' : ''}">${montrees.length > 1 || refait ? paire(e.faux, e.juste) : ''}<p>${fra(e.explication)}</p></div>`))
    if (c.naturel && !c.francais && (m.tout || !vraies.length) && !egal(c.naturel, c.corrige)) p.append(el(`<div class="${vraies.length ? 'natif' : 'detail'}"><p class="fr">Un Anglais dirait plutôt :</p><p lang="en">${esc(c.naturel)}</p></div>`))
    if (!seul) {
      const a = el('<div class="actions"></div>')
      const reste = vraies.length - 1 + (vraies.length && c.naturel && !egal(c.naturel, c.corrige) ? 1 : 0)
      if (reste > 0) { const b = el(`<button class="lien">${m.tout ? 'Réduire' : vraies.length > 1 ? `Voir les ${vraies.length} explications` : 'Dire mieux'}</button>`); b.onclick = () => { m.tout = !m.tout; ecrire = false; v.dessiner() }; a.append(b) }
      if (c.phrase && !leconDe) { const b = el(`<button class="lien">${m.refait ? 'Réécrite' : 'Réécrire'}</button>`); b.disabled = !!m.refait; b.onclick = () => reecrire(m); a.append(b) }
      if (a.children.length) p.append(a)
    }
    if (p.childNodes.length) v.append(p)
  }
  if (neuf) v.classList.add('arrive')
  v.dessiner()
  return v
}
// la ponctuation de fin et la majuscule du premier mot ne comptent pas dans une discussion
const egalStrict = (a, b) => { const n = t => t.trim().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').replace(/[.!?…]+$/, '').replace(/^./, x => x.toLowerCase()); return n(a) === n(b) }

// ───── envoyer ─────
export async function envoyer(c, texte) {
  const l = c.lecon && lecon(c.lecon)
  const m = { id: id(), r: 'moi', t: texte, at: Date.now() }
  c.messages.push(m); c.maj = Date.now(); noter()
  ajouter(m, c, true)
  const rep = { id: id(), r: 'sam', t: '', at: Date.now() }
  c.messages.push(rep); ajouter(rep, c)
  await Promise.all([passerStylo(c, m, l), repondre(c, rep, l)])
  if (!l) faireBilan(c)
}
async function repondre(c, rep, l = c.lecon && lecon(c.lecon)) {
  rep.panne = ''; rep.t = ''; rep.fini = false; redessiner(rep)
  // la réponse en cours n'est pas dans le fil envoyé à l'IA (texte vide)
  try {
    const r = await (l ? enseigner(c, l, t => suite(t)) : parler(c, t => suite(t)))
    rep.t = nettoyer(r.t); rep.moteur = r.moteur; rep.fini = true
  } catch (e) { rep.panne = enClair(e); rep.t = ''; const a = c.messages[c.messages.indexOf(rep) - 1]; if (a) redessiner(a) }
  function suite(t) { rep.t = nettoyer(t); const v = vues.get(rep.id); if (v) { v.dessiner(); descendre() } }
  c.maj = Date.now(); noter(); redessiner(rep); descendre()
}
const nettoyer = t => t.replace(/^\s*SAM:\s*/i, '').replace(/[*_`#]+/g, '')
async function passerStylo(c, m, l = c.lecon && lecon(c.lecon)) {
  enVol.add(m.id); m.panneC = ''; redessiner(m)
  let tot = false
  try {
    const r = await corriger(m, c, t => {
      // la phrase juste arrive avant les explications : le stylo commence tout de suite
      const j = !tot && t.match(/"corrige"\s*:\s*("(?:[^"\\]|\\.)*")\s*,/); if (!j) return
      tot = true; try { m.tot = JSON.parse(j[1]) } catch { /* attendre la fin */ }
    }, l)
    delete m.tot; m.c = r; enVol.delete(m.id)
    if (!r.question) apprendre(m.t, r, c.id)
    if (l) avancer(l, r)
    const nouvelle = l && !r.lecon ? null : penserLecon(r)
    noter()
    const v = vues.get(m.id); if (v) { v.ecrire(); descendre() }
    if (nouvelle) setTimeout(() => dit(nouvelle.auto ? `Tu bloques souvent sur « ${titreLecon(nouvelle)} » : je te prépare une leçon.` : `Je prépare ta leçon « ${titreLecon(nouvelle)} ».`, { duree: 5500 }), v ? dureeTotale(v.innerHTML) : 0)
  } catch (e) { enVol.delete(m.id); m.panneC = enClair(e); noter(); redessiner(m) }
}
function avancer(l, r) {
  if (r.reussites.includes(l.notion) || (!l.notion && !r.erreurs.some(e => e.type !== 'frappe'))) if (!r.erreurs.some(e => e.notion === l.notion && l.notion)) l.reussites++
  document.dispatchEvent(new CustomEvent('lecon-avance', { detail: l }))
}

// ───── réécrire une phrase de mémoire ─────
let consigne = null
function reecrire(m) {
  const barre = main.querySelector('.saisie'); if (!barre) return
  consigne?.fin()
  caches.add(m.id); redessiner(m)
  const h = el(`<div class="consigne"><p><small>De mémoire, en anglais</small>${fra(m.c.phrase.fr)}</p><button class="rond" aria-label="Annuler">${ic('croix')}</button></div>`)
  const fin = () => { caches.delete(m.id); h.remove(); barre.style.display = ''; b.remove(); redessiner(m); consigne = null }
  const b = saisie({ invite: 'Réécris-la', court: true, envoyer: async t => {
    b.occuper(true)
    const p = m.c.phrase; let r = { ok: egal(t, p.en) }
    if (!r.ok) try { r = await verifier(p.fr, p.en, t, m.c.erreurs[0]?.notion) } catch (e) { b.occuper(false); return dit(enClair(e)) }
    if (r.ok) { if (m.c.erreurs[0]) reussite(m.c.erreurs[0].notion, 1.3); m.refait = true; noter(); fin(); dit('C’est ça ! Elle reviendra demain.') }
    else { b.occuper(false); b.champ.select(); caches.delete(m.id); redessiner(m); dit(typo(r.explication) || `La bonne phrase\u00a0: ${p.en}`, { duree: 6000 }) }
  } })
  h.lastElementChild.onclick = fin
  barre.style.display = 'none'; barre.before(h, b); b.champ.focus(); consigne = { fin }
}

// ───── le fil ─────
let filActif = null
const descendre = force => { if (!filActif) return; const f = filActif; if (force || f.scrollHeight - f.scrollTop - f.clientHeight < 190) requestAnimationFrame(() => f.scrollTo({ top: f.scrollHeight, behavior: force === 'sec' ? 'instant' : 'smooth' })) }
function ajouter(m, c, neuf) {
  if (!filActif || filActif.chat !== c.id) return
  const avant = [...vues.values()].at(-1)
  const v = m.r === 'moi' ? vueMoi(m, { neuf, leconDe: c.lecon }) : vueSam(m, () => c.messages.at(-1) === m)
  vues.set(m.id, v); filActif.append(v); if (m.r !== 'moi') v.dessiner()
  // les boutons « Écouter, Traduire » ne restent que sous le dernier message
  avant?.dessiner?.(); descendre(true)
}
/** pose une conversation dans la page : fil + bande de saisie ; rend de quoi la quitter */
export function poserFil(c, { invite = 'Réponds en anglais', apres } = {}) {
  const f = el('<div class="defile fil"><div class="pousse"></div></div>'); f.chat = c.id; filActif = f; vues.clear()
  const b = saisie({ invite, envoyer: t => envoyer(c, t) })
  main.append(f); apres && main.append(apres); main.append(b)
  c.messages = c.messages.filter(m => m.t || m.panne || m === c.messages.at(-1))
  for (const m of c.messages) { const v = m.r === 'moi' ? vueMoi(m, { leconDe: c.lecon }) : vueSam(m, () => c.messages.at(-1) === m); vues.set(m.id, v); f.append(v); if (m.r !== 'moi') v.dessiner() }
  descendre('sec'); preparer()
  // appli fermée en pleine réponse : on reprend là où ça s'était arrêté
  const der = c.messages.at(-1)
  if (der && der.r === 'moi') { const rep = { id: id(), r: 'sam', t: '', at: Date.now() }; c.messages.push(rep); ajouter(rep, c); repondre(c, rep) }
  else if (der && der.r === 'sam' && !der.fini && !der.panne && !enVol.size) repondre(c, der)
  const moi = c.messages.filter(m => m.r === 'moi').at(-1)
  if (moi && !moi.c && !moi.panneC && !enVol.has(moi.id)) passerStylo(c, moi)
  return () => { if (filActif === f) { filActif = null; vues.clear() } consigne = null; if (!c.lecon) faireBilan(c, 2) }
}

ecran('chat', p => {
  const c = chat(p.id); if (!c) { queueMicrotask(() => aller('accueil', {}, true)); return }
  main.append(tete(c.titre || 'Discussion'))
  const quitter = poserFil(c)
  if (p.premier) { const t = p.premier; delete p.premier; history.replaceState({ ...history.state, p: { id: p.id } }, ''); envoyer(c, t) }
  return quitter
})
/** une question de Sam, ta première réponse : la conversation commence */
export function commencer(accroche, texte) {
  const c = nouveauChat({ messages: [{ id: id(), r: 'sam', t: accroche.en, at: Date.now(), fini: true, tr: accroche.tr }] })
  noter(); aller('chat', { id: c.id, premier: texte })
}
export { ouvrirFeuille, commander, nom, NIVEAUX, ici, retour }
