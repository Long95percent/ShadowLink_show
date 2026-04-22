/**
 * StatusBar — bottom bar showing agent status, token count, mode info.
 */

import { useAgentStore, useAmbientStore, useChatStore } from '@/stores'

export function StatusBar() {
  const activeSessionId = useChatStore((s) => s.activeSessionId)
  const activeExecution = useAgentStore((s) => (activeSessionId ? s.executions[activeSessionId] : undefined))
  const runningCount = useAgentStore(
    (s) => Object.values(s.executions).filter((execution) => execution.isRunning).length,
  )
  const isRunning = activeExecution?.isRunning ?? false
  const totalTokens = activeExecution?.totalTokens ?? 0
  const strategy = activeExecution?.strategy ?? null
  const activeModeId = useAmbientStore((s) => s.activeModeId)

  return (
    <footer className="glass-panel flex items-center justify-between h-7 px-4 border-t border-white/30 text-xs text-muted shrink-0 relative z-10">
      <div className="flex items-center gap-3">
        {/* Agent status indicator */}
        <div className="flex items-center gap-1.5">
          <span
            className={`w-2 h-2 rounded-full ${isRunning ? 'bg-green-400 animate-pulse-subtle' : 'bg-surface-tertiary'}`}
          />
          <span>
            {isRunning ? `Running (${strategy})` : 'Idle'}
            {runningCount > 1 ? ` · ${runningCount - 1} background` : ''}
          </span>
        </div>

        {totalTokens > 0 && (
          <span>{totalTokens.toLocaleString()} tokens</span>
        )}
      </div>

      <div className="flex items-center gap-3">
        <span className="capitalize">{activeModeId.replace('-', ' ')}</span>
        <span>ShadowLink v3.0</span>
      </div>
    </footer>
  )
}
