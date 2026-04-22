import { create } from 'zustand'
import { immer } from 'zustand/middleware/immer'
import { persist } from 'zustand/middleware'
import type {
  BrainstormAgent,
  BrainstormPhase,
  AgentSpeech,
  BrainstormIdea,
  BrainstormRound,
  SavedBrainstorm,
  UserFeedback,
  UserPreferenceProfile,
} from '@/types/brainstorm'
import type { StreamEvent } from '@/types'

export const DEFAULT_AGENTS: BrainstormAgent[] = [
  { id: 'explorer', name: 'Explorer', nameZh: '创意探索者', color: '#10B981', icon: 'compass', status: 'idle' },
  { id: 'critic', name: 'Critic', nameZh: '批判分析师', color: '#EF4444', icon: 'shield-alert', status: 'idle' },
  { id: 'synthesizer', name: 'Synthesizer', nameZh: '综合者', color: '#8B5CF6', icon: 'merge', status: 'idle' },
  { id: 'moderator', name: 'Moderator', nameZh: '主持人', color: '#6B7280', icon: 'user-check', status: 'idle' },
]

function emptyRound(index: number, topic: string, userInput?: string): BrainstormRound {
  return { roundIndex: index, topic, userInput, speeches: [], ideas: [], finalSynthesis: null, feedback: [] }
}

interface BrainstormState {
  // Session
  isActive: boolean
  topic: string
  phase: BrainstormPhase
  round: number

  // Agents
  agents: BrainstormAgent[]
  currentSpeakerId: string | null

  // Multi-round
  rounds: BrainstormRound[]
  activeRoundIndex: number

  // Persisted
  savedSessions: SavedBrainstorm[]
  userProfile: UserPreferenceProfile

  // Personality guide
  usePersonalityGuide: boolean

  // Viewing a saved session (read-only mode)
  viewingSavedId: string | null

  // Computed-style helpers (not stored, derived in selectors)
  // Use getCurrentRound() selector outside

  // Actions — session lifecycle
  startSession: (topic: string) => void
  startNextRound: (userInput: string) => void
  handleEvent: (event: StreamEvent) => void
  endSession: () => void
  reset: () => void

  // Actions — save/load
  saveCurrentSession: () => void
  loadSavedSession: (id: string) => void
  deleteSavedSession: (id: string) => void
  exitSavedView: () => void

  // Actions — personality
  togglePersonalityGuide: () => void

  // Actions — feedback
  voteSpeech: (speechIndex: number, agentId: string, vote: 'up' | 'down') => void
  commentSpeech: (speechIndex: number, agentId: string, comment: string) => void
}

