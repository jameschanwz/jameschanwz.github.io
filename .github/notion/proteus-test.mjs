import assert from 'node:assert/strict'
import { readDecks } from './proteus.mjs'

function card(role,name,publish=true) {
  return {properties:{Name:{title:[{plain_text:name}]},Deck:{select:{name:role}},
    Description:{rich_text:[{plain_text:'First '},{plain_text:'line'}]},Publish:{checkbox:publish}}}
}
const rows = [card('Persona','A'),card('Relic','B'),card('Quest','C'),card('Quest','Draft',false)]
async function api(path,body) {
  if (path === 'search') return {results:[{id:'cards',title:[{plain_text:'The Proteus Files'}]}]}
  assert.equal(path,'data_sources/cards/query')
  assert.equal(body.filter.property,'Publish')
  if (!body.start_cursor) return {results:rows.slice(0,2),next_cursor:'next'}
  return {results:rows.slice(2)}
}
assert.deepEqual((await readDecks(api)).Quest,[{name:'C',line:'First line'}])
rows.push(rows[0])
await assert.rejects(readDecks(api),/Duplicate/)
rows.pop()
rows[2].properties.Publish.checkbox=false
await assert.rejects(readDecks(api),/No published/)
await assert.rejects(readDecks(async()=>({results:[]})),/Share exactly/)

import { validateDeck } from './reuse-deck.mjs'
const sample = [{name:'Example',line:'Example text'}]
const published = 'const decks = '+JSON.stringify({Persona:sample,Relic:sample,Quest:sample})+';\n'
assert.equal(validateDeck(published),published)
assert.throws(()=>validateDeck(published.trim()+'bad()'))
assert.throws(()=>validateDeck('const decks = {};'))
