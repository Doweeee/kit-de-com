import { FabricImage, FabricObject, Rect, Textbox, loadSVGFromURL, util, type StaticCanvas } from 'fabric'
import { migrerTemplate, type Element, type Format, type Template } from './template'

// Depuis Fabric v7, left et top désignent le centre de l'objet par défaut.
// On revient au coin supérieur gauche, comme dans le format des templates.
FabricObject.ownDefaults.originX = 'left'
FabricObject.ownDefaults.originY = 'top'

const ALIGNEMENTS = { gauche: 'left', centre: 'center', droite: 'right' } as const

const urlBibliotheque = (source: string) =>
  source.startsWith('data:') ? source : `${import.meta.env.BASE_URL}bibliotheque/${source}`

async function creerObjet(e: Element): Promise<FabricObject> {
  if (e.type === 'texte') {
    return new Textbox(e.texte, {
      left: e.x,
      top: e.y,
      width: e.largeur,
      fontFamily: e.police,
      fontWeight: e.graisse,
      fontSize: e.taille,
      fill: e.couleur,
      textAlign: ALIGNEMENTS[e.alignement],
      lineHeight: e.interligne ?? 1,
    })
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
  return objet
}

// Dessine le template sur le canevas. En mode édition, seuls les textes
// marqués `editable` peuvent être sélectionnés et modifiés ; ils ne bougent
// pas. Tout le reste est verrouillé. Renvoie l'élément de chaque objet.
export async function dessinerTemplate(canvas: StaticCanvas, t: Template, edition: boolean) {
  canvas.clear()
  canvas.backgroundColor = t.fond
  const elements = new Map<FabricObject, Element>()
  const objets = await Promise.all(t.elements.map(creerObjet))
  objets.forEach((objet, i) => {
    const e = t.elements[i]
    if (e.rotation) objet.set({ angle: e.rotation })
    const editable = edition && e.type === 'texte' && e.editable === true
    objet.set(
      editable
        ? { lockMovementX: true, lockMovementY: true, lockScalingX: true, lockScalingY: true, lockRotation: true, hasControls: false }
        : { selectable: false, evented: false },
    )
    if (!editable && objet instanceof Textbox) objet.set({ editable: false })
    elements.set(objet, e)
    canvas.add(objet)
  })
  canvas.renderAll()
  return elements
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
