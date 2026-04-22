import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import type { AgentSpeech } from '@/types/brainstorm'

interface SpeechBubbleProps {
  speech: AgentSpeech | null
  position: { x: number; y: number }
  size: { width: number; maxHeight: number }
}

const CHARS_PER_TICK = 3
const TICK_MS = 25

export function SpeechBubble({ speech, position, size }: SpeechBubbleProps) {
  const [visibleLength, setVisibleLength] = useState(0)

  useEffect(() => {
    if (!speech) return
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
  }, [speech])

  return (
    <AnimatePresence mode="wait">
      {speech && (
        <motion.div
          key={speech.agentId}
          className="absolute z-20 overflow-y-auto rounded-xl bg-surface-secondary/95 backdrop-blur-sm border border-surface-tertiary shadow-xl"
          style={{
            left: position.x,
            top: position.y,
            width: size.width,
            maxHeight: size.maxHeight,
            borderLeft: `4px solid ${speech.agentColor}`,
          }}
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.9 }}
          transition={{ duration: 0.25 }}
        >
          {/* Header */}
          <div
            className="flex items-center gap-2 px-3 py-2 border-b border-surface-tertiary"
          >
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: speech.agentColor }}
            />
            <span className="text-xs font-semibold" style={{ color: speech.agentColor }}>
              {speech.agentName}
            </span>
            <span className="text-xs text-muted ml-auto">R{speech.round}</span>
          </div>

          {/* Content with typewriter effect */}
          <div className="px-3 py-2 text-sm text-foreground leading-relaxed whitespace-pre-wrap">
            {speech.content.slice(0, visibleLength)}
            {visibleLength < speech.content.length && (
              <span className="animate-pulse text-muted">|</span>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
