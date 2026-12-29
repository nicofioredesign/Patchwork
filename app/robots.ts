import type { MetadataRoute } from 'next'
import { connection } from 'next/server'
import { robotsRules } from '../cms/core/visibility.ts'
import { getPublished } from '../cms/server/published.ts'
export const revalidate = 60
export default async function robots(): Promise<MetadataRoute.Robots> {
  if (process.env.CMS_TARGET === 'cloudflare') await connection()
  const doc = await getPublished()
  return { rules: robotsRules(doc), sitemap: doc.site.url.replace(/\/+$/, '') + '/sitemap.xml' }
}
