import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { notion } from './api.mjs'

const title = 'The Proteus Files'
const text = parts => parts.map(part => part.plain_text).join('').trim()

async function list(api,path,body) {
  const rows = []
  let cursor
  do {
    const page = await api(path,{ ...body, start_cursor: cursor })
    rows.push(...page.results)
    cursor = page.next_cursor
  } while (cursor)
  return rows
}

export async function readDecks(api = notion) {
  const sources = await list(api,'search',{
    query: title, filter: {property:'object',value:'data_source'}
  })
  const matches = sources.filter(source => text(source.title) === title)
  if (matches.length !== 1) throw Error('Share exactly one database titled The Proteus Files with the Notion connection.')
  const rows = await list(api,'data_sources/'+matches[0].id+'/query',{
    filter: {property:'Publish',checkbox:{equals:true}}
  })
  const decks = {Persona:[], Relic:[], Quest:[]}
  for (const {properties:p} of rows) {
    if (p.Publish?.checkbox !== true) continue
    const role = p.Deck?.select?.name
    const name = text(p.Name.title)
    const line = text(p.Description.rich_text)
    if (!Object.hasOwn(decks,role) || !name || !line) throw Error('Check Deck, Name and Description on published cards.')
    if (decks[role].some(card => card.name === name)) throw Error('Duplicate card in '+role)
    decks[role].push({ name,line })
  }
  for (const [role,cards] of Object.entries(decks)) {
    if (!cards.length) throw Error('No published cards for '+role)
    cards.sort((a,b) => a.name.localeCompare(b.name,'en'))
    console.log(role,cards.length)
  }
  return decks
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const decks = await readDecks()
  writeFileSync('_site/apps/daycraft/cards.js','const decks = '+JSON.stringify(decks)+';\n')
}
