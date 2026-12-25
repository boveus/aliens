import {
  AstroTime,
  Body,
  HorizonFromVector,
  MoonPhase,
  RotateVector,
  Rotation_EQJ_HOR,
  Spherical,
  VectorFromSphere,
} from 'astronomy-engine'
import type { StarRow, calculateSky } from './sky-core'

const deg = Math.PI / 180
const radius = 229
const tau = 2 * Math.PI

// An overhead sky map, north up and east on the left, as if lying on your back.
function point(azimuth: number, r: number) {
  return { x: -Math.sin(azimuth * deg) * r, y: -Math.cos(azimuth * deg) * r }
}

export function drawChart(
  canvas: HTMLCanvasElement,
  sky: ReturnType<typeof calculateSky>,
  date: Date,
  stars: StarRow[],
) {
  const ctx = canvas.getContext('2d')!
  const time = new AstroTime(date)
  const rotation = Rotation_EQJ_HOR(time, sky.observer)
  canvas.width = canvas.height = 1120
  ctx.scale(2, 2)
  ctx.translate(280, 280)

  const disc = (x: number, y: number, r: number, fill: string | CanvasGradient) => {
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.arc(x, y, r, 0, tau)
    ctx.fill()
  }
  const line = (x: number, y: number, x2: number, y2: number, color: string) => {
    ctx.strokeStyle = color
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x2, y2)
    ctx.stroke()
  }
  const ring = (r: number, color: string) => {
    ctx.strokeStyle = color
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, tau)
    ctx.stroke()
  }
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 264)
  glow.addColorStop(0, '#0b1628')
  glow.addColorStop(0.76, '#102537')
  glow.addColorStop(0.856, sky.light === 'Daylight' ? '#395976' : '#173b48')
  glow.addColorStop(0.87, '#165451')
  glow.addColorStop(0.88, '#14434439')
  glow.addColorStop(1, '#14434400')
  disc(0, 0, 264, glow)

  for (let angle = 0; angle < 360; angle += 2) {
    const p = point(angle, radius + 5)
    const q = point(angle, radius + (angle % 30 === 0 ? 17 : angle % 10 === 0 ? 12 : 8))
    line(p.x, p.y, q.x, q.y, angle % 30 === 0 ? '#94e5de' : '#518087')
    if (angle % 30 === 0) line(0, 0, p.x, p.y, '#73c6df29')
  }
  ctx.setLineDash([3, 5])
  for (const height of [15, 30, 45, 60, 75]) ring(radius * (1 - height / 90), '#86c8d347')
  ctx.setLineDash([])
  ring(radius, '#84ead298')
  ring(4, '#7cbcbdb3')
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (let i = 0; i < 12; i++) {
    const cardinal = i % 3 === 0
    ctx.fillStyle = i === 0 ? '#76ffcf' : cardinal ? '#dbf4f2' : '#7f9fa7'
    ctx.font = (cardinal ? 'bold 18px' : '13px') + ' "IBM Plex Mono", monospace'
    const p = point(i * 30, 263)
    ctx.fillText(cardinal ? 'NESW'[i / 3] : i * 30 + '°', p.x, p.y)
  }

  // Convert the catalog's J2000 coordinates to the local sky at this specific instant.
  for (const [ra, dec, magnitude] of stars) {
    const vector = VectorFromSphere(new Spherical(dec, ra * 15, 1), time)
    const pos = HorizonFromVector(RotateVector(rotation, vector), 'normal')
    if (pos.lat < 0) continue
    const p = point(pos.lon, radius * (1 - pos.lat / 90))
    const brightness = Math.max(0, (6.7 - magnitude) / 7)
    if (magnitude <= 1.5) disc(p.x, p.y, 4.8, '#9fcfff26')
    ctx.globalAlpha = Math.min(1, 0.21 + brightness) * (sky.light === 'Daylight' ? 0.25 : 1)
    disc(p.x, p.y, 0.3 + brightness * 1.8, '#dbf5ff')
  }
  ctx.globalAlpha = 1

  const bodies = sky.positions
    .filter((body) => body.altitude > 0)
    .map((body) => ({ ...body, ...point(body.azimuth, radius * (1 - body.altitude / 90)) }))
  // Reserve space around every marker, then place labels above or beside a conjunction.
  const labels = bodies.map(({ x, y }) => ({ x, y, w: 11 }))
  for (const { x, y, color, name } of bodies) {
    const moon = name === Body.Moon
    const size = moon || name === Body.Sun ? 8.5 : 4.8
    const light = ctx.createRadialGradient(x, y, 0, x, y, 24)
    light.addColorStop(0, color + 'aa')
    light.addColorStop(1, color + '00')
    disc(x, y, 24, light)
    disc(x, y, size, color)
    if (moon) {
      // Phase symbol. Like the body markers it is deliberately enlarged.
      const phase = MoonPhase(date)
      ctx.fillStyle = '#1a3344'
      ctx.beginPath()
      ctx.arc(x, y, size, Math.PI / 2, 1.5 * Math.PI, phase > 180)
      ctx.ellipse(
        x,
        y,
        Math.abs(Math.cos(phase * deg)) * size,
        size,
        0,
        1.5 * Math.PI,
        Math.PI / 2,
        phase > 90 && phase < 270 ? phase <= 180 : phase > 180,
      )
      ctx.fill()
    }
    ctx.font = '600 16px "Space Grotesk", sans-serif'
    const w = ctx.measureText(name).width / 2 + 6
    const candidates = [
      [0, -22],
      [0, 22],
      [w + 10, 0],
      [-w - 10, 0],
      [0, -43],
      [0, 43],
    ]
    const best = candidates
      .map(([dx, dy]) => ({ x: x + dx, y: y + dy, w }))
      .sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))
      .find((p) => !labels.some((l) => Math.abs(l.x - p.x) < l.w + w && Math.abs(l.y - p.y) < 19))
    if (!best) continue
    labels.push(best)
    if (Math.hypot(best.x - x, best.y - y) > 39) {
      line(x, y, best.x, best.y, color + 'aa')
    }
    ctx.save()
    ctx.lineJoin = 'round'
    ctx.lineWidth = 5
    ctx.strokeStyle = '#0d2131'
    ctx.strokeText(name, best.x, best.y)
    ctx.fillStyle = color
    ctx.fillText(name, best.x, best.y)
    ctx.restore()
  }
}
