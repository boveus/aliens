import { ArrowUpRight, SlidersHorizontal, MapPin, ArrowRight } from 'lucide'
import { $, all, icon, esc, fmt } from './ui'
import { coverageSince2010 } from './review'
import { cover } from './covers'
import {
  accessOptions,
  type Case,
  type Sighting,
  type Filters,
  frequencies,
  tagLabel,
  phenomena,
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
type Field = 'country' | 'shape' | 'day' | 'source' | 'year' | 'phenomenon'

function coverage(rows: Sighting[], years: string[]) {
  const source = (r: Sighting) => r.source
  const entries = frequencies(rows, source)
  const ticks = years.filter(
    (_, i) =>
      i === 0 || i === years.length - 1 || (years.length > 3 && i === Math.floor(years.length / 2)),
  )
  return `<section class="graph coverage"><h2>Source coverage</h2>
    <p>Each lit tick marks a year with at least one record. Select a collection to explore it.</p>
    <div class="coverage-line coverage-labels" aria-hidden="true"><span>Collection</span><span>Span</span>
       <span class="strip">${ticks.map((t) => `<span>${t}</span>`).join('')}</span><span>Records</span></div>
    ${entries
      .map(([name, count]) => {
        const included = rows.filter((r) => source(r) === name)
        const counts = new Map(frequencies(included, (r) => String(year(r))))
        const dates = [...counts.keys()].map(Number)
        const range = rangeLabel(Math.min(...dates), Math.max(...dates))
        return `<button class="coverage-line" data-field="source" data-value="${esc(name)}"><span>${esc(name)}</span><small>${range}</small>
        <span class="strip" aria-hidden="true">${years.map((y) => `<i class="${counts.has(y) ? 'lit' : ''}" title="${y} · ${fmt(counts.get(y) ?? 0)}"></i>`).join('')}</span>
        <span>${fmt(count)}</span></button>`
      })
      .join('')}</section>`
}

export function renderAnalytics(
  page: HTMLElement,
  rows: Sighting[],
  filters: Filters,
  active: boolean,
  filter: () => void,
  clear: () => void,
  explore: (k: Field, v: string) => void,
) {
  const values = [
    filters.q,
    accessOptions[filters.access as keyof typeof accessOptions],
    filters.country,
    tagLabel(filters.shape),
    filters.phenomenon,
    filters.source,
    filters.day || rangeLabel(filters.start, filters.end),
  ].filter(Boolean)
  const periods = frequencies(rows, (r) => String(year(r)))
  const hours = frequencies(rows, (r) => r.time?.slice(0, 2) ?? '')
  const chart = (name: string, data: [string, number][], field: Field, hint: string) =>
    `<section class="graph"><h2>${name}</h2><p>${hint}</p>${
      data.length
        ? data
            .slice(0, field === 'shape' || field === 'phenomenon' ? data.length : 6)
            .map(
              ([item, n]) => `<button data-field="${field}" data-value="${esc(item)}">
    <span>${field === 'day' ? dateText(item) : esc(field === 'shape' ? tagLabel(item) : item)}</span><i style="--part:${(n / data[0][1]) * 100}%"></i>${fmt(n)}${icon(ArrowRight, 14)}</button>`,
            )
            .join('')
        : '<p>No matching records with this detail.</p>'
    }</section>`
  const years = Array.from({ length: filters.end - filters.start + 1 }, (_, i) =>
    String(filters.start + i),
  )
  const cols = (times: string[], data: [string, number][], unit: string) => {
    const counts = new Map(data)
    return `<div class="columns">${times
      .map((t, i) => {
        const n = counts.get(t) ?? 0
        const drill = unit === '' && n > 0
        const el = drill ? 'button' : 'span'
        return `<${el} ${drill ? 'data-field="year" data-value="' + t + '"' : 'tabindex="0"'} aria-label="${t + unit} • ${n}" data-tip="${t + unit} · ${fmt(n)}" style="--value:${n ? Math.max(2, 100 * (n / data[0][1])) : 0}%"><i></i><b>${i % Math.ceil(times.length / 7) === 0 ? t : ''}</b></${el}>`
      })
      .join('')}</div>`
  }
  const recent = coverageSince2010(rows)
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
      <section class="graph"><h2>Reports by year</h2><p>Select a year to explore its records. Small bars may represent a single report.</p>${cols(
        years,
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
        `${fmt(rows.filter((r) => r.shape !== 'Unknown').length)} of ${fmt(rows.length)} records have a shape tag. Includes inferred shapes.`,
      )}
      ${chart(
        'Reported phenomena',
        phenomena
          .map((tag): [string, number] => [tag, rows.filter((r) => r.phenomena?.includes(tag)).length])
          .filter(([, n]) => n > 0)
          .sort((a, b) => b[1] - a[1]),
        'phenomenon',
        `${fmt(rows.filter((r) => r.phenomena?.length).length)} tagged records. One report can describe several phenomena.`,
      )}
      ${chart('Places', countries, 'country', 'Countries and territories with the most records.')}
      ${chart(
        'Busiest dates',
        frequencies(rows, (r) => (r.date.length === 10 ? r.date : '')),
        'day',
        'Only records with a known calendar day.',
      )}
      ${
        recent.search.reports
          ? `<section class="graph recent">
        <h2>Coverage since 2010</h2><p>Countries and territories in this selection, including featured cases. A map pin can mark a landmark. Sky replay requires a usable viewpoint and local clock.</p>
        <div class="recent-metrics">${(
          [
            ['Search', recent.search],
            ['Map', recent.map],
            ['Sky replay', recent.replay],
          ] as const
        )
          .map(
            ([label, metric]) =>
              `<div><strong>${metric.countries.length}</strong><span>${label}</span><small>${fmt(metric.reports)} reports</small></div>`,
          )
          .join('')}</div>
        <details><summary>See mapped countries</summary><p>${esc(recent.map.countries.join(' · ') || 'No recent pins in this selection.')}</p></details>
      </section>`
          : ''
      }
      ${coverage(rows, years)}</div>`
    }
      <p class="fine-print">A record can be an archival file, a report or a featured investigation. Several reports may concern the same event. The collections span different places and periods, so the counts cannot measure the probability of seeing a UFO.</p></div>`
  $('#chart-filter').onclick = filter
  $('#chart-reset').onclick = clear
  for (const b of all('[data-field]', page))
    b.onclick = () => explore(b.dataset.field as Field, b.dataset.value!)
}
export function about(date = 'current release', records: Sighting[] = []) {
  const a = (url: string, text: string) =>
    `<a target="_blank" rel="noreferrer" href="${url}">${text} ${icon(ArrowUpRight, 13)}</a>`
  return `<article class="about"><p>Aliens started as Brandon Stewart’s Rails project exploring UFO reports. The new observatory lets you follow an encounter from a map pin to its source, or investigate a night of your own.</p>
    <h3>Reading the archive</h3><p>Points mark approximate locations. A brighter cluster means more records in that area. Some reports have no reliable coordinates and appear only in the list. A file is a record of a report, not proof of its cause.</p>
    <p>Archive snapshot · ${esc(date)}. ${records.length ? fmt(records.length) + ' catalog entries across ' + new Set(records.map(year)).size + ' years, plus featured investigations.' : ''} Coverage varies by place and year. See Analytics for the years each source covers.</p>
    <p>Shape describes an object’s outline or form. Phenomena describe lights, formations, sounds and other features. A triangle of lights can have an unspecified shape. We infer tags from descriptions or review the source by hand. ${a('https://github.com/boveus/aliens/blob/master/docs/sources.md', 'How we classify reports')}</p>
    <h3>Reports and case files</h3>
    <p>${a('https://www.archives.gov/research/catalog/catalog-bulk-downloads/uap-bulk-download', 'Project Blue Book')} · US National Archives, 1947–1969. Catalog dates often give only a month. Open the source for the original account.</p>
    <p>${a('https://github.com/boveus/aliens/blob/master/docs/faa.md', 'US reports since 1996')} · FAA logs, NASA aviation reports, federal releases and selected witness accounts. Aviation pins can mark a reference point along a flight. The ≈ symbol marks an estimated local time from a log or witness account. Several crews may report the same event.</p>
    <p>Includes summaries adapted from ${a('https://alientavern.com/sightings/reports', 'Alien Tavern')} and selected dates and locations from ${a('https://aliens.co.il/en/open-data', 'ALIENS magazine')} and ${a('https://www.uapamericatv.com/', 'UAP America')} under ${a('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}. Airport and beacon locations from ${a('https://ourairports.com/data/', 'OurAirports')}.</p>
    <p>${a('https://www.gov.uk/government/publications/ufo-reports-in-the-uk', 'UK Ministry of Defence')} · 1997–2009. Times are interpreted as local. Contains public sector information licensed under the ${a('https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/', 'Open Government Licence v3.0')}.</p>
    <p>${a('https://zenodo.org/records/24769716', 'GEP · UFO / UAP Falldaten 1972–2026.11')} · Gesellschaft zur Erforschung des UFO-Phänomens e.V., D. Ammon, T. A. Günter, A. Kramer and H.-W. Peiniger. Selected records, normalized fields, inferred tags and approximate locations under ${a('https://cdla.dev/permissive-1-0/', 'CDLA Permissive 1.0')}. Only the “Unidentified” label indicates that GEP classified a sighting that way. Some accounts predate the catalog.</p>
    <p>${a('https://bibliotecavirtual.defensa.gob.es/BVMDefensa/exp_ovni/es/inicio/inicio.do', 'Spanish Air Force')} · Selected dates and adapted locations. <span lang="es">Fuente: Biblioteca Central del Ejército del Aire y del Espacio / Biblioteca Virtual de Defensa</span> · ${a('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}.</p>
    <p>${a('https://www.argentina.gob.ar/fuerzaaerea/centro-de-identificacion-aeroespacial', 'Argentine Air Force')} · Adapted case indexes and English notes from CEFAE and CIAE, ${a('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}. Some investigations identified ordinary causes.</p>
    <p>${a('https://github.com/boveus/aliens/blob/master/docs/historical.md', 'Royal Australian Air Force and UK National Archives')} · Selected Australian tables from 1973 and 1974 and UK archival guides. UK public sector information is covered by the Open Government Licence v3.0. ${a('https://github.com/boveus/aliens/blob/master/docs/sources.md', 'Early reports')} include Smithsonian Air &amp; Space and UFO-Sverige.</p>
    <p>Featured investigations link to their evidence. Research index from ${a('https://aliens.co.il/en/open-data', 'ALIENS magazine')} under ${a('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}. See ${a('https://github.com/boveus/aliens/blob/master/docs/evidence.md', 'media credits')} for sources and reuse details.</p>
    <p>Contains Parliamentary information licensed under the ${a('https://www.parliament.uk/site-information/copyright-parliament/open-parliament-licence/', 'Open Parliament Licence v3.0')}.</p>
    <p>${a('https://github.com/boveus/aliens/blob/master/docs/review.md', 'Data review and methods')} · Reviewed corrections keep original catalog entries and source links. Estimated windows and town centers are labeled. Automatic connections compare times, approximate positions and distinctive features. A connection cannot establish the number of witnesses.</p>
    <p>${a('https://github.com/boveus/aliens/blob/master/docs/new-sources.md', 'International investigations')} · Adapted from the Australian Transport Safety Bureau under ${a('https://creativecommons.org/licenses/by/3.0/au/', 'CC BY 3.0 Australia')} and ${a('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}, and the Japan Meteorological Agency under ${a('https://www.digital.go.jp/en/resources/open_data/public_data_license_v1.0', 'PDL 1.0')}. Includes event facts reported by Chile’s SEFAA and the US Department of Defense.</p>
    <h3>Map and sky</h3>
    <p>Adapted place and time zone data from ${a('https://www.geonames.org/', 'GeoNames')} (CC BY 4.0). Basemap from ${a('https://www.naturalearthdata.com', 'Natural Earth')} and US Census via US Atlas. Sky calculations use ${a('https://github.com/cosinekitty/astronomy', 'Astronomy Engine')}.</p>
    <p>${a('https://cneos.jpl.nasa.gov/fireballs/', 'NASA CNEOS fireballs')} and ${a('https://planet4589.org/space/gcat/', 'J. McDowell, General Catalog of Artificial Space Objects')} (launch data adapted under CC BY 4.0). The comparison layers show detected fireballs and launch sites by UTC year. Coverage is partial.</p>
    <p>Star positions adapted from David Nash’s ${a('https://github.com/astronexus/HYG-Database', 'HYG catalog')} under ${a('https://creativecommons.org/licenses/by-sa/4.0/', 'CC BY-SA 4.0')}. The same license covers the adapted catalog.</p>
    <p>${a('https://github.com/boveus/aliens', 'Project and data notes')} ${import.meta.env.PROD ? ' · ' + a(import.meta.env.BASE_URL + 'notices.txt', 'Software and font licenses') : ''}</p></article>`
}
