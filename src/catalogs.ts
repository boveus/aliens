import type { Sighting } from './model'
import catalogs from './catalogs.json'
import { data } from './ui'

type Accounts = Record<string, string>
type Catalog = (typeof catalogs)[number]

// GEP distributes its credit and license alongside both tables.
type RecordsFile = Sighting[] | { records: Sighting[] }
type AccountsFile = Accounts | { descriptions: Accounts }

export async function loadArchive() {
  const catalog = new Map<string, Catalog>()
  const pending = new Map<string, Promise<Accounts>>()
  const batches = await Promise.all(
    catalogs.map(async (entry) => {
      const file = await data<RecordsFile>(`data/${entry.name}.json`)
      const rows = Array.isArray(file) ? file : file.records
      for (const row of rows) {
        if (entry.accounts && (!entry.prefix || row.id.startsWith(entry.prefix))) {
          catalog.set(row.id, entry)
        }
      }
      return rows
    }),
  )
  function account(row: Sighting) {
    const entry = catalog.get(row.id)
    const name = entry?.accounts
    if (!name) return
    let promise = pending.get(name)
    if (!promise) {
      promise = data<AccountsFile>(`data/${name}.json`)
        .then((file) => (typeof file.descriptions === 'object' ? file.descriptions : (file as Accounts)))
        .catch((error) => {
          pending.delete(name)
          throw error
        })
      pending.set(name, promise)
    }
    return promise.then((accounts) => ({ text: accounts[row.id], language: entry.language }))
  }
  return { records: batches.flat(), account, hasAccount: (row: Sighting) => catalog.has(row.id) }
}
