import { useEffect, useRef, useState } from 'react'
import { ActiveSelection, Canvas, Textbox, type FabricObject } from 'fabric'
import { t } from '../i18n'
import { cheminImage, cheminLogo, type Manifeste } from '../bibliotheque'
import { exporterImage, exporterPdf, telecharger } from '../export'
import { chargerPolices } from '../polices'
import { identifiant, lireImage, telechargerJson } from '../projet'
import { ajuster, chargerTemplate, configurer, creerObjet, dessinerPage, lireElement, taillesExport } from '../rendu'
import { validerTemplate, type Element, type ElementTexte, type Template } from '../template'

// Ce que l'éditeur sait de chaque objet du canevas : son élément d'origine et
// sa page. L'état courant se relit à tout moment avec `lireElement`.
type Objet = { objet: FabricObject; element: Element; page: number }

// Remplace le texte en ne touchant qu'à la partie modifiée, pour que les mots
// mis en valeur (couleur, gras) gardent leur style.
function remplacerTexte(objet: Textbox, nouveau: string) {
  const ancien = objet.text ?? ''
  let debut = 0
  while (debut < ancien.length && debut < nouveau.length && ancien[debut] === nouveau[debut]) debut++
  let fin = 0
  while (fin < ancien.length - debut && fin < nouveau.length - debut && ancien[ancien.length - 1 - fin] === nouveau[nouveau.length - 1 - fin]) fin++
  if (ancien.length - fin > debut) objet.removeChars(debut, ancien.length - fin)
  const insere = nouveau.slice(debut, nouveau.length - fin)
  if (insere) objet.insertChars(insere, undefined, debut)
}

// Fabric élargit un texte quand un mot ne tient pas, sans le réduire ensuite :
// on repart de la largeur voulue, puis on recalcule la mise en page.
function remettreEnPage(objet: Textbox, largeur: number) {
  objet.set({ width: largeur / (objet.scaleX ?? 1) })
  objet.initDimensions()
  objet.setCoords()
}

// Largeur voulue de chaque texte : celle du modèle, puis celle choisie à la
// souris (poignées des côtés).
const largeurVoulue = new WeakMap<FabricObject, number>()
const largeurDe = (o: Objet) => largeurVoulue.get(o.objet) ?? o.element.largeur

const TAILLE_HISTORIQUE = 100
const nouvelId = () => `ajout-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`

