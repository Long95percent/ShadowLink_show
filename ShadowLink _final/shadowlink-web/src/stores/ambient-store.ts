/**
 * Ambient theme store — drives the work mode system AND the UI skin overlay.
 *
 * Two independent axes:
 *   - activeModeId: which WORK MODE is active (general, code-dev, …). Drives
 *     agent behavior, resources, system prompts — this is a business concept.
 *   - uiThemeOverride: optional UI skin override. When set to 'liquid-glass',
 *     the engine always renders with the liquid-glass theme regardless of the
 *     active mode. When null, the mode's own theme is applied.
 */

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AmbientTheme, WorkMode, WorkModeResource } from '@/types'
import { getAmbientEngine, getPresetTheme, getAllPresets, liquidGlassTheme } from '@/theme'

export type UIThemeOverride = 'liquid-glass' | null

interface AmbientState {
  /** Current active work mode ID */
  activeModeId: string
  /** All available work modes (from server + builtins) */
  modes: WorkMode[]
  /** Whether a theme transition is in progress */
  isTransitioning: boolean
  /** Optional UI skin override applied on top of any active mode */
  uiThemeOverride: UIThemeOverride

  // Actions
  switchMode: (modeId: string) => void
  setModes: (modes: WorkMode[]) => void
  updateModeResources: (modeId: string, resources: WorkModeResource[]) => void
  updateModeSystemPrompt: (modeId: string, systemPrompt: string) => void
  updateModeStrategy: (modeId: string, strategy: string) => void
  updateModeTools: (modeId: string, tools: string[]) => void
  updateModeRootDirectory: (modeId: string, rootDirectory: string) => void
  createMode: (name: string) => string
  setUIThemeOverride: (value: UIThemeOverride) => void
  getCurrentTheme: () => AmbientTheme
  /** Resolve the theme that should actually be rendered right now */
  getEffectiveTheme: () => AmbientTheme
}

function resolveEffectiveTheme(modeId: string, override: UIThemeOverride): AmbientTheme {
  if (override === 'liquid-glass') return liquidGlassTheme
  return getPresetTheme(modeId)
}

export const useAmbientStore = create<AmbientState>()(
  persist(
    (set, get) => ({
      activeModeId: 'general',
      modes: getBuiltinModes(),
      isTransitioning: false,
      uiThemeOverride: 'liquid-glass',

      switchMode: (modeId) => {
        const engine = getAmbientEngine({
          onTransitionEnd: () => set({ isTransitioning: false }),
        })
        set({ activeModeId: modeId, isTransitioning: true })
        const theme = resolveEffectiveTheme(modeId, get().uiThemeOverride)
        engine.applyThemeObject(theme)
      },

      setModes: (modes) => set({ modes }),

      updateModeResources: (modeId, resources) => set((state) => ({
        modes: state.modes.map((m) =>
          m.modeId === modeId ? { ...m, resources } : m
        )
      })),

      updateModeSystemPrompt: (modeId, systemPrompt) => set((state) => ({
        modes: state.modes.map((m) =>
          m.modeId === modeId ? { ...m, systemPrompt } : m
        )
      })),

      updateModeStrategy: (modeId, strategy) => set((state) => ({
        modes: state.modes.map((m) =>
          m.modeId === modeId ? { ...m, strategy } : m
        )
      })),

      updateModeTools: (modeId, tools) => set((state) => ({
        modes: state.modes.map((m) =>
          m.modeId === modeId ? { ...m, enabledTools: tools } : m
        )
      })),

      updateModeRootDirectory: (modeId, rootDirectory) => set((state) => ({
        modes: state.modes.map((m) =>
          m.modeId === modeId ? { ...m, rootDirectory } : m
        )
      })),

      createMode: (name) => {
        const modeId = `mode-${Date.now()}`
        const newMode: WorkMode = {
          modeId,
          name,
          description: `Custom mode: ${name}`,
          icon: name.charAt(0).toUpperCase(),
          themeConfig: getPresetTheme('general'), // Use general as template
          agentConfig: {},
          toolsConfig: {},
          systemPrompt: '',
          resources: [],
          isBuiltin: false,
          sortOrder: get().modes.length,
        }
        set((state) => ({ modes: [...state.modes, newMode] }))
        return modeId
      },

      setUIThemeOverride: (value) => {
        set({ uiThemeOverride: value, isTransitioning: true })
        const engine = getAmbientEngine({
          onTransitionEnd: () => set({ isTransitioning: false }),
        })
        const theme = resolveEffectiveTheme(get().activeModeId, value)
        engine.applyThemeObject(theme)
      },

      getCurrentTheme: () => {
        return getPresetTheme(get().activeModeId)
      },

      getEffectiveTheme: () => {
        return resolveEffectiveTheme(get().activeModeId, get().uiThemeOverride)
      },
    }),
    {
      name: 'shadowlink-ambient',
      version: 3,
      /**
       * v1 → v3 migration:
       *   - Earlier we hack-registered 'liquid-glass' as a pseudo mode and bumped
       *     default activeModeId to it. Now liquid-glass is purely a UI overlay.
       *   - Users whose persisted activeModeId was 'liquid-glass' get moved back
       *     to 'general' with the override turned on — preserves their visual.
       *   - Users without the override field (any version before 3) get the
       *     override defaulted to on, matching the new product default.
       */
      migrate: (persistedState: unknown, version: number) => {
        const state = persistedState as Record<string, unknown> | undefined
        if (!state) return state
        if (version < 3) {
          if (state.activeModeId === 'liquid-glass') {
            state.activeModeId = 'general'
            state.uiThemeOverride = 'liquid-glass'
          } else if (!('uiThemeOverride' in state)) {
            state.uiThemeOverride = 'liquid-glass'
          }
        }
        return state
      },
      partialize: (s) => ({
        activeModeId: s.activeModeId,
        uiThemeOverride: s.uiThemeOverride,
        modes: s.modes.map(m => ({
          ...m,
          resources: m.resources || [],
          systemPrompt: m.systemPrompt || '',
          strategy: m.strategy,
          enabledTools: m.enabledTools
        })) // Persist mode configurations
      })
    }
  )
)

/** Build default WorkMode entries from built-in presets */
export function getBuiltinModes(): WorkMode[] {
  return getAllPresets().map((theme) => ({
    modeId: theme.id,
    name: theme.name,
    description: theme.description,
    icon: theme.icon,
    themeConfig: theme,
    agentConfig: {},
    toolsConfig: {},
    systemPrompt: '',
    resources: [],
    isBuiltin: true,
    sortOrder: 0,
  }))
}
