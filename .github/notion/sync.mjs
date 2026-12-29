import { readFileSync, writeFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { setTimeout as wait } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'

const keys = { Latitude: 'lat', Longitude: 'lng' }
const app = {
  title: 'Yishun Coffee & Playgrounds',
  path: 'apps/yishun-map/places.js',
  fields: {
    Name: 'title', Type: ['coffee','playground'], Latitude: 'number', Longitude: 'number',
    Rating: 'number', Review: 'rich_text', Visited: 'rich_text', Publish: 'checkbox'
  }
}

const text = content => [{ type: 'text', text: { content } }]
const field = name => keys[name] || name.toLowerCase()
const typeOf = spec => Array.isArray(spec) ? 'select' : spec

function encode(app,row,options) {
  return Object.fromEntries(Object.entries(app.fields).map(([name,spec]) => {
    const value = row[field(name)]
    const type = typeOf(spec)
    if (type === 'checkbox') return [name, { checkbox: true }]
    if (type === 'number') return [name, { number: value ?? null }]
    if (type === 'select') return [name, { select: { name: options.find(o => o.name.toLowerCase() === value)?.name ?? value } }]
    return [name, { [type]: value ? text(value) : [] }]
  }))
}

function decode(app,page) {
  const row = {}
  for (const [name,spec] of Object.entries(app.fields)) {
    const type = typeOf(spec)
    const property = page.properties[name]
    if (property?.type !== type) throw Error(app.title + ' needs column ' + name)
    const value = property[type]
    if (type === 'checkbox') continue
    if (Array.isArray(spec) && !spec.includes(value?.name?.toLowerCase())) throw Error('Invalid ' + name)
    row[field(name)] = type === 'select' ? value.name.toLowerCase() : type === 'number' ? value :
      value.map(part => part.plain_text).join('').trim()
  }
  if (!row.name) throw Error('Missing name in ' + app.title)
  if (!Number.isFinite(row.lat) || Math.abs(row.lat)>90 ||
      !Number.isFinite(row.lng) || Math.abs(row.lng)>180) throw Error('Invalid coordinates in ' + app.title)
  if (row.rating != null && (!Number.isInteger(row.rating) || row.rating<1 || row.rating>5))
    throw Error('Ratings must be 1 to 5 or blank')
  return row
}

async function notion(path,body) {
  for (let attempt=0; attempt<5; attempt++) {
    await wait(360)
    const result = await fetch('https://api.notion.com/v1/' + path, {
      method: body ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(30000),
      headers: { Authorization: 'Bearer ' + process.env.NOTION_TOKEN,
        'Notion-Version': '2025-09-03', 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
    if (result.status === 429) {
      await wait(Number(result.headers.get('retry-after') || 3)*1000)
      continue
    }
    if (!result.ok) throw Error('Notion returned HTTP ' + result.status + ' for ' + path.split('/')[0])
    return result.json()
  }
  throw Error('Notion rate limit')
}

export function databaseId(raw) {
  const id = raw.split(/[?#]/)[0].replace(/[-/]/g,'').match(/[a-f0-9]{32}$/i)?.[0]
  if (!id) throw Error('Configure NOTION_DATABASE_ID with the database URL or ID')
  return id
}

export async function sync(database, setup, api = notion) {
  const db = await api('databases/'+databaseId(database))
  if (db.data_sources.length !== 1) throw Error('Expected one Yishun data source')
  const id = db.data_sources[0].id
  const {properties} = await api('data_sources/'+id)
  for (const [name,spec] of Object.entries(app.fields)) {
    if (properties[name]?.type !== typeOf(spec)) throw Error('Check column '+name+' (expected '+typeOf(spec)+')')
  }
  async function list(body) {
    const rows = []
    let cursor
    do {
      const page = await api('data_sources/'+id+'/query',{...body,start_cursor:cursor})
      rows.push(...page.results)
      cursor = page.next_cursor
    } while (cursor)
    return rows
  }
  if (setup) {
    const original = readFileSync(app.path,'utf8')
    const source = runInNewContext(original+'\nPLACES',{}, {timeout:1000})
    const existing = (await list({})).map(({properties:p}) => ({
      name: p.Name.title.map(t => t.plain_text).join('').trim(),
      lat: p.Latitude.number, lng: p.Longitude.number
    }))
    const identity = row => JSON.stringify([row.name,row.lat,row.lng])
    const seen = new Set(existing.map(identity))
    for (const row of source) {
      if (seen.has(identity(row))) continue
      await api('pages',{parent:{type:'data_source_id',data_source_id:id},properties:encode(app,row,properties.Type.select.options)})
      seen.add(identity(row))
    }
  }
  const pages = await list({filter:{property:'Publish',checkbox:{equals:true}},
    sorts:[{timestamp:'created_time',direction:'ascending'}]})
  const rows = pages.filter(p => p.properties.Publish?.checkbox === true).map(p => decode(app,p))
  if (!rows.length) throw Error('Refusing to empty '+app.title)
  console.log(app.title,rows.length,'published rows')
  if (!setup) {
    writeFileSync(app.path,'// Generated from Notion. Edit published rows there.\nconst PLACES = '+JSON.stringify(rows,null,2)+';\n')
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.env.NOTION_TOKEN) throw Error('Configure NOTION_TOKEN in Actions secrets')
  await sync(process.env.NOTION_DATABASE_ID || '',process.argv.includes('--setup'))
}
