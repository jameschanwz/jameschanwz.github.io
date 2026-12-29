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
  return {results:rows.slice(start,start+2),next_cursor:start+2<rows.length ? String(start+2) : null}
}

try {
  cpSync('apps/yishun-map',join(dir,'apps/yishun-map'),{recursive:true})
  process.chdir(dir)
  const read = () => readFileSync('apps/yishun-map/places.js','utf8')
  const old = read()
  await sync('test',true,api)
  await sync('test',true,api)
  assert.deepEqual(dbs.map(db=>db.title),['Yishun Coffee & Playgrounds'])
  const map = dbs[0].rows
  assert.equal(map.length,4)
  assert.deepEqual(map.map(p=>p.properties.Type.select.name),['coffee','coffee','playground','playground'])
  assert.equal(read(),old)
  map[0].properties.Rating.number = 9
  await assert.rejects(sync('test',false,api), /Ratings/)
  assert.equal(read(),old)
  map[0].properties.Rating.number = 5
  map[1].properties.Publish.checkbox = false
  await sync('test',false,api)
  const updated = read()
  assert.doesNotMatch(updated,/Blk 461/)
  assert.match(updated,/"rating": 5/)
  assert.match(updated,/Everspring Park/)
  await sync('test',false,api)
  assert.equal(read(),updated)
  map.forEach(row=>row.properties.Publish.checkbox=false)
  await assert.rejects(sync('test',false,api), /Refusing to empty/)
  assert.equal(read(),updated)
  console.log('Passed')
} finally {
  process.chdir(root)
  rmSync(dir,{recursive:true})
}
