import assert from 'node:assert/strict'
import { readCards,build } from './proteus.mjs'
const rich_text = [{plain_text:'Example'}]
const example = {properties:{
  Name:{title:rich_text},Description:{rich_text},'File No.':{rich_text},
  Publish:{checkbox:true},Image:{files:[{type:'file',file:{url:'https://s3.amazonaws.com/image?temporary'}}]}
}}
async function api(path,body){
  if (path==='search') return {results:[{id:'db',title:[{plain_text:'The Proteus Files'}]}]}
  assert.equal(body.filter.property,'Publish')
  return body.start_cursor ? {results:[example]} :
    {results:[{properties:{Publish:{checkbox:false}}}],next_cursor:'next'}
}
const cards=await readCards(api)
assert.equal(cards.length,1)
const result={}
const run = rows=>build(rows,async()=>new Response(Buffer.from('89504e470d0a1a0a','hex')),(path,data)=>result[path]=data)
await run(cards)
const json=result['_site/apps/daycraft/files.json']
assert(!json.includes('temporary'))
const published=JSON.parse(json)
await run(published)
await assert.rejects(run([]),/No published/)
await assert.rejects(run([...cards,...cards]),/unique/)
await assert.rejects(run([{...published[0],image:'../bad'}]),/Invalid/)
example.properties.Image.files=[]
await assert.rejects(readCards(api),/Upload one/)