// Éditeur. Les textes marqués éditables du modèle se déplacent et se
// modifient ; les éléments ajoutés (texte, image, logo, forme) sont libres.
// Couleurs et polices restent celles du volet. Les pages sont empilées.
export function Editeur({ manifeste, id, document: documentOuvert }: { manifeste: Manifeste; id?: string; document?: Template }) {
  const refScene = useRef<HTMLDivElement>(null)
  const refsCanvas = useRef<(HTMLCanvasElement | null)[]>([])
  const canevas = useRef<Canvas[]>([])
  const objets = useRef(new Map<FabricObject, Objet>())
  const historique = useRef({ pile: [] as string[], index: -1 })
  const minuterie = useRef<number | undefined>(undefined)
  const [doc, setDoc] = useState<Template | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [pret, setPret] = useState(false)
  const [selection, setSelection] = useState<FabricObject | null>(null)
  // Sélection de plusieurs éléments (cliquer-glisser ou Maj+clic).
  const [groupe, setGroupe] = useState<FabricObject[]>([])
  const lectureEnCours = useRef(false)
  const pressePapiers = useRef<{ elements: Element[]; page: number }>({ elements: [], page: 0 })
  const [pageActive, setPageActive] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [occupe, setOccupe] = useState(false)
  const [, setVersion] = useState(0)
  const rafraichir = () => setVersion((v) => v + 1)

  // ---- Chargement ------------------------------------------------------
  useEffect(() => {
    let annule = false
    const source = documentOuvert ? Promise.resolve(structuredClone(documentOuvert)) : chargerTemplate(id!)
    Promise.all([source, chargerPolices(manifeste)]).then(
      ([d]) => !annule && setDoc(d),
      (e: Error) => !annule && setErreur(e.message),
    )
    return () => {
      annule = true
    }
  }, [id, documentOuvert, manifeste])

  // Création des canevas (une fois par document chargé).
  useEffect(() => {
    if (!doc) return
    const liste = doc.pages.map((_, i) => new Canvas(refsCanvas.current[i]!, { selection: true, selectionColor: 'rgba(255, 148, 22, 0.12)', selectionBorderColor: '#ff9416', selectionLineWidth: 1, preserveObjectStacking: true }))
    canevas.current = liste
    liste.forEach((c, i) => {
      const choisir = () => {
        for (const autre of liste) if (autre !== c) { autre.discardActiveObject(); autre.requestRenderAll() }
        const actifs = c.getActiveObjects()
        setSelection(actifs.length === 1 ? actifs[0] : null)
        setGroupe(actifs.length > 1 ? actifs : [])
        setPageActive(i)
      }
      c.on('selection:created', choisir)
      c.on('selection:updated', choisir)
      c.on('selection:cleared', () => {
        setSelection((s) => (s && objets.current.get(s)?.page === i ? null : s))
        setGroupe((g) => (g.length && objets.current.get(g[0])?.page === i ? [] : g))
      })
      c.on('mouse:down', () => setPageActive(i))
      c.on('object:modified', (e) => {
        if (lectureEnCours.current) return
        if (e.target instanceof Textbox) largeurVoulue.set(e.target, e.target.width * (e.target.scaleX ?? 1))
        // Après la fin du geste (Fabric termine encore le déplacement).
        window.setTimeout(memoriser, 0)
      })
      c.on('text:changed', (e) => {
        const o = e.target && objets.current.get(e.target)
        if (o && o.objet instanceof Textbox) {
          remettreEnPage(o.objet, largeurDe(o))
          propagerCopies(o)
        }
        rafraichir()
        planifierMemoire()
      })
    })
    let annule = false
    dessinerTout(doc).then(() => {
      if (annule) return
      // L'historique ne repart de zéro qu'au premier chargement (pas après un ajout de page).
      if (historique.current.index < 0) historique.current = { pile: [JSON.stringify(lireDocument())], index: 0 }
      setPret(true)
    })
    return () => {
      annule = true
      liste.forEach((c) => c.dispose())
    }
  }, [doc])

  useEffect(() => {
    if (pret) appliquerZoom()
  }, [zoom, pret])

  // Prévenir avant de quitter la page avec des modifications.
  useEffect(() => {
    const avant = (e: BeforeUnloadEvent) => {
      if (historique.current.index > 0) e.preventDefault()
    }
    window.addEventListener('beforeunload', avant)
    return () => window.removeEventListener('beforeunload', avant)
  }, [])

  async function dessinerTout(d: Template) {
    objets.current.clear()
    await Promise.all(
      d.pages.map(async (page, i) => {
        const elements = await dessinerPage(canevas.current[i], page, true)
        elements.forEach((element, objet) => objets.current.set(objet, { objet, element, page: i }))
      }),
    )
    appliquerZoom()
  }

  function appliquerZoom() {
    if (!doc || !refScene.current) return
    const largeur = refScene.current.clientWidth - 16
    for (const c of canevas.current) ajuster(c, doc.format, largeur * zoom, Math.max(320, window.innerHeight * 0.75) * zoom)
  }

  // ---- Document courant et historique ------------------------------------
  // Dans une sélection groupée, Fabric place les éléments par rapport au groupe :
  // on dégroupe le temps de lire les positions réelles, puis on resélectionne.
  function lireDocument(): Template {
    const groupes = canevas.current.map((c) => { const a = c.getActiveObject(); return a instanceof ActiveSelection ? a.getObjects() : null })
    if (!groupes.some(Boolean)) return lireSansGroupe()
    // Dégrouper ne doit pas relancer l'enregistrement dans l'historique.
    lectureEnCours.current = true
    try {
      groupes.forEach((g, i) => { if (g) canevas.current[i].discardActiveObject() })
      return lireSansGroupe()
    } finally {
      groupes.forEach((g, i) => {
        if (!g) return
        const c = canevas.current[i]
        c.setActiveObject(new ActiveSelection(g, { canvas: c }))
        c.requestRenderAll()
        setGroupe(g)
      })
      lectureEnCours.current = false
    }
  }
  function lireSansGroupe(): Template {
    return {
      ...doc!,
      pages: canevas.current.map((c, i) => ({
        fond: doc!.pages[i].fond,
        elements: c.getObjects().flatMap((o) => {
          const x = objets.current.get(o)
          return x ? [lireElement(x.objet, x.element)] : []
        }),
      })),
    }
  }

  function memoriser() {
    window.clearTimeout(minuterie.current)
    const h = historique.current
    const etat = JSON.stringify(lireDocument())
    if (etat === h.pile[h.index]) return
    h.pile = [...h.pile.slice(0, h.index + 1), etat].slice(-TAILLE_HISTORIQUE)
    h.index = h.pile.length - 1
    rafraichir()
  }
  // Pour la saisie et les curseurs : une seule étape quand on s'arrête.
  function planifierMemoire() {
    window.clearTimeout(minuterie.current)
    minuterie.current = window.setTimeout(memoriser, 500)
  }

  async function revenir(pas: number) {
    window.clearTimeout(minuterie.current)
    const h = historique.current
    const cible = h.index + pas
    if (cible < 0 || cible >= h.pile.length) return
    h.index = cible
    setSelection(null)
    setGroupe([])
    const d: Template = JSON.parse(h.pile[cible])
    if (d.pages.length !== canevas.current.length) {
      setPageActive((p) => Math.min(p, d.pages.length - 1))
      setPret(false)
      setDoc(d)
      return
    }
    await dessinerTout(d)
    rafraichir()
  }

  // Raccourcis : Ctrl+Z, Ctrl+Y (ou Ctrl+Maj+Z), Ctrl+C, Ctrl+V, Ctrl+D
  // (dupliquer), Suppr (éléments ajoutés seulement).
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      const cible = e.target as HTMLElement
      const saisie = cible.tagName === 'INPUT' || cible.tagName === 'TEXTAREA' || cible.isContentEditable
      const enEdition = selection instanceof Textbox && selection.isEditing
      if (saisie || enEdition) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); revenir(e.shiftKey ? 1 : -1) }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); revenir(1) }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && selectionnes().length) { e.preventDefault(); copier() }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v' && pressePapiers.current.elements.length) { e.preventDefault(); coller() }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && selectionnes().length) { e.preventDefault(); copier(); coller() }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && selectionnes().length) { e.preventDefault(); supprimer() }
    }
    window.addEventListener('keydown', touche)
    return () => window.removeEventListener('keydown', touche)
  })

  // ---- Modifications -------------------------------------------------------
  const actif = selection ? objets.current.get(selection) : undefined
  const canvasDe = (o: Objet) => canevas.current[o.page]

  function propagerCopies(source: Objet) {
    if (!(source.objet instanceof Textbox)) return
    for (const copie of objets.current.values()) {
      if (copie.element.type !== 'texte' || copie.element.copieDe !== source.element.id || !(copie.objet instanceof Textbox)) continue
      copie.objet.set({ text: source.objet.text, styles: structuredClone(source.objet.styles), fontSize: source.objet.fontSize, fill: source.objet.fill })
      remettreEnPage(copie.objet, copie.element.largeur)
      canvasDe(copie).requestRenderAll()
    }
  }

  function modifierTexte(proprietes: { text?: string; fontSize?: number; fill?: string; fontFamily?: string; fontWeight?: number; textAlign?: string }, immediat = false) {
    if (!actif || !(actif.objet instanceof Textbox)) return
    const { text, ...reste } = proprietes
    if (text !== undefined) remplacerTexte(actif.objet, text)
    actif.objet.set(reste)
    remettreEnPage(actif.objet, largeurDe(actif))
    propagerCopies(actif)
    canvasDe(actif).requestRenderAll()
    rafraichir()
    immediat ? memoriser() : planifierMemoire()
  }

  function modifierForme(couleur: string) {
    if (!actif) return
    actif.objet.set({ fill: couleur })
    canvasDe(actif).requestRenderAll()
    memoriser()
  }

  async function ajouter(element: Element) {
    const page = pageActive
    const objet = await creerObjet(element)
    configurer(objet, element, true)
    const c = canevas.current[page]
    c.add(objet)
    objets.current.set(objet, { objet, element, page })
    c.setActiveObject(objet)
    c.requestRenderAll()
    setSelection(objet)
    memoriser()
  }

  // Éléments sélectionnés (un seul ou un groupe), avec leur page.
  function selectionnes(): Objet[] {
    return (groupe.length ? groupe : selection ? [selection] : []).flatMap((o) => objets.current.get(o) ?? [])
  }

  // Seuls les éléments ajoutés se suppriment ; ceux du modèle restent.
  function supprimer() {
    const aSupprimer = selectionnes().filter((o) => o.element.libre)
    if (!aSupprimer.length) return
    for (const c of canevas.current) c.discardActiveObject()
    for (const o of aSupprimer) {
      canvasDe(o).remove(o.objet)
      objets.current.delete(o.objet)
    }
    canevas.current.forEach((c) => c.requestRenderAll())
    setSelection(null)
    setGroupe([])
    memoriser()
  }

  // Copier garde l'état actuel des éléments ; coller en fait des éléments
  // libres, légèrement décalés, sur la page active.
  function copier() {
    const choisis = selectionnes()
    if (!choisis.length) return
    const d = lireDocument()
    const ids = new Set(choisis.map((o) => o.element.id))
    pressePapiers.current = { elements: d.pages.flatMap((p) => p.elements).filter((e) => ids.has(e.id)), page: choisis[0].page }
  }

  async function coller() {
    const { elements } = pressePapiers.current
    if (!elements.length || !doc) return
    const decalage = Math.min(doc.format.largeur, doc.format.hauteur) * 0.03
    const c = canevas.current[pageActive]
    for (const autre of canevas.current) autre.discardActiveObject()
    const nouveaux: FabricObject[] = []
    for (const e of elements) {
      const element = { ...e, id: nouvelId(), libre: true, editable: undefined, copieDe: undefined, x: e.x + decalage, y: e.y + decalage } as Element
      const objet = await creerObjet(element)
      configurer(objet, element, true)
      c.add(objet)
      objets.current.set(objet, { objet, element, page: pageActive })
      nouveaux.push(objet)
    }
    // Un second collage se décale encore.
    pressePapiers.current = { ...pressePapiers.current, elements: elements.map((e) => ({ ...e, x: e.x + decalage, y: e.y + decalage })) }
    c.setActiveObject(nouveaux.length > 1 ? new ActiveSelection(nouveaux, { canvas: c }) : nouveaux[0])
    c.requestRenderAll()
    setSelection(nouveaux.length === 1 ? nouveaux[0] : null)
    setGroupe(nouveaux.length > 1 ? nouveaux : [])
    memoriser()
  }

  // Ajout ou retrait de page : le document est relu puis réaffiché ; l'étape
  // entre dans l'historique.
  function changerPages(d: Template, page: number) {
    const h = historique.current
    h.pile = [...h.pile.slice(0, h.index + 1), JSON.stringify(d)].slice(-TAILLE_HISTORIQUE)
    h.index = h.pile.length - 1
    setSelection(null)
    setGroupe([])
    setPageActive(page)
    setPret(false)
    setDoc(d)
  }
  function ajouterPage() {
    const d = lireDocument()
    d.pages.splice(pageActive + 1, 0, { fond: '#ffffff', elements: [] })
    changerPages(d, pageActive + 1)
  }
  function supprimerPage() {
    const d = lireDocument()
    if (d.pages.length < 2) return
    if (d.pages[pageActive].elements.length && !window.confirm(t('editeur.confirmerSuppressionPage', { numero: String(pageActive + 1) }))) return
    d.pages.splice(pageActive, 1)
    changerPages(d, Math.max(0, pageActive - 1))
  }

  async function remplacerImage(fichier: File) {
    if (!actif || actif.element.type !== 'image') return
    const source = await lireImage(fichier)
    const element = { ...lireElement(actif.objet, actif.element), source } as Element
    const objet = await creerObjet(element)
    configurer(objet, element, true)
    const c = canvasDe(actif)
    const index = c.getObjects().indexOf(actif.objet)
    c.remove(actif.objet)
    c.insertAt(index, objet)
    objets.current.delete(actif.objet)
    objets.current.set(objet, { objet, element, page: actif.page })
    c.setActiveObject(objet)
    c.requestRenderAll()
    setSelection(objet)
    memoriser()
  }

  // ---- Exports et fichiers -----------------------------------------------
  async function exporter(type: 'png' | 'jpeg' | 'pdf') {
    if (!doc) return
    setOccupe(true)
    const scene = { largeur: doc.format.largeur, hauteur: doc.format.hauteur }
    const tailles = taillesExport(doc.format)
    if (type === 'pdf') {
      telecharger(await exporterPdf(canevas.current, scene, tailles.pdfPt[0], tailles.pdfPt[1], tailles.pdfPx), `${doc.id}.pdf`)
    } else {
      for (const [i, c] of canevas.current.entries()) {
        const blob = await exporterImage(c, scene, tailles.imagePx, type === 'png' ? 'image/png' : 'image/jpeg')
        const suffixe = canevas.current.length > 1 ? `-page-${i + 1}` : ''
        telecharger(blob, `${doc.id}${suffixe}.${type === 'jpeg' ? 'jpg' : 'png'}`)
      }
    }
    setOccupe(false)
  }

  if (erreur) return <main><p role="alert">{erreur}</p></main>
  if (!doc) return <main><p>{t('chargement.enCours')}</p></main>

  // ---- Données pour l'affichage --------------------------------------------
  const volet = manifeste.volets.find((v) => v.id === doc.volet)
  const polices = manifeste.polices.filter((p) => p.volets.includes(doc.volet))
  const tousObjets = [...objets.current.values()]
  const couleurs = palette(manifeste, doc.volet, tousObjets)
  const { largeur: L, hauteur: H, unite } = doc.format
  const policeParDefaut = (tousObjets.find((o) => o.element.type === 'texte')?.element as ElementTexte | undefined)?.police ?? polices[0].famille
  const graisseParDefaut = (famille: string) => polices.find((p) => p.famille === famille)!.fichiers.find((f) => f.style === 'normal')!.poids
  const h = historique.current

  const nouveauTexte = (): ElementTexte => ({
    id: nouvelId(), type: 'texte', libre: true, texte: t('editeur.nouveauTexte'), police: policeParDefaut, graisse: graisseParDefaut(policeParDefaut),
    taille: Math.round((L / 18) * 10) / 10, couleur: couleurs.find((c) => c.hex === '#000000')?.hex ?? couleurs[0].hex, alignement: 'gauche',
    x: L * 0.15, y: H * 0.4, largeur: L * 0.7,
  })
  const nouvelleForme = (rond: boolean): Element => {
    const cote = Math.min(L, H) * 0.3
    return { id: nouvelId(), type: 'rectangle', libre: true, x: (L - cote) / 2, y: (H - cote) / 2, largeur: cote, hauteur: cote, couleur: couleurs[0].hex, ...(rond && { arrondi: cote / 2 }) }
  }
  const nouvelleImage = (source: string, largeur = L * 0.4): Element => ({ id: nouvelId(), type: 'image', libre: true, source, x: (L - largeur) / 2, y: H * 0.3, largeur })

  return (
    <main className="editeur">
      <p className="fil">
        {volet && <a href={`#/${volet.id}`}>{volet.nom}</a>} / {doc.titre}
      </p>

      <div className="barre-outils" role="toolbar" aria-label={t('editeur.outils')}>
        <button type="button" onClick={() => revenir(-1)} disabled={h.index <= 0} title="Ctrl+Z">{t('editeur.annuler')}</button>
        <button type="button" onClick={() => revenir(1)} disabled={h.index >= h.pile.length - 1} title="Ctrl+Y">{t('editeur.retablir')}</button>
        <span className="separateur" />
        <button type="button" onClick={() => setZoom((z) => Math.max(0.5, z / 1.25))} aria-label={t('editeur.zoomMoins')}>−</button>
        <button type="button" onClick={() => setZoom(1)}>{Math.round(zoom * 100)} %</button>
        <button type="button" onClick={() => setZoom((z) => Math.min(4, z * 1.25))} aria-label={t('editeur.zoomPlus')}>+</button>
        <span className="separateur" />
        <button type="button" onClick={ajouterPage} disabled={!pret}>{t('editeur.ajouterPage')}</button>
        {doc.pages.length > 1 && <button type="button" onClick={supprimerPage} disabled={!pret}>{t('editeur.supprimerPage', { numero: String(pageActive + 1) })}</button>}
        <span className="separateur" />
        <span className="note">{t('editeur.ajouter')}{doc.pages.length > 1 && ` (${t('editeur.surPage', { numero: String(pageActive + 1) })})`}</span>
        <button type="button" onClick={() => ajouter(nouveauTexte())}>{t('editeur.texte')}</button>
        <label className="bouton">
          {t('editeur.image')}
          <input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) ajouter(nouvelleImage(await lireImage(f))) }} />
        </label>
        <Bibliotheque manifeste={manifeste} volet={doc.volet} choisir={(source) => ajouter(nouvelleImage(source, L * 0.3))} />
        <button type="button" onClick={() => ajouter(nouvelleForme(false))}>{t('editeur.rectangle')}</button>
        <button type="button" onClick={() => ajouter(nouvelleForme(true))}>{t('editeur.rond')}</button>
      </div>

      <div className="editeur-corps">
        <div className="scene pages" ref={refScene}>
          {doc.pages.map((_, i) => (
            <figure key={i} className={`page${i === pageActive && doc.pages.length > 1 ? ' page-active' : ''}`}>
              <canvas ref={(el) => { refsCanvas.current[i] = el }} />
              {doc.pages.length > 1 && <figcaption className="note">{t('editeur.page', { numero: String(i + 1), total: String(doc.pages.length) })}</figcaption>}
            </figure>
          ))}
        </div>

        <aside className="panneau">
          {actif && actif.objet instanceof Textbox && (
            <div className="reglages">
              <label>
                {t('editeur.texteChamp')}
                <textarea rows={4} value={actif.objet.text} onChange={(e) => modifierTexte({ text: e.target.value })} />
              </label>
              <label>
                {t('editeur.taille', { valeur: String(Math.round(Number(actif.objet.fontSize) * 10) / 10), unite })}
                <span className="taille">
                  <button type="button" aria-label={t('editeur.plusPetit')} onClick={() => modifierTexte({ fontSize: Number((actif.objet as Textbox).fontSize) / 1.1 }, true)}>A−</button>
                  <input
                  type="range"
                  min={Math.min(Number(actif.objet.fontSize), (actif.element as ElementTexte).taille * 0.3)}
                  max={Math.max(Number(actif.objet.fontSize), (actif.element as ElementTexte).taille * 3)}
                  step={(actif.element as ElementTexte).taille / 100}
                  value={Number(actif.objet.fontSize)}
                  onChange={(e) => modifierTexte({ fontSize: Number(e.target.value) })}
                />
                  <button type="button" aria-label={t('editeur.plusGrand')} onClick={() => modifierTexte({ fontSize: Number((actif.objet as Textbox).fontSize) * 1.1 }, true)}>A+</button>
                </span>
              </label>
              <label>
                  {t('editeur.police')}
                  <select
                    value={`${actif.objet.fontFamily}|${actif.objet.fontWeight}`}
                    onChange={(e) => { const [famille, poids] = e.target.value.split('|'); modifierTexte({ fontFamily: famille, fontWeight: Number(poids) }, true) }}
                  >
                    {polices.flatMap((p) => p.fichiers.filter((f) => f.style === 'normal').map((f) => (
                      <option key={`${p.id}${f.poids}`} value={`${p.famille}|${f.poids}`}>{p.famille} {f.poids}</option>
                    )))}
                  </select>
                </label>
                <fieldset>
                  <legend>{t('editeur.alignement')}</legend>
                  <div className="actions">
                    {(['left', 'center', 'right'] as const).map((a) => (
                      <button key={a} type="button" aria-pressed={actif.objet.get('textAlign') === a} onClick={() => modifierTexte({ textAlign: a }, true)}>{t(`editeur.aligner.${a}`)}</button>
                    ))}
                  </div>
                </fieldset>
              <Pastilles couleurs={couleurs} actuelle={String(actif.objet.fill)} choisir={(hex) => modifierTexte({ fill: hex }, true)} />
            </div>
          )}

          {actif && actif.element.type === 'rectangle' && actif.element.libre && (
            <div className="reglages">
              <Pastilles couleurs={couleurs} actuelle={String(actif.objet.fill)} choisir={modifierForme} />
            </div>
          )}

          {actif && actif.element.type === 'image' && (actif.element.editable || actif.element.libre) && (
            <div className="reglages">
              <label className="bouton">
                {t('editeur.remplacerImage')}
                <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) remplacerImage(f) }} />
              </label>
            </div>
          )}

          {groupe.length > 1 && <p className="note">{t('editeur.nbSelectionnes', { nombre: String(groupe.length) })}</p>}
          {(actif || groupe.length > 1) && (
            <p className="actions">
              <button type="button" onClick={() => { copier(); coller() }} title="Ctrl+D">{t('editeur.dupliquer')}</button>
              <button type="button" onClick={supprimer} disabled={!selectionnes().some((o) => o.element.libre)} title={t('editeur.supprimerAide')}>{t('editeur.supprimer')}</button>
            </p>
          )}

          <h2>{t('editeur.telecharger')}</h2>
          <p className="actions">
            <button type="button" disabled={!pret || occupe} onClick={() => exporter('png')}>PNG</button>
            <button type="button" disabled={!pret || occupe} onClick={() => exporter('jpeg')}>JPEG</button>
            <button type="button" disabled={!pret || occupe} onClick={() => exporter('pdf')}>PDF</button>
          </p>
          {doc.pages.length > 1 && <p className="note">{t('editeur.exportPages')}</p>}
          {occupe && <p className="note" aria-live="polite">{t('editeur.exportEnCours')}</p>}

          <h2>{t('editeur.projet')}</h2>
          <p className="note">{t('editeur.projetAide')}</p>
          <p className="actions">
            <button type="button" disabled={!pret} onClick={() => telechargerJson(lireDocument(), `${doc.id}-projet.json`)}>{t('editeur.enregistrer')}</button>
          </p>

          {pret && <CreerModele lireDocument={lireDocument} manifeste={manifeste} />}
        </aside>
      </div>
    </main>
  )
}

