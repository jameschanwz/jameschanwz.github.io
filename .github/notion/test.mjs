import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { sync } from './sync.mjs'

const root = process.cwd()
const dir = mkdtempSync(join(tmpdir(),'notion-test-'))
const database = 'a'.repeat(32)
const url = 'https://app.notion.com/p/example/'+database+'?v='+'b'.repeat(32)
const map = []
async function api(path,body) {
  if (path === 'databases/'+database && !body) return {data_sources:[{id:'map'}]}
  if (path === 'data_sources/map' && !body) return {properties:{
    Name:{type:'title'},Type:{type:'select',select:{options:[{name:'Coffee'},{name:'Playground'}]}},
    Latitude:{type:'number'}, Longitude:{type:'number'}, Rating:{type:'number'},
    Review:{type:'rich_text'}, Visited:{type:'rich_text'}, Publish:{type:'checkbox'}
  }}
  if (path === 'pages') {
    for (const prop of Object.values(body.properties)) {
      prop.type = Object.keys(prop)[0]
      for (const part of prop.title || prop.rich_text || []) part.plain_text = part.text.content
    }
    assert.equal(body.parent.data_source_id,'map')
    map.push(body)
    return {}
  }
  assert.equal(path,'data_sources/map/query')
  const start = Number(body.start_cursor || 0)
  const rows = map
  return {results:rows.slice(start,start+2),next_cursor:start+2<rows.length ? String(start+2) : null}
}

try {
  cpSync('apps/yishun-map',join(dir,'apps/yishun-map'),{recursive:true})
  process.chdir(dir)
  const read = () => readFileSync('apps/yishun-map/places.js','utf8')
  const old = read()
  await sync(url,true,api)
  await sync(url,true,api)
  const expected = JSON.parse(old.split('const PLACES = ')[1].split(';\n').slice(0,-1).join(';\n'))
  assert.equal(map.length,expected.length)
  assert.deepEqual(map.map(p=>p.properties.Type.select.name.toLowerCase()),expected.map(p=>p.type))
  assert.equal(read(),old)
  map[0].properties.Rating.number = 9
  await assert.rejects(sync(url,false,api), /Ratings/)
  assert.equal(read(),old)
  map[0].properties.Rating.number = 5
  map[1].properties.Publish.checkbox = false
  await sync(url,false,api)
  const updated = read()
  assert(!updated.includes(JSON.stringify(expected[1].name)))
  assert.match(updated,/"rating": 5/)
  assert(updated.includes(JSON.stringify(expected[0].name)))
  await sync(url,false,api)
  assert.equal(read(),updated)
  map.forEach(row=>row.properties.Publish.checkbox=false)
  await assert.rejects(sync(url,false,api), /Refusing to empty/)
  assert.equal(read(),updated)
  console.log('Passed')
} finally {
  process.chdir(root)
  rmSync(dir,{recursive:true})
}
