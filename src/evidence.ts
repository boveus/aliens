import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Files,
  Film,
  Image,
  Play,
  ZoomIn,
  ZoomOut,
} from 'lucide'
import { $, all, icon, esc } from './ui'
import type { Case } from './model'
import './evidence.css'

type Artifact = {
  type: 'Still' | 'Document' | 'Video' | 'Diagram' | 'Photo'
  title: string
  caption: string
  credit: string
  url: string
  image?: string
}
export type Collection = Record<string, Artifact[]>
const category = (item: Artifact) =>
  item.type === 'Video' ? 'Footage' : item.type === 'Document' ? 'Documents' : 'Images'
const symbol = (item: Artifact) =>
  item.type === 'Video' ? Film : item.type === 'Document' ? Files : Image
const src = (item: Artifact) => esc(import.meta.env.BASE_URL + item.image)

export function evidence(
  collection: Collection,
  cases: Case[],
  dialog: HTMLDialogElement,
  shell: (label: string, content: string) => void,
  openCase: (r: Case) => void,
) {
  const entries = Object.entries(collection).flatMap(([id, items]) =>
    items.map((item) => ({ ...item, id })),
  )
  type Entry = (typeof entries)[number]
  function inspect(items: Entry[], index: number, inline = false) {
    const item = items[index]
    const related = cases.find((r) => r.id === item.id)
    const video = item.type === 'Video'
    const action = video
      ? 'Watch at source'
      : item.type === 'Document'
        ? 'Read original'
        : 'Open original'
    const link = `href="${esc(item.url)}" rel="noopener noreferrer" target="_blank"`
    shell(
      item.title,
      `<div class="viewer">
      ${item.image ? `<div class="scan"><button aria-label="Enlarge image"><img alt="${esc(item.caption)}" src="${src(item)}"><span>${icon(ZoomIn)}</span></button></div>` : ''}
      <div class="viewer-body">
        <div class="kicker">${esc(item.type)} · ${esc(item.credit)}</div>
        <p>${esc(item.caption)}</p>
        <div class="viewer-actions"><a class="primary" ${link}>${video ? icon(Play, 15) : ''}${action} ${icon(ArrowUpRight, 15)}</a>
        ${!inline && related ? `<button id="related">${icon(BookOpen, 16)} Case file</button>` : ''}
        ${items.length > 1 ? `<div class="paging"><button class="icon-btn" aria-label="Previous item">${icon(ArrowLeft)}</button>${index + 1} / ${items.length}<button class="icon-btn" aria-label="Next item">${icon(ArrowRight)}</button></div>` : ''}
        </div>
      </div></div>`,
    )
    if (!inline && related)
      $('#related').onclick = () => {
        dialog.close()
        openCase(related)
      }
    if (item.image) {
      const zoom = $('.scan button', dialog)
      zoom.onclick = () => {
        const enlarged = zoom.classList.toggle('enlarged')
        zoom.ariaLabel = enlarged ? 'Fit image' : 'Enlarge image'
        $('span', zoom).innerHTML = icon(enlarged ? ZoomOut : ZoomIn)
      }
    }
    const advance = (delta: number) => {
      inspect(items, (index + items.length + delta) % items.length, inline)
      all('.paging button', dialog)[delta === 1 ? 1 : 0].focus({ preventScroll: true })
    }
    all('.paging button', dialog).forEach(
      (button, i) => (button.onclick = () => advance(i === 1 ? 1 : -1)),
    )
    dialog.onkeydown = (e) => {
      if (!dialog.querySelector('.viewer') || items.length < 2 || dialog.querySelector('.enlarged'))
        return
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault()
        advance(e.key === 'ArrowRight' ? 1 : -1)
      }
    }
  }
  function render(page: HTMLElement) {
    const groups = ['All', ...new Set(entries.map(category))]
    page.innerHTML = `<div class="inner"><div class="page-top"><div><h1>Evidence library</h1>
      <p>Inspect the original records. Full videos and documents open at the source.</p></div>
      <div class="segments">${groups.map((label) => `<button aria-pressed="${label === 'All'}">${label}</button>`).join('')}</div></div>
      <section id="library" aria-label="Released materials"></section>
      <p class="fine-print">The appearance of U.S. Department of War (DoW) visual information does not imply or constitute DoW endorsement. <a href="https://www.dvidshub.net/about/copyright" target="_blank" rel="noreferrer">DVIDS public use notice</a></p></div>`
    const filters = all('.segments button', page)
    function show(filter: HTMLElement) {
      for (const b of filters) b.ariaPressed = String(filter === b)
      const items = entries.filter(
        (item) => filter.textContent === 'All' || category(item) === filter.textContent,
      )
      $('#library').innerHTML = items
        .map(
          (item) => `<button class="artifact">
        <span class="preview">${item.image ? `<img loading="lazy" alt="" src="${src(item)}">` : icon(symbol(item), 54)}
        ${item.type === 'Video' ? `<i>${icon(Play, 22)}</i>` : ''}</span>
        <span class="kicker">${icon(symbol(item), 14)} ${esc(item.type)}</span>
        <strong>${esc(item.title)}</strong><small>${esc(item.credit)}</small></button>`,
        )
        .join('')
      all('.artifact', page).forEach((button, i) => (button.onclick = () => inspect(items, i)))
    }
    filters.forEach((b) => (b.onclick = () => show(b)))
    show(filters[0])
  }
  function attach(detail: HTMLElement, id: string) {
    const items = entries.filter((item) => item.id === id)
    if (!items.length) return
    const holder = $('.artifacts', detail)
    holder.innerHTML = items
      .map(
        (item) =>
          `<button>${item.image ? `<img alt="" src="${src(item)}">` : icon(symbol(item), 25)}<span><small>${item.type}</small>${esc(item.title)}</span>${icon(item.type === 'Video' ? Play : ZoomIn, 16)}</button>`,
      )
      .join('')
    all('button', holder).forEach((b, i) => (b.onclick = () => inspect(items, i, true)))
  }
  return { render, attach }
}
