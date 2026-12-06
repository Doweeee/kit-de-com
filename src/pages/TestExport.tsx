import { useEffect, useRef, useState } from 'react'
import { Canvas, FabricObject, Rect, Textbox, loadSVGFromURL, util } from 'fabric'
import { t } from '../i18n'
import { chargerPolices } from '../polices'
import { exporterImage, exporterPdf, telecharger } from '../export'
import { useManifeste } from '../useManifeste'

// Page de vérification technique (étape 2 du plan) : polices de la charte dans
// le canevas, et exports PNG, JPEG, PDF fidèles à l'écran.

type Format = {
  id: 'a3' | 'carre'
  largeur: number // unités du canevas (1 unité = 1 px à 96 ppp)
  hauteur: number
  pdfPt: [number, number] // taille de la page PDF en points
  imagePx: number // largeur des exports PNG et JPEG
  pdfPx: number // largeur du rendu dans le PDF
}

const MM_EN_PX = 96 / 25.4
const MM_EN_PT = 72 / 25.4

const FORMATS: Record<Format['id'], Format> = {
  // Affiche A3 portrait : PNG et JPEG à 150 ppp, PDF à 300 ppp.
  a3: {
    id: 'a3',
    largeur: 297 * MM_EN_PX,
    hauteur: 420 * MM_EN_PX,
    pdfPt: [297 * MM_EN_PT, 420 * MM_EN_PT],
    imagePx: Math.round((297 / 25.4) * 150),
    pdfPx: Math.round((297 / 25.4) * 300),
  },
  carre: { id: 'carre', largeur: 1080, hauteur: 1080, pdfPt: [810, 810], imagePx: 1080, pdfPx: 1080 },
}

// Depuis Fabric v7, left et top désignent le centre de l'objet par défaut.
// On revient au coin supérieur gauche, plus simple pour décrire un template.
FabricObject.ownDefaults.originX = 'left'
FabricObject.ownDefaults.originY = 'top'

const ORANGE = '#ff9416'
const ENCRE = '#1a1a1a'
const HAUTEUR_AFFICHAGE = 640

async function construireScene(canvas: Canvas, f: Format) {
  canvas.clear()
  canvas.backgroundColor = '#ffffff'
  const L = f.largeur
  const H = f.hauteur
  const verrou = { selectable: false, evented: false }

  const lignes: [string, string][] = [
    ['LES ENTREPRISES', ENCRE],
    ["D'IA", ORANGE],
    ['JOUENT AVEC', ENCRE],
    ['NOS VIES', ORANGE],
  ]
  const taille = H * 0.09
  lignes.forEach(([texte, couleur], i) => {
    canvas.add(
      new Textbox(texte, {
        ...verrou,
        left: L * 0.08,
        top: H * 0.06 + i * taille * 1.02,
        width: L * 0.84,
        fontFamily: 'Saira Condensed',
        fontWeight: '700',
        fontSize: taille,
        lineHeight: 1,
        fill: couleur,
        textAlign: 'center',
      }),
    )
  })

  canvas.add(new Rect({ ...verrou, left: L * 0.08, top: H * 0.45, width: L * 0.84, height: H * 0.012, fill: ORANGE }))

  // Zone éditable : bloc orange avec texte modifiable sur place.
  canvas.add(new Rect({ ...verrou, left: L * 0.08, top: H * 0.5, width: L * 0.84, height: H * 0.22, fill: ORANGE }))
  canvas.add(
    new Textbox('Rassemblement samedi 14 juin à 14 h, place de la République. Élan, œuvre, ÇA, À, É.', {
      left: L * 0.11,
      top: H * 0.52,
      width: L * 0.78,
      fontFamily: 'Libre Franklin',
      fontWeight: '700',
      fontSize: H * 0.04,
      fill: '#ffffff',
      textAlign: 'center',
      lockMovementX: true,
      lockMovementY: true,
      hasControls: false,
    }),
  )

  const { objects, options } = await loadSVGFromURL(`${import.meta.env.BASE_URL}bibliotheque/logos/logo-tshirt-blanc.svg`)
  const logo = util.groupSVGElements(objects.filter((o) => o !== null), options)
  logo.scaleToWidth(L * 0.6)
  logo.set({ ...verrou, left: (L - logo.getScaledWidth()) / 2, top: H * 0.8 })
  canvas.add(logo)

  const zoom = HAUTEUR_AFFICHAGE / H
  canvas.setDimensions({ width: Math.round(L * zoom), height: Math.round(H * zoom) })
  canvas.setZoom(zoom)
  canvas.renderAll()
}

export function TestExport() {
  const refCanvas = useRef<HTMLCanvasElement>(null)
  const [canvas, setCanvas] = useState<Canvas | null>(null)
  const [format, setFormat] = useState<Format>(FORMATS.a3)
  const [occupe, setOccupe] = useState(true)
  const [detail, setDetail] = useState('')

  const { manifeste } = useManifeste()

  useEffect(() => {
    if (!manifeste) return
    const c = new Canvas(refCanvas.current!)
    let annule = false
    chargerPolices(manifeste).then(() => {
      if (!annule) setCanvas(c)
    })
    return () => {
      annule = true
      c.dispose()
    }
  }, [manifeste])

  useEffect(() => {
    if (!canvas) return
    setOccupe(true)
    construireScene(canvas, format).then(() => setOccupe(false))
  }, [canvas, format])

  async function exporter(type: 'png' | 'jpeg' | 'pdf') {
    if (!canvas) return
    setOccupe(true)
    const debut = performance.now()
    const scene = { largeur: format.largeur, hauteur: format.hauteur }
    const blob =
      type === 'pdf'
        ? await exporterPdf(canvas, scene, format.pdfPt[0], format.pdfPt[1], format.pdfPx)
        : await exporterImage(canvas, scene, format.imagePx, type === 'png' ? 'image/png' : 'image/jpeg')
    telecharger(blob, `test-${format.id}.${type === 'jpeg' ? 'jpg' : type}`)
    const duree = Math.round(performance.now() - debut)
    setDetail(`${type.toUpperCase()}, ${(blob.size / 1024).toFixed(0)} Ko, ${duree} ms`)
    setOccupe(false)
  }

  return (
    <main>
      <h1>{t('test.titre')}</h1>
      <p className="note">{t('test.intro')}</p>
      <div className="outils">
        <label>
          {t('test.format')}{' '}
          <select value={format.id} onChange={(e) => setFormat(FORMATS[e.target.value as Format['id']])}>
            <option value="a3">{t('test.formatA3')}</option>
            <option value="carre">{t('test.formatCarre')}</option>
          </select>
        </label>
        <button disabled={occupe} onClick={() => exporter('png')}>{t('test.exportPng')}</button>
        <button disabled={occupe} onClick={() => exporter('jpeg')}>{t('test.exportJpeg')}</button>
        <button disabled={occupe} onClick={() => exporter('pdf')}>{t('test.exportPdf')}</button>
      </div>
      <p className="note" aria-live="polite">
        {!canvas ? t('test.chargement') : occupe ? t('test.exportEnCours') : detail && t('test.dernierExport', { detail })}
      </p>
      <div className="scene">
        <canvas ref={refCanvas} />
      </div>
    </main>
  )
}
