import { geoMercator, geoPath, geoCentroid, zoom, zoomIdentity, select, type ZoomTransform } from 'd3'
import { mesh, feature } from 'topojson-client'
import type { Topology, GeometryCollection } from 'topojson-specification'
import { data, esc, fmt, location } from './ui'
import { mapped, dateText, type Sighting, type EventPoint } from './model'

type Mark = Sighting | EventPoint
type Group = { x: number; y: number; marks: Mark[]; kind: 'Report' | 'Fireball' | 'Launch' }
type Label = [number, number, string, number?]
const oceans: Label[] = [
  [-146, 32, 'Pacific Ocean'],
  [-48, 38, 'Atlantic Ocean'],
  [-91, 24, 'Gulf of Mexico', 9],
  [80, -15, 'Indian Ocean'],
  [155, 4, 'Pacific Ocean'],
  [-77, 15, 'Caribbean Sea', 10],
]
const nations: Label[] = [
  [-106, 55, 'Canada'],
  [-102, 38, 'United States'],
  [-103, 23.3, 'Mexico'],
  [-42, 73, 'Greenland'],
  [-54, -12, 'Brazil'],
  [90, 61, 'Russia'],
  [104, 36, 'China'],
  [134, -25, 'Australia'],
  [79, 22, 'India'],
  [-81, 22, 'Cuba', 11],
  [-3, 54, 'United Kingdom', 12],
  [2, 46, 'France', 10],
]
const cities: Label[] = [
  [-123.1, 49.28, 'Vancouver'],
  [-122.33, 47.61, 'Seattle'],
  [-122.4, 37.78, 'San Francisco'],
  [-118.24, 34.05, 'Los Angeles'],
  [-112.07, 33.45, 'Phoenix'],
  [-111.89, 40.76, 'Salt Lake City'],
  [-105, 39.74, 'Denver'],
  [-96.8, 32.78, 'Dallas'],
  [-95.36, 29.76, 'Houston'],
  [-93.26, 44.98, 'Minneapolis'],
  [-97.5, 35.46, 'Oklahoma City'],
  [-87.6, 41.88, 'Chicago'],
  [-90.2, 38.63, 'St. Louis'],
  [-84.39, 33.75, 'Atlanta'],
  [-80.2, 25.76, 'Miami'],
  [-74, 40.71, 'New York'],
  [-77.04, 38.89, 'Washington'],
  [-71.06, 42.36, 'Boston'],
  [-79.38, 43.65, 'Toronto'],
  [-73.57, 45.5, 'Montréal'],
  [-114.07, 51.05, 'Calgary'],
  [-97.14, 49.89, 'Winnipeg'],
  [-99.1, 19.43, 'Mexico City'],
  [-0.12, 51.5, 'London'],
  [-3.19, 55.95, 'Edinburgh'],
  [-6.26, 53.35, 'Dublin'],
  [2.35, 48.86, 'Paris'],
  [13.4, 52.52, 'Berlin'],
  [139.69, 35.68, 'Tokyo'],
  [151.2, -33.87, 'Sydney'],
]
const world = 2048
const projection = geoMercator()
  .scale(world / (2 * Math.PI))
  .translate([world / 2, world / 2])
const path = geoPath(projection)
const xy = (lon: number, lat: number) => projection([lon, Math.max(-85, Math.min(85, lat))])!
const palette = { Report: '#78ffcd', Launch: '#c7a6ff', Fireball: '#ffc477' }
const isEvent = (m: Mark): m is EventPoint => 'type' in m

