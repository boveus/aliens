import { createElement, type IconNode } from 'lucide'
import type { Sighting } from './model'
export const $ = <T extends HTMLElement = HTMLElement>(s: string, base: ParentNode = document) =>
  base.querySelector<T>(s)!
export const all = <T extends HTMLElement = HTMLElement>(s: string, base: ParentNode = document) =>
  Array.from(base.querySelectorAll<T>(s))
export const fmt = (num: number) => num.toLocaleString('en-US')
export const esc = (s: unknown) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (t) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[t]!,
  )
export const icon = (node: IconNode, size = 18) =>
  createElement(node, { width: size, height: size, 'aria-hidden': 'true', 'stroke-width': 1.75 })
    .outerHTML
export const data = async <T>(path: string): Promise<T> => {
  const resp = await fetch(import.meta.env.BASE_URL + path)
  if (!resp.ok) throw new Error('Cannot load ' + path)
  return resp.json()
}
export function location(r: Sighting) {
  if (!r.region && r.place.endsWith(' ' + r.country)) return r.place
  return [r.place, r.region || r.country].filter((v, i, a) => v && a.indexOf(v) === i).join(', ')
}
let timer = 0
export function toast(text: string) {
  const el = $('#toast')
  el.textContent = text
  el.classList.add('shown')
  clearTimeout(timer)
  timer = window.setTimeout(() => el.classList.remove('shown'), 2800)
}
export const logo = `<svg class="logo" aria-hidden="true" viewBox="0 0 50 42" fill="currentColor">
  <g transform="rotate(-18 25 21)"><path d="M13.8 16a11.4 11.4 0 0 1 22.4 0c-6-1.3-16.4-1.3-22.4 0"/><ellipse cx="25" cy="23" rx="23" ry="6.6"/><path fill="#0a1016" d="M4 23Q25 28 46 23Q25 32 4 23"/><path d="M19 31l-6 6 7-1 3-5m8 0 6 6-7-1-3-5M24 32l-1 8h4l-1-8Z"/></g>
  <path d="M42 1c.7 4.8 1.2 5.5 5 6-3.8.8-4.3 1.3-5 6-.7-4.7-1.5-5.2-5-6 3.5-.5 4.3-1.2 5-6Z"/>
</svg>`