export const useBrainstormStore = create<BrainstormState>()(
  persist(
    immer((set) => ({
      isActive: false,
      topic: '',
      phase: 'init' as BrainstormPhase,
      round: 0,

      agents: DEFAULT_AGENTS.map((a) => ({ ...a })),
      currentSpeakerId: null,

      rounds: [],
      activeRoundIndex: 0,

      savedSessions: [],
      userProfile: { agentPreferences: {}, topicInterests: [], feedbackHistory: [] },

      usePersonalityGuide: false,
      viewingSavedId: null,

      // ── Session lifecycle ──

      startSession: (topic: string) =>
        set((s) => {
          s.isActive = true
          s.topic = topic
          s.phase = 'init'
          s.round = 0
          s.rounds = [emptyRound(0, topic)]
          s.activeRoundIndex = 0
          s.currentSpeakerId = null
          s.viewingSavedId = null
          s.agents = DEFAULT_AGENTS.map((a) => ({ ...a }))
        }),

      startNextRound: (userInput: string) =>
        set((s) => {
          const nextIndex = s.rounds.length
          s.rounds.push(emptyRound(nextIndex, s.topic, userInput))
          s.activeRoundIndex = nextIndex
          s.phase = 'init'
          s.round = 0
          s.isActive = true
          s.currentSpeakerId = null
          s.agents = DEFAULT_AGENTS.map((a) => ({ ...a }))
        }),

      handleEvent: (event: StreamEvent) =>
        set((s) => {
          const data = event.data as Record<string, unknown>
          const cr = s.rounds[s.activeRoundIndex]
          if (!cr) return

          switch (event.event) {
            case 'phase_change':
              s.phase = (data.phase as BrainstormPhase) ?? s.phase
              s.round = (data.round as number) ?? s.round
              s.currentSpeakerId = null
              for (const a of s.agents) a.status = 'thinking'
              break

            case 'agent_speak': {
              const agentId = data.agent_id as string
              s.currentSpeakerId = agentId
              for (const a of s.agents) {
                a.status = a.id === agentId ? 'speaking' : 'idle'
              }
              cr.speeches.push({
                agentId,
                agentName: (data.agent_name as string) ?? agentId,
                agentColor: (data.agent_color as string) ?? '#6B7280',
                content: (data.content as string) ?? '',
                round: (data.round as number) ?? s.round,
                phase: (data.phase as string) ?? s.phase,
                timestamp: Date.now(),
              })
              break
            }

            case 'idea_created':
              cr.ideas.push({
                id: (data.id as string) ?? `idea-${Date.now()}`,
                content: (data.content as string) ?? '',
                author: (data.author as string) ?? '',
                round: (data.round as number) ?? s.round,
              })
              break

            case 'brainstorm_done':
              s.phase = 'done'
              cr.finalSynthesis = (data.synthesis as string) ?? null
              s.currentSpeakerId = null
              for (const a of s.agents) a.status = 'idle'
              break

            case 'done':
              s.isActive = false
              s.currentSpeakerId = null
              for (const a of s.agents) a.status = 'idle'
              break
          }
        }),

      endSession: () =>
        set((s) => {
          s.isActive = false
          s.currentSpeakerId = null
          for (const a of s.agents) a.status = 'idle'
        }),

      reset: () =>
        set((s) => {
          s.isActive = false
          s.topic = ''
          s.phase = 'init'
          s.round = 0
          s.rounds = []
          s.activeRoundIndex = 0
          s.currentSpeakerId = null
          s.viewingSavedId = null
          s.agents = DEFAULT_AGENTS.map((a) => ({ ...a }))
        }),

      // ── Save / Load ──

      saveCurrentSession: () =>
        set((s) => {
          if (s.rounds.length === 0) return
          const saved: SavedBrainstorm = {
            id: `saved-${Date.now()}`,
            topic: s.topic,
            rounds: JSON.parse(JSON.stringify(s.rounds)),
            savedAt: Date.now(),
          }
          s.savedSessions.unshift(saved)
        }),

      loadSavedSession: (id: string) =>
        set((s) => {
          const saved = s.savedSessions.find((ss) => ss.id === id)
          if (!saved) return
          s.viewingSavedId = id
          s.topic = saved.topic
          s.rounds = JSON.parse(JSON.stringify(saved.rounds))
          s.activeRoundIndex = saved.rounds.length - 1
          s.phase = 'done'
          s.isActive = false
          s.currentSpeakerId = null
          s.agents = DEFAULT_AGENTS.map((a) => ({ ...a }))
        }),

      deleteSavedSession: (id: string) =>
        set((s) => {
          s.savedSessions = s.savedSessions.filter((ss) => ss.id !== id)
          if (s.viewingSavedId === id) {
            s.viewingSavedId = null
            s.rounds = []
            s.topic = ''
            s.phase = 'init'
          }
        }),

      exitSavedView: () =>
        set((s) => {
          s.viewingSavedId = null
          s.rounds = []
          s.topic = ''
          s.phase = 'init'
        }),

      // ── Personality ──

      togglePersonalityGuide: () =>
        set((s) => {
          s.usePersonalityGuide = !s.usePersonalityGuide
        }),

      // ── Feedback ──

      voteSpeech: (speechIndex: number, agentId: string, vote: 'up' | 'down') =>
        set((s) => {
          const cr = s.rounds[s.activeRoundIndex]
          if (!cr) return

          const existing = cr.feedback.find((f) => f.speechIndex === speechIndex)
          const prevVote = existing?.vote
          const newVote = prevVote === vote ? null : vote

          if (existing) {
            existing.vote = newVote
          } else {
            cr.feedback.push({ speechIndex, agentId, vote: newVote, comment: null, timestamp: Date.now() })
          }

          // Update cumulative profile
          const delta = newVote === 'up' ? 1 : newVote === 'down' ? -1 : 0
          const prevDelta = prevVote === 'up' ? 1 : prevVote === 'down' ? -1 : 0
          s.userProfile.agentPreferences[agentId] = (s.userProfile.agentPreferences[agentId] ?? 0) - prevDelta + delta
        }),

      commentSpeech: (speechIndex: number, agentId: string, comment: string) =>
        set((s) => {
          const cr = s.rounds[s.activeRoundIndex]
          if (!cr) return

          const existing = cr.feedback.find((f) => f.speechIndex === speechIndex)
          if (existing) {
            existing.comment = comment || null
          } else {
            cr.feedback.push({ speechIndex, agentId, vote: null, comment: comment || null, timestamp: Date.now() })
          }

          if (comment) {
            s.userProfile.feedbackHistory.push({ speechIndex, agentId, vote: null, comment, timestamp: Date.now() })
          }
        }),
    })),
    {
      name: 'shadowlink-brainstorm',
      partialize: (s) => ({
        savedSessions: s.savedSessions,
        userProfile: s.userProfile,
        usePersonalityGuide: s.usePersonalityGuide,
      }),
    },
  ),
)

// ── Selectors ──

export function getCurrentRound(state: BrainstormState): BrainstormRound | null {
  return state.rounds[state.activeRoundIndex] ?? null
}

export function getAllSpeeches(state: BrainstormState): AgentSpeech[] {
  const cr = state.rounds[state.activeRoundIndex]
  return cr?.speeches ?? []
}

export function getAllIdeas(state: BrainstormState): BrainstormIdea[] {
  const cr = state.rounds[state.activeRoundIndex]
  return cr?.ideas ?? []
}

export function getFinalSynthesis(state: BrainstormState): string | null {
  const cr = state.rounds[state.activeRoundIndex]
  return cr?.finalSynthesis ?? null
}

export function getFeedback(state: BrainstormState): UserFeedback[] {
  const cr = state.rounds[state.activeRoundIndex]
  return cr?.feedback ?? []
}
