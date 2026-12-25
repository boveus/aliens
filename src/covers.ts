import { esc } from './ui'
import './covers.css'

// Covers are editorial crops. Always show the unstyled image and its full credit in the viewer.
type Cover = {
  image: string
  label: string
  credit?: string
  inset?: string
  document?: boolean
}
const covers: Record<string, Cover> = {
  'case-aguadilla': { image: 'evidence/aguadilla-video.jpg', label: 'Thermal footage' },
  'case-harare': { image: 'evidence/harare-report.jpg', label: 'CIA report', document: true },
  'case-fort-carson': { image: 'evidence/fort-carson-reconstruction.jpg', label: 'FBI reconstruction' },
  'case-rendlesham': {
    image: 'context/rendlesham.jpg',
    label: 'Forest site · 2006',
    credit: 'Simon Leatherdale / Supposed UFO landing site - Rendlesham Forest',
  },
  'case-etna': { image: 'evidence/etna-hearing.jpg', label: 'Hearing exhibit' },
  'case-kazakhstan': {
    image: 'context/kazakhstan.jpg',
    label: 'Boeing 747 · Context',
    credit: 'NASA / Jim Ross. SOFIA over the Mojave Desert, 2009.',
  },
  'case-los-angeles': {
    image: 'context/los-angeles.jpg',
    label: 'Searchlight · Context',
    inset: 'evidence/los-angeles-memo.gif',
    credit:
      'Alfred T. Palmer / Office of War Information, Library of Congress. Fort Story, Virginia, 1942.',
  },
  'case-gallup': { image: 'evidence/gallup-comparison.jpg', label: 'Comparison · Nebraska, 2024' },
  'case-wewak': { image: 'evidence/wewak-cable.jpg', label: 'Embassy cable', document: true },
  'case-belgium': {
    image: 'context/belgium.jpg',
    label: 'F-16 · Context',
    credit: 'Gertrud Zach / U.S. Army. Belgian F-16 over Germany, 2016.',
  },
  'case-cosford': {
    image: 'context/cosford.jpg',
    label: 'Airfield · 2008',
    credit: 'Row17 / Cosford Airfield runway',
  },
  'case-eglin': {
    image: 'evidence/eglin-sketch.jpg',
    label: 'Pilot sketch',
    inset: 'evidence/eglin-sensors.jpg',
  },
}
const img = (path: string) => `<img src="${import.meta.env.BASE_URL}${esc(path)}" alt="">`
export function cover(id: string, small = false) {
  const entry = covers[id]
  if (!entry) return ''
  return `<span class="cover ${id} ${entry.document ? 'paper-crop' : ''} ${small ? 'mini' : ''}">
    ${img(small && id === 'case-eglin' ? entry.inset! : entry.image)}
    ${small ? '' : `${entry.inset ? `<span class="inset">${img(entry.inset)}</span>` : ''}<span class="specimen">${esc(entry.label)}</span>`}
    </span>`
}
export function coverCredit(id: string) {
  const credit = covers[id]?.credit
  if (!credit) return ''
  const photo = id === 'case-cosford' ? '707866' : id === 'case-rendlesham' ? '263104' : ''
  if (!photo) return `<small>Cover photograph · ${esc(credit)}</small>`
  return `<small>Cover · <a href="https://www.geograph.org.uk/photo/${photo}" target="_blank" rel="noreferrer">${esc(credit)}</a>. Cropped and toned under <a href="https://creativecommons.org/licenses/by-sa/2.0/" target="_blank" rel="noreferrer">CC BY-SA 2.0</a>.</small>`
}
