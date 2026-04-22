import { useMemo } from 'react'
import { motion } from 'framer-motion'
import { useBrainstormStore, getAllIdeas } from '@/stores/brainstorm-store'
import type { BrainstormAgent, AgentSpeech } from '@/types/brainstorm'
import { getAgentIcon } from './agent-icons'
import { AgentCard } from './AgentCard'
import { BrainstormArena } from './BrainstormArena'

const PHASE_LABELS: Record<string, { text: string; color: string }> = {
  init: { text: 'Initializing', color: '#6B7280' },
  diverge: { text: 'Diverge', color: '#10B981' },
  converge: { text: 'Converge', color: '#8B5CF6' },
  conclude: { text: 'Conclude', color: '#F59E0B' },
  done: { text: 'Complete', color: '#22C55E' },
}

export function BrainstormStage() {
  const agents = useBrainstormStore((s) => s.agents)
  const phase = useBrainstormStore((s) => s.phase)
  const round = useBrainstormStore((s) => s.round)
  const topic = useBrainstormStore((s) => s.topic)
  const currentSpeakerId = useBrainstormStore((s) => s.currentSpeakerId)
  const rounds = useBrainstormStore((s) => s.rounds)
  const activeRoundIndex = useBrainstormStore((s) => s.activeRoundIndex)
  const ideas = useBrainstormStore(getAllIdeas)

  const latestSpeechByAgent = useMemo(() => {
    const map: Record<string, AgentSpeech | null> = {}
    const currentRound = rounds[activeRoundIndex]
    for (const agent of agents) map[agent.id] = null
    if (currentRound) {
      for (const speech of currentRound.speeches) {
        map[speech.agentId] = speech
      }
    }
    return map
  }, [agents, rounds, activeRoundIndex])

  const phaseInfo = PHASE_LABELS[phase] ?? PHASE_LABELS.init

  const gridCols =
    agents.length <= 1
      ? 'grid-cols-1'
      : agents.length === 2
        ? 'grid-cols-1 md:grid-cols-2'
        : agents.length === 3
          ? 'grid-cols-1 md:grid-cols-3'
          : 'grid-cols-1 md:grid-cols-2'

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Top strip: avatar row + phase/round/ideas indicators */}
      <div className="glass-panel shrink-0 flex items-center gap-4 px-4 py-3 border-b border-white/30">
        <AgentAvatarBar agents={agents} currentSpeakerId={currentSpeakerId} />

        <div className="flex-1 min-w-0 flex items-center gap-2 text-xs text-muted">
          <span
            className="px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0"
            style={{
              backgroundColor: `${phaseInfo.color}20`,
              color: phaseInfo.color,
              border: `1px solid ${phaseInfo.color}40`,
            }}
          >
            {phaseInfo.text}
          </span>
          {round > 0 && <span className="shrink-0">Round {round}</span>}
          {ideas.length > 0 && (
            <span className="shrink-0">
              {ideas.length} idea{ideas.length > 1 ? 's' : ''}
            </span>
          )}
          <span className="truncate text-foreground/80" title={topic}>
            {topic}
          </span>
        </div>
      </div>

      {/* Cards grid + decorative arena */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className={`grid ${gridCols} gap-4 auto-rows-min`}>
          {agents.map((agent) => (
            <AgentCard
              key={agent.id}
              agent={agent}
              speech={latestSpeechByAgent[agent.id] ?? null}
              isCurrentSpeaker={currentSpeakerId === agent.id}
            />
          ))}
        </div>

        <BrainstormArena agents={agents} currentSpeakerId={currentSpeakerId} />
      </div>
    </div>
  )
}

function AgentAvatarBar({
  agents,
  currentSpeakerId,
}: {
  agents: BrainstormAgent[]
  currentSpeakerId: string | null
}) {
  return (
    <div className="flex items-center gap-2 shrink-0">
      {agents.map((agent) => {
        const Icon = getAgentIcon(agent.icon)
        const isSpeaking = currentSpeakerId === agent.id
        const isThinking = agent.status === 'thinking'
        return (
          <motion.div
            key={agent.id}
            className="relative w-9 h-9 rounded-full flex items-center justify-center"
            animate={{ scale: isSpeaking ? 1.1 : 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
            style={{
              border: `2px solid ${agent.color}`,
              background: `${agent.color}18`,
              boxShadow: isSpeaking ? `0 0 16px 4px ${agent.color}55` : 'none',
            }}
            title={agent.nameZh}
          >
            <Icon size={16} style={{ color: agent.color }} />
            {isSpeaking && (
              <motion.span
                className="absolute inset-0 rounded-full"
                style={{ border: `2px solid ${agent.color}` }}
                animate={{ scale: [1, 1.5, 1.5], opacity: [0.6, 0, 0] }}
                transition={{ duration: 1.5, repeat: Infinity }}
              />
            )}
            <span
              className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-surface ${
                isSpeaking ? 'animate-pulse' : ''
              }`}
              style={{
                backgroundColor: isSpeaking ? '#22C55E' : isThinking ? '#FBBF24' : '#6B7280',
              }}
            />
          </motion.div>
        )
      })}
    </div>
  )
}