function Pastilles({ couleurs, actuelle, choisir }: { couleurs: Manifeste['couleurs']; actuelle: string; choisir: (hex: string) => void }) {
  return (
    <fieldset>
      <legend>{t('editeur.couleur')}</legend>
      <div className="pastilles">
        {couleurs.map((c) => (
          <button
            key={c.id}
            type="button"
            className="pastille-couleur"
            style={{ background: c.hex }}
            title={`${c.nom} ${c.hex}`}
            aria-label={`${c.nom} ${c.hex}`}
            aria-pressed={actuelle.toLowerCase() === c.hex.toLowerCase()}
            onClick={() => choisir(c.hex)}
          />
        ))}
      </div>
    </fieldset>
  )
}

// « Enregistrer comme modèle » : l'admin choisit un titre et les textes que
// le visiteur pourra modifier, puis télécharge le fichier à déposer dans
// public/bibliotheque/templates/ du dépôt.
function CreerModele({ lireDocument, manifeste }: { lireDocument: () => Template; manifeste: Manifeste }) {
  const [ouvert, setOuvert] = useState(false)
  const [titre, setTitre] = useState('')
  const [modifiables, setModifiables] = useState<Record<string, boolean>>({})
  const [message, setMessage] = useState('')

  const doc = ouvert ? lireDocument() : null
  const textes = doc?.pages.flatMap((p) => p.elements).filter((e): e is ElementTexte => e.type === 'texte' && !e.copieDe) ?? []
  const estModifiable = (e: ElementTexte) => modifiables[e.id] ?? (e.editable === true || e.libre === true)

  function telechargerModele() {
    const d = lireDocument()
    const id = identifiant(titre)
    // Dans un modèle, rien n'est libre : seuls les textes cochés et les images
    // déjà remplaçables restent modifiables.
    const modele: Template = {
      ...d,
      versionFormat: 2,
      id,
      titre: titre.trim(),
      statut: 'officiel',
      pages: d.pages.map((p) => ({
        ...p,
        elements: p.elements.map((e) => {
          const { libre, ...reste } = e
          if (reste.type === 'texte' && !reste.copieDe) return { ...reste, editable: estModifiable(e as ElementTexte) || undefined }
          if (reste.type === 'image') return { ...reste, editable: (e.type === 'image' && e.editable) || undefined }
          return libre === undefined ? e : reste
        }),
      })),
    }
    const erreurs = validerTemplate(modele, manifeste, () => true)
    if (erreurs.length) return setMessage(`${t('editeur.modeleErreurs')}\n- ${erreurs.join('\n- ')}`)
    telechargerJson(modele, `${id}.json`)
    setMessage(t('editeur.modeleDepot', { fichier: `${id}.json` }))
  }

  return (
    <details className="creer-modele" open={ouvert} onToggle={(e) => setOuvert((e.target as HTMLDetailsElement).open)}>
      <summary>{t('editeur.creerModele')}</summary>
      {ouvert && (
        <div className="reglages">
          <label>
            {t('editeur.titreModele')}
            <input type="text" value={titre} onChange={(e) => setTitre(e.target.value)} />
          </label>
          <fieldset>
            <legend>{t('editeur.textesModifiables')}</legend>
            {textes.map((e) => (
              <label key={e.id} className="case">
                <input type="checkbox" checked={estModifiable(e)} onChange={(ev) => setModifiables((m) => ({ ...m, [e.id]: ev.target.checked }))} />
                {e.texte.length > 40 ? `${e.texte.slice(0, 40)}...` : e.texte}
              </label>
            ))}
          </fieldset>
          <button type="button" disabled={!identifiant(titre)} onClick={telechargerModele}>{t('editeur.telechargerModele')}</button>
          {message && <p className="note message">{message}</p>}
        </div>
      )}
    </details>
  )
}


