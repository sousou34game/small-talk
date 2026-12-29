// Le stylo rouge : compare ce que tu as écrit à la phrase juste et pose les corrections par-dessus, comme sur une copie.
const net = m => m.toLowerCase().replace(/[’‘`]/g, "'").replace(/[.,!?;:"“”«»()…]/g, '')
const pareil = (a, b) => net(a) === net(b) && !(a.replace(/\W/g, '') === 'i' && b.replace(/\W/g, '') === 'I')
const esc = t => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
export { esc }
/** français bien composé : pas de guillemet ni de « ? » tout seul en début de ligne */
export const typo = t => String(t || '').replace(/[ \u00a0\u202f]*([?!:;»])/g, (m, c) => (m.length > 1 || c === '»' ? '\u00a0' : '') + c).replace(/«[ \u202f]*/g, '«\u00a0').replace(/([\p{L}])'(?=[\p{L}«])/gu, '$1’').replace(/-(?=(je|tu|il|elle|on|nous|vous|ils|elles|ce|moi|toi|lui|leur|le|la|les|t|y|en)\b)/g, '-\u2060')
export const fra = t => esc(typo(t))
/** ce que dit Sam (anglais, parfois du français dedans) */
export const typoSam = t => typo(t).replace(/"([^"\n]+)"/g, '“$1”')

/** écart mot à mot : [{ egal: 'mots' } | { de: 'faux', vers: 'juste' }] */
export function ecart(a, b) {
  const x = a.trim().split(/\s+/).filter(Boolean), y = b.trim().split(/\s+/).filter(Boolean)
  const t = Array.from({ length: x.length + 1 }, () => new Uint16Array(y.length + 1))
  for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) t[i][j] = pareil(x[i], y[j]) ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1])
  const s = []; let i = 0, j = 0
  const change = (d, v) => { const p = s.at(-1); if (p && p.de) { d && p.de.push(d); v && p.vers.push(v) } else s.push({ de: d ? [d] : [], vers: v ? [v] : [] }) }
  while (i < x.length || j < y.length) {
    if (i < x.length && j < y.length && pareil(x[i], y[j])) { const p = s.at(-1); p?.egal ? p.egal.push(x[i]) : s.push({ egal: [x[i]] }); i++; j++ }
    else if (j >= y.length || (i < x.length && t[i + 1][j] >= t[i][j + 1])) change(x[i++])
    else change(null, y[j++])
  }
  // autant de mots des deux côtés : un par un, la ligne se coupe mieux
  return s.flatMap(p => p.de && p.de.length > 1 && p.de.length === p.vers.length ? p.de.map((d, k) => ({ de: [d], vers: [p.vers[k]] })) : [p])
}
/** trop de changements : on écrit la phrase juste dessous au lieu de tout raturer */
export function tropChange(a, b) {
  const n = a.trim().split(/\s+/).length, e = ecart(a, b), garde = e.reduce((k, p) => k + (p.egal?.length || 0), 0)
  return (n > 3 && garde / n < .34) || e.some(p => p.vers && p.vers.length - p.de.length > 3)
}

const trait = '<svg class="trait" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M0 6.2 C 18 3.4, 34 7.6, 52 5 S 84 3.6, 100 5.6"/></svg>'
const pointe = '<svg class="pointe" viewBox="0 0 12 12" aria-hidden="true"><path pathLength="1" d="M1.5 11 L6 2.5 L10.5 11"/></svg>'
/** la phrase corrigée, prête à poser dans la bande ; chaque correction s'écrit à son tour */
export function corrigee(a, b) {
  let quand = .15
  return ecart(a, b).map(p => {
    if (p.egal) return p.egal.map(esc).join(' ')
    let de = p.de.join(' '), vers = p.vers.join(' '), fin = ''
    const pa = de.match(/[.,!?;:…]+$/)?.[0] || ''
    if (de && vers) { de = de.slice(0, de.length - pa.length); vers = vers.replace(/[.,!?;:…]+$/, ''); fin = pa }
    else if (vers) vers = vers.replace(/[.,;:…]+$/, '')
    const duree = Math.min(.9, .18 + vers.length * .035), style = `--d:${quand.toFixed(2)}s;--t:${duree.toFixed(2)}s`
    quand += (de ? .22 : .12) + duree * .8
    const note = vers ? `<span class="note" lang="en">${esc(vers)}</span>` : ''
    const dit = de && vers ? `${esc(de)}, corrigé en ${esc(vers)}` : de ? `${esc(de)}, à enlever` : `il manque ${esc(vers)}`
    const long = de.length > 24 ? ' long' : ''
    return `<span class="fix${de ? '' : ' ajout'}${vers ? '' : ' retire'}${long}" style="${style}" role="img" aria-label="${dit}">${long ? '' : note}${de ? `<s>${esc(de)}${trait}</s>` : pointe}${long ? ' ' + note : ''}</span>${esc(fin)}`
  }).join(' ')
}
export const dureeTotale = html => { const l = [...html.matchAll(/--d:([\d.]+)s;--t:([\d.]+)s/g)].at(-1); return l ? (+l[1] + +l[2]) * 1000 + 250 : 0 }
