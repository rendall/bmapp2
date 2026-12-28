import { execFileSync } from 'node:child_process'
import { readFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import type { Raw } from './normalize.ts'
export const historyDir = process.env.BMAPP_HISTORY ?? '../bmapp-history'

export function legacy(): Raw {
  const path = process.env.BMAPP_SOURCE ?? '../bmapp/data/bm-data-2017.json'
  const bytes = existsSync(path)
    ? readFileSync(path)
    : execFileSync(
        'curl',
        [
          '-fsSL',
          '--retry',
          '2',
          'https://raw.githubusercontent.com/rendall/bmapp/d45d4d1d609f8bba7cc1b81bc9d08f8e99e78401/data/bm-data-2017.json',
        ],
        { maxBuffer: 10_000_000 },
      )
  if (
    createHash('sha256').update(bytes).digest('hex') !==
    'eee39d6f3e19ad5902c5ffe92f38073253664f07861e9130d3e1a5c35ab05e7f'
  )
    throw new Error('Legacy BMApp input differs from d45d4d1')
  return JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/, ''))
}
export function archive(year: number): Raw {
  const read = (key: string) =>
    JSON.parse(readFileSync(historyDir + '/' + year + '/' + key + '.json', 'utf8'))
  return { camps: read('camps'), art: read('art'), events: read('events') }
}
