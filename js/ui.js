// Outils d'écran communs : navigation, icônes, feuille du bas, bande de saisie, texte anglais à toucher.
import { M, noter, id } from './memoire.js'
import { dire, taire, traduire, Panne } from './ia.js'
import { esc, typo, typoSam, fra, corrigee, ecart } from './stylo.js'

export const main = document.getElementById('main')
export { esc, typo, fra }
export const el = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild }
const T = {
  retour: 'M15 5l-7 7 7 7', va: 'M9 5l7 7-7 7', monter: 'M12 19V5M5.5 11.5L12 5l6.5 6.5', croix: 'M6 6l12 12M18 6L6 18',
  son: 'M4 10v4h3.5L12 18V6L7.5 10zM15.5 9.2a4 4 0 010 5.6M18 6.8a7.4 7.4 0 010 10.4', stylo: 'M4 20l1.2-4.6L16.4 4.2a1.9 1.9 0 012.7 0l.7.7a1.9 1.9 0 010 2.7L8.6 18.8zM14.4 6.2l3.4 3.4',
  lecon: 'M6 3.5h8.5L19 8v12.5H6zM14.5 3.5V8H19M9 12.5h7M9 16h5', bulle: 'M4 5h16v11h-8.5L7 20v-4H4z', autre: 'M19.5 12a7.5 7.5 0 11-2.2-5.3L19.5 9M19.5 4.5V9H15', carnet: 'M7 3.5h11a1 1 0 011 1v15a1 1 0 01-1 1H7a1 1 0 01-1-1v-15a1 1 0 011-1zM3.8 8H8M3.8 12H8M3.8 16H8M12 8.5h3.5',
  regler: 'M4 7.5h9M17.5 7.5H20M4 16.5h2.5M11 16.5h9M15.2 5.2a2.3 2.3 0 100 4.6 2.3 2.3 0 000-4.6zM8.8 14.2a2.3 2.3 0 100 4.6 2.3 2.3 0 000-4.6z', plus: 'M12 5v14M5 12h14',
}
export const ic = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${T[n]}"/></svg>`

// ───── navigation (le geste « retour » de l'iPhone marche) ─────
const ecrans = {}
export const ecran = (nom, f) => { ecrans[nom] = f }
export let ici = { nom: '', p: {} }
let partir = null
function montrer(e, sens) {
  const faire = () => { partir?.(); fermerFeuille(true); taire(); ici = e; main.replaceChildren(); partir = ecrans[e.nom](e.p) || null }
  document.documentElement.dataset.sens = sens
  if (Date.now() - ditA > 600) doux.hidden = true // le message bref appartient à l'écran qu'on quitte
  if (!sens || !document.startViewTransition || document.hidden) return faire()
  document.startViewTransition(faire)
}
export function aller(nom, p = {}, remplacer) {
  const e = { nom, p, n: (history.state?.n || 0) + (remplacer ? 0 : 1) }
  history[remplacer ? 'replaceState' : 'pushState'](e, '')
  montrer(e, remplacer ? '' : 'avant')
}
export const retour = () => history.state?.n ? history.back() : aller('accueil', {}, true)
export const rafraichir = () => { const y = main.querySelector('.defile')?.scrollTop || 0; montrer(ici, ''); const d = main.querySelector('.defile'); if (d) d.scrollTop = y }
/** même écran, étape d'après */
export const suivant = () => montrer(ici, 'avant')
let dernierN = 0
addEventListener('popstate', e => { const s = e.state || { nom: 'accueil', p: {}, n: 0 }; montrer(s, s.n >= dernierN ? 'avant' : 'arriere'); dernierN = s.n })
export const depart = () => { const e = { nom: 'accueil', p: {}, n: 0 }; history.replaceState(e, ''); montrer(e, '') }
const pousser = history.pushState.bind(history); history.pushState = (s, ...r) => { dernierN = s?.n || 0; pousser(s, ...r) }

export function tete(titre, { droite = '', surDroite } = {}) {
  const t = el(`<header class="tete"><button class="rond" aria-label="Retour">${ic('retour')}</button><h2>${esc(titre)}</h2>${droite}</header>`)
  t.firstElementChild.onclick = retour
  if (surDroite) t.lastElementChild.onclick = surDroite
  return t
}
export const ligne = (icone, titre, sous, clic, classe = '') => { const b = el(`<button class="ligne ${classe}">${icone ? ic(icone) : ''}<span class="t"><b>${titre}</b>${sous ? `<small>${sous}</small>` : ''}</span>${ic('va', 'va')}</button>`); b.onclick = clic; return b }

