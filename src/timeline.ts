import { Pause, Play, RotateCcw } from 'lucide'
import { type Filters, type Sighting, rangeLabel, year } from './model'
import { $, all, icon, fmt } from './ui'

export function timeline(
  el: HTMLElement,
  min: number,
  max: number,
  f: Filters,
  onChange: () => void,
  layerYears: () => number[],
) {
  const n = max - min + 1
  let interval = 0
  let saved: [number, number] | null = null
  let speed = 1
  let years: number[] = []
  let remaining: number[] = []
  const button = (title: string, svg: string, id: string) =>
    `<button class="icon-btn" id="${id}" title="${title}" aria-label="${title}">${svg}</button>`
  el.innerHTML = `<div class="tl-head">${button('Play timeline', icon(Play, 18), 'play')}
    <div><span class="kicker">Timeline</span><strong id="year-label"></strong></div></div>
    <div id="track"><div id="bars"></div><div id="rail"></div>
    <input type="range" min="${min}" max="${max}" value="${min}" aria-label="First year" id="start">
    <input type="range" min="${min}" max="${max}" value="${max}" aria-label="Last year" id="end">
    <div class="ticks"></div></div>
    <div class="tl-buttons"><button id="speed" title="Playback speed" aria-label="Playback speed">1×</button>${button('Reset timeline', icon(RotateCcw, 16), 'reset-time')}</div>`
  const start = $<HTMLInputElement>('#start'),
    end = $<HTMLInputElement>('#end')
  const play = $('#play')
  function stop(restore = true) {
    if (interval) clearInterval(interval)
    interval = 0
    play.innerHTML = icon(Play, 18)
    play.ariaLabel = play.title = 'Play timeline'
    if (restore && saved) {
      ;[f.start, f.end] = saved
    }
    saved = null
  }
  const bars = $('#bars')
  bars.innerHTML = Array.from(
    { length: n },
    (_, i) => `<button class="bar" tabindex="-1" data-year="${min + i}"></button>`,
  ).join('')
  const nodes = all('.bar', bars)
  const ticks = [
    min,
    ...Array.from(
      { length: Math.floor((max - min) / 10) + 1 },
      (_, i) => Math.ceil(min / 10) * 10 + i * 10,
    ).filter((v) => v > min + 5 && v < max - 5),
    max,
  ]
  $('.ticks', el).innerHTML = ticks
    .map((v) => `<span style="left:${((v - min) / (max - min)) * 100}%">${v}</span>`)
    .join('')
  const slider = (left: boolean) => {
    stop(false)
    const a = +start.value,
      b = +end.value
    f.start = left ? Math.min(a, b) : a
    f.end = left ? b : Math.max(a, b)
    f.day = ''
    onChange()
  }
  start.oninput = () => slider(true)
  end.oninput = () => slider(false)
  bars.onclick = (e) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>('.bar')
    if (!target) return
    stop(false)
    f.start = f.end = Number(target.dataset.year)
    f.day = ''
    onChange()
  }
  $('#reset-time').onclick = () => {
    stop(false)
    f.start = min
    f.end = max
    f.day = ''
    onChange()
  }
  function run() {
    interval = window.setInterval(() => {
      const next = remaining.shift()
      if (next === undefined) stop()
      else f.start = f.end = next
      onChange()
    }, 650 / speed)
  }
  $('#speed').onclick = () => {
    speed = speed === 1 ? 2 : speed === 2 ? 4 : 1
    $('#speed').textContent = speed + '×'
    if (interval) {
      clearInterval(interval)
      run()
    }
  }
  play.onclick = () => {
    if (interval) {
      stop(false)
      onChange()
      return
    }
    const from = f.start === max ? min : f.start
    const to = f.start === f.end ? max : f.end
    remaining = [...new Set([...years, ...layerYears()])]
      .filter((y) => y >= from && y <= to)
      .sort((a, b) => a - b)
    const first = remaining.shift()
    if (first === undefined) return
    saved = [f.start, f.end]
    f.day = ''
    f.start = f.end = first
    play.innerHTML = icon(Pause, 18)
    play.ariaLabel = play.title = 'Pause timeline'
    run()
    onChange()
  }
  return {
    stop,
    playing: () => !!interval,
    update(base: Sighting[]) {
      const counts = Array(n).fill(0)
      for (const r of base) counts[year(r) - min]++
      years = counts.flatMap((count, i) => (count ? [i + min] : []))
      const peak = Math.max(...counts, 1)
      nodes.forEach((bar, i) => {
        const v = counts[i],
          y = i + min
        bar.style.setProperty('--h', 100 * Math.sqrt(v / peak) + '%')
        bar.classList.toggle('empty', !v)
        bar.classList.toggle('off', y < f.start || y > f.end)
        bar.ariaLabel = bar.title = `${y} · ${fmt(v)} ${v === 1 ? 'record' : 'records'}`
      })
      start.value = String(f.start)
      end.value = String(f.end)
      start.style.zIndex = f.end === max && f.start === max ? '3' : '1'
      $('#year-label').textContent = rangeLabel(f.start, f.end)
      $('#rail').style.left = ((f.start - min) / (max - min)) * 100 + '%'
      $('#rail').style.right = ((max - f.end) / (max - min)) * 100 + '%'
    },
  }
}
