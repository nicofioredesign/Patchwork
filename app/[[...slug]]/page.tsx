import { cms } from '../../cms.config.ts'
import { CmsPage, cmsMetadata, cmsStaticParams, toSlug } from '../../cms/runtime/Page.tsx'

type Props = { params: Promise<{ slug?: string[] }> }
export const generateStaticParams = cmsStaticParams
export const revalidate = 60
export const generateMetadata = async ({ params }: Props) => cmsMetadata(toSlug((await params).slug))
export default async function Page({ params }: Props) { return <CmsPage cms={cms} slug={toSlug((await params).slug)} /> }
