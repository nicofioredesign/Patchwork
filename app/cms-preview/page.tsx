import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import { session } from '../../cms/server/auth.ts'
import { Canvas } from './canvas.tsx'

export const metadata = { robots: { index: false } }
async function Gate() {
  if (!(await session())) notFound()
  return <Canvas />
}
export default function Page() { return <Suspense><Gate /></Suspense> }
