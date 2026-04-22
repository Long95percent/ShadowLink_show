import { motion } from 'framer-motion'
import { Compass, ShieldAlert, Merge, UserCheck, type LucideIcon } from 'lucide-react'
import type { BrainstormAgent } from '@/types/brainstorm'

const ICON_MAP: Record<string, LucideIcon> = {
  'compass': Compass,
  'shield-alert': ShieldAlert,
  'merge': Merge,
  'user-check': UserCheck,
}

interface AgentSeatProps {
  agent: BrainstormAgent
  angle: number
  radius: number
  centerX: number
  centerY: number
}

export function AgentSeat({ agent, angle, radius, centerX, centerY }: AgentSeatProps) {
  const isSpeaking = agent.status === 'speaking'
  const isThinking = agent.status === 'thinking'

  const x = centerX + radius * Math.cos(angle) - 28
  const y = centerY + radius * Math.sin(angle) - 28

  const Icon = ICON_MAP[agent.icon] ?? UserCheck

  return (
    <motion.div
      className="absolute flex flex-col items-center gap-1.5"
      style={{ left: x, top: y, width: 56 }}
      initial={{ opacity: 0, scale: 0 }}
      animate={{
        opacity: 1,
        scale: isSpeaking ? 1.15 : 1,
      }}
      transition={{
        opacity: { duration: 0.4 },
        scale: { type: 'spring', stiffness: 300, damping: 20 },
      }}
    >
      {/* Avatar */}
      <div
        className="relative w-14 h-14 rounded-full flex items-center justify-center transition-shadow duration-300"
        style={{
          border: `3px solid ${agent.color}`,
          boxShadow: isSpeaking
            ? `0 0 24px 8px ${agent.color}40, 0 0 48px 16px ${agent.color}20`
            : 'none',
          background: `${agent.color}15`,
        }}
      >
        <Icon size={22} style={{ color: agent.color }} />

        {/* Status dot */}
        <span
          className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-surface ${
            isSpeaking ? 'animate-pulse' : ''
          }`}
          style={{
            backgroundColor: isSpeaking
              ? '#22C55E'
              : isThinking
                ? '#FBBF24'
                : '#6B7280',
          }}
        />

        {/* Speaking ring animation */}
        {isSpeaking && (
          <motion.div
            className="absolute inset-0 rounded-full"
            style={{ border: `2px solid ${agent.color}` }}
            animate={{ scale: [1, 1.4, 1.4], opacity: [0.6, 0, 0] }}
            transition={{ duration: 1.5, repeat: Infinity }}
          />
        )}
      </div>

      {/* Name */}
      <span
        className="text-xs font-medium whitespace-nowrap"
        style={{ color: isSpeaking ? agent.color : 'var(--muted)' }}
      >
        {agent.nameZh}
      </span>
    </motion.div>
  )
}
