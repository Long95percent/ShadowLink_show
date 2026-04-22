/**
 * AmbientProvider — initializes the ambient engine on mount and syncs mode changes.
 * Wrap the entire app with this component.
 */

import { useEffect, type ReactNode } from 'react'
import { useAmbientStore, getBuiltinModes } from '@/stores'
import { getAmbientEngine } from '@/theme'
import { AmbientBackground } from './AmbientBackground'

interface AmbientProviderProps {
  children: ReactNode
}

export function AmbientProvider({ children }: AmbientProviderProps) {
  const setModes = useAmbientStore((s) => s.setModes)

  // Initialize engine and apply the effective theme on mount.
  // Effective theme = uiThemeOverride if set (liquid-glass UI skin),
  // otherwise the theme attached to the current work mode.
  useEffect(() => {
    setModes(getBuiltinModes())
    const engine = getAmbientEngine()
    const theme = useAmbientStore.getState().getEffectiveTheme()
    engine.applyThemeObject(theme)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <>
      <AmbientBackground />
      <div className="relative z-10 h-screen w-screen">
        {children}
      </div>
    </>
  )
}
