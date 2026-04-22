/**
 * Agent execution store — tracks agent steps, plan, tool calls, and streaming state.
 */

import { create } from 'zustand'
import { immer } from 'zustand/middleware/immer'
import type { AgentStep, PlanStep, AgentStrategy, RunningProcess } from '@/types'

interface SessionExecution {
  sessionId: string
  modeId: string
  modeName: string
  strategy: AgentStrategy
  steps: AgentStep[]
  plan: PlanStep[]
  isRunning: boolean
  totalTokens: number
  totalLatencyMs: number
  currentThought: string
}

interface AgentState {
  /** All executions keyed by session ID */
  executions: Record<string, SessionExecution>

  // Actions
  startExecution: (sessionId: string, modeId: string, modeName: string, strategy: AgentStrategy) => void
  updateStrategy: (sessionId: string, strategy: AgentStrategy) => void
  addStep: (sessionId: string, step: AgentStep) => void
  setPlan: (sessionId: string, plan: PlanStep[]) => void
  updatePlanStep: (sessionId: string, index: number, status: PlanStep['status']) => void
  setCurrentThought: (sessionId: string, thought: string) => void
  finishExecution: (sessionId: string) => void
  hydrateRunningProcesses: (processes: RunningProcess[]) => void
  resetExecution: () => void
}

export const useAgentStore = create<AgentState>()(
  immer((set) => ({
    executions: {},

    startExecution: (sessionId, modeId, modeName, strategy) =>
      set((s) => {
        s.executions[sessionId] = {
          sessionId,
          modeId,
          modeName,
          strategy,
          steps: [],
          plan: [],
          isRunning: true,
          totalTokens: 0,
          totalLatencyMs: 0,
          currentThought: '',
        }
      }),

    updateStrategy: (sessionId, strategy) =>
      set((s) => {
        const execution = s.executions[sessionId]
        if (execution) execution.strategy = strategy
      }),

    addStep: (sessionId, step) =>
      set((s) => {
        const execution = s.executions[sessionId]
        if (!execution) return
        execution.steps.push(step)
        execution.totalTokens += step.tokenCount
        execution.totalLatencyMs += step.latencyMs
      }),

    setPlan: (sessionId, plan) =>
      set((s) => {
        const execution = s.executions[sessionId]
        if (!execution) return
        execution.plan = plan
      }),

    updatePlanStep: (sessionId, index, status) =>
      set((s) => {
        const execution = s.executions[sessionId]
        if (!execution) return
        const step = execution.plan.find((p) => p.index === index)
        if (step) step.status = status
      }),

    setCurrentThought: (sessionId, thought) =>
      set((s) => {
        const execution = s.executions[sessionId]
        if (!execution) return
        execution.currentThought = thought
      }),

    finishExecution: (sessionId) =>
      set((s) => {
        const execution = s.executions[sessionId]
        if (!execution) return
        execution.isRunning = false
      }),

    hydrateRunningProcesses: (processes) =>
      set((s) => {
        const incoming = new Set(processes.map((process) => process.session_id))
        for (const [sessionId, execution] of Object.entries(s.executions)) {
          if (execution.isRunning && !incoming.has(sessionId)) {
            execution.isRunning = false
          }
        }

        for (const process of processes) {
          const existing = s.executions[process.session_id]
          s.executions[process.session_id] = {
            sessionId: process.session_id,
            modeId: process.mode_id,
            modeName: process.mode_name || process.mode_id,
            strategy: (process.strategy || existing?.strategy || 'react') as AgentStrategy,
            steps: existing?.steps ?? [],
            plan: existing?.plan ?? [],
            isRunning: process.status === 'running',
            totalTokens: existing?.totalTokens ?? 0,
            totalLatencyMs: existing?.totalLatencyMs ?? 0,
            currentThought: existing?.currentThought ?? '',
          }
        }
      }),

    resetExecution: () =>
      set((s) => {
        s.executions = {}
      }),
  })),
)
