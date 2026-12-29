// Small Talk : accueil, carnet, réglages, démarrage.
import { M, charger, noter, cartesDues, points, etatPoint, fautesDe, sansFaute, chat, heureHabituelle, jour } from './memoire.js'
import { NOTIONS, nom } from './notions.js'
import { lire, preparer, code } from './ia.js'
import { main, el, esc, fra, ic, tete, ligne, saisie, ecran, aller, rafraichir, depart, ici, ouvrirFeuille, fermerFeuille, dit, enMots, motsTouchables, sens, bEcouter, enClair, paire, attente } from './ui.js'
import { commander, relancer, retirerLecon, suivre, titreLecon, retrouver, notifActive, notifPossible, basculerNotifs, brancherNotifs } from './fond.js'
import { commencer, vueMoi } from './discussion.js'
import './lecon.js'

// ───── accueil ─────
const PREMIERE = { en: 'Hi, I’m Sam! What did you do today?', fr: 'Salut, moi c’est Sam ! Tu as fait quoi aujourd’hui ?' }
const QUESTIONS = [
  { en: 'What did you do today?', fr: 'Tu as fait quoi aujourd’hui ?' },
  { en: 'What are you working on these days?', fr: 'Tu travailles sur quoi en ce moment ?' },
  { en: 'What did you have for dinner last night?', fr: 'Tu as mangé quoi hier soir ?' },
  { en: 'Who do you spend the most time with?', fr: 'Avec qui passes-tu le plus de temps ?' },
  { en: 'What does a normal day look like for you?', fr: 'À quoi ressemble une journée normale pour toi ?' },
  { en: 'What was the last film you watched?', fr: 'C’était quoi, le dernier film que tu as vu ?' },
  { en: 'If you could be anywhere tomorrow, where would you go?', fr: 'Si tu pouvais être n’importe où demain, tu irais où ?' },
  { en: 'What are you going to do next weekend?', fr: 'Tu vas faire quoi le week-end prochain ?' },
]
let rang = 0
const liste = () => {
  if (!M.chats.length) return [PREMIERE, ...QUESTIONS.slice(1)]
  const l = [...M.accroches, ...QUESTIONS].filter(q => !(M.posees || []).includes(q.en))
  return l.length ? l : QUESTIONS
}
// la première fois, une vraie copie corrigée explique l'appli mieux qu'un mode d'emploi
const EXEMPLE = { id: 'ex', r: 'moi', t: 'Yesterday I have go to the boulangerie with my brother', c: {
  corrige: 'Yesterday I went to the bakery with my brother', reussites: [], naturel: '', phrase: null, erreurs: [] } }

