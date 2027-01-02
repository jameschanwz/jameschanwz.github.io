import { writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { notion } from './api.mjs'

const title = 'The Proteus Files'
const text = parts => (parts || []).map(part => part.plain_text).join('').trim()
const target = '_site/apps/daycraft/'
export const live = 'https://jameschanwz.com/apps/daycraft/'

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

export async function readCards(api = notion) {
  const sources = await list(api,'search',{
    query: title, filter: {property:'object',value:'data_source'}
  })
  const matches = sources.filter(source => text(source.title) === title)
  if (matches.length !== 1) throw Error('Share exactly one database titled The Proteus Files with the Notion connection.')
  const rows = await list(api,'data_sources/'+matches[0].id+'/query',{
    filter: {property:'Publish',checkbox:{equals:true}}
  })
  return rows.filter(row=>row.properties.Publish?.checkbox === true).map(({properties:p})=>{
    const files = p.Image?.files
    if (files?.length !== 1 || files[0].type !== 'file') throw Error('Upload one image per published card in Notion.')
    const url = new URL(files[0].file.url)
    if (url.protocol !== 'https:' || !/\.(amazonaws\.com|notion\.so|notion\.com|notion-static\.com)$/.test(url.hostname))
      throw Error('Expected a Notion-hosted image')
    return {number:text(p['File No.']?.rich_text),name:text(p.Name.title),
      line:text(p.Description?.rich_text),lore:text(p.Lore?.rich_text),url}
  })
}

export function filename(bytes) {
  const magic = bytes.subarray(0,12).toString('hex')
  let ext
  if (magic.startsWith('89504e470d0a1a0a')) ext = 'png'
  else if (magic.startsWith('ffd8ff')) ext = 'jpg'
  else if (/^52494646.{8}57454250/.test(magic)) ext = 'webp'
  else throw Error('Use PNG, JPEG or WebP artwork')
  return createHash('sha256').update(bytes).digest('hex')+'.'+ext
}

export async function build(cards, download = fetch, write = writeFileSync) {
  if (!Array.isArray(cards) || !cards.length) throw Error('No published cards')
  const result = []
  for (const {number,name,line,lore,url,image} of cards) {
    if (![number,name,line].every(value=>typeof value==='string' && value.trim()) ||
        typeof lore!=='string' || result.some(c=>c.number===number))
      throw Error('Check unique File No., Name and Description on published cards')
    if (!url && !/^[a-f0-9]{64}\.(png|jpg|webp)$/.test(image)) throw Error('Invalid image path')
    const response = await download(url || live+image,{redirect:'error',signal:AbortSignal.timeout(30000)})
    if (!response.ok) throw Error('Artwork download failed: '+response.status)
    const bytes = Buffer.from(await response.arrayBuffer())
    const file = filename(bytes)
    if (!url && file !== image) throw Error('Image does not match published file')
    write(target+file,bytes)
    result.push({number,name,line,lore,image:file})
  }
  write(target+'files.json',JSON.stringify(result))
  console.log(result.length,'illustrated cards ready')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await build(await readCards())
}