// ───── feuille du bas ─────
const voile = document.getElementById('voile'), feuille = document.getElementById('feuille')
let surFermer = null
export function ouvrirFeuille(noeud, fermer) { doux.hidden = true; surFermer?.(); surFermer = fermer || null; feuille.replaceChildren(...[noeud].flat()); voile.hidden = feuille.hidden = false; document.activeElement?.blur(); return feuille }
export function fermerFeuille(sec) {
  if (feuille.hidden) return
  surFermer?.(); surFermer = null; voile.hidden = true
  if (sec) { feuille.hidden = true; return }
  feuille.animate({ transform: 'translateY(100%)' }, { duration: 220, easing: 'ease-in' }).finished.then(() => { if (voile.hidden) feuille.hidden = true })
}
voile.onclick = () => fermerFeuille()
addEventListener('keydown', e => { if (e.key === 'Escape') fermerFeuille() })
let y0 = null
feuille.addEventListener('touchstart', e => { y0 = feuille.scrollTop <= 0 ? e.touches[0].clientY : null }, { passive: true })
feuille.addEventListener('touchmove', e => { if (y0 !== null) { const d = Math.max(0, e.touches[0].clientY - y0); feuille.style.transform = d > 8 ? `translateY(${d}px)` : '' } }, { passive: true })
feuille.addEventListener('touchend', e => { if (y0 === null) return; const d = e.changedTouches[0].clientY - y0; feuille.style.transform = ''; y0 = null; if (d > 90) fermerFeuille() })

const doux = document.getElementById('mot-doux'); let tDoux = 0, ditA = 0
export function dit(texte, { action, clic, duree = 3500 } = {}) {
  clearTimeout(tDoux); ditA = Date.now(); doux.replaceChildren(el(`<span>${esc(texte)}</span>`))
  if (action) { const b = el(`<button>${esc(action)}</button>`); b.onclick = () => { doux.hidden = true; clic() }; doux.append(b) }
  doux.hidden = false; tDoux = setTimeout(() => { doux.hidden = true }, duree)
}
export const enClair = e => e instanceof Panne ? (e.message === 'code' ? 'Le code n’est plus bon.' : e.message) : 'Quelque chose a coincé.'

// ───── la bande où tu écris ─────
export function saisie({ invite, envoyer, surTexte, court }) {
  const b = el(`<form class="saisie bande"><textarea rows="1" lang="en" placeholder="${esc(invite)}" aria-label="${esc(invite)}" autocapitalize="sentences" autocorrect="off" autocomplete="off" spellcheck="false" enterkeyhint="send" maxlength="1500"></textarea><button class="envoyer" aria-label="Envoyer" disabled>${ic('monter')}</button></form>`)
  const [t, o] = b.children
  const taille = () => { t.style.height = '44px'; t.style.height = Math.min(176, t.scrollHeight) + 'px'; o.disabled = !t.value.trim() || b.occupe }
  t.oninput = () => { taille(); surTexte?.(t.value) }
  b.vider = () => { t.value = ''; taille() }
  b.occuper = v => { b.occupe = v; taille() }
  b.champ = t
  b.onsubmit = e => { e.preventDefault(); const v = t.value.trim(); if (!v || b.occupe) return; if (!court) b.vider(); envoyer(v) }
  t.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); b.requestSubmit() } }
  // l'appui sur « envoyer » ne doit pas fermer le clavier
  o.onpointerdown = e => e.preventDefault()
  return b
}

