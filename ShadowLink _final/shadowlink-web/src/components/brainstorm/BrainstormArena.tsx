import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import type { BrainstormAgent } from '@/types/brainstorm'
import { getAgentIcon } from './agent-icons'

const ARENA_SIZE = 280
const RADIUS = 96
const AVATAR_SIZE = 44
const AMBIENT_BUBBLE_COUNT = 8

const IRIDESCENT_PALETTE = [
  '#FFB5A7',
  '#FFDDAA',
  '#FFF5B8',
  '#C8F2D2',
  '#AEDFF7',
  '#C8B9FF',
  '#F5B8E4',
]

interface BrainstormArenaProps {
  agents: BrainstormAgent[]
  currentSpeakerId: string | null
}

interface HandoffArc {
  id: number
  fromId: string
  toId: string
}

interface EmittedBubble {
  id: number
  agentId: string
  angle: number
  distance: number
  size: number
  duration: number
  color: string
}

export function BrainstormArena({ agents, currentSpeakerId }: BrainstormArenaProps) {
  const positions = useMemo(() => {
    const center = ARENA_SIZE / 2
    return agents.map((agent, i) => {
      const angle = (2 * Math.PI * i) / Math.max(agents.length, 1) - Math.PI / 2
      return {
        agent,
        angle,
        x: center + RADIUS * Math.cos(angle),
        y: center + RADIUS * Math.sin(angle),
      }
    })
  }, [agents])

  const posById = useMemo(() => {
    const map: Record<string, { x: number; y: number }> = {}
    for (const p of positions) map[p.agent.id] = { x: p.x, y: p.y }
    return map
  }, [positions])

  const prevSpeakerRef = useRef<string | null>(null)
  const [arcs, setArcs] = useState<HandoffArc[]>([])
  const [bubbles, setBubbles] = useState<EmittedBubble[]>([])
  const nextIdRef = useRef(0)

  useEffect(() => {
    const prev = prevSpeakerRef.current
    prevSpeakerRef.current = currentSpeakerId

    if (!currentSpeakerId) return

    if (prev && prev !== currentSpeakerId && posById[prev] && posById[currentSpeakerId]) {
      const id = nextIdRef.current++
      setArcs((curr) => [...curr, { id, fromId: prev, toId: currentSpeakerId }])
      const timer = setTimeout(() => {
        setArcs((curr) => curr.filter((a) => a.id !== id))
      }, 1400)
      return () => clearTimeout(timer)
    }
  }, [currentSpeakerId, posById])

  useEffect(() => {
    if (!currentSpeakerId) return
    const agent = agents.find((a) => a.id === currentSpeakerId)
    if (!agent) return

    const interval = setInterval(() => {
      const id = nextIdRef.current++
      const bubble: EmittedBubble = {
        id,
        agentId: currentSpeakerId,
        angle: -Math.PI / 2 + (Math.random() - 0.5) * 1.2,
        distance: 40 + Math.random() * 30,
        size: 6 + Math.random() * 6,
        duration: 1.4 + Math.random() * 0.8,
        color: agent.color,
      }
      setBubbles((curr) => [...curr.slice(-12), bubble])
      setTimeout(() => {
        setBubbles((curr) => curr.filter((b) => b.id !== id))
      }, bubble.duration * 1000 + 100)
    }, 420)

    return () => clearInterval(interval)
  }, [currentSpeakerId, agents])

  const ambientBubbles = useMemo(
    () =>
      Array.from({ length: AMBIENT_BUBBLE_COUNT }, (_, i) => ({
        id: i,
        x: Math.random() * ARENA_SIZE,
        delay: Math.random() * 6,
        duration: 8 + Math.random() * 6,
        size: 5 + Math.random() * 6,
        color: IRIDESCENT_PALETTE[Math.floor(Math.random() * IRIDESCENT_PALETTE.length)],
      })),
    [],
  )

  const center = ARENA_SIZE / 2

  return (
    <div className="flex justify-center py-6">
      <div
        className="relative select-none"
        style={{ width: ARENA_SIZE, height: ARENA_SIZE }}
      >
        {/* Ambient drifting bubbles — pastel rainbow, decorative */}
        <div className="absolute inset-0 overflow-hidden rounded-full">
          {ambientBubbles.map((b) => (
            <motion.span
              key={b.id}
              className="absolute rounded-full"
              style={{
                left: b.x,
                bottom: -10,
                width: b.size,
                height: b.size,
                background: b.color,
                boxShadow: `0 0 10px ${b.color}aa`,
                opacity: 0.55,
              }}
              animate={{
                y: [-ARENA_SIZE - 20, 0],
                opacity: [0, 0.7, 0.7, 0],
              }}
              transition={{
                duration: b.duration,
                delay: b.delay,
                repeat: Infinity,
                ease: 'linear',
                times: [0, 0.1, 0.85, 1],
              }}
            />
          ))}
        </div>

        {/* Rotating rings + arcs */}
        <svg
          className="absolute inset-0 pointer-events-none"
          width={ARENA_SIZE}
          height={ARENA_SIZE}
        >
          <circle
            cx={center}
            cy={center}
            r={RADIUS + 18}
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="5 7"
            className="text-surface-tertiary"
            style={{
              transformOrigin: `${center}px ${center}px`,
              animation: 'arena-spin 36s linear infinite',
            }}
          />
          <circle
            cx={center}
            cy={center}
            r={RADIUS - 22}
            fill="none"
            stroke="currentColor"
            strokeWidth="0.6"
            strokeDasharray="2 5"
            className="text-surface-tertiary"
            style={{
              transformOrigin: `${center}px ${center}px`,
              animation: 'arena-spin 50s linear infinite reverse',
            }}
          />

          {/* Hand-off arcs between speakers */}
          <AnimatePresence>
            {arcs.map((arc) => {
              const from = posById[arc.fromId]
              const to = posById[arc.toId]
              if (!from || !to) return null
              const fromAgent = agents.find((a) => a.id === arc.fromId)
              const toAgent = agents.find((a) => a.id === arc.toId)
              const color = toAgent?.color ?? fromAgent?.color ?? '#8B5CF6'

              const midX = (from.x + to.x) / 2
              const midY = (from.y + to.y) / 2
              const dx = to.x - from.x
              const dy = to.y - from.y
              const dist = Math.hypot(dx, dy) || 1
              const nx = -dy / dist
              const ny = dx / dist
              const curveAmount = dist * 0.35
              const cx = midX + nx * curveAmount
              const cy = midY + ny * curveAmount
              const path = `M ${from.x} ${from.y} Q ${cx} ${cy} ${to.x} ${to.y}`

              return (
                <motion.g key={arc.id}>
                  <motion.path
                    d={path}
                    fill="none"
                    stroke={color}
                    strokeWidth={2}
                    strokeLinecap="round"
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ pathLength: 1, opacity: [0, 0.8, 0] }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 1.3, ease: 'easeInOut' }}
                  />
                  <motion.circle
                    r={4}
                    fill={color}
                    initial={{ cx: from.x, cy: from.y, opacity: 0 }}
                    animate={{
                      cx: [from.x, cx, to.x],
                      cy: [from.y, cy, to.y],
                      opacity: [0, 1, 0],
                    }}
                    transition={{ duration: 1.2, ease: 'easeInOut' }}
                  />
                </motion.g>
              )
            })}
          </AnimatePresence>
        </svg>

        {/* Emitted bubbles from current speaker */}
        <AnimatePresence>
          {bubbles.map((b) => {
            const origin = posById[b.agentId]
            if (!origin) return null
            const endX = origin.x + Math.cos(b.angle) * b.distance
            const endY = origin.y + Math.sin(b.angle) * b.distance
            return (
              <motion.span
                key={b.id}
                className="absolute rounded-full"
                style={{
                  width: b.size,
                  height: b.size,
                  background: b.color,
                  boxShadow: `0 0 8px ${b.color}aa`,
                }}
                initial={{ left: origin.x - b.size / 2, top: origin.y - b.size / 2, opacity: 0, scale: 0.4 }}
                animate={{
                  left: endX - b.size / 2,
                  top: endY - b.size / 2,
                  opacity: [0, 0.9, 0],
                  scale: [0.4, 1, 0.6],
                }}
                exit={{ opacity: 0 }}
                transition={{ duration: b.duration, ease: 'easeOut' }}
              />
            )
          })}
        </AnimatePresence>

        {/* Agent avatars */}
        {positions.map(({ agent, x, y }) => {
          const isSpeaking = currentSpeakerId === agent.id
          const isThinking = agent.status === 'thinking'
          const Icon = getAgentIcon(agent.icon)
          return (
            <motion.div
              key={agent.id}
              className="absolute flex items-center justify-center rounded-full"
              style={{
                left: x - AVATAR_SIZE / 2,
                top: y - AVATAR_SIZE / 2,
                width: AVATAR_SIZE,
                height: AVATAR_SIZE,
                border: `2px solid ${agent.color}`,
                background: `${agent.color}22`,
              }}
              animate={{
                scale: isSpeaking ? [1, 1.12, 1] : 1,
                boxShadow: isSpeaking
                  ? `0 0 24px 4px ${agent.color}88`
                  : `0 0 0 0 ${agent.color}00`,
              }}
              transition={{
                scale: { duration: 1.6, repeat: isSpeaking ? Infinity : 0, ease: 'easeInOut' },
                boxShadow: { duration: 0.4 },
              }}
            >
              <Icon size={18} style={{ color: agent.color }} />
              {isSpeaking && (
                <motion.span
                  className="absolute inset-0 rounded-full pointer-events-none"
                  style={{ border: `2px solid ${agent.color}` }}
                  animate={{ scale: [1, 1.8], opacity: [0.6, 0] }}
                  transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }}
                />
              )}
              {isThinking && !isSpeaking && (
                <motion.span
                  className="absolute -top-1 -right-1 w-2 h-2 rounded-full"
                  style={{ backgroundColor: '#FBBF24' }}
                  animate={{ opacity: [0.3, 1, 0.3] }}
                  transition={{ duration: 1.2, repeat: Infinity }}
                />
              )}
            </motion.div>
          )
        })}

        {/* Center node — pulses on any activity */}
        <motion.div
          className="glass-chip absolute flex items-center justify-center"
          style={{
            left: center - 18,
            top: center - 18,
            width: 36,
            height: 36,
          }}
          animate={{
            scale: currentSpeakerId ? [1, 1.1, 1] : 1,
            opacity: currentSpeakerId ? 1 : 0.75,
          }}
          transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-primary-500" />
        </motion.div>

        <style>{`
          @keyframes arena-spin {
            from { transform: rotate(0deg); }
            to   { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    </div>
  )
}
