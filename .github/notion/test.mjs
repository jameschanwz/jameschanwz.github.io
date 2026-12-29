import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { sync } from './sync.mjs'

const root = process.cwd()
const dir = mkdtempSync(join(tmpdir(),'notion-test-'))
const dbs = []
async function api(path,body) {
  const [kind,id] = path.split('/')
  if (kind === 'blocks') return {results:dbs.map(({id,title}) => ({id,child_database:{title}}))}
  if (kind === 'databases') {
    if (id) return dbs[id]
    const key = String(dbs.length)
    const db = {id:key,title:body.title[0].text.content,data_sources:[{id:key}],rows:[]}
    dbs.push(db)
    return db
  }
  if (kind === 'pages') {
    for (const prop of Object.values(body.properties)) {
      prop.type = Object.keys(prop)[0]
      for (const part of prop.title || prop.rich_text || []) part.plain_text = part.text.content
    }
    dbs[body.parent.data_source_id].rows.push(body)
    return {}
  }
  assert.equal(kind,'data_sources')
  const start = Number(body.start_cursor || 0)
  const rows = dbs[id].rows
  return {results:rows.slice(start,start+7),next_cursor:start+7<rows.length ? String(start+7) : null}
}

try {
  cpSync('apps',join(dir,'apps'),{recursive:true})
  process.chdir(dir)
  const files = ['daycraft/cards','sg-food/places','yishun-map/places']
  const read = () => files.map(file => readFileSync('apps/'+file+'.js','utf8'))
  const old = read()
  await sync('test',true,api)
  await sync('test',true,api)
  assert.deepEqual(dbs.map(db=>db.rows.length),[46,10,4])
  assert.deepEqual(read(),old)
  const [cards,food,map] = dbs.map(db => db.rows)
  cards[0].properties.Description.rich_text[0].plain_text = 'Changed description'
  food[0].properties.Publish.checkbox = false
  map[0].properties.Rating.number = 9
  await assert.rejects(sync('test',false,api), /Ratings/)
  assert.deepEqual(read(),old)
  map[0].properties.Rating.number = 5
  await sync('test',false,api)
  const updated = read()
  assert.match(updated[0],/Changed description/)
  assert.doesNotMatch(updated[1],/Anto Pizza/)
  assert.match(updated[2],/"rating": 5/)
  await sync('test',false,api)
  assert.deepEqual(read(),updated)
  console.log('Passed')
} finally {
  process.chdir(root)
  rmSync(dir,{recursive:true})
}
