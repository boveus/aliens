// Small, deliberately schematic illustrations of reported shapes.
const art: Record<string, [string, string]> = {
  Cone: [
    '#c3a6ff',
    '<path d="M8 34L37 9 31 44Z"/><ellipse cx="19.5" cy="39" rx="12.5" ry="4.5" transform="rotate(23,19.5,39)"/><path d="M16 28L33 35M22 22L34 28" opacity=".45"/>',
  ],
  Sphere: [
    '#78c3ff',
    '<circle cx="26" cy="26" r="15"/><ellipse cx="26" cy="26" rx="15" ry="5" transform="rotate(-32 26 26)"/><path d="M15 23q3-7 10-8"/>',
  ],
  Circle: [
    '#88c7ff',
    '<circle cx="26" cy="26" r="15"/><circle cx="26" cy="26" r="10" opacity=".55"/><circle cx="26" cy="26" r="3" fill="currentColor"/>',
  ],
  Oval: [
    '#e8a0c9',
    '<ellipse cx="26" cy="26" rx="18" ry="10" transform="rotate(-35 26 26)"/><path d="M15 30q3-8 14-12"/>',
  ],
  Triangle: [
    '#c4acff',
    '<path d="m26 10 17 30-17-5-17 5z"/><g fill="currentColor"><circle cx="26" cy="18" r="1.4"/><circle cx="16" cy="34" r="1.4"/><circle cx="36" cy="34" r="1.4"/></g>',
  ],
  Disc: [
    '#7df6cf',
    '<g transform="rotate(-14 26 26)"><ellipse cx="26" cy="26" rx="19" ry="6"/><path d="M16 21Q17 12 26 12T36 21M11 30Q25 43 41 30"/><path d="M14 26h2m9 0h2m9 0h2" stroke-width="3"/></g>',
  ],
  Light: [
    '#ffd181',
    '<path fill="currentColor" d="M26 6C28 22 29 23 44 26 29 28 28 30 26 46 24 30 22 28 8 26 23 23 24 21 26 6Z"/><path d="M37 15l2-2M13 39l2-2M13 13l2 2M37 37l2 2" opacity=".8"/>',
  ],
  Fireball: [
    '#ffab85',
    '<circle cx="19" cy="33" r="9"/><path d="m12 27 16-16m-1 28 14-15M25 26 42 9M31 26l12-12"/>',
  ],
  Diamond: ['#91d3ef', '<path d="m26 6 15 20-15 20-15-20ZM11 26h30M26 6v40"/>'],
  Rectangle: [
    '#fdad87',
    '<rect x="9" y="17" width="34" height="18" rx="3" transform="rotate(-22 26 26)"/>',
  ],
  Formation: [
    '#ace4fa',
    '<g fill="currentColor"><circle cx="10" cy="32" r="2"/><circle cx="18" cy="25" r="2"/><circle cx="26" cy="18" r="2"/><circle cx="34" cy="25" r="2"/><circle cx="42" cy="32" r="2"/></g>',
  ],
  Cigar: ['#a9c5ff', '<rect x="7" y="21" width="38" height="10" rx="5" transform="rotate(-25 26 26)"/>'],
  Irregular: [
    '#90d5ff',
    '<path d="M10 24c3-5 3-13 11-11s13-6 17 2-3 10 1 15-7 10-14 8-10 6-12-2S5 30 10 24Z"/><path d="M16 23q6-6 10-5t6-1"/>',
  ],
  Flash: ['#ffe49c', '<path d="M30 5L11 28h13l-4 19 21-26H27Z"/>'],
  Trail: ['#a5d7ff', '<circle cx="36" cy="15" r="5"/><path d="M10 41l21-21M8 32l15-15M19 43l13-13"/>'],
  Hovering: ['#83e6cf', '<ellipse cx="26" cy="20" rx="16" ry="6"/><path d="M12 33h28M19 39h14"/>'],
  Sound: ['#bdaaff', '<path d="M7 23v6m6-12v18m6-25v32m7-25v18m7-21v24m6-18v12m6-9v6"/>'],
  Unknown: [
    '#91aebb',
    '<circle cx="26" cy="26" r="15" stroke-dasharray="3 5"/><path d="M21 23a5.4 5.4 0 1 1 8 4.3Q26 29 26 31m0 4h.1"/>',
  ],
}
export function glyph(shape: string) {
  const [color, svg] = art[shape] || art.Unknown
  return `<span class="glyph" style="--color:${color}"><svg viewBox="0 0 52 52" fill="none" stroke="currentColor" stroke-width="2.15" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${svg}</svg></span>`
}
