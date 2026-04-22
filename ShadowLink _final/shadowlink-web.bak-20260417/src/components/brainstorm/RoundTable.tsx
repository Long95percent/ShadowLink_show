import { useMemo, useRef, useEffect, useState, useCallback } from 'react'
import { motion } from 'framer-motion'
import { useBrainstormStore, getAllSpeeches, getAllIdeas } from '@/stores/brainstorm-store'
import { AgentSeat } from './AgentSeat'
import { SpeechBubble } from './SpeechBubble'

const TABLE_SIZE = 420
const RADIUS = 155
const BUBBLE_W = 256
const BUBBLE_H = 200
const BUBBLE_MIN_W = 220
const BUBBLE_MIN_H = 150
const BUBBLE_EDGE_GAP = 12
const BUBBLE_SEAT_GAP = 16
const BUBBLE_INWARD_SHIFT = 22
const MODERATOR_LEFT_SHIFT = 18
const BUBBLE_POSITIONS_STORAGE_KEY = 'shadowlink-brainstorm-bubble-positions-v1'

const PHASE_LABELS: Record<string, { text: string; color: string }> = {
  init: { text: 'Initializing', color: '#6B7280' },
  diverge: { text: 'Diverge', color: '#10B981' },
  converge: { text: 'Converge', color: '#8B5CF6' },
  conclude: { text: 'Conclude', color: '#F59E0B' },
  done: { text: 'Complete', color: '#22C55E' },
}

