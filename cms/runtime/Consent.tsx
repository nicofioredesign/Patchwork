'use client'
import { lazy, Suspense } from 'react'
import type { Props } from './Tracking.tsx'

/** Il banner e i servizi esterni si scaricano solo nei siti che li usano. */
const Load = lazy(() => import('./Tracking.tsx').then(m => ({ default: m.Tracking })))
export const Tracking = (p: Props) => <Suspense><Load {...p} /></Suspense>
