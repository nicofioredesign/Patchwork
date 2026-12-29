'use client'
import { cms } from '../../cms.config.ts'
import { CmsPreview } from '../../cms/runtime/Preview.tsx'
export const Canvas = () => <CmsPreview cms={cms} />
