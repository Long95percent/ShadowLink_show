/**
 * useAgent — orchestrates agent execution via SSE streaming.
 * Bridges the SSE service with Zustand stores.
 */

import { useCallback, useRef } from 'react'
import { connectAgentSSE } from '@/services'
import { useAgentStore, useChatStore, useAmbientStore, useSettingsStore } from '@/stores'
import type { StreamEvent, PlanStep, AgentStrategy } from '@/types'

export function useAgent() {
  const connectionRef = useRef<Record<string, { close: () => void }>>({})
  const lastEventTimeRef = useRef<Record<string, number>>({})
  const watchdogRef = useRef<Record<string, number>>({})

  const startExecution = useAgentStore((s) => s.startExecution)
  const addStep = useAgentStore((s) => s.addStep)
  const setPlan = useAgentStore((s) => s.setPlan)
  const updatePlanStep = useAgentStore((s) => s.updatePlanStep)
  const setCurrentThought = useAgentStore((s) => s.setCurrentThought)
  const finishExecution = useAgentStore((s) => s.finishExecution)

  const addMessage = useChatStore((s) => s.addMessage)
  const appendToMessage = useChatStore((s) => s.appendToMessage)
  const updateMessage = useChatStore((s) => s.updateMessage)

  const activeModeId = useAmbientStore((s) => s.activeModeId)
  const activeLlmId = useSettingsStore((s) => s.activeLlmId)
  const llmConfigs = useSettingsStore((s) => s.llmConfigs)
  const llmConfig = llmConfigs.find(c => c.id === activeLlmId) || llmConfigs[0]
  const rootDirectory = useSettingsStore((s) => s.rootDirectory)

  const clearWatchdog = useCallback((sessionId: string) => {
    const timerId = watchdogRef.current[sessionId]
    if (timerId) {
      window.clearInterval(timerId)
      delete watchdogRef.current[sessionId]
    }
  }, [])

  const execute = useCallback(
    (sessionId: string, message: string, strategyOverride?: AgentStrategy) => {
      // Restarting the same session should close previous stream first.
      connectionRef.current[sessionId]?.close()

      // Create assistant placeholder message
      const assistantMsgId = `msg-${Date.now()}`
      addMessage({
        id: assistantMsgId,
        sessionId,
        role: 'assistant',
        content: '',
        tokenCount: 0,
        model: '',
        createdAt: new Date().toISOString(),
        isStreaming: true,
      })

      const activeMode = useAmbientStore.getState().modes.find(m => m.modeId === activeModeId)
      const resolvedDisplay = strategyOverride
        || (activeMode?.strategy && activeMode.strategy !== 'auto' ? activeMode.strategy as AgentStrategy : 'auto' as AgentStrategy)
      startExecution(
        sessionId,
        activeModeId,
        activeMode?.name || activeModeId,
        resolvedDisplay,
      )
      lastEventTimeRef.current[sessionId] = Date.now()

      // Start a frontend watchdog to alert user if nothing happens
      clearWatchdog(sessionId)
      watchdogRef.current[sessionId] = window.setInterval(() => {
        const idleTime = Date.now() - (lastEventTimeRef.current[sessionId] || Date.now())
        if (idleTime > 15000) { // 15 seconds
          setCurrentThought(sessionId, "Still waiting for model response... Check your API key or network connection.")
        }
      }, 5000)

      const useResources = useChatStore.getState().useResources
      
      const conn = connectAgentSSE(sessionId, activeModeId, message, llmConfig, {
        mode_name: activeMode?.name || activeModeId,
        resources: useResources ? (activeMode?.resources || []) : [],
        system_prompt: activeMode?.systemPrompt || '',
        strategy: strategyOverride || (activeMode?.strategy !== 'auto' ? activeMode?.strategy : undefined),
        enabled_tools: activeMode?.enabledTools,
        root_directory: activeMode?.rootDirectory || rootDirectory,
      }, {
        onEvent: (event: StreamEvent) => {
          lastEventTimeRef.current[sessionId] = Date.now()
          const { data } = event

          switch (event.event) {
            case 'token':
              appendToMessage(sessionId, assistantMsgId, (data.content as string) ?? '')
              break

            case 'thought': {
              const thought = (data.content as string) ?? ''
              setCurrentThought(sessionId, thought)
              const routeMatch = thought.match(/^Routed to (\w+) strategy$/)
              if (routeMatch) {
                useAgentStore.getState().updateStrategy(sessionId, routeMatch[1] as AgentStrategy)
              }
              break
            }

            case 'action':
            case 'tool_call':
              addStep(sessionId, {
                stepType: 'tool_call',
                content: (data.content as string) ?? '',
                toolName: data.tool_name as string,
                toolInput: data.tool_input as Record<string, unknown>,
                tokenCount: (data.token_count as number) ?? 0,
                latencyMs: (data.latency_ms as number) ?? 0,
              })
              break

            case 'tool_result':
            case 'observation':
              addStep(sessionId, {
                stepType: 'observation',
                content: (data.content as string) ?? '',
                toolName: data.tool_name as string,
                toolOutput: data.output as string,
                tokenCount: 0,
                latencyMs: (data.latency_ms as number) ?? 0,
              })
              break

            case 'plan':
              setPlan(sessionId, (data.steps as PlanStep[]) ?? [])
              break

            case 'step_start':
              updatePlanStep(sessionId, (data.step_index as number) ?? (data.index as number) ?? 0, 'running')
              break

            case 'step_result':
              updatePlanStep(
                sessionId,
                (data.step_index as number) ?? (data.index as number) ?? 0,
                (data.status as PlanStep['status']) ?? 'completed',
              )
              break

            case 'rag_context':
              addStep(sessionId, {
                stepType: 'rag',
                content: `Retrieved ${(data.chunk_count as number) ?? 0} chunks`,
                tokenCount: 0,
                latencyMs: (data.latency_ms as number) ?? 0,
              })
              break

            case 'done':
              updateMessage(sessionId, assistantMsgId, {
                isStreaming: false,
                tokenCount: (data.token_count as number) ?? (data.total_tokens as number) ?? 0,
                model: (data.model as string) ?? '',
              })
              clearWatchdog(sessionId)
              break

            case 'error':
              appendToMessage(sessionId, assistantMsgId, `\n\n**Error:** ${(data.content as string) ?? (data.message as string) ?? 'Unknown error'}`)
              updateMessage(sessionId, assistantMsgId, { isStreaming: false })
              clearWatchdog(sessionId)
              break
          }
        },

        onError: (error) => {
          appendToMessage(sessionId, assistantMsgId, `\n\n**Connection error:** ${error.message}`)
          updateMessage(sessionId, assistantMsgId, { isStreaming: false })
          finishExecution(sessionId)
          clearWatchdog(sessionId)
        },

        onClose: () => {
          finishExecution(sessionId)
          delete connectionRef.current[sessionId]
          clearWatchdog(sessionId)
        },
      })

      connectionRef.current[sessionId] = conn
    },
    [
      activeModeId, addMessage, addStep, appendToMessage, finishExecution,
      setCurrentThought, setPlan, startExecution, updateMessage,
      updatePlanStep, llmConfig, clearWatchdog,
    ],
  )

  const cancel = useCallback((sessionId?: string) => {
    if (sessionId) {
      connectionRef.current[sessionId]?.close()
      delete connectionRef.current[sessionId]
      finishExecution(sessionId)
      clearWatchdog(sessionId)
      return
    }

    for (const [id, conn] of Object.entries(connectionRef.current)) {
      conn.close()
      finishExecution(id)
      clearWatchdog(id)
    }
    connectionRef.current = {}
  }, [finishExecution, clearWatchdog])

  return { execute, cancel }
}
