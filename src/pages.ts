import { ArrowUpRight, SlidersHorizontal, MapPin, ArrowRight } from 'lucide'
import { $, all, icon, esc, fmt } from './ui'
import { cover } from './covers'
import {
  type Case,
  type Sighting,
  type Filters,
  frequencies,
  dateText,
  mapped,
  rangeLabel,
  year,
} from './model'

export function renderCases(page: HTMLElement, cases: Case[], open: (r: Case) => void) {
  page.innerHTML = `<div class="inner">
    <div class="page-top"><div><h1>Case files</h1><p>Follow the evidence behind twelve encounters, from eyewitness reports to radar returns.</p></div>
    <div class="segments">${['All', 'Unresolved', 'Explained', 'Inconclusive'].map((s) => `<button data-status="${s}" aria-pressed="${s === 'All'}">${s}</button>`).join('')}</div></div>
    <section id="cards"></section><p class="fine-print">Covers include cropped source material and labeled context photos. Open a case for credits and the original records. Assessments reflect the limits of the evidence.</p></div>`
  function show(s = 'All') {
    $('#cards').innerHTML = cases
      .filter((c) => s === 'All' || s === c.status)
      .map(
        (c) => `<button class="case-card" data-case="${c.id}">
      ${cover(c.id)}
      <div class="case-body"><div class="case-meta"><span class="${c.status}">${c.status}</span>${dateText(c.date)}</div>
      <h2>${esc(c.title)} ${icon(ArrowUpRight)}</h2>
      <p>${esc(c.summary)}</p><div class="loc">${icon(MapPin, 14)} ${esc(c.place)}, ${esc(c.country)}</div></div></button>`,
      )
      .join('')
    for (const button of all('.case-card'))
      button.onclick = () => open(cases.find((c) => c.id === button.dataset.case)!)
  }
  show()
  for (const b of all<HTMLButtonElement>('[data-status]'))
    b.onclick = () => {
      for (const o of all('[data-status]')) o.ariaPressed = String(b === o)
      show(b.dataset.status)
    }
}
export function renderAnalytics(
  page: HTMLElement,
  rows: Sighting[],
  filters: Filters,
  active: boolean,
  filter: () => void,
  clear: () => void,
  explore: (k: 'country' | 'shape' | 'day' | 'source', v: string) => void,
) {
  const values = [
    filters.q,
    filters.country,
    filters.shape,
    filters.source,
    filters.day || rangeLabel(filters.start, filters.end),
  ].filter(Boolean)
  const periods = frequencies(rows, (r) => String(year(r)))
  const hours = frequencies(rows, (r) => r.time?.slice(0, 2) ?? '')
  const chart = (
    name: string,
    data: [string, number][],
    field: 'country' | 'day' | 'shape' | 'source',
    hint: string,
  ) =>
    `<section class="graph"><h2>${name}</h2><p>${hint}</p>${
      data.length
        ? data
            .slice(0, 6)
            .map(
              ([item, n]) => `<button data-field="${field}" data-value="${esc(item)}">
    <span>${field === 'day' ? dateText(item) : esc(item)}</span><i style="--part:${(n / data[0][1]) * 100}%"></i>${fmt(n)}${icon(ArrowRight, 14)}</button>`,
            )
            .join('')
        : '<p>No matching records with this detail.</p>'
    }</section>`
  const cols = (times: string[], data: [string, number][], unit: string) => {
    const counts = new Map(data)
    return `<div class="columns">${times
      .map((t, i) => {
        const n = counts.get(t) ?? 0
        return `<span tabindex="0" aria-label="${t + unit} • ${n}" data-tip="${t + unit} · ${fmt(n)}" style="--value:${100 * (n / (data[0]?.[1] || 1))}%"><i></i><b>${i % Math.ceil(times.length / 7) === 0 ? t : ''}</b></span>`
      })
      .join('')}</div>`
  }
  const countries = frequencies(rows, (r) => (r.country === 'Unknown' ? '' : r.country))
  page.innerHTML = `<div class="inner">
    <div class="page-top"><div><h1>Analytics</h1><p>${esc(values.join('  ·  '))}</p></div>
    <div class="actions"><button id="chart-reset" ${!active ? 'hidden' : ''}>Clear filters</button><button id="chart-filter" class="chip">${icon(SlidersHorizontal, 16)} Filters</button></div></div>
    ${
      !rows.length
        ? '<p>No records match these filters.</p>'
        : `<div class="stats">${[
            ['Archive records', fmt(rows.length)],
            ['Mapped records', fmt(rows.filter(mapped).length)],
            ['Countries & territories', fmt(countries.length)],
            ['Busiest year', periods[0][0]],
          ]
            .map(([s, v]) => `<div><span>${s}</span><strong>${v}</strong></div>`)
            .join('')}</div>
      <div class="graphs">
      <section class="graph"><h2>Reports by year</h2><p>Gaps reflect differences in archive coverage.</p>${cols(
        Array.from({ length: filters.end - filters.start + 1 }, (_, i) => String(filters.start + i)),
        periods,
        '',
      )}</section>
      <section class="graph"><h2>Time of day</h2><p>Local hours for records with a reported time.</p>${
        hours.length
          ? cols(
              Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')),
              hours,
              ':00',
            )
          : '<p>No known times in this selection.</p>'
      }</section>
      ${chart(
        'Reported shapes',
        frequencies(rows, (r) => (r.shape === 'Unknown' ? '' : r.shape)),
        'shape',
        'Includes inferred tags. Unknown shapes are excluded.',
      )}
      ${chart('Places', countries, 'country', 'Countries and territories with the most records.')}
      ${chart(
        'Busiest dates',
        frequencies(rows, (r) => (r.date.length === 10 ? r.date : '')),
        'day',
        'Only records with a known calendar day.',
      )}
      ${chart(
        'Sources',
        frequencies(rows, (r) => r.source),
        'source',
        'Counts reflect what each agency published.',
      )}</div>`
    }
      <p class="fine-print">A record can be an archival file, a report or a featured investigation. Several reports may concern the same event. The collections span different places and periods, so the counts cannot measure the probability of seeing a UFO.</p></div>`
  $('#chart-filter').onclick = filter
  $('#chart-reset').onclick = clear
  for (const b of all('[data-field]', page))
    b.onclick = () =>
      explore(b.dataset.field as 'country' | 'shape' | 'day' | 'source', b.dataset.value!)
}
export function about(date = 'current release') {
  const a = (url: string, text: string) =>
    `<a target="_blank" rel="noreferrer" href="${url}">${text} ${icon(ArrowUpRight, 13)}</a>`
  return `<article class="about"><p>Aliens started as Brandon Stewart’s Rails project exploring UFO reports. The new observatory lets you follow an encounter from a map pin to its source, or investigate a night of your own.</p>
    <h3>Reading the archive</h3><p>Points mark approximate locations. A brighter cluster means more records in that area. Some reports have no reliable coordinates and appear only in the list. A file is a record of a report, not proof of its cause.</p>
    <p>Archive snapshot · ${esc(date)}. The sources cover different eras. A gap may mean no records are available. Dates use the precision in the source.</p>
    <h3>Reports and case files</h3>
    <p>${a('https://www.archives.gov/research/catalog/catalog-bulk-downloads/uap-bulk-download', 'Project Blue Book')} · US National Archives, 1947–1969. Catalog dates often give only a month. Open the source for the original account.</p>
    <p>${a('https://www.gov.uk/government/publications/ufo-reports-in-the-uk', 'UK Ministry of Defence')} · 1997–2009. Times are interpreted as local. Shape tags are inferred from report text. Contains public sector information licensed under the ${a('https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/', 'Open Government Licence v3.0')}.</p>
    <p>Featured investigations link to their evidence. Research index from ${a('https://aliens.co.il/en/open-data', 'ALIENS magazine')} under ${a('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}. See ${a('https://github.com/boveus/aliens/blob/master/docs/evidence.md', 'media credits')} for sources and reuse details.</p>
    <p>Contains Parliamentary information licensed under the ${a('https://www.parliament.uk/site-information/copyright-parliament/open-parliament-licence/', 'Open Parliament Licence v3.0')}.</p>
    <h3>Map and sky</h3>
    <p>Adapted place and time zone data from ${a('https://www.geonames.org/', 'GeoNames')} (CC BY 4.0). Basemap from ${a('https://www.naturalearthdata.com', 'Natural Earth')} and US Census via US Atlas. Sky calculations use ${a('https://github.com/cosinekitty/astronomy', 'Astronomy Engine')}.</p>
    <p>${a('https://cneos.jpl.nasa.gov/fireballs/', 'NASA CNEOS fireballs')} and ${a('https://planet4589.org/space/gcat/', 'J. McDowell, General Catalog of Artificial Space Objects')} (launch data adapted under CC BY 4.0). The comparison layers show detected fireballs and launch sites by UTC year. Coverage is partial.</p>
    <p>Star positions adapted from David Nash’s ${a('https://github.com/astronexus/HYG-Database', 'HYG catalog')} under ${a('https://creativecommons.org/licenses/by-sa/4.0/', 'CC BY-SA 4.0')}. The same license covers the adapted catalog.</p>
    <p>${a('https://github.com/boveus/aliens', 'Project and data notes')} ${import.meta.env.PROD ? ' · ' + a(import.meta.env.BASE_URL + 'notices.txt', 'Software and font licenses') : ''}</p></article>`
}
