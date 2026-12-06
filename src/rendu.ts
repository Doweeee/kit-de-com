import { FabricImage, FabricObject, Rect, Textbox, loadSVGFromURL, util, type StaticCanvas } from 'fabric'
import { migrerTemplate, type Element, type Format, type Page, type Style, type Template } from './template'

// Depuis Fabric v7, left et top désignent le centre de l'objet par défaut.
// On revient au coin supérieur gauche, comme dans le format des templates.
FabricObject.ownDefaults.originX = 'left'
FabricObject.ownDefaults.originY = 'top'

const ALIGNEMENTS = { gauche: 'left', centre: 'center', droite: 'right', justifie: 'justify-left' } as const

// `interligne` suit la convention CSS (hauteur de ligne / taille du texte).
// Fabric multiplie en plus par un facteur fixe (1,13) : on le compense.
const FACTEUR_LIGNE_FABRIC = 1.13

const urlBibliotheque = (source: string) =>
  source.startsWith('data:') ? source : `${import.meta.env.BASE_URL}bibliotheque/${source}`

export async function creerObjet(e: Element): Promise<FabricObject> {
  if (e.type === 'texte') {
    // Avec un étirement, la boîte est plus étroite avant mise à l'échelle :
    // sa largeur finale reste celle du template.
    const etirement = e.etirement ?? 1
    const texte = new Textbox(e.texte, {
      left: e.x,
      top: e.y,
      width: e.largeur / etirement,
      scaleX: etirement,
      charSpacing: e.espacement ?? 0,
      fontFamily: e.police,
      fontWeight: e.graisse,
      fontSize: e.taille,
      fill: e.couleur,
      textAlign: ALIGNEMENTS[e.alignement],
      lineHeight: (e.interligne ?? FACTEUR_LIGNE_FABRIC) / FACTEUR_LIGNE_FABRIC,
    })
    for (const s of e.styles ?? []) {
      texte.setSelectionStyles({ ...(s.couleur && { fill: s.couleur }), ...(s.graisse && { fontWeight: s.graisse }) }, s.debut, s.fin)
    }
    return texte
  }
  if (e.type === 'rectangle') {
    const c = e.contour
    return new Rect({
      left: e.x,
      top: e.y,
      width: e.largeur,
      height: e.hauteur,
      fill: e.couleur ?? 'transparent',
      rx: e.arrondi ?? 0,
      ry: e.arrondi ?? 0,
      stroke: c?.couleur,
      strokeWidth: c?.epaisseur ?? 0,
      strokeDashArray: c?.tirets ? [c.epaisseur * 4, c.epaisseur * 3] : undefined,
    })
  }
  const url = urlBibliotheque(e.source)
  let objet: FabricObject
  if (url.endsWith('.svg')) {
    // SVG reconstruit en objets vectoriels : net à toutes les résolutions d'export.
    const { objects, options } = await loadSVGFromURL(url)
    objet = util.groupSVGElements(objects.filter((o) => o !== null), options)
  } else {
    objet = await FabricImage.fromURL(url)
  }
  objet.scaleToWidth(e.largeur)
  objet.set({ left: e.x, top: e.y })
  echelleInitiale.set(objet, { echelle: objet.scaleX, largeur: e.largeur })
  return objet
}

// Échelle d'une image à sa création, pour relire sa largeur ensuite (la boîte
// d'un SVG compte aussi l'épaisseur des traits, ce qui fausserait la mesure).
const echelleInitiale = new WeakMap<FabricObject, { echelle: number; largeur: number }>()

// Règle ce que l'on peut faire de l'objet. En mode édition :
// - un texte `libre` ou `editable` se déplace, tourne et s'élargit par les
//   côtés (sa taille se règle dans le panneau) ;
// - une image ou une forme `libre` se déplace, tourne et se redimensionne ;
//   une image garde ses proportions (poignées des coins seulement) ;
// - une image `editable` du modèle se sélectionne (pour la remplacer) sans bouger ;
// - tout le reste est verrouillé. Seuls les éléments libres se suppriment.
export function configurer(objet: FabricObject, e: Element, edition: boolean) {
  if (e.rotation) objet.set({ angle: e.rotation })
  const modifiable = edition && 'editable' in e && e.editable === true
  const texte = objet instanceof Textbox
  if (edition && (e.libre || (texte && modifiable))) {
    objet.set({ selectable: true, evented: true })
    if (texte) objet.setControlsVisibility({ tl: false, tr: false, bl: false, br: false, mt: false, mb: false })
    else if (e.type === 'image') objet.setControlsVisibility({ ml: false, mr: false, mt: false, mb: false })
  } else if (modifiable) {
    objet.set({ lockMovementX: true, lockMovementY: true, lockScalingX: true, lockScalingY: true, lockRotation: true, hasControls: false })
  } else {
    objet.set({ selectable: false, evented: false })
  }
  if (texte && !(edition && (e.libre || modifiable))) objet.set({ editable: false })
}