export function RoundTable() {
  const agents = useBrainstormStore((s) => s.agents)
  const phase = useBrainstormStore((s) => s.phase)
  const round = useBrainstormStore((s) => s.round)
  const topic = useBrainstormStore((s) => s.topic)
  const currentSpeakerId = useBrainstormStore((s) => s.currentSpeakerId)
  const speeches = useBrainstormStore(getAllSpeeches)
  const ideas = useBrainstormStore(getAllIdeas)

  const containerRef = useRef<HTMLDivElement>(null)
  const [containerSize, setContainerSize] = useState(TABLE_SIZE)
  const [viewportSize, setViewportSize] = useState({ width: TABLE_SIZE, height: TABLE_SIZE })
  const [isPositioning, setIsPositioning] = useState(false)
  const [fixedPositions, setFixedPositions] = useState<Record<string, { x: number; y: number }>>({})
  const [draftPositions, setDraftPositions] = useState<Record<string, { x: number; y: number }>>({})
  const [dragging, setDragging] = useState<{
    agentId: string
    offsetX: number
    offsetY: number
  } | null>(null)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const obs = new ResizeObserver((entries) => {
      const { width, height } = entries[0].contentRect
      setViewportSize({ width, height })
      setContainerSize(Math.min(width, height, 600))
    })
    obs.observe(el)
    return () => obs.disconnect()
  }, [])

  const scale = containerSize / TABLE_SIZE
  const radius = RADIUS * scale
  const center = containerSize / 2

  const latestSpeech = speeches.length > 0 ? speeches[speeches.length - 1] : null

  const bubbleSize = useMemo(() => {
    const width = Math.min(BUBBLE_W, Math.max(BUBBLE_MIN_W, containerSize * 0.46))
    const maxHeight = Math.min(BUBBLE_H, Math.max(BUBBLE_MIN_H, containerSize * 0.38))
    return { width, maxHeight }
  }, [containerSize])

  const clampPos = useCallback((x: number, y: number) => {
    // Bubble positions are relative to the round-table square.
    // Extend draggable range to the full viewport area around that square.
    const padX = Math.max(0, (viewportSize.width - containerSize) / 2)
    const padY = Math.max(0, (viewportSize.height - containerSize) / 2)

    const minX = -padX + BUBBLE_EDGE_GAP
    const maxX = containerSize + padX - bubbleSize.width - BUBBLE_EDGE_GAP
    const minY = -padY + BUBBLE_EDGE_GAP
    const maxY = containerSize + padY - bubbleSize.maxHeight - BUBBLE_EDGE_GAP
    const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max)
    return { x: clamp(x, minX, maxX), y: clamp(y, minY, maxY) }
  }, [containerSize, bubbleSize, viewportSize])

  const getDefaultPositionForAgent = useCallback((agentId: string) => {
    const idx = agents.findIndex((a) => a.id === agentId)
    if (idx < 0) {
      return clampPos(center - bubbleSize.width / 2, center - bubbleSize.maxHeight / 2)
    }

    const angle = (2 * Math.PI * idx) / agents.length - Math.PI / 2
    const anchorX = center + radius * Math.cos(angle)
    const anchorY = center + radius * Math.sin(angle)

    let x = anchorX - bubbleSize.width / 2
    let y = anchorY - bubbleSize.maxHeight / 2

    if (agentId === 'moderator') {
      x -= MODERATOR_LEFT_SHIFT
      y = anchorY + BUBBLE_SEAT_GAP
    } else if (agentId === 'critic') {
      x = anchorX - bubbleSize.width / 2
      y = anchorY - bubbleSize.maxHeight / 2
    } else if (agentId === 'explorer' || agentId === 'synthesizer') {
      const towardCenterX = center - anchorX
      const towardCenterY = center - anchorY
      const length = Math.hypot(towardCenterX, towardCenterY) || 1
      x += (towardCenterX / length) * BUBBLE_INWARD_SHIFT
      y += (towardCenterY / length) * BUBBLE_INWARD_SHIFT
    }

    return clampPos(x, y)
  }, [agents, center, radius, bubbleSize, clampPos])

  useEffect(() => {
    try {
      const raw = localStorage.getItem(BUBBLE_POSITIONS_STORAGE_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw) as Record<string, { x: number; y: number }>
      setFixedPositions(parsed)
    } catch {
      // Ignore malformed saved value
    }
  }, [])

  useEffect(() => {
    // When layout changes, keep saved/draft positions inside visible area.
    setFixedPositions((prev) => {
      const next: Record<string, { x: number; y: number }> = {}
      for (const [agentId, pos] of Object.entries(prev)) {
        next[agentId] = clampPos(pos.x, pos.y)
      }
      return next
    })

    if (isPositioning) {
      setDraftPositions((prev) => {
        const next: Record<string, { x: number; y: number }> = {}
        for (const agent of agents) {
          const pos = prev[agent.id] ?? fixedPositions[agent.id] ?? getDefaultPositionForAgent(agent.id)
          next[agent.id] = clampPos(pos.x, pos.y)
        }
        return next
      })
    }
  }, [containerSize, bubbleSize, agents, isPositioning, fixedPositions, getDefaultPositionForAgent, clampPos])

  useEffect(() => {
    if (!dragging || !isPositioning) return

    const handleMouseMove = (evt: MouseEvent) => {
      const rect = containerRef.current?.getBoundingClientRect()
      if (!rect) return
      const x = evt.clientX - rect.left - dragging.offsetX
      const y = evt.clientY - rect.top - dragging.offsetY
      const clamped = clampPos(x, y)
      setDraftPositions((prev) => ({ ...prev, [dragging.agentId]: clamped }))
    }

    const handleMouseUp = () => setDragging(null)

    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', handleMouseUp)
    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleMouseUp)
    }
  }, [dragging, isPositioning, clampPos])

  const bubblePosition = useMemo(() => {
    if (!currentSpeakerId) {
      return {
        x: center - bubbleSize.width / 2,
        y: center - bubbleSize.maxHeight - radius * 0.55,
      }
    }
    const idx = agents.findIndex((a) => a.id === currentSpeakerId)
    if (idx < 0) {
      return {
        x: center - bubbleSize.width / 2,
        y: center - bubbleSize.maxHeight - radius * 0.55,
      }
    }

    const speaker = agents[idx]
    const saved = fixedPositions[speaker.id]
    if (saved) return clampPos(saved.x, saved.y)
    return getDefaultPositionForAgent(speaker.id)
  }, [currentSpeakerId, agents, center, radius, bubbleSize, containerSize, fixedPositions, clampPos, getDefaultPositionForAgent])

  const phaseInfo = PHASE_LABELS[phase] ?? PHASE_LABELS.init

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full flex items-center justify-center overflow-hidden"
    >
      {/* Background glow */}
      <div
        className="absolute rounded-full opacity-20 blur-3xl"
        style={{
          width: containerSize * 0.7,
          height: containerSize * 0.7,
          background: `radial-gradient(circle, ${phaseInfo.color}30, transparent 70%)`,
        }}
      />

      {/* Table ring */}
      <svg
        className="absolute pointer-events-none"
        width={containerSize}
        height={containerSize}
        style={{ left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }}
      >
        <circle
          cx={center}
          cy={center}
          r={radius + 20}
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
          strokeDasharray="6 8"
          className="text-surface-tertiary"
          style={{ animation: 'spin 30s linear infinite' }}
        />
        <circle
          cx={center}
          cy={center}
          r={radius - 30}
          fill="none"
          stroke="currentColor"
          strokeWidth="0.5"
          strokeDasharray="3 6"
          className="text-surface-tertiary"
          style={{ animation: 'spin 45s linear infinite reverse' }}
        />
      </svg>

      {/* Agent seats */}
      <div
        className="absolute"
        style={{
          width: containerSize,
          height: containerSize,
          left: '50%',
          top: '50%',
          transform: 'translate(-50%, -50%)',
        }}
      >
        {agents.map((agent, i) => {
          const angle = (2 * Math.PI * i) / agents.length - Math.PI / 2
          return (
            <AgentSeat
              key={agent.id}
              agent={agent}
              angle={angle}
              radius={radius}
              centerX={center}
              centerY={center}
            />
          )
        })}

        {/* Speech bubble */}
        <SpeechBubble speech={latestSpeech} position={bubblePosition} size={bubbleSize} />

        {/* One-time position calibration overlay */}
        {isPositioning && (
          <>
            {agents.map((agent) => {
              const pos = draftPositions[agent.id] ?? fixedPositions[agent.id] ?? getDefaultPositionForAgent(agent.id)
              return (
                <div
                  key={`draft-${agent.id}`}
                  className="absolute z-30 rounded-xl border bg-surface-secondary/90 backdrop-blur-sm shadow-xl cursor-move select-none"
                  style={{
                    left: pos.x,
                    top: pos.y,
                    width: bubbleSize.width,
                    maxHeight: bubbleSize.maxHeight,
                    borderColor: `${agent.color}AA`,
                    borderLeftWidth: 4,
                    borderLeftColor: agent.color,
                  }}
                  onMouseDown={(evt) => {
                    const rect = (evt.currentTarget as HTMLDivElement).getBoundingClientRect()
                    setDragging({
                      agentId: agent.id,
                      offsetX: evt.clientX - rect.left,
                      offsetY: evt.clientY - rect.top,
                    })
                  }}
                >
                  <div className="px-3 py-2 border-b border-surface-tertiary flex items-center justify-between text-xs">
                    <span className="font-semibold" style={{ color: agent.color }}>
                      {agent.nameZh}
                    </span>
                    <span className="text-muted">拖动定位</span>
                  </div>
                  <div className="px-3 py-2 text-xs text-muted">
                    拖到你想要的位置后点击右上角确认
                  </div>
                </div>
              )
            })}
          </>
        )}
      </div>

      <div className="absolute top-3 right-3 z-40 flex items-center gap-2">
        {!isPositioning ? (
          <button
            onClick={() => {
              const next: Record<string, { x: number; y: number }> = {}
              for (const agent of agents) {
                const pos = fixedPositions[agent.id] ?? getDefaultPositionForAgent(agent.id)
                next[agent.id] = clampPos(pos.x, pos.y)
              }
              setDraftPositions(next)
              setIsPositioning(true)
            }}
            className="px-3 py-1.5 rounded-lg text-xs bg-surface-secondary/90 border border-surface-tertiary text-foreground hover:bg-surface-tertiary/70 transition-colors"
          >
            调整气泡位置
          </button>
        ) : (
          <>
            <button
              onClick={() => {
                setIsPositioning(false)
                setDragging(null)
              }}
              className="px-3 py-1.5 rounded-lg text-xs bg-surface-secondary/90 border border-surface-tertiary text-muted hover:text-foreground transition-colors"
            >
              取消
            </button>
            <button
              onClick={() => {
                setFixedPositions(draftPositions)
                localStorage.setItem(BUBBLE_POSITIONS_STORAGE_KEY, JSON.stringify(draftPositions))
                setIsPositioning(false)
                setDragging(null)
              }}
              className="px-3 py-1.5 rounded-lg text-xs bg-primary-500/20 border border-primary-500/40 text-primary-300 hover:bg-primary-500/30 transition-colors"
            >
              确认位置
            </button>
          </>
        )}
      </div>

      {/* Center dashboard */}
      <motion.div
        className="absolute flex flex-col items-center gap-2 text-center pointer-events-none"
        animate={{ scale: [1, 1] }}
        key={phase}
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="px-3 py-1 rounded-full text-xs font-semibold"
          style={{
            backgroundColor: `${phaseInfo.color}20`,
            color: phaseInfo.color,
            border: `1px solid ${phaseInfo.color}40`,
          }}
        >
          {phaseInfo.text}
        </motion.div>

        <p className="text-sm text-foreground font-medium max-w-48 line-clamp-2">
          {topic}
        </p>

        {round > 0 && (
          <span className="text-xs text-muted">Round {round}</span>
        )}

        {ideas.length > 0 && (
          <span className="text-xs text-muted">
            {ideas.length} idea{ideas.length > 1 ? 's' : ''}
          </span>
        )}
      </motion.div>

      {/* CSS animation keyframes */}
      <style>{`
        @keyframes spin {
          from { transform-origin: ${center}px ${center}px; transform: rotate(0deg); }
          to   { transform-origin: ${center}px ${center}px; transform: rotate(360deg); }
        }
      `}</style>
    </div>
  )
}
