import type { StaticCanvas } from 'fabric'
import { PDFDocument } from 'pdf-lib'

// Hauteur maximale d'une bande rendue pour le PDF. Safari refuse les canevas
// de plus d'environ 16,7 millions de pixels : un A3 à 300 ppp (3508 x 4961)
// dépasse, on le rend donc en bandes horizontales empilées dans la page.
const BANDE_MAX_PX = 2048

// Taille de la scène en unités du canevas (avant zoom d'affichage).
export type TailleScene = { largeur: number; hauteur: number }

function versBlob(el: HTMLCanvasElement, type: string): Promise<Blob> {
  return new Promise((ok, ko) =>
    el.toBlob((b) => (b ? ok(b) : ko(new Error("Le navigateur n'a pas pu produire l'image."))), type, 0.92),
  )
}

function preparer(canvas: StaticCanvas) {
  if ('discardActiveObject' in canvas) (canvas as { discardActiveObject: () => void }).discardActiveObject()
  canvas.renderAll()
}

// Rend une bande horizontale de la scène. Les coordonnées passées à Fabric
// sont en pixels affichés, d'où la multiplication par le zoom. Le calcul part
// de la taille de la scène et non de celle du canevas à l'écran, qui est
// arrondie au pixel près.
function rendreBande(canvas: StaticCanvas, scene: TailleScene, largeurPx: number, hautPx: number, hauteurPx: number) {
  const zoom = canvas.getZoom()
  const multiplicateur = largeurPx / (scene.largeur * zoom)
  return canvas.toCanvasElement(multiplicateur, {
    left: 0,
    top: hautPx / multiplicateur,
    width: scene.largeur * zoom,
    height: hauteurPx / multiplicateur,
  })
}

function hauteurPx(scene: TailleScene, largeurPx: number) {
  return Math.round((scene.hauteur * largeurPx) / scene.largeur)
}

// Image de la scène entière, à la largeur demandée en pixels.
export async function exporterImage(
  canvas: StaticCanvas,
  scene: TailleScene,
  largeurPx: number,
  type: 'image/png' | 'image/jpeg',
): Promise<Blob> {
  preparer(canvas)
  return versBlob(rendreBande(canvas, scene, largeurPx, 0, hauteurPx(scene, largeurPx)), type)
}

// PDF avec une page par canevas, aux dimensions données (en points), chaque
// scène étant rendue à la largeur demandée en pixels.
export async function exporterPdf(
  canevas: StaticCanvas[],
  scene: TailleScene,
  largeurPt: number,
  hauteurPt: number,
  largeurPx: number,
): Promise<Blob> {
  const totalPx = hauteurPx(scene, largeurPx)
  const ptParPx = hauteurPt / totalPx

  const pdf = await PDFDocument.create()
  for (const canvas of canevas) {
    preparer(canvas)
    const page = pdf.addPage([largeurPt, hauteurPt])
    for (let hautPx = 0; hautPx < totalPx; hautPx += BANDE_MAX_PX) {
      const bandePx = Math.min(BANDE_MAX_PX, totalPx - hautPx)
      const el = rendreBande(canvas, scene, largeurPx, hautPx, bandePx)
      const image = await pdf.embedPng(await (await versBlob(el, 'image/png')).arrayBuffer())
      page.drawImage(image, {
        x: 0,
        y: hauteurPt - (hautPx + bandePx) * ptParPx,
        width: largeurPt,
        height: bandePx * ptParPx,
      })
    }
  }
  return new Blob([(await pdf.save()) as Uint8Array<ArrayBuffer>], { type: 'application/pdf' })
}

export function telecharger(blob: Blob, nomFichier: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nomFichier
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
