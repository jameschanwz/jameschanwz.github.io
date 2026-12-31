import { setTimeout as wait } from 'node:timers/promises'

export async function notion(path,body) {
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
