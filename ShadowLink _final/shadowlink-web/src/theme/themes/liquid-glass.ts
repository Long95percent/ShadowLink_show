import type { AmbientTheme } from '@/types'

/** Liquid Glass — Apple iOS 26 inspired light theme with pale translucent surfaces and iridescent accents */
export const liquidGlassTheme: AmbientTheme = {
  id: 'liquid-glass',
  name: 'Liquid Glass',
  icon: 'Sparkles',
  description: 'Frosted white surfaces with iridescent highlights — Apple-inspired',
  colors: {
    primary: '#007AFF',
    primaryLight: '#5AC8FA',
    primaryDark: '#0051D5',
    background: '#F5F6FA',
    surface: '#FFFFFF',
    surfaceSecondary: '#F0F2F8',
    surfaceTertiary: '#E4E8F0',
    text: '#1D1D1F',
    textMuted: '#6E6E73',
    accent: '#AF52DE',
    gradient: ['#FF9AA2', '#A8C7FF'] as [string, string],
  },
  typography: {
    fontFamily: 'Inter',
    codeFont: 'JetBrains Mono',
  },
  ambient: {
    type: 'particles',
    backgroundEffect: 'gradient_shift',
    transitionDuration: 600,
  },
  layout: {
    sidebarWidth: 280,
    panelRatio: [6, 4] as [number, number],
  },
}
