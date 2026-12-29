import { cms } from '../cms.config.ts'
import { CmsNotFound } from '../cms/runtime/Page.tsx'
export default function NotFound() { return <CmsNotFound cms={cms} /> }