export class Atlas {
  private width = 0
  private height = 0
  private t = zoomIdentity
  private ctx: CanvasRenderingContext2D
  private groups: Group[] = []
  private marks: Mark[] = []
  private center = { x: 0, y: 0 }
  private selected?: Mark
  private anim = 0
  private hovered?: Group
  private frame = 0
  private land?: Path2D
  private boundaries?: Path2D
  private states?: Path2D
  private nations: Label[] = [...nations]
  private towns: Label[] = []
  private relief = new Image()
  private tip: HTMLElement
  private coords: HTMLElement
  private zoom = zoom<HTMLCanvasElement, unknown>()
    .on('zoom', (e) => {
      if (e.sourceEvent) cancelAnimationFrame(this.anim)
      this.t = e.transform
      this.clearTip()
      this.schedule()
    })
    .clickDistance(5)
    .on('start', () => this.canvas.classList.add('moving'))
    .on('end', () => this.canvas.classList.remove('moving'))
  constructor(
    private canvas: HTMLCanvasElement,
    private onPick: (marks: Mark[]) => void,
  ) {
    this.ctx = canvas.getContext('2d', { alpha: false })!
    this.tip = document.getElementById('map-tip')!
    this.coords = document.getElementById('coords')!
    this.relief.onload = () => this.schedule()
    this.relief.src = import.meta.env.BASE_URL + 'map/relief.jpg'
    this.load().catch(() => {
      document.getElementById('map-error')!.hidden = false
    })
    select(canvas).call(this.zoom)
    canvas.addEventListener('pointerdown', () => {
      cancelAnimationFrame(this.anim)
      this.clearTip()
    })
    canvas.addEventListener('pointermove', (e) => {
      if (e.buttons || e.pointerType === 'touch') return
      const g = this.nearest(e.offsetX, e.offsetY, 12)
      if (g !== this.hovered) {
        this.clearTip()
        if (g) this.showTip(g)
      }
      this.writeCoords(this.t.invert([e.offsetX, e.offsetY]))
    })
    canvas.addEventListener('pointerleave', () => {
      this.clearTip()
      this.writeCoords(this.t.invert([this.center.x, this.center.y]))
    })
    canvas.addEventListener('click', (e) => {
      const g = this.nearest(e.offsetX, e.offsetY, 16)
      this.clearTip()
      if (g) this.onPick(g.marks)
    })
    new ResizeObserver(() => this.resize()).observe(canvas)
  }
  private async load() {
    const [earth, us] = await Promise.all([
      data<Topology<{ countries: GeometryCollection; land: GeometryCollection }>>('map/countries.json'),
      data<Topology<{ states: GeometryCollection }>>('map/states.json'),
    ])
    this.land = new Path2D(path(feature(earth, earth.objects.land))!)
    this.boundaries = new Path2D(path(mesh(earth, earth.objects.countries, (a, b) => a !== b))!)
    this.states = new Path2D(path(mesh(us, us.objects.states, (a, b) => a !== b))!)
    for (const f of feature(earth, earth.objects.countries).features) {
      const name = String((f.properties as { name: string })?.name)
      if (
        !nations.some((n) => n[2] === name) &&
        name !== 'United States of America' &&
        name !== 'Antarctica'
      ) {
        const [x, y] = geoCentroid(f)
        this.nations.push([x, y, name, 14])
      }
    }
    this.schedule()
  }
  setMarks(marks: Mark[]) {
    this.marks = marks
    this.towns = []
    const seen = new Set<string>()
    for (const r of marks) {
      if (!isEvent(r) && mapped(r) && !seen.has(r.place)) {
        this.towns.push([r.lon, r.lat, r.place])
        seen.add(r.place)
      }
    }
    if (this.selected && !marks.includes(this.selected)) this.selected = undefined
    this.clearTip()
    this.schedule()
  }
  private writeCoords(pt: [number, number]) {
    const [lon, lat] = projection.invert!(pt)!
    this.coords.textContent = `${Math.abs(lat).toFixed(2)}° ${lat >= 0 ? 'N' : 'S'}   ${Math.abs(lon).toFixed(2)}° ${lon < 0 ? 'W' : 'E'}`
  }
  private nearest(x: number, y: number, radius: number) {
    let match: Group | undefined
    for (const g of this.groups) {
      const d = Math.hypot(x - g.x, y - g.y)
      if (d < radius) {
        match = g
        radius = d
      }
    }
    return match
  }
  private clearTip() {
    if (!this.hovered) return
    this.canvas.style.cursor = ''
    this.tip.hidden = true
    this.hovered = undefined
    this.schedule()
  }
  private showTip(g: Group) {
    this.canvas.style.cursor = 'pointer'
    this.hovered = g
    const m = g.marks[0]
    this.tip.innerHTML =
      '<strong>' +
      esc(isEvent(m) ? m.name : location(m)) +
      '</strong><span>' +
      (g.marks.length > 1
        ? fmt(g.marks.length) +
          ' ' +
          (g.kind === 'Report' ? 'sightings' : g.kind === 'Launch' ? 'launches' : 'fireballs') +
          ' in this area'
        : esc(dateText(m.date))) +
      '</span>'
    this.tip.hidden = false
    this.tip.style.left = Math.max(8, Math.min(g.x + 15, this.width - this.tip.offsetWidth - 10)) + 'px'
    this.tip.style.top = Math.max(8, g.y - this.tip.offsetHeight - 12) + 'px'
    this.schedule()
  }
  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas
    if (!w || !h || (w === this.width && h === this.height)) return
    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    const first = this.width === 0
    const prev = this.t.invert([this.center.x, this.center.y])
    this.width = w
    this.height = h
    this.canvas.width = w * ratio
    this.canvas.height = h * ratio
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    this.zoom
      .translateExtent([
        [-160, -160],
        [world + 160, world + 160],
      ])
      .scaleExtent([Math.min(w / world, 0.7), 170])
    this.updateCenter()
    if (first) this.home(false)
    else this.move(prev, this.t.k, false)
  }
  centerPanel() {
    const old = this.t.invert([this.center.x, this.center.y])
    const cx = this.center.x
    this.updateCenter()
    if (cx !== this.center.x) this.move(old, this.t.k, false)
  }
  private updateCenter() {
    const margin =
      this.width > 760 && !document.getElementById('explorer')!.classList.contains('collapsed')
        ? document.getElementById('sidebar')!.offsetWidth +
          document.getElementById('sidebar')!.offsetLeft
        : 0
    const bottom = document.getElementById('timeline')!.offsetHeight
    this.center = { x: (this.width + Math.max(0, margin)) / 2, y: (this.height - bottom) / 2 }
  }
  private move([x, y]: [number, number], k: number, animate = true) {
    cancelAnimationFrame(this.anim)
    this.updateCenter()
    k = Math.min(170, Math.max(this.zoom.scaleExtent()[0], k))
    const start = this.t,
      end = zoomIdentity.translate(this.center.x - k * x, this.center.y - k * y).scale(k)
    const set = (v: ZoomTransform) => select(this.canvas).call(this.zoom.transform, v)
    if (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      set(end)
      return
    }
    const initial = performance.now()
    const frame = (now: number) => {
      const u = 1 - Math.pow(1 - Math.min((now - initial) / 450, 1), 3)
      set(
        zoomIdentity
          .translate(start.x + (end.x - start.x) * u, start.y + (end.y - start.y) * u)
          .scale(start.k + (end.k - start.k) * u),
      )
      if (u < 1) this.anim = requestAnimationFrame(frame)
    }
    this.anim = requestAnimationFrame(frame)
  }
  home(animate = true) {
    this.updateCenter()
    const span = (this.width - this.center.x) * 2
    const scale = Math.min(span / 66, (this.center.y * 2) / 45)
    this.move(xy(-97, 39.8), (scale * 360) / world, animate)
  }
  global() {
    this.move(
      xy(0, 22),
      Math.min(((this.width - this.center.x) * 2) / world, (this.center.y * 3) / world),
    )
  }
  step(factor: number) {
    this.updateCenter()
    this.move(this.t.invert([this.center.x, this.center.y]), this.t.k * factor)
  }
  focus(mark?: Mark, zoomIn = true) {
    this.selected = mark
    this.schedule()
    if (mark && mark.lat !== null && mark.lon !== null && zoomIn)
      this.move(xy(mark.lon, mark.lat), Math.max(7, this.t.k))
  }
  visible(rows: Sighting[]) {
    return rows.some((r) => {
      if (!mapped(r)) return false
      const [x, y] = this.t.apply(xy(r.lon, r.lat))
      return x > this.center.x * 2 - this.width && x < this.width && y > 0 && y < this.center.y * 2
    })
  }
  fit(rows: Sighting[], animate = true) {
    const pts = rows.filter(mapped).map((r) => xy(r.lon, r.lat))
    if (!pts.length) return
    this.updateCenter()
    const xx = pts.map((p) => p[0]),
      yy = pts.map((p) => p[1])
    const east = Math.max(...xx),
      west = Math.min(...xx),
      south = Math.max(...yy),
      north = Math.min(...yy)
    this.move(
      [(east + west) / 2, (south + north) / 2],
      Math.min(
        20,
        ((this.width - this.center.x) * 1.65) / (east - west || 1),
        (this.center.y * 1.55) / (south - north || 1),
      ),
      animate,
    )
  }
  private schedule() {
    if (!this.frame)
      this.frame = requestAnimationFrame(() => {
        this.frame = 0
        this.draw()
      })
  }
  private draw() {
    if (!this.width) return
    const c = this.ctx,
      { x, y, k } = this.t,
      w = this.width,
      h = this.height
    const ocean = c.createRadialGradient(w * 0.6, h * 0.4, 0, w * 0.6, h * 0.4, w * 0.8)
    ocean.addColorStop(0, '#101f2c')
    ocean.addColorStop(1, '#060f1b')
    c.fillStyle = ocean
    c.fillRect(0, 0, w, h)
    c.save()
    c.translate(x, y)
    c.scale(k, k)
    if (this.land) {
      c.fillStyle = '#203344'
      c.fill(this.land)
      c.save()
      c.clip(this.land)
      if (this.relief.naturalWidth) {
        c.globalAlpha = 0.86
        c.globalCompositeOperation = 'multiply'
        const row = Math.max(2, Math.ceil(h / 350))
        // Project the latitude bands in the equirectangular elevation grid to Mercator.
        const sourceY = (j: number) =>
          (0.5 - projection.invert!([world / 2, (j - y) / k])![1] / 180) * this.relief.height
        const sx = Math.max(0, -x / k)
        const width = Math.min(world - sx, w / k)
        const factor = this.relief.width / world
        for (let j = 0; j < h && width > 0; j += row) {
          const sy = sourceY(j)
          c.drawImage(
            this.relief,
            sx * factor,
            sy,
            width * factor,
            sourceY(j + row) - sy,
            sx,
            (j - y) / k,
            width,
            (row + 0.2) / k,
          )
        }
      }
      c.restore()
      c.lineWidth = 0.8 / k
      c.strokeStyle = '#3b5263'
      c.stroke(this.land)
      c.strokeStyle = '#496073'
      c.lineWidth = 0.85 / k
      c.stroke(this.boundaries!)
      if (k > 0.9) {
        c.strokeStyle = '#3c5163'
        c.lineWidth = 0.65 / k
        c.stroke(this.states!)
      }
    }
    c.restore()
    const step = k > 38 ? 0.5 : k > 16 ? 1 : k > 6 ? 2 : k > 3 ? 5 : k > 1 ? 10 : 20
    c.beginPath()
    for (let j = -180; j <= 180; j += step) {
      const [u, v] = this.t.apply(xy(j, Math.min(85, Math.max(-85, j))))
      if (u > 0 && u < w) {
        c.moveTo(u, 0)
        c.lineTo(u, h)
      }
      if (v > 0 && v < h && Math.abs(j) <= 85) {
        c.moveTo(0, v)
        c.lineTo(w, v)
      }
    }
    c.lineWidth = 0.65
    c.strokeStyle = 'rgba(133,178,208,.115)'
    c.stroke()
    this.points()
    this.labels()
    if (!this.hovered) this.writeCoords(this.t.invert([this.center.x, this.center.y]))
  }
  private labels() {
    const c = this.ctx,
      k = this.t.k
    const taken: number[][] = []
    const label = ([lon, lat, name, min = 0]: Label, type: string) => {
      if ((k * world) / 360 < min || !name) return
      const [x, py] = this.t.apply(xy(lon, lat))
      const y = type === 'city' ? py - 14 : py
      if (x < 0 || x > this.width || y < 0 || y > this.height) return
      const city = type === 'city',
        sea = type === 'sea'
      const size = city ? 11.5 : sea ? 12 : k > 1.4 ? 13 : 11
      c.font = city ? '500 ' + size + 'px Inter' : (sea ? '400 ' : '600 ') + size + 'px "IBM Plex Mono"'
      c.letterSpacing = city ? '0px' : sea ? '3px' : '2.5px'
      const text = city ? name : name.toUpperCase()
      const half = c.measureText(text).width / 2 + 12
      if (x < half || x > this.width - half || y < 12 || y > this.height - 12) return
      if (taken.some((p) => Math.abs(x - p[0]) < half + p[2] && Math.abs(y - p[1]) < 26)) return
      taken.push([x, y, half])
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.strokeStyle = 'rgba(7,16,24,.87)'
      c.lineWidth = 3.5
      c.lineJoin = 'round'
      c.strokeText(text, x, y)
      c.fillStyle = sea ? '#4e687e' : city ? '#b2c4ce' : '#a2b9cb'
      c.fillText(text, x, y)
    }
    if (k < 7) {
      this.nations.forEach((p) => label(p, 'land'))
      oceans.forEach((p) => label(p, 'sea'))
    }
    if (k > 1.4) cities.forEach((p) => label(p, 'city'))
    if (k > 5) this.towns.forEach((p) => label(p, 'city'))
    c.letterSpacing = '0px'
  }
  private points() {
    const c = this.ctx
    const grid = new Map<string, Group>()
    const size = this.t.k < 1 ? 9 : 7
    for (const m of this.marks) {
      if (m.lon === null || m.lat === null) continue
      const [x, y] = this.t.apply(xy(m.lon, m.lat))
      if (x < -10 || x > this.width + 10 || y < -10 || y > this.height + 10) continue
      const kind = isEvent(m) ? m.type : 'Report'
      const key = Math.round(x / size) + '/' + Math.round(y / size) + '/' + kind
      const prior = grid.get(key)
      if (prior) prior.marks.push(m)
      else grid.set(key, { x, y, marks: [m], kind })
    }
    this.groups = Array.from(grid.values())
    c.save()
    for (const g of this.groups) {
      const { x, y, marks, kind } = g
      const color = palette[kind]
      const highlight =
        this.hovered?.marks[0] === marks[0] || !!(this.selected && marks.includes(this.selected))
      const r =
        (kind === 'Report' ? (this.t.k < 1.4 ? 1.2 : 1.48) : 3) +
        Math.min(3, Math.log2(marks.length) * (this.t.k < 1.4 ? 0.27 : 0.46))
      const glow = c.createRadialGradient(x, y, 0, x, y, r * 4.0)
      glow.addColorStop(0, color + '8a')
      glow.addColorStop(0.35, color + '23')
      glow.addColorStop(1, color + '00')
      c.fillStyle = glow
      c.fillRect(x - r * 5, y - r * 5, r * 10, r * 10)
      c.fillStyle = color
      c.beginPath()
      if (kind === 'Report') {
        c.arc(x, y, r, 0, 2 * Math.PI)
      } else if (kind === 'Launch') {
        c.moveTo(x, y - r - 1)
        c.lineTo(x - r, y + r)
        c.lineTo(x + r, y + r)
      } else {
        c.moveTo(x, y - r - 1)
        c.lineTo(x - r - 1, y)
        c.lineTo(x, y + r + 1)
        c.lineTo(x + r + 1, y)
      }
      c.fill()
      if (marks.length > (this.t.k < 1.4 ? 24 : 11) || highlight) {
        c.beginPath()
        c.arc(x, y, highlight ? 13 : r + 3, 0, 2 * Math.PI)
        c.strokeStyle = highlight ? 'white' : color + '88'
        c.lineWidth = 1
        c.stroke()
        if (highlight) {
          c.beginPath()
          c.arc(x, y, 19, 0, 2 * Math.PI)
          c.strokeStyle = color + '80'
          c.stroke()
        }
      }
    }
    c.restore()
  }
}
