import { readFileSync, writeFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { setTimeout as wait } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'

const roles = ['Persona', 'Relic', 'Quest']
const coordinates = { Latitude: 'number', Longitude: 'number' }
const keys = { Latitude: 'lat', Longitude: 'lng', Description: 'line' }
const apps = [
  ['The Proteus Files', 'daycraft/cards.js', { Deck: roles, Description: 'rich_text' }],
  ['Singapore Food List', 'sg-food/places.js', { ...coordinates, Status: ['must go','good'], Notes: 'rich_text' }],
  ['Yishun Coffee & Playgrounds', 'yishun-map/places.js', {
    ...coordinates, Type: ['coffee','playground'], Rating: 'number', Review: 'rich_text', Visited: 'rich_text'
  }]
].map(([title,file,fields]) => ({
  title, path: 'apps/' + file, cards: !!fields.Deck,
  fields: { Name: 'title', ...fields, Publish: 'checkbox' }
}))

const text = content => [{ type: 'text', text: { content } }]
const field = name => keys[name] || name.toLowerCase()
const typeOf = spec => Array.isArray(spec) ? 'select' : spec

function schema(app) {
  return Object.fromEntries(Object.entries(app.fields).map(([name,spec]) =>
    [name, Array.isArray(spec) ? { select: { options: spec.map(name => ({ name })) } } : { [spec]: {} }]
  ))
}

function encode(app,row) {
  return Object.fromEntries(Object.entries(app.fields).map(([name,spec]) => {
    const value = row[field(name)]
    const type = typeOf(spec)
    if (type === 'checkbox') return [name, { checkbox: true }]
    if (type === 'number') return [name, { number: value ?? null }]
    if (type === 'select') return [name, { select: { name: value } }]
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
    if (Array.isArray(spec) && !spec.includes(value?.name)) throw Error('Invalid ' + name)
    row[field(name)] = type === 'select' ? value.name : type === 'number' ? value :
      value.map(part => part.plain_text).join('').trim()
  }
  if (!row.name || (app.cards && !row.line)) throw Error('Missing name or description in ' + app.title)
  if (!app.cards && (!Number.isFinite(row.lat) || Math.abs(row.lat)>90 ||
      !Number.isFinite(row.lng) || Math.abs(row.lng)>180)) throw Error('Invalid coordinates in ' + app.title)
  if (row.rating != null && (!Number.isInteger(row.rating) || row.rating<1 || row.rating>5))
    throw Error('Ratings must be 1 to 5 or blank')
  return row
}

function group(rows) {
  return Object.fromEntries(roles.map(role => {
    const deck = rows.filter(row => row.deck === role).map(({name,line}) => ({name,line}))
    if (!deck.length || new Set(deck.map(card => card.name)).size !== deck.length)
      throw Error('Empty deck or duplicate card in ' + role)
    return [role,deck]
  }))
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

export async function sync(parent, setup, api = notion) {
  async function list(path,body) {
    const rows = []
    let cursor
    do {
      const page = body ? await api(path,{...body,start_cursor:cursor}) :
        await api(path + (cursor ? '?start_cursor='+encodeURIComponent(cursor) : ''))
      rows.push(...page.results)
      cursor = page.next_cursor
    } while (cursor)
    return rows
  }
  const children = await list('blocks/'+parent+'/children')
  const pending = []
  for (const app of apps) {
    const matches = children.filter(block => block.child_database?.title === app.title)
    if (matches.length>1 || (!matches.length && !setup)) throw Error('Check database name for '+app.title)
    const db = matches.length ? await api('databases/'+matches[0].id) :
      await api('databases',{parent:{type:'page_id',page_id:parent},title:text(app.title),
        initial_data_source:{properties:schema(app)}})
    if (db.data_sources.length !== 1) throw Error('Expected one data source for '+app.title)
    const id = db.data_sources[0].id
    const query = 'data_sources/'+id+'/query'
    const original = readFileSync(app.path,'utf8')
    const variable = app.cards ? 'decks' : 'PLACES'
    const current = runInNewContext(original+'\n'+variable,{}, {timeout:1000})
    const source = app.cards ? roles.flatMap(deck => current[deck].map(card => ({deck,...card}))) : current
    if (setup) {
      const existing = (await list(query,{})).map(page => decode(app,page))
      const identity = row => JSON.stringify([row.deck,row.name,row.lat,row.lng])
      const seen = new Set(existing.map(identity))
      for (const row of source) {
        if (seen.has(identity(row))) continue
        await api('pages',{parent:{type:'data_source_id',data_source_id:id},properties:encode(app,row)})
        seen.add(identity(row))
      }
    }
    const pages = await list(query,{filter:{property:'Publish',checkbox:{equals:true}},
      sorts:[{timestamp:'created_time',direction:'ascending'}]})
    const rows = pages.filter(p => p.properties.Publish?.checkbox === true).map(p => decode(app,p))
    if (!rows.length) throw Error('Refusing to empty '+app.title)
    const data = app.cards ? group(rows) : rows
    console.log(app.title,rows.length,'published rows')
    if (!setup && JSON.stringify(current)!==JSON.stringify(data)) {
      pending.push([app.path,'// Generated from Notion. Edit published rows there.\nconst '+variable+' = '+JSON.stringify(data,null,2)+';\n'])
    }
  }
  for (const [path,contents] of pending) writeFileSync(path,contents)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const raw = process.env.NOTION_PARENT_PAGE || ''
  const parent = raw.split(/[?#]/)[0].replace(/[-/]/g,'').match(/[a-f0-9]{32}$/i)?.[0]
  if (!parent || !process.env.NOTION_TOKEN) throw Error('Configure NOTION_PARENT_PAGE and NOTION_TOKEN in Actions secrets')
  await sync(parent,process.argv.includes('--setup'))
}
