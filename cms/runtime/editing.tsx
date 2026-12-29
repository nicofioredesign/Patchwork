'use client'
import { createContext, useContext } from 'react'
export const EditingContext = createContext(false)
/** true dentro l'editor: usalo nei tuoi componenti per non far partire animazioni mentre si modifica. */
export const useEditing = () => useContext(EditingContext)