ecran('accueil', () => {
  const premier = !M.chats.length, l = liste(), q = l[rang % l.length]
  const h = el(`<header class="tete"><p class="marque" lang="en">small talk<svg viewBox="0 0 98 7" aria-hidden="true"><path d="M1 4.4C22 1.6 46 2 63 3.2S90 4.8 97 2.4"/></svg></p><button class="vers-carnet">${ic('carnet')}Carnet</button></header>`)
  h.lastElementChild.onclick = () => aller('carnet')
  const z = el('<div class="defile"><div class="air"></div></div>')
  const o = el(`<section class="ouverture"><h1 lang="en">${enMots(q.en)}</h1></section>`)
  motsTouchables(o.firstElementChild, q)
  const fr = el(`<p class="fr" ${q.vue ? '' : 'hidden'}>${fra(q.fr)}</p>`), a = el('<div class="actions"></div>')
  const tr = el(`<button class="lien">${q.vue ? 'Cacher' : 'Traduire'}</button>`)
  tr.onclick = () => { q.vue = !q.vue; fr.hidden = !q.vue; tr.textContent = q.vue ? 'Cacher' : 'Traduire' }
  const autre = el('<button class="lien">Autre question</button>'); autre.onclick = () => { rang++; rafraichir() }
  a.append(bEcouter(q.en), tr, autre); o.append(fr, a); z.append(o)
  if (premier) {
    const x = el('<section class="demo"><p>Écris comme tu peux. Un mot te manque\u00a0? Mets-le en français. Tes fautes sont reprises au stylo rouge, avec le pourquoi.</p></section>'), v = vueMoi(EXEMPLE, { seul: true })
    x.append(v); z.append(el('<div class="pousse"></div>'), x); setTimeout(() => v.isConnected && v.ecrire(), 700)
  } else {
    const s = el('<section class="suite"></section>'), t = Date.now()
    for (const c of M.lecons.filter(c => ['prete', 'commencee'].includes(c.etat)).slice(0, 2)) s.append(ligne('lecon', esc(titreLecon(c)), c.etat === 'prete' ? 'Ta leçon est prête' : { regle: 'Leçon commencée', exos: 'Leçon : la suite des exercices', chat: 'Leçon : le chat', fin: 'Leçon finie' }[c.etape], () => aller('lecon', { id: c.id }), 'prete'))
    const p = M.lecons.find(c => c.etat === 'encours')
    if (p) s.append(el(`<div class="ligne attend">${ic('lecon')}<span class="t"><b>${esc(titreLecon(p))}</b><small>Claude écrit ta leçon</small></span>${attente}</div>`))
    const n = cartesDues().length
    if (n) s.append(ligne('stylo', `${n} phrase${n > 1 ? 's' : ''} à réécrire`, 'De mémoire, une par une', () => aller('reecrire')))
    const d = M.chats.find(c => c.type === 'libre' && c.messages.length > 1 && t - c.maj < 14 * 86400000)
    if (d) s.append(ligne('bulle', esc(d.titre || 'Reprendre la discussion'), fra(d.messages.filter(m => m.r === 'sam' && m.t).at(-1)?.t || ''), () => aller('chat', { id: d.id })))
    z.append(el('<div class="pousse"></div>'))
    if (s.children.length) z.append(s)
  }
  main.append(h, z, saisie({ invite: 'Réponds en anglais', surTexte: () => preparer(), envoyer: v => {
    M.accroches = M.accroches.filter(x => x.en !== q.en); M.posees = [q.en, ...(M.posees || [])].slice(0, 12); rang = 0
    commencer(q, v)
  } }))
})