// Couleurs proposées : le noir (ou l'encre) et l'orange du volet d'abord, puis
// celles déjà présentes dans le visuel, puis le blanc. Toutes viennent de la
// charte du volet.
function palette(manifeste: Manifeste, volet: string, objets: Objet[]) {
  // Une couleur présente dans plusieurs groupes garde son premier nom (celui de la charte).
  const parHex = new Map<string, Manifeste['couleurs'][number]>()
  for (const c of manifeste.couleurs) if (c.volets.includes(volet) && !parHex.has(c.hex.toLowerCase())) parHex.set(c.hex.toLowerCase(), c)
  const luminance = (hex: string) => { const n = parseInt(hex.slice(1), 16); return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) }
  // Le noir s'il existe, sinon la couleur la plus sombre du premier groupe (l'encre).
  const premierGroupe = manifeste.couleurs.find((c) => c.volets.includes(volet))?.groupe
  const plusSombre = parHex.has('#000000')
    ? '#000000'
    : manifeste.couleurs.filter((c) => c.volets.includes(volet) && c.groupe === premierGroupe).map((c) => c.hex.toLowerCase()).sort((a, b) => luminance(a) - luminance(b))[0]
  const utilisees = objets.flatMap(({ objet }) => {
    const liste: unknown[] = [objet.fill, objet.stroke]
    if (objet instanceof Textbox) liste.push(...objet.getSelectionStyles(0, (objet.text ?? '').length).map((s) => s.fill))
    return liste.filter((c): c is string => typeof c === 'string').map((c) => c.toLowerCase())
  })
  const voletCouleur = manifeste.volets.find((v) => v.id === volet)?.couleur.toLowerCase() ?? ''
  return [...new Set([plusSombre, voletCouleur, ...utilisees, '#ffffff'])].filter((h) => parHex.has(h)).map((h) => parHex.get(h)!)
}