// Dessine une page du template sur le canevas. Renvoie l'élément de chaque objet.
export async function dessinerPage(canvas: StaticCanvas, page: Page, edition: boolean) {
  canvas.clear()
  canvas.backgroundColor = page.fond
  const elements = new Map<FabricObject, Element>()
  const objets = await Promise.all(page.elements.map(creerObjet))
  objets.forEach((objet, i) => {
    const e = page.elements[i]
    configurer(objet, e, edition)
    elements.set(objet, e)
    canvas.add(objet)
  })
  canvas.renderAll()
  return elements
}

const arrondi = (n: number) => Math.round(n * 100) / 100

// Passages d'un texte dont la couleur ou la graisse diffèrent du texte entier.
function lireStyles(t: Textbox): Style[] | undefined {
  const styles: Style[] = []
  t.getSelectionStyles(0, (t.text ?? '').length).forEach((s, i) => {
    const couleur = s.fill && String(s.fill).toLowerCase() !== String(t.fill).toLowerCase() ? String(s.fill) : undefined
    const graisse = s.fontWeight && Number(s.fontWeight) !== Number(t.fontWeight) ? Number(s.fontWeight) : undefined
    if (!couleur && !graisse) return
    const dernier = styles[styles.length - 1]
    if (dernier && dernier.fin === i && dernier.couleur === couleur && dernier.graisse === graisse) dernier.fin = i + 1
    else styles.push({ debut: i, fin: i + 1, ...(couleur && { couleur }), ...(graisse && { graisse }) })
  })
  return styles.length ? styles : undefined
}

// Relit l'état d'un objet du canevas dans le format des templates, à partir
// de l'élément d'origine (dont il garde les réglages non modifiables).
export function lireElement(objet: FabricObject, origine: Element): Element {
  const commun = { x: arrondi(objet.left), y: arrondi(objet.top), rotation: objet.angle ? arrondi(objet.angle) : undefined }
  if (origine.type === 'texte' && objet instanceof Textbox) {
    const etirement = objet.scaleX ?? 1
    return {
      ...origine,
      ...commun,
      texte: objet.text ?? '',
      police: objet.fontFamily,
      graisse: Number(objet.fontWeight),
      taille: arrondi(objet.fontSize),
      couleur: String(objet.fill),
      largeur: arrondi(objet.width * etirement),
      etirement: etirement !== 1 ? arrondi(etirement * 1000) / 1000 : undefined,
      styles: lireStyles(objet),
    }
  }
  if (origine.type === 'rectangle' && objet instanceof Rect) {
    return {
      ...origine,
      ...commun,
      largeur: arrondi(objet.width * objet.scaleX),
      hauteur: arrondi(objet.height * objet.scaleY),
      couleur: objet.fill === 'transparent' ? undefined : String(objet.fill),
      arrondi: objet.rx ? arrondi(objet.rx * Math.min(objet.scaleX, objet.scaleY)) : undefined,
    }
  }
  const initiale = echelleInitiale.get(objet)
  const largeur = initiale ? (initiale.largeur * objet.scaleX) / initiale.echelle : objet.getScaledWidth()
  return { ...origine, ...commun, largeur: arrondi(largeur) }
}

// Met la scène à l'échelle pour tenir dans la largeur et la hauteur données (px).
export function ajuster(canvas: StaticCanvas, format: Format, largeurMax: number, hauteurMax: number) {
  const zoom = Math.min(largeurMax / format.largeur, hauteurMax / format.hauteur)
  canvas.setDimensions({ width: Math.round(format.largeur * zoom), height: Math.round(format.hauteur * zoom) })
  canvas.setZoom(zoom)
  canvas.renderAll()
}

// Tailles d'export : PNG et JPEG à 150 ppp pour un support imprimé, PDF à
// 300 ppp. Un visuel d'écran s'exporte à sa taille en pixels.
const MM_PAR_POUCE = 25.4
export function taillesExport(f: Format) {
  if (f.unite === 'px') {
    return { imagePx: f.largeur, pdfPx: f.largeur, pdfPt: [f.largeur * 0.75, f.hauteur * 0.75] as [number, number] }
  }
  return {
    imagePx: Math.round((f.largeur / MM_PAR_POUCE) * 150),
    pdfPx: Math.round((f.largeur / MM_PAR_POUCE) * 300),
    pdfPt: [(f.largeur / MM_PAR_POUCE) * 72, (f.hauteur / MM_PAR_POUCE) * 72] as [number, number],
  }
}

export function chargerTemplate(id: string): Promise<Template> {
  return fetch(`${import.meta.env.BASE_URL}bibliotheque/templates/${id}.json`)
    .then((r) => {
      if (!r.ok) throw new Error(`Modèle introuvable (erreur ${r.status}).`)
      return r.json()
    })
    .then(migrerTemplate)
}