// ───── carnet ─────
let onglet = 'points'
const quand = t => { const j = Math.round((new Date(jour()) - new Date(jour(t))) / 86400000); return j <= 0 ? 'aujourd’hui' : j === 1 ? 'hier' : j < 7 ? new Date(t).toLocaleDateString('fr', { weekday: 'long' }) : new Date(t).toLocaleDateString('fr', { day: 'numeric', month: 'long' }) }
ecran('carnet', () => {
  main.append(tete('Carnet', { droite: `<button class="rond" aria-label="Réglages">${ic('regler')}</button>`, surDroite: reglages }))
  const s = sansFaute(7), z = el('<div class="defile"></div>'), n = M.profil.niveau
  z.append(el(`<div class="niveau">${n ? `<b lang="en">${n}</b>` : ''}<div>${n ? '<p>Ton niveau en ce moment, d’après tes derniers messages.</p>' : '<p>Ton niveau s’affichera ici après trois messages.</p>'}${s.n ? `<p>${s.n} message${s.n > 1 ? 's' : ''} cette semaine${s.ok ? `, dont ${s.ok} sans faute` : ''}.</p>` : ''}</div></div>`))
  const o = el('<div class="onglets" role="tablist"></div>'), p = el('<div class="panneau"></div>')
  const maj = () => { for (const b of o.children) b.setAttribute('aria-selected', b.dataset.o === onglet); p.replaceChildren(...ONGLETS[onglet][1]()) }
  for (const [k, [t]] of Object.entries(ONGLETS)) { const b = el(`<button role="tab" data-o="${k}">${t}</button>`); b.onclick = () => { onglet = k; maj() }; o.append(b) }
  z.append(o, p); main.append(z); maj()
})
const groupe = (t, l) => l.length ? [el(`<h3 class="groupe">${t}</h3>`), ...l] : []
const vide = t => el(`<p class="vide">${t}</p>`)
const ONGLETS = {
  points: ['Points', () => {
    const l = points(); if (!l.length) return [vide('Chaque faute et chaque réussite est rangée ici par point d’anglais. Écris à Sam pour commencer.')]
    const f = e => l.filter(x => etatPoint(x) === e).map(x => {
      const d = fautesDe(x)[0], b = ligne('', nom(x), d && e !== 'acquis' ? paire(d.faux, d.juste) : '', () => point(x))
      if (e === 'acquis') b.lastElementChild.outerHTML = '<svg class="coche" viewBox="0 0 21 19"><path d="M2 11.5 L7.5 17 C 10 10, 14 5, 19.5 1.5"/></svg>'
      return b
    })
    return [...groupe('À travailler', f('travail')), ...groupe('En progrès', f('progres')), ...groupe('Acquis', f('acquis'))]
  }],
  lecons: ['Leçons', () => {
    const f = el(`<form class="demande"><input placeholder="Une leçon sur…" aria-label="Demander une leçon" maxlength="120" enterkeyhint="send" autocomplete="off"><button class="envoyer" aria-label="Demander" disabled>${ic('monter')}</button></form>`), [i, b] = f.children
    i.oninput = () => { b.disabled = !i.value.trim() }
    f.onsubmit = e => { e.preventDefault(); const v = i.value.trim(); if (v) lancer({ sujet: v }) }
    const c = el('<button class="lien">Choisir dans la liste</button>'); c.onclick = choisirPoint
    const l = M.lecons.map(x => {
      if (x.etat === 'encours') return el(`<div class="ligne attend"><span class="t"><b>${esc(titreLecon(x))}</b><small>Claude écrit ta leçon</small></span>${attente}</div>`)
      if (x.etat === 'ratee') return ligne('', esc(titreLecon(x)), 'La préparation a échoué. Touche pour relancer.', () => { relancer(x); rafraichir() })
      return ligne('', esc(titreLecon(x)), x.etat === 'finie' ? `Finie ${quand(x.finie)}` : x.etat === 'prete' ? 'Prête' : 'Commencée', () => { if (x.etat === 'finie') { x.etape = 'regle'; noter() } aller('lecon', { id: x.id }) }, x.etat === 'prete' ? 'prete' : '')
    })
    return [f, c, ...(l.length ? l : [vide('Demande ce que tu veux : le verbe be, commander au restaurant, écrire un mail. Quand un point te résiste, une leçon se prépare aussi toute seule.')])]
  }],
  phrases: ['Phrases', () => {
    const k = [...M.cartes].sort((a, b) => a.due - b.due).map(x => el(`<div class="mot"><b lang="en">${esc(x.en)}</b><span>${fra(x.fr)}</span></div>`))
    const m = M.mots.map(x => { const v = el(`<div class="mot"><b lang="en">${esc(x.en)}</b><span>${esc(x.fr)}</span><button aria-label="Retirer ${esc(x.en)}">${ic('croix')}</button></div>`); v.lastElementChild.onclick = () => { M.mots = M.mots.filter(y => y !== x); noter(); v.remove() }; return v })
    if (!k.length && !m.length) return [vide('Tes phrases corrigées reviennent ici, à réécrire de mémoire. Touche un mot de Sam pour le garder aussi.')]
    const n = cartesDues().length, b = n ? [el(`<button class="gros" style="margin-top:18px">Réécrire ${n > 1 ? `ces ${n} phrases` : 'cette phrase'}</button>`)] : []
    if (n) b[0].onclick = () => aller('reecrire')
    return [...b, ...groupe('À réécrire', k), ...groupe('Mots gardés', m)]
  }],
  chats: ['Discussions', () => {
    const l = M.chats.filter(c => c.messages.some(m => m.r === 'moi')).slice(0, 60).map(c => ligne('', esc(c.titre || c.messages.find(m => m.r === 'moi').t.slice(0, 60)), (c.type === 'lecon' ? 'Leçon, ' : '') + quand(c.maj), () => c.type === 'lecon' ? aller('lecon', { id: c.lecon }) : aller('chat', { id: c.id })))
    return l.length ? l : [vide('Aucune discussion pour le moment.')]
  }],
}
function point(n) {
  const l = fautesDe(n).slice(0, 5), f = el(`<div class="fiche"><h2>${esc(nom(n))}</h2>${l.map(x => `<div class="piege">${paire(x.faux, x.juste)}<p>${fra(x.explication || x.corrige)}</p></div>`).join('') || `<p class="vide">Aucune faute sur ce point.</p>`}</div>`)
  const b = el('<button class="gros">Préparer une leçon</button>'); b.onclick = () => lancer({ notion: n }); f.append(b); ouvrirFeuille(f)
}
const FAMILLES = {
  'Les verbes': ['be', 'have', 'present_simple', 'present_s', 'present_continu', 'passe', 'irreguliers', 'present_perfect', 'futur', 'conditionnel', 'modaux', 'infinitif_ing', 'passif'],
  'Construire une phrase': ['questions', 'negation', 'ordre_mots', 'there_is', 'relatifs', 'comparatifs', 'adjectifs', 'adverbes'],
  'Les petits mots': ['articles', 'pluriels', 'possessifs', 'pronoms', 'quantites', 'prep_temps', 'prep_lieu', 'prep_verbes'],
  'Le vocabulaire': ['phrasal', 'make_do', 'say_tell', 'faux_amis', 'registre'],
}
function choisirPoint() {
  const f = el('<div class="fiche"><h2>Une leçon sur quoi ?</h2></div>')
  for (const [t, l] of Object.entries(FAMILLES)) { const j = el('<div class="jetons"></div>'); for (const n of l) { const b = el(`<button>${esc(nom(n))}</button>`); b.onclick = () => lancer({ notion: n }); j.append(b) } f.append(el(`<h3 class="groupe">${t}</h3>`), j) }
  ouvrirFeuille(f)
}
function lancer(o) {
  const l = commander(o); fermerFeuille()
  if (l.etat !== 'encours') return aller('lecon', { id: l.id })
  onglet = 'lecons'; rafraichir()
  dit('Claude écrit ta leçon, ça prend une minute.', notifPossible && !notifActive() ? { action: 'Me prévenir', clic: basculerNotifs, duree: 6500 } : { duree: 4500 })
}