// ───── texte anglais : chaque mot se touche pour voir son sens ─────
export const enMots = t => typoSam(t).split(/(\s+)/).map(m => m.trim() ? `<span>${esc(m)}</span>` : m).join('')
const cache = new Map()
export function sens(o) {
  // o : message ou question, garde sa traduction avec lui
  if (o.tr) return Promise.resolve(o.tr)
  const cle = o.t || o.en
  if (!cache.has(cle)) cache.set(cle, traduire(cle).then(r => { o.tr = { fr: String(r.fr || ''), mots: (r.mots || []).filter(m => m?.en && m?.fr).map(m => ({ en: String(m.en), fr: String(m.fr) })) }; noter(); return o.tr }).finally(() => cache.delete(cle)))
  return cache.get(cle)
}
const nu = t => t.toLowerCase().replace(/’/g, "'").replace(/[^\p{L}\p{N}']/gu, '')
function trouver(texte, rang, mots) {
  const l = texte.split(/\s+/).filter(Boolean).map(nu); let i = 0
  for (const m of mots) {
    const k = m.en.split(/\s+/).map(nu).filter(Boolean)
    for (let j = i; j <= l.length - k.length; j++) if (k.every((x, n) => l[j + n] === x)) { if (rang >= j && rang < j + k.length) return m; i = j + k.length; break }
  }
  return mots.find(m => m.en.split(/\s+/).map(nu).includes(l[rang])) || null
}
export function motsTouchables(p, o) {
  p.addEventListener('click', async e => {
    const s = e.target.closest('span'); if (!s || !p.contains(s) || !s.textContent.trim()) return
    const rang = [...p.querySelectorAll('span')].indexOf(s), texte = o.t || o.en, seul = s.textContent.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
    const f = el(`<div style="display:grid;gap:14px"><p class="en" lang="en">${esc(seul)}</p><p class="sens"><svg class="ondule" viewBox="0 0 54 12"><path pathLength="1" d="M1 6q6.5-8 13 0t13 0 13 0 13 0"/></svg></p><p class="phrase"></p><div class="actions"></div></div>`)
    ouvrirFeuille(f)
    const [en, fr, phrase, actions] = f.children
    const bEcoute = el(`<button class="lien">${ic('son')}Écouter</button>`); bEcoute.onclick = () => dire(en.textContent); actions.append(bEcoute)
    try {
      const tr = await sens(o), m = trouver(typoSam(texte), rang, tr.mots)
      en.textContent = m?.en.replace(/[.,!?;:]+$/, '') || seul; fr.textContent = typo(m?.fr || 'Voir la phrase entière'); phrase.textContent = typo(tr.fr)
      if (m) {
        const deja = () => M.mots.some(x => x.en.toLowerCase() === en.textContent.toLowerCase())
        const b = el(`<button class="lien">${ic('plus')}<span></span></button>`), ecrire = () => { b.lastElementChild.textContent = deja() ? 'Gardé dans ton carnet' : 'Garder ce mot' }
        b.onclick = () => { if (!deja()) { M.mots.unshift({ id: id(), en: en.textContent, fr: m.fr, phrase: texte.slice(0, 200), t: Date.now() }); noter() } ecrire() }
        ecrire(); actions.append(b)
      }
    } catch (err) { fr.textContent = enClair(err) }
  })
}
export function bEcouter(texte) {
  let n = 0
  const b = el(`<button class="lien">${ic('son')}<span>Écouter</span></button>`)
  // deuxième appui : plus lentement
  b.onclick = () => { const lent = n++ % 2 === 1; b.lastElementChild.textContent = lent ? 'Lentement' : 'Écouter'; dire(texte, lent, () => { b.lastElementChild.textContent = 'Plus lentement' }) }
  return b
}
export const paire = (faux, juste) => `<span class="paire">${faux ? `<s>${esc(faux)}<svg class="trait" viewBox="0 0 100 10" preserveAspectRatio="none"><path pathLength="1" d="M0 6.2 C 18 3.4, 34 7.6, 52 5 S 84 3.6, 100 5.6"/></svg></s>` : ''}${juste ? `<span class="note" lang="en">${esc(juste)}</span>` : ''}</span>`
export const attente = '<svg class="ondule" viewBox="0 0 54 12" role="img" aria-label="Sam écrit"><path pathLength="1" d="M1 6q6.5-8 13 0t13 0 13 0 13 0"/></svg>'
const BRAVOS = ['Spot on!', 'Perfect!', 'Lovely!', 'Well done!', 'Great!', 'Brilliant!', 'Nailed it!']
export const bravo = (graine = 0, ecrit, texte) => `<span class="bravo${ecrit ? ' ecrit' : ''}"><svg viewBox="0 0 21 19"><path pathLength="1" d="M2 11.5 L7.5 17 C 10 10, 14 5, 19.5 1.5"/></svg><span lang="en">${texte || BRAVOS[graine % BRAVOS.length]}</span></span>`
export { corrigee, ecart }
