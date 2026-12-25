// Manual data maintenance only. Pages builds consume the committed snapshots.
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { spawnSync } from 'node:child_process'
import { delimiter, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import catalogs from '../src/catalogs.json' with { type: 'json' }

const { values: options } = parseArgs({
  options: {
    cached: { type: 'boolean' },
    'dry-run': { type: 'boolean' },
  },
})
const root = fileURLToPath(new URL('../', import.meta.url))
const cache = join(root, '.cache')
const published = join(root, 'public/data')
const generated = catalogs.filter(({ name }) => name !== 'early')
const files = [
  ...generated.flatMap(({ name, accounts }) => (accounts ? [name, accounts] : [name])),
  'sky-events',
  'sky-places',
  'sky-stars',
  'snapshot',
]
const venv = join(
  cache,
  'archive/venv',
  process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python',
)
const python = process.env.PYTHON || (existsSync(venv) ? venv : 'python3')
const path = (directory, name) => join(directory, name + '.json')
const read = (directory, name) => JSON.parse(readFileSync(path(directory, name), 'utf8'))

function run(command, args, stage) {
  const env = { ...process.env, ALIENS_DATA_DIR: stage }
  const lib = join(cache, 'archive/lib')
  if (existsSync(lib) && !process.env.PYTHON && !existsSync(venv)) {
    env.PYTHONPATH = [lib, env.PYTHONPATH].filter(Boolean).join(delimiter)
  }
  const result = spawnSync(command, args, { cwd: root, env, encoding: 'utf8' })
  if (result.error) throw result.error
  if (result.status !== 0)
    throw new Error(
      [result.stdout, result.stderr].filter(Boolean).join('\n') ||
        `${command} stopped with ${result.signal || result.status}`,
    )
  return result.stdout
}

function summarize(directory) {
  let descriptions = 0
  const rows = catalogs.flatMap(({ name, accounts }) => {
    if (accounts) {
      const text = read(directory, accounts)
      descriptions += Object.keys(text.descriptions ?? text).length
    }
    const data = read(directory, name)
    return data.records ?? data
  })
  const events = read(directory, 'sky-events')
  return {
    records: rows.length,
    mapped: rows.filter((r) => r.lat !== null && r.lon !== null).length,
    descriptions,
    launches: events.launches.length,
    fireballs: events.fireballs.length,
    cities: read(directory, 'sky-places').cities.length,
    stars: read(directory, 'sky-stars').stars.length,
  }
}

// All source checks finish before the first replacement. Back up the previous
// versions so an ordinary rename failure can roll back the whole changed set.
function install(stage, changed) {
  const replaced = []
  for (const name of changed) {
    const target = path(published, name)
    if (existsSync(target)) copyFileSync(target, path(stage, name + '.previous'))
  }
  try {
    for (const name of changed) {
      renameSync(path(stage, name), path(published, name))
      replaced.push(name)
    }
  } catch (error) {
    for (const name of replaced.reverse()) {
      const backup = path(stage, name + '.previous')
      if (existsSync(backup)) renameSync(backup, path(published, name))
      else rmSync(path(published, name))
    }
    throw error
  }
}

function refresh(stage) {
  console.log(options.cached ? 'Rebuilding from local inputs…' : 'Downloading and checking public data…')
  run(python, ['-c', 'import pymupdf'], stage)
  const report = generated
    .map(({ name }) => {
      // The first importer refreshes the shared gazetteer used by later collections.
      const mode = options.cached || name === 'spain' ? '--cached' : '--refresh'
      return run(python, ['scripts/' + name + '.py', mode], stage)
    })
    .join('\n')
  run(python, ['scripts/sky-data.py', ...(options.cached ? ['--cached'] : [])], stage)
  // Validate the hand-reviewed files without regenerating them.
  for (const name of ['cases', 'early']) copyFileSync(path(published, name), path(stage, name))
  run(python, ['-m', 'unittest', 'discover', '-s', 'tests', '-p', 'test_appearance.py'], stage)
  const after = summarize(stage)
  const archivedOn = statSync(join(cache, 'archive/bb.json')).mtime.toISOString().slice(0, 10)
  writeFileSync(path(stage, 'snapshot'), JSON.stringify({ archivedOn, ...after }, null, 2) + '\n')
  run(
    process.execPath,
    ['--experimental-strip-types', '--test', 'tests/archive.test.ts', 'tests/sky.test.ts'],
    stage,
  )
  const before = files.slice(0, -1).every((name) => existsSync(path(published, name)))
    ? summarize(published)
    : {}
  const changed = files.filter(
    (name) =>
      !existsSync(path(published, name)) ||
      !readFileSync(path(published, name)).equals(readFileSync(path(stage, name))),
  )
  console.log(
    report
      .split('\n')
      .filter((line) => /^(Omitted:|GEP )/.test(line))
      .join('\n'),
  )
  console.log(
    'Validated ' +
      archivedOn +
      ' · ' +
      Object.entries(after)
        .map(([key, value]) => {
          const delta = value - (before[key] ?? value)
          return `${key} ${value}${delta ? ` (${delta > 0 ? '+' : ''}${delta})` : ''}`
        })
        .join(' · '),
  )
  if (!changed.length) return console.log('All snapshots are unchanged.')
  if (!options['dry-run']) install(stage, changed)
  console.log(
    (options['dry-run'] ? 'Would update ' : 'Updated ') + changed.map((s) => s + '.json').join(', '),
  )
}

mkdirSync(cache, { recursive: true })
const stage = mkdtempSync(join(cache, 'refresh-'))
try {
  refresh(stage)
} catch (error) {
  console.error('Refresh failed. See docs/refresh.md for setup and recovery.\n' + error.message)
  process.exitCode = 1
} finally {
  rmSync(stage, { recursive: true, force: true })
}