// ───── réglages ─────
function reglages() {
  const h = heureHabituelle(), f = el(`<div class="fiche"><h2>Réglages</h2>
    <button class="reglage" role="switch" aria-checked="${notifActive()}"><span>Notifications<small>Quand une leçon est prête, et vers ${Math.floor(h)} h ${h % 1 ? String((h % 1) * 60).padStart(2, '0') : ''} si tu n’as rien écrit</small></span><i class="bascule"></i></button>
    <div class="reglage"><span>Accent de Sam</span><div class="deux"><button data-a="en-GB">Anglais</button><button data-a="en-US">Américain</button></div></div>
    <div class="reglage"><span>Qui répond<small class="qui">…</small></span></div>
    <div class="reglage"><span>Copie de tes progrès<small>${+localStorage.stCopie ? `Sur ton PC, ${quand(+localStorage.stCopie)} à ${new Date(+localStorage.stCopie).toLocaleTimeString('fr', { hour: '2-digit', minute: '2-digit' })}` : 'Se fait toute seule quand ton PC est allumé'}</small></span></div></div>`)
  const [, n] = f.children
  n.onclick = async () => { n.setAttribute('aria-checked', !notifActive()); n.disabled = true; await basculerNotifs(); n.disabled = false; n.setAttribute('aria-checked', notifActive()) } // bascule tout de suite, puis dit vrai
  const a = () => f.querySelectorAll('[data-a]').forEach(b => b.setAttribute('aria-pressed', b.dataset.a === M.reglages.accent))
  f.querySelectorAll('[data-a]').forEach(b => { b.onclick = () => { M.reglages.accent = b.dataset.a; noter(); a() } }); a()
  ouvrirFeuille(f)
  lire('/ia/etat').then(r => r.json()).then(e => { f.querySelector('.qui').textContent = e.claude ? 'Claude, par ton PC. Groq prend le relais si besoin.' : e.limite > Date.now() ? `Groq, jusqu’à ${new Date(e.limite).toLocaleTimeString('fr', { hour: '2-digit', minute: '2-digit' })} : ta limite Claude est atteinte.` : 'Groq pour l’instant. Claude revient dès que ton PC est allumé avec Hey Claude.' }).catch(() => { f.querySelector('.qui').textContent = 'Serveur injoignable' })
}

