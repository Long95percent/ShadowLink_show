import { useState, useEffect, useRef, useLayoutEffect } from 'react'
import { motion } from 'framer-motion'
import { ChevronDown, ChevronUp } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import type { BrainstormAgent, AgentSpeech } from '@/types/brainstorm'
import { getAgentIcon } from './agent-icons'

const CHARS_PER_TICK = 3
const TICK_MS = 25
const COLLAPSED_MAX_HEIGHT = 220
const EXPANDED_MAX_HEIGHT = 600

interface AgentCardProps {
  agent: BrainstormAgent
  speech: AgentSpeech | null
  isCurrentSpeaker: boolean
}

export function AgentCard({ agent, speech, isCurrentSpeaker }: AgentCardProps) {
  const [visibleLength, setVisibleLength] = useState(speech ? speech.content.length : 0)
  const [expanded, setExpanded] = useState(false)
  const [overflowing, setOverflowing] = useState(false)
  const bodyRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!speech) {
      setVisibleLength(0)
      return
    }
    if (!isCurrentSpeaker) {
      setVisibleLength(speech.content.length)
      return
    }

    setVisibleLength(0)
    const interval = setInterval(() => {
      setVisibleLength((prev) => {
        if (prev >= speech.content.length) {
          clearInterval(interval)
          return prev
        }
        return prev + CHARS_PER_TICK
      })
    }, TICK_MS)
    return () => clearInterval(interval)
  }, [speech, isCurrentSpeaker])

  useLayoutEffect(() => {
    const el = bodyRef.current
    if (!el) {
      setOverflowing(false)
      return
    }
    setOverflowing(el.scrollHeight > COLLAPSED_MAX_HEIGHT + 4)
  }, [speech, visibleLength, expanded])

  const Icon = getAgentIcon(agent.icon)
  const isThinking = agent.status === 'thinking'

  const statusLabel = isCurrentSpeaker
    ? '发言中'
    : isThinking
      ? '思考中'
      : speech
        ? `R${speech.round}`
        : '待发言'

  const cardStyle: React.CSSProperties = isCurrentSpeaker
    ? {
        boxShadow: `0 0 0 1px ${agent.color}55, 0 8px 40px -8px ${agent.color}55, inset 0 1px 0 0 rgba(255,255,255,0.75)`,
      }
    : {}

  const bodyMaxHeight = expanded ? EXPANDED_MAX_HEIGHT : COLLAPSED_MAX_HEIGHT

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className={`glass-card relative flex flex-col overflow-hidden ${
        isCurrentSpeaker ? 'iridescent-border' : ''
      }`}
      style={cardStyle}
    >
      {/* Header */}
      <div
        className="flex items-center gap-2 px-3 py-2 border-b"
        style={{
          borderBottomColor: 'rgba(15, 23, 42, 0.06)',
          background: isCurrentSpeaker ? `${agent.color}14` : 'transparent',
          borderLeft: `4px solid ${agent.color}`,
        }}
      >
        <div
          className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
          style={{
            border: `2px solid ${agent.color}`,
            background: `${agent.color}18`,
          }}
        >
          <Icon size={16} style={{ color: agent.color }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold text-foreground truncate" style={{ color: agent.color }}>
            {agent.nameZh}
          </div>
          <div className="text-[11px] text-muted truncate">{agent.name}</div>
        </div>
        <span
          className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
            isCurrentSpeaker ? 'animate-pulse' : ''
          }`}
          style={{
            background: isCurrentSpeaker
              ? `${agent.color}22`
              : isThinking
                ? 'rgba(251, 191, 36, 0.15)'
                : 'rgba(148, 163, 184, 0.1)',
            color: isCurrentSpeaker
              ? agent.color
              : isThinking
                ? '#FBBF24'
                : 'var(--muted)',
          }}
        >
          {statusLabel}
        </span>
      </div>

      {/* Body */}
      <div className="relative">
        <div
          ref={bodyRef}
          className="px-3 py-2.5 text-sm text-foreground/90 leading-relaxed transition-[max-height] duration-200"
          style={{
            maxHeight: bodyMaxHeight,
            overflowY: expanded ? 'auto' : 'hidden',
          }}
        >
          {!speech ? (
            <p className="text-muted italic">
              {isThinking ? '正在思考…' : '等待发言…'}
            </p>
          ) : isCurrentSpeaker && visibleLength < speech.content.length ? (
            <p className="whitespace-pre-wrap">
              {speech.content.slice(0, visibleLength)}
              <span className="animate-pulse text-muted">|</span>
            </p>
          ) : (
            <div className="prose prose-sm prose-invert max-w-none">
              <ReactMarkdown>{speech.content}</ReactMarkdown>
            </div>
          )}
        </div>

        {!expanded && overflowing && (
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-12"
            style={{
              background: 'linear-gradient(to bottom, rgba(255,255,255,0), rgba(255,255,255,0.92))',
            }}
          />
        )}
      </div>

      {overflowing && (
        <button
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center justify-center gap-1 px-3 py-1.5 text-xs text-muted hover:text-foreground border-t transition-colors"
          style={{ borderTopColor: 'rgba(15, 23, 42, 0.06)' }}
        >
          {expanded ? (
            <>
              <ChevronUp size={12} />
              收起
            </>
          ) : (
            <>
              <ChevronDown size={12} />
              展开
            </>
          )}
        </button>
      )}
    </motion.div>
  )
}
