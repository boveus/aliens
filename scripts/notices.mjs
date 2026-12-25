import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const root = new URL('../', import.meta.url)
const read = (path) => readFileSync(new URL(path, root), 'utf8')
const { packages } = JSON.parse(read('package-lock.json'))
const sections = ['Aliens Observatory — Third-party notices']

for (const [path, pkg] of Object.entries(packages)) {
  const name = path.split('node_modules/').at(-1)
  // These development packages supply the shipped map geometry.
  if (!path || (pkg.dev && !['us-atlas', 'world-atlas'].includes(name))) continue
  let text
  if (name === 'astronomy-engine') {
    // Astronomy Engine publishes its MIT license in the opening JS comment.
    text = read(`${path}/astronomy.js`).match(/^\/\*\*\s*@preserve\s*([\s\S]*?)\*\//)?.[1]
    if (!text?.includes('MIT License')) throw new Error('Missing Astronomy Engine license header')
    text = text.replace(/^    /gm, '')
  } else {
    text = read(`${path}/LICENSE`)
  }
  sections.push(`${name}@${pkg.version} (${pkg.license})\n\n${text.trim()}`)
}

mkdirSync(new URL('dist/', root), { recursive: true })
writeFileSync(new URL('dist/notices.txt', root), sections.join('\n\n' + '='.repeat(72) + '\n\n') + '\n')