// ───── code d'accès ─────
ecran('code', () => {
  const z = el(`<div class="defile"><form class="code"><h1>Ton code</h1><p>C’est le même que pour Hey Claude sur ton téléphone. Colle le code, ou le lien entier.</p><div class="bande"><input autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Code" placeholder="Colle-le ici"></div><button class="gros">Entrer</button></form></div>`), f = z.firstElementChild
  f.onsubmit = async e => {
    e.preventDefault(); const v = f.querySelector('input').value.trim(), c = v.match(/[#?&]c=([^&\s]+)/)?.[1] || v; if (!c) return
    localStorage.stCode = decodeURIComponent(c)
    try { const r = await lire('/ia/etat'); if (r.status === 401) { localStorage.removeItem('stCode'); return dit('Ce code n’est pas bon.') } } catch { return dit('Le serveur ne répond pas. Réessaie.') }
    await retrouver(); depart()
  }
  main.append(z)
})

// ───── hauteur : le clavier de l'iPhone recouvre la page, on suit la zone vraiment visible ─────
const vv = window.visualViewport
function mesurer() { document.documentElement.style.setProperty('--h', Math.round(vv?.height || innerHeight) + 'px'); if (scrollY || vv?.offsetTop) scrollTo(0, 0); const f = main.querySelector('.fil'); if (f && f.scrollHeight - f.scrollTop - f.clientHeight < 420) f.scrollTop = f.scrollHeight }
vv?.addEventListener('resize', mesurer); addEventListener('resize', mesurer); addEventListener('orientationchange', mesurer); mesurer()

// ───── démarrage ─────
const installee = navigator.standalone || matchMedia('(display-mode: standalone)').matches
const recu = new URLSearchParams(location.hash.slice(1)).get('c')
// le code reste dans le lien tant que l'appli n'est pas sur l'écran d'accueil : iOS lui donne une mémoire à part
if (recu) { localStorage.stCode = recu; if (installee) history.replaceState(null, '', location.pathname) }
// ouverte sans le lien mais code déjà connu (Hey Claude mobile, même adresse) : on le remet dans le lien, pour l'installation
else if (code() && !installee) history.replaceState(null, '', '#c=' + encodeURIComponent(code()))
await charger()
if (!code()) { history.replaceState({ nom: 'code', p: {}, n: 0 }, ''); aller('code', {}, true) } else {
  depart(); preparer(); suivre(); brancherNotifs()
  retrouver().then(ok => { if (ok && ici.nom === 'accueil') rafraichir() })
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {})
document.addEventListener('visibilitychange', () => { if (!document.hidden) { suivre(); if (ici.nom === 'accueil' && !main.querySelector('.saisie textarea')?.value) rafraichir() } })
export { chat, NOTIONS, sens, enClair }
