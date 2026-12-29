// Une leçon : la règle, neuf questions une par une, puis un chat à part où Sam ne travaille que ce point.
// Les phrases à réécrire de mémoire utilisent le même écran de question.
import { M, noter, lecon, chat, nouveauChat, reussite, rate, egal, cartesDues, noterCarte, id } from './memoire.js'
import { verifier, autrement } from './ia.js'
import { main, el, esc, fra, typo, ic, tete, saisie, ecran, aller, retour, suivant, bEcouter, enClair, corrigee, bravo, paire, dit, enMots, motsTouchables } from './ui.js'
import { tropChange } from './stylo.js'
import { titreLecon, faireBilan } from './fond.js'
import { poserFil } from './discussion.js'

// ───── une question ─────
const QUOI = { choix: 'Choisis le bon mot', trou: 'Complète la phrase', ordre: 'Remets les mots dans l’ordre', traduire: 'Écris-le en anglais' }
/** pose une question dans la page ; fin(ok) quand on appuie sur Continuer */
function poser(q, { notion, surReponse, fin, bouton = 'Continuer' }) {
  main.querySelector('.defile.question')?.remove(); main.querySelector('.reponse')?.remove()
  const z = el(`<div class="defile question"><div class="exo"><p class="quoi">${QUOI[q.type]}${q.type === 'trou' && q.indice ? ` avec « <span lang="en">${esc(q.indice)}</span> »` : ''}</p><p class="enonce"></p></div></div>`)
  const bas = el('<div class="reponse"></div>'), exo = z.firstElementChild, enonce = exo.lastElementChild
  main.append(z, bas)
  exo.animate([{ transform: 'translateX(34px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: 'cubic-bezier(.22,1,.36,1)' })
  const [avant, apres] = (q.phrase || '').split('___')
  if (q.phrase) { enonce.lang = 'en'; enonce.innerHTML = `${esc(avant)}<span class="trou">&nbsp;</span>${esc(apres)}` } else enonce.textContent = typo(q.fr)
  const trou = exo.querySelector('.trou')
  let clos = false
  function conclure(ok, { explication = '', juste = '', bande } = {}) {
    if (clos) return; clos = true
    surReponse(ok)
    const r = el('<div class="retour"></div>')
    if (ok) r.innerHTML = bravo(Math.floor(Math.random() * 7), true)
    else if (juste && !bande) r.append(el(`<p><span class="note grande" lang="en">${esc(juste)}</span></p>`))
    if (explication) r.append(el(`<p>${fra(explication)}</p>`))
    const dite = q.phrase ? avant + (q.type === 'choix' ? q.options[q.bonne] : q.reponses[0]) + apres : juste || q.reponse || q.reponses?.[0]
    if (dite) { const a = el('<div class="actions"></div>'); a.append(bEcouter(dite)); r.append(a) }
    exo.append(r)
    const b = el(`<div class="bas"><button class="gros">${bouton}</button></div>`); b.firstElementChild.onclick = () => fin(ok)
    bas.replaceChildren(b); b.firstElementChild.focus({ preventScroll: true })
    requestAnimationFrame(() => z.scrollTo({ top: z.scrollHeight, behavior: 'smooth' }))
  }
  if (q.type === 'choix') {
    const l = el('<div class="choix" lang="en"></div>')
    q.options.forEach((o, i) => {
      const b = el(`<button>${esc(o)}</button>`)
      b.onclick = () => {
        const ok = i === q.bonne; for (const x of l.children) x.disabled = true
        l.children[q.bonne].classList.add('bon'); if (!ok) b.classList.add('non')
        trou.textContent = q.options[q.bonne]
        conclure(ok, { explication: q.explication })
      }
      l.append(b)
    })
    exo.append(l)
  } else if (q.type === 'ordre') {
    const bande = el('<div class="bande" lang="en"></div>'), jetons = el('<div class="jetons" lang="en"></div>'), pris = []
    const b = el('<div class="bas"><button class="gros" disabled>Vérifier</button></div>'); bas.append(b)
    const maj = () => {
      bande.replaceChildren(...pris.map(i => { const m = el(`<button>${esc(q.mots[i])}</button>`); m.onclick = () => { if (clos) return; pris.splice(pris.indexOf(i), 1); maj() }; return m }))
      ;[...jetons.children].forEach((j, i) => { j.disabled = pris.includes(i) }); b.firstElementChild.disabled = pris.length < q.mots.length
    }
    q.mots.forEach((m, i) => { const j = el(`<button>${esc(m)}</button>`); j.onclick = () => { pris.push(i); maj() }; jetons.append(j) })
    b.firstElementChild.onclick = () => {
      const t = pris.map(i => q.mots[i]).join(' '), ok = egal(t, q.reponse); jetons.remove()
      bande.innerHTML = ok ? esc(t) : corrigee(t, q.reponse); bande.classList.toggle('notee', !ok); bande.classList.add('ecrit')
      conclure(ok, { explication: q.explication, juste: ok ? '' : q.reponse, bande: !ok })
    }
    exo.append(bande, jetons); maj()
  } else {
    const s = saisie({ invite: q.type === 'trou' ? 'Le mot qui manque' : 'Ta phrase', court: true, envoyer: async t => {
      s.occuper(true)
      if (q.type === 'trou') {
        const ok = q.reponses.some(r => egal(r, t))
        trou.innerHTML = ok ? esc(t) : paire(t, q.reponses[0]); trou.classList.toggle('faux', !ok)
        return conclure(ok, { explication: q.explication })
      }
      const bande = el(`<div class="bande" lang="en">${esc(t)}</div>`), lit = el('<div class="relit"></div>')
      let r = { ok: q.reponses.some(x => egal(x, t)), corrige: t, explication: '' }
      if (!r.ok) {
        exo.append(bande, lit); s.style.visibility = 'hidden'
        try { r = await verifier(q.fr, q.reponses[0], t, notion) } catch (e) {
          // l'IA ne répond pas : on compare au modèle, sans juger
          if (!navigator.onLine || e) { bande.remove(); lit.remove(); s.style.visibility = ''; s.occuper(false); return dit(enClair(e)) }
        }
        lit.remove()
      } else exo.append(bande)
      const juste = r.ok ? '' : String(r.corrige || q.reponses[0])
      if (!r.ok && !tropChange(t, juste)) { bande.innerHTML = corrigee(t, juste); bande.classList.add('notee', 'ecrit'); conclure(false, { explication: r.explication || q.explication, juste, bande: true }) }
      else conclure(!!r.ok, { explication: r.ok ? '' : r.explication || q.explication, juste })
    } })
    bas.append(s); s.champ.focus({ preventScroll: true })
  }
}

// ───── la leçon ─────
const pas = l => {
  const n = l.script.exercices.length, fait = l.file ? 1 - l.file.length / Math.max(n, l.pose || n) : 0
  const p = { regle: [1, 0, 0], exos: [1, fait, 0], chat: [1, 1, Math.min(1, l.reussites / l.but)], fin: [1, 1, 1] }[l.etape]
  return el(`<div class="pas" role="img" aria-label="Étape ${['regle', 'exos', 'chat', 'fin'].indexOf(l.etape) + 1} sur 3">${p.map(x => `<i style="--p:${x}"></i>`).join('')}</div>`)
}
const passer = (l, etape) => { l.etape = etape; noter(); suivant() }

ecran('lecon', p => {
  const l = lecon(p.id)
  if (!l?.script) { queueMicrotask(() => aller('accueil', {}, true)); return }
  if (l.etat === 'prete') { l.etat = 'commencee'; noter() }
  main.append(tete(l.etape === 'regle' ? 'Leçon' : titreLecon(l)), pas(l))
  return ({ regle, exos, chat: parlerDuPoint, fin: finir })[l.etape](l)
})

// une idée par paragraphe : ça se lit sur un téléphone
const paragraphes = t => t.split(/\n+|(?<=[.!?])\s+(?=[A-ZÀ-Ý«])/).map(x => x.trim()).filter(Boolean).map(x => `<p class="essentiel">${fra(x)}</p>`).join('')
function regle(l) {
  const r = l.script.regle, z = el('<div class="defile"><div class="regle"></div></div>'), d = z.firstElementChild
  const t = el(`<div><h1>${esc(l.script.titre)}</h1>${l.script.but ? `<p class="but">${fra(l.script.but.replace(/^./, x => x.toUpperCase()).replace(/[.\s]*$/, '.'))}</p>` : ''}</div>`)
  const e = el(`<div>${paragraphes(r.essentiel)}</div>`)
  const autre = el('<button class="lien">Explique-moi autrement</button>'), deja = []
  autre.onclick = async () => {
    autre.disabled = true
    const p = el('<p class="essentiel autrement"></p>'); p.innerHTML = '<svg class="ondule" viewBox="0 0 54 12"><path pathLength="1" d="M1 6q6.5-8 13 0t13 0 13 0 13 0"/></svg>'; autre.before(p)
    try { const x = await autrement(l, deja, s => { p.textContent = typo(s) }); p.outerHTML = `<div class="autrement">${paragraphes(x.t)}</div>`; deja.push(x.t) } catch (err) { p.remove(); dit(enClair(err)) }
    autre.disabled = false
  }
  e.append(autre); d.append(t, e)
  if (r.tableau) d.append(el(`<table lang="en">${r.tableau.colonnes?.some(c => c) ? `<tr>${r.tableau.colonnes.map(c => `<th lang="fr">${esc(String(c))}</th>`).join('')}</tr>` : ''}${r.tableau.lignes.map(x => `<tr>${(Array.isArray(x) ? x : [x]).map(c => `<td>${esc(String(c))}</td>`).join('')}</tr>`).join('')}</table>`))
  if (r.exemples.length) {
    const b = el('<section></section>')
    for (const x of r.exemples) {
      const y = el(`<div class="exemple"><p lang="en"><span class="en">${enMots(x.en)}</span><small lang="fr">${fra(x.fr)}</small></p><button class="rond" aria-label="Écouter">${ic('son')}</button></div>`)
      motsTouchables(y.querySelector('.en'), x)
      y.lastElementChild.onclick = () => import('./ia.js').then(m => m.dire(x.en)); b.append(y)
    }
    d.append(b)
  }
  if (r.pieges.length) d.append(el(`<section><h2>Les pièges</h2>${r.pieges.map(x => `<div class="piege">${paire(x.faux, x.juste)}${x.pourquoi ? `<p>${fra(x.pourquoi)}</p>` : ''}</div>`).join('')}</section>`))
  const refaite = l.etat === 'finie'
  const b = el(`<div class="bas"><button class="gros">${refaite ? 'Refaire les exercices' : l.file ? 'Reprendre les exercices' : 'À toi de jouer'}</button></div>`)
  b.firstElementChild.onclick = () => { if (refaite || !l.file) Object.assign(l, { file: l.script.exercices.map((_, i) => i), pose: l.script.exercices.length, justes: 0, revus: [] }); passer(l, 'exos') }
  if (l.chat && chat(l.chat) && refaite) { const c = el('<button class="lien" style="justify-self:center">Reprendre le chat de la leçon</button>'); c.onclick = () => passer(l, 'chat'); b.append(c) }
  main.append(z, b)
}

function exos(l) {
  l.file ||= l.script.exercices.map((_, i) => i); l.revus ||= []
  const suite = () => {
    if (!l.file.length) return passer(l, 'chat')
    const i = l.file[0]
    main.querySelector('.pas').children[1].style.setProperty('--p', 1 - l.file.length / l.pose)
    poser(l.script.exercices[i], {
      notion: l.notion,
      surReponse: ok => {
        l.file.shift()
        if (ok) { if (!l.revus.includes(i)) l.justes++; reussite(l.notion) } else if (!l.revus.includes(i)) { l.revus.push(i); l.file.push(i); l.pose++; rate(l.notion, 1) }
        noter(); main.querySelector('.pas').children[1].style.setProperty('--p', 1 - l.file.length / l.pose)
      },
      fin: suite, bouton: l.file.length > 1 ? 'Continuer' : 'Voir la suite',
    })
  }
  l.pose ||= l.script.exercices.length; suite()
}

function parlerDuPoint(l) {
  let c = chat(l.chat)
  if (!c) { c = nouveauChat({ type: 'lecon', lecon: l.id, titre: l.script.titre, messages: [{ id: id(), r: 'sam', t: l.script.chat.ouverture, at: Date.now(), fini: true }] }); l.chat = c.id; noter() }
  const but = el('<div class="consigne"><p></p></div>')
  const maj = () => {
    main.querySelector('.pas')?.children[2].style.setProperty('--p', Math.min(1, l.reussites / l.but))
    const reste = l.but - l.reussites
    but.firstElementChild.innerHTML = reste > 0 ? `<small>Un chat juste pour ce point</small>Encore ${reste} phrase${reste > 1 ? 's' : ''} juste${reste > 1 ? 's' : ''} pour finir` : '<small>Objectif atteint</small>Tu peux finir, ou continuer à parler'
    if (reste <= 0 && !but.children[1]) { const b = el('<button class="gros petit">Finir</button>'); b.onclick = () => passer(l, 'fin'); but.append(b) }
  }
  const avance = e => { if (e.detail === l) maj() }
  document.addEventListener('lecon-avance', avance)
  const quitter = poserFil(c, { invite: 'Réponds en anglais', apres: but }); maj()
  return () => { document.removeEventListener('lecon-avance', avance); quitter() }
}

function finir(l) {
  if (l.etat !== 'finie') { l.etat = 'finie'; l.finie = Date.now(); reussite(l.notion, 1.5); noter() }
  const c = chat(l.chat); if (c) faireBilan(c, 2)
  const n = l.script.exercices.length, z = el(`<div class="defile"><div class="pousse"></div><div class="fin"><p class="grand" lang="en">Well done!</p><p class="but">${l.justes >= n ? `Les ${n} questions justes du premier coup` : `${l.justes} question${l.justes > 1 ? 's' : ''} sur ${n} juste${l.justes > 1 ? 's' : ''} du premier coup`}, puis ${l.reussites} phrases à toi. Sam va maintenant glisser ce point dans vos discussions pour vérifier qu’il reste.</p></div><div class="pousse"></div></div>`)
  const b = el('<div class="bas"><button class="gros">Retour à l’accueil</button><button class="lien" style="justify-self:center">Continuer ce chat</button></div>')
  b.children[0].onclick = () => aller('accueil', {}, true); b.children[1].onclick = () => passer(l, 'chat')
  main.append(z, b)
}

// ───── phrases à réécrire de mémoire ─────
ecran('reecrire', () => {
  const file = cartesDues().slice(0, 12), total = file.length
  if (!total) { queueMicrotask(() => aller('accueil', {}, true)); return }
  let ok = 0
  const barre = el('<div class="pas"><i style="--p:0"></i></div>'); main.append(tete('De mémoire'), barre)
  const suite = () => {
    const k = file.shift()
    if (!k) {
      main.querySelector('.question')?.remove(); main.querySelector('.reponse')?.remove()
      const b = el('<div class="bas"><button class="gros">Retour à l’accueil</button></div>'); b.firstElementChild.onclick = retour
      main.append(el(`<div class="defile"><div class="pousse"></div><div class="fin"><p class="grand" lang="en">${ok === total ? 'All correct!' : 'Nice work!'}</p><p class="but">${ok === total ? 'Ces phrases reviendront plus tard, de plus en plus rarement.' : `${ok} sur ${total}. Les autres reviennent demain.`}</p></div><div class="pousse"></div></div>`), b); return
    }
    poser({ type: 'traduire', fr: k.fr, reponses: [k.en] }, { notion: k.notion, surReponse: j => { if (j) ok++; noterCarte(k, j); noter(); barre.firstElementChild.style.setProperty('--p', 1 - file.length / total) }, fin: suite, bouton: file.length ? 'Continuer' : 'Terminer' })
  }
  suite()
})
export { M }
