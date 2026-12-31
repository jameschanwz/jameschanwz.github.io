// Preserve the last public deck for independent site and map deployments.
import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export function validateDeck(source) {
  // The original pre-migration script is not JSON. Only accept its exact bytes.
  if (createHash('sha256').update(source).digest('hex') ===
    '5edfc25c00505346fa9dbe7fe9ed95af403de05f62eecbb97060f4c66b41c316') return source
  const match = /^const decks = (.+);\n?$/.exec(source)
  if (!match) throw Error('Unexpected deck format')
  const data = JSON.parse(match[1])
  const decks = {}
  for (const role of ['Persona','Relic','Quest']) {
    if (!Array.isArray(data[role]) || !data[role].length) throw Error('Missing deck '+role)
    decks[role] = data[role].map(({name,line}) => {
      if (typeof name !== 'string' || typeof line !== 'string' || !name.trim() || !line.trim())
        throw Error('Invalid published card')
      return {name,line}
    })
  }
  return 'const decks = '+JSON.stringify(decks)+';\n'
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const url = 'https://jameschanwz.com/apps/daycraft/cards.js?build='+Date.now()
  const response = await fetch(url,{ redirect:'error',signal:AbortSignal.timeout(20000) })
  if (!response.ok) throw Error('Cannot load the last published Proteus deck')
  writeFileSync('_site/apps/daycraft/cards.js',validateDeck(await response.text()))
}
