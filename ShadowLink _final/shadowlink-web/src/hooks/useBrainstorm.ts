import { useCallback, useRef } from 'react'
import { connectAgentSSE } from '@/services/sse'
import { useBrainstormStore } from '@/stores/brainstorm-store'
import { useSettingsStore } from '@/stores/settings-store'
import type { StreamEvent } from '@/types'

function buildPreviousDiscussionSummary(): string {
  const state = useBrainstormStore.getState()
  const parts: string[] = []

  for (const round of state.rounds) {
    const header = round.userInput
      ? `Round ${round.roundIndex + 1} (User: "${round.userInput}")`
      : `Round ${round.roundIndex + 1}`
    const speechSummary = round.speeches
      .map((s) => `${s.agentName}: ${s.content.slice(0, 300)}`)
      .join('\n')
    const synthesis = round.finalSynthesis
      ? `\nSynthesis: ${round.finalSynthesis.slice(0, 500)}`
      : ''
    parts.push(`## ${header}\n${speechSummary}${synthesis}`)
  }

  return parts.join('\n\n')
}

function buildUserFeedbackContext(): Record<string, unknown>[] {
  const state = useBrainstormStore.getState()
  const lastRound = state.rounds[state.activeRoundIndex]
  if (!lastRound) return []
  return lastRound.feedback
    .filter((f) => f.vote || f.comment)
    .map((f) => ({
      agent_id: f.agentId,
      speech_index: f.speechIndex,
      vote: f.vote,
      comment: f.comment,
    }))
}

function buildUserProfile(): Record<string, unknown> {
  const state = useBrainstormStore.getState()
  return {
    agent_preferences: state.userProfile.agentPreferences,
    topic_interests: state.userProfile.topicInterests,
    recent_feedback_count: state.userProfile.feedbackHistory.length,
  }
}

export function useBrainstorm() {
  const connectionRef = useRef<{ close: () => void } | null>(null)

  const startSession = useBrainstormStore((s) => s.startSession)
  const startNextRound = useBrainstormStore((s) => s.startNextRound)
  const handleEvent = useBrainstormStore((s) => s.handleEvent)
  const endSession = useBrainstormStore((s) => s.endSession)

  const activeLlmId = useSettingsStore((s) => s.activeLlmId)
  const llmConfigs = useSettingsStore((s) => s.llmConfigs)

  const start = useCallback(
    (topic: string) => {
      connectionRef.current?.close()

      const sessionId = `brainstorm-${Date.now()}`
      startSession(topic)

      const llmConfig = llmConfigs.find((c) => c.id === activeLlmId) ?? llmConfigs[0]

      const extraContext: Record<string, unknown> = { strategy: 'brainstorm' }
      const state = useBrainstormStore.getState()
      if (state.usePersonalityGuide) {
        extraContext.user_profile = buildUserProfile()
      }

      const conn = connectAgentSSE(
        sessionId,
        'general',
        topic,
        llmConfig,
        extraContext,
        {
          onEvent: (event: StreamEvent) => {
            handleEvent(event)
          },
          onError: (error: Error) => {
            console.error('Brainstorm SSE error:', error)
            endSession()
          },
          onClose: () => {
            endSession()
          },
        },
      )

      connectionRef.current = conn
    },
    [activeLlmId, llmConfigs, startSession, handleEvent, endSession],
  )

  const continueWithInput = useCallback(
    (userInput: string) => {
      connectionRef.current?.close()

      const previousDiscussion = buildPreviousDiscussionSummary()
      const userFeedback = buildUserFeedbackContext()
      const userProfile = buildUserProfile()

      startNextRound(userInput)

      const sessionId = `brainstorm-${Date.now()}`
      const llmConfig = llmConfigs.find((c) => c.id === activeLlmId) ?? llmConfigs[0]
      const state = useBrainstormStore.getState()

      const conn = connectAgentSSE(
        sessionId,
        'general',
        `${state.topic}\n\nUser's additional thoughts: ${userInput}`,
        llmConfig,
        {
          strategy: 'brainstorm',
          previous_discussion: previousDiscussion,
          user_feedback: userFeedback,
          user_profile: userProfile,
        },
        {
          onEvent: (event: StreamEvent) => {
            handleEvent(event)
          },
          onError: (error: Error) => {
            console.error('Brainstorm SSE error:', error)
            endSession()
          },
          onClose: () => {
            endSession()
          },
        },
      )

      connectionRef.current = conn
    },
    [activeLlmId, llmConfigs, startNextRound, handleEvent, endSession],
  )

  const cancel = useCallback(() => {
    connectionRef.current?.close()
    connectionRef.current = null
    endSession()
  }, [endSession])

  return { start, continueWithInput, cancel }
}
