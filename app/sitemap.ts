import type { MetadataRoute } from 'next'
import { connection } from 'next/server'
import { cms } from '../cms.config.ts'
import { sitemapEntries } from '../cms/core/visibility.ts'
import { getPublished } from '../cms/server/published.ts'
export const revalidate = 60
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (process.env.CMS_TARGET === 'cloudflare') await connection()
  return sitemapEntries(await getPublished(), cms.schema).map(({ url, lastModified, images, alternates }) => ({ url, ...(lastModified ? { lastModified } : {}), ...(images.length ? { images: images.map(u => u.replace(/&/g, '&amp;')) } : {}), ...(Object.keys(alternates).length > 1 ? { alternates: { languages: alternates } } : {}) }))
}
