import { appendFileSync } from 'node:fs'
import { build,live } from './proteus.mjs'

const response = await fetch(live+'files.json?build='+Date.now(),{redirect:'error',signal:AbortSignal.timeout(20000)})
// During the initial migration the live site still serves the old three-deck script.
if (response.status===404 && process.env.GITHUB_EVENT_NAME==='push') {
  appendFileSync(process.env.GITHUB_OUTPUT,'bootstrap=true\n')
} else {
  if (!response.ok) throw Error('Cannot retrieve published cards')
  const cards=await response.json()
  await build(cards.map(({number,name,line,lore,image})=>({number,name,line,lore,image})))
}