// Mini-bibliothèque : fenêtre avec les logos et images du volet en
// miniatures ; un clic ajoute l'élément au visuel.
function Bibliotheque({ manifeste, volet, choisir }: { manifeste: Manifeste; volet: string; choisir: (source: string) => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const base = `${import.meta.env.BASE_URL}bibliotheque/`
  const sections = [
    { titre: t('editeur.logos'), elements: manifeste.logos.filter((l) => l.volets.includes(volet) && !l.etiquettes.includes('source')).map((l) => ({ id: l.id, nom: l.nom, source: cheminLogo(l.apercu), fond: l.fond })) },
    { titre: t('editeur.images'), elements: manifeste.images.filter((i) => i.volets.includes(volet)).map((i) => ({ id: i.id, nom: i.nom, source: cheminImage(i.fichier), fond: '#ffffff' })) },
  ].filter((s) => s.elements.length)
  return (
    <>
      <button type="button" onClick={() => ref.current?.showModal()}>{t('editeur.bibliotheque')}</button>
      <dialog ref={ref} className="bibliotheque" onClick={(e) => { if (e.target === ref.current) ref.current.close() }}>
        <div className="bibliotheque-entete">
          <h2>{t('editeur.bibliotheque')}</h2>
          <button type="button" onClick={() => ref.current?.close()} aria-label={t('editeur.fermer')}>×</button>
        </div>
        {sections.map((s) => (
          <section key={s.titre}>
            <h3>{s.titre}</h3>
            <ul className="miniatures">
              {s.elements.map((el) => (
                <li key={el.id}>
                  <button type="button" title={el.nom} onClick={() => { choisir(el.source); ref.current?.close() }}>
                    <span className="miniature" style={{ background: el.fond }}><img src={base + el.source} alt="" /></span>
                    <span>{el.nom}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </dialog>
    </>
  )
}
