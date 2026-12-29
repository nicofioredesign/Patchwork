import { connection } from 'next/server'
import { cms } from '../../cms.config.ts'
import { llmsTxt } from '../../cms/core/visibility.ts'
import { getPublished } from '../../cms/server/published.ts'
export const revalidate = 60
export async function GET() {
  if (process.env.CMS_TARGET === 'cloudflare') await connection()
  return new Response(llmsTxt(await getPublished(), cms.schema, true), { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Robots-Tag': 'noindex' } })
}
