import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { MessageSquare, Lightbulb, History, ThumbsUp, ThumbsDown, MessageCircle, Trash2, Eye } from 'lucide-react'
import { useBrainstormStore, getAllSpeeches, getAllIdeas, getFinalSynthesis, getFeedback } from '@/stores/brainstorm-store'
import ReactMarkdown from 'react-markdown'

type Tab = 'transcript' | 'ideas' | 'history'

export function BrainstormPanel() {
  const [tab, setTab] = useState<Tab>('transcript')
  const speeches = useBrainstormStore(getAllSpeeches)
  const ideas = useBrainstormStore(getAllIdeas)
  const phase = useBrainstormStore((s) => s.phase)
  const finalSynthesis = useBrainstormStore(getFinalSynthesis)
  const feedback = useBrainstormStore(getFeedback)
  const savedSessions = useBrainstormStore((s) => s.savedSessions)
  const viewingSavedId = useBrainstormStore((s) => s.viewingSavedId)
  const loadSavedSession = useBrainstormStore((s) => s.loadSavedSession)
  const deleteSavedSession = useBrainstormStore((s) => s.deleteSavedSession)
  const exitSavedView = useBrainstormStore((s) => s.exitSavedView)
  const voteSpeech = useBrainstormStore((s) => s.voteSpeech)
  const commentSpeech = useBrainstormStore((s) => s.commentSpeech)

  const scrollRef = useRef<HTMLDivElement>(null)
  const [commentingIndex, setCommentingIndex] = useState<number | null>(null)
  const [commentText, setCommentText] = useState('')

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [speeches, ideas])

  const getFeedbackForSpeech = (index: number) => feedback.find((f) => f.speechIndex === index)

  const handleComment = (speechIndex: number, agentId: string) => {
    if (commentText.trim()) {
      commentSpeech(speechIndex, agentId, commentText.trim())
      setCommentText('')
      setCommentingIndex(null)
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Viewing saved indicator */}
      {viewingSavedId && (
        <div className="flex items-center justify-between px-3 py-2 bg-primary-500/10 border-b border-primary-500/20">
          <span className="text-xs text-primary-400 font-medium">Viewing saved session</span>
          <button
            onClick={exitSavedView}
            className="text-xs text-primary-400 hover:text-primary-300 underline"
          >
            Exit
          </button>
        </div>
      )}

      {/* Tab bar */}
      <div className="flex border-b border-surface-tertiary">
        <button
          onClick={() => setTab('transcript')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium transition-colors ${
            tab === 'transcript'
              ? 'text-foreground border-b-2 border-primary-500'
              : 'text-muted hover:text-foreground'
          }`}
        >
          <MessageSquare size={14} />
          Transcript ({speeches.length})
        </button>
        <button
          onClick={() => setTab('ideas')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium transition-colors ${
            tab === 'ideas'
              ? 'text-foreground border-b-2 border-primary-500'
              : 'text-muted hover:text-foreground'
          }`}
        >
          <Lightbulb size={14} />
          Ideas ({ideas.length})
        </button>
        <button
          onClick={() => setTab('history')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium transition-colors ${
            tab === 'history'
              ? 'text-foreground border-b-2 border-primary-500'
              : 'text-muted hover:text-foreground'
          }`}
        >
          <History size={14} />
          History ({savedSessions.length})
        </button>
      </div>

      {/* Content */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-3">
        {/* ── Transcript tab ── */}
        {tab === 'transcript' && (
          <>
            {speeches.length === 0 && (
              <p className="text-muted text-sm text-center py-8">Waiting for discussion to begin...</p>
            )}
            {speeches.map((s, i) => {
              const fb = getFeedbackForSpeech(i)
              const voteState = fb?.vote ?? null
              return (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.2 }}
                  className="rounded-lg bg-surface-secondary/50 p-3"
                  style={{
                    borderLeft: voteState === 'up'
                      ? '3px solid #10B981'
                      : voteState === 'down'
                        ? '3px solid #EF4444'
                        : '3px solid transparent',
                  }}
                >
                  <div className="flex items-center gap-2 mb-1.5">
                    <span
                      className="w-2 h-2 rounded-full flex-shrink-0"
                      style={{ backgroundColor: s.agentColor }}
                    />
                    <span className="text-xs font-semibold" style={{ color: s.agentColor }}>
                      {s.agentName}
                    </span>
                    <span className="text-xs text-muted ml-auto">R{s.round}</span>
                  </div>
                  <div className="text-sm text-foreground/90 leading-relaxed prose prose-sm prose-invert max-w-none">
                    <ReactMarkdown>{s.content}</ReactMarkdown>
                  </div>

                  {/* Feedback buttons — visible when done */}
                  {phase === 'done' && (
                    <div className="flex items-center gap-2 mt-2 pt-2 border-t border-surface-tertiary/50">
                      <button
                        onClick={() => voteSpeech(i, s.agentId, 'up')}
                        className={`flex items-center gap-1 px-2 py-1 rounded text-xs transition-colors ${
                          voteState === 'up'
                            ? 'bg-green-500/20 text-green-400'
                            : 'text-muted hover:text-green-400 hover:bg-green-500/10'
                        }`}
                      >
                        <ThumbsUp size={12} />
                      </button>
                      <button
                        onClick={() => voteSpeech(i, s.agentId, 'down')}
                        className={`flex items-center gap-1 px-2 py-1 rounded text-xs transition-colors ${
                          voteState === 'down'
                            ? 'bg-red-500/20 text-red-400'
                            : 'text-muted hover:text-red-400 hover:bg-red-500/10'
                        }`}
                      >
                        <ThumbsDown size={12} />
                      </button>
                      <button
                        onClick={() => setCommentingIndex(commentingIndex === i ? null : i)}
                        className={`flex items-center gap-1 px-2 py-1 rounded text-xs transition-colors ${
                          commentingIndex === i || fb?.comment
                            ? 'bg-blue-500/20 text-blue-400'
                            : 'text-muted hover:text-blue-400 hover:bg-blue-500/10'
                        }`}
                      >
                        <MessageCircle size={12} />
                        {fb?.comment && <span className="max-w-20 truncate">{fb.comment}</span>}
                      </button>
                    </div>
                  )}

                  {/* Comment input */}
                  <AnimatePresence>
                    {commentingIndex === i && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="flex gap-2 mt-2">
                          <input
                            type="text"
                            value={commentText}
                            onChange={(e) => setCommentText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleComment(i, s.agentId)
                            }}
                            placeholder="Add a comment..."
                            className="flex-1 px-2 py-1 rounded bg-surface-tertiary/50 text-xs text-foreground placeholder:text-muted focus:outline-none focus:ring-1 focus:ring-primary-500/50"
                            autoFocus
                          />
                          <button
                            onClick={() => handleComment(i, s.agentId)}
                            className="px-2 py-1 rounded text-xs bg-primary-500/20 text-primary-400 hover:bg-primary-500/30"
                          >
                            Send
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              )
            })}

            {/* Final synthesis */}
            {phase === 'done' && finalSynthesis && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-lg border-2 border-primary-500/30 bg-primary-500/5 p-3 mt-4"
              >
                <p className="text-xs font-semibold text-primary-400 mb-2">Final Synthesis</p>
                <div className="text-sm text-foreground/90 leading-relaxed prose prose-sm prose-invert max-w-none">
                  <ReactMarkdown>{finalSynthesis}</ReactMarkdown>
                </div>
              </motion.div>
            )}
          </>
        )}

        {/* ── Ideas tab ── */}
        {tab === 'ideas' && (
          <>
            {ideas.length === 0 && (
              <p className="text-muted text-sm text-center py-8">Ideas will appear as agents discuss...</p>
            )}
            {ideas.map((idea) => {
              const agentColor = getAgentColor(idea.author)
              return (
                <motion.div
                  key={idea.id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="rounded-lg bg-surface-secondary/50 p-3"
                  style={{ borderLeft: `3px solid ${agentColor}` }}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span
                      className="px-1.5 py-0.5 rounded text-xs font-medium"
                      style={{ backgroundColor: `${agentColor}20`, color: agentColor }}
                    >
                      {idea.author}
                    </span>
                    <span className="text-xs text-muted">R{idea.round}</span>
                  </div>
                  <p className="text-sm text-foreground/90">{idea.content}</p>
                </motion.div>
              )
            })}
          </>
        )}

        {/* ── History tab ── */}
        {tab === 'history' && (
          <>
            {savedSessions.length === 0 && (
              <p className="text-muted text-sm text-center py-8">No saved brainstorms yet.</p>
            )}
            {savedSessions.map((session) => (
              <motion.div
                key={session.id}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                className={`rounded-lg bg-surface-secondary/50 p-3 border transition-colors ${
                  viewingSavedId === session.id
                    ? 'border-primary-500/50'
                    : 'border-transparent hover:border-surface-tertiary'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{session.topic}</p>
                    <div className="flex items-center gap-3 mt-1 text-xs text-muted">
                      <span>{session.rounds.length} round{session.rounds.length > 1 ? 's' : ''}</span>
                      <span>{session.rounds.reduce((sum, r) => sum + r.speeches.length, 0)} speeches</span>
                      <span>{new Date(session.savedAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => loadSavedSession(session.id)}
                      className="p-1.5 rounded text-muted hover:text-foreground hover:bg-surface-tertiary/50 transition-colors"
                      title="View"
                    >
                      <Eye size={14} />
                    </button>
                    <button
                      onClick={() => deleteSavedSession(session.id)}
                      className="p-1.5 rounded text-muted hover:text-red-400 hover:bg-red-500/10 transition-colors"
                      title="Delete"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </>
        )}
      </div>
    </div>
  )
}

const AGENT_COLORS: Record<string, string> = {
  explorer: '#10B981',
  critic: '#EF4444',
  synthesizer: '#8B5CF6',
  moderator: '#6B7280',
}

function getAgentColor(id: string): string {
  return AGENT_COLORS[id] ?? '#6B7280'
}
