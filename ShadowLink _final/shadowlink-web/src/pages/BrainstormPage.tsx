import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Zap, StopCircle, ArrowLeft, Save, Send,
  ChevronDown, ChevronRight, Eye, Trash2, User, FileDown,
} from 'lucide-react'
import { useBrainstorm } from '@/hooks/useBrainstorm'
import { useBrainstormStore } from '@/stores/brainstorm-store'
import { BrainstormStage } from '@/components/brainstorm/BrainstormStage'
import { BrainstormPanel } from '@/components/brainstorm/BrainstormPanel'
import { ProfileModal } from '@/components/brainstorm/ProfileModal'
import { generateBrainstormMarkdown, downloadMarkdown, sanitizeFilename } from '@/utils/brainstorm-export'

export function BrainstormPage() {
  const navigate = useNavigate()
  const [topicInput, setTopicInput] = useState('')
  const [continueInput, setContinueInput] = useState('')
  const [expandedRound, setExpandedRound] = useState<number | null>(null)
  const [showSaved, setShowSaved] = useState(false)
  const [showProfile, setShowProfile] = useState(false)
  const [showExportConfirm, setShowExportConfirm] = useState(false)
  const { start, continueWithInput, cancel } = useBrainstorm()

  const isActive = useBrainstormStore((s) => s.isActive)
  const phase = useBrainstormStore((s) => s.phase)
  const topic = useBrainstormStore((s) => s.topic)
  const rounds = useBrainstormStore((s) => s.rounds)
  const activeRoundIndex = useBrainstormStore((s) => s.activeRoundIndex)
  const viewingSavedId = useBrainstormStore((s) => s.viewingSavedId)
  const savedSessions = useBrainstormStore((s) => s.savedSessions)
  const reset = useBrainstormStore((s) => s.reset)
  const saveCurrentSession = useBrainstormStore((s) => s.saveCurrentSession)
  const loadSavedSession = useBrainstormStore((s) => s.loadSavedSession)
  const deleteSavedSession = useBrainstormStore((s) => s.deleteSavedSession)

  const roundHistoryRef = useRef<HTMLDivElement>(null)

  const handleStart = () => {
    const trimmed = topicInput.trim()
    if (!trimmed) return
    start(trimmed)
  }

  const handleStop = () => {
    cancel()
  }

  const handleNewSession = () => {
    if (rounds.length > 0 && !viewingSavedId) {
      setShowExportConfirm(true)
    } else {
      doReset()
    }
  }

  const doReset = () => {
    reset()
    setTopicInput('')
    setContinueInput('')
    setExpandedRound(null)
    setShowExportConfirm(false)
  }

  const handleExportAndReset = () => {
    const state = useBrainstormStore.getState()
    const md = generateBrainstormMarkdown(state.topic, state.rounds)
    const safeName = sanitizeFilename(state.topic) || 'brainstorm'
    const date = new Date().toISOString().slice(0, 10)
    downloadMarkdown(md, `brainstorm_${safeName}_${date}.md`)
    doReset()
  }

  const handleContinue = () => {
    const trimmed = continueInput.trim()
    if (!trimmed) return
    continueWithInput(trimmed)
    setContinueInput('')
  }

  const handleSave = () => {
    saveCurrentSession()
  }

  // ── Idle screen ──
  if (!isActive && phase !== 'done' && rounds.length === 0) {
    return (
      <div className="flex-1 flex flex-col h-full">
        {/* Top bar */}
        <div className="flex items-center justify-between px-4 py-2 border-b border-surface-tertiary">
          <button
            onClick={() => navigate('/chat')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-muted hover:text-foreground hover:bg-surface-secondary transition-colors"
          >
            <ArrowLeft size={14} />
            Back to Chat
          </button>
          <button
            onClick={() => setShowProfile(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-muted hover:text-foreground hover:bg-surface-secondary transition-colors"
          >
            <User size={14} />
            Profile
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="flex flex-col items-center p-8">
            <div className="w-full max-w-xl space-y-8 text-center">
              <div>
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-surface-secondary mb-4">
                  <Zap className="w-8 h-8 text-primary-400" />
                </div>
                <h1 className="text-2xl font-bold text-foreground">Multi-Agent Brainstorm</h1>
                <p className="text-muted mt-2">
                  Multiple AI agents with distinct perspectives will debate your topic in real-time.
                </p>
              </div>

              <div className="space-y-4">
                <textarea
                  value={topicInput}
                  onChange={(e) => setTopicInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      handleStart()
                    }
                  }}
                  placeholder="Enter a topic for brainstorming... e.g. How can AI improve urban transportation?"
                  className="w-full h-28 px-4 py-3 rounded-xl bg-surface-secondary border border-surface-tertiary text-foreground placeholder:text-muted resize-none focus:outline-none focus:ring-2 focus:ring-primary-500/50"
                />
                <button
                  onClick={handleStart}
                  disabled={!topicInput.trim()}
                  className="px-8 py-3 rounded-xl ambient-gradient text-white font-medium hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Start Brainstorm
                </button>
              </div>
            </div>

            {/* Saved brainstorms */}
            {savedSessions.length > 0 && (
              <div className="w-full max-w-xl mt-8">
                <button
                  onClick={() => setShowSaved(!showSaved)}
                  className="flex items-center gap-2 text-sm text-muted hover:text-foreground transition-colors mb-3"
                >
                  {showSaved ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  <span className="font-medium">Saved Brainstorms ({savedSessions.length})</span>
                </button>

                <AnimatePresence>
                  {showSaved && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                        {savedSessions.map((session) => (
                          <div
                            key={session.id}
                            className="flex items-center justify-between rounded-lg bg-surface-secondary/50 border border-surface-tertiary p-3 hover:border-primary-500/30 transition-colors"
                          >
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-foreground truncate">
                                {session.topic}
                              </p>
                              <div className="flex items-center gap-3 mt-1 text-xs text-muted">
                                <span>
                                  {session.rounds.length} round{session.rounds.length > 1 ? 's' : ''}
                                </span>
                                <span>
                                  {session.rounds.reduce((s, r) => s + r.speeches.length, 0)} speeches
                                </span>
                                <span>{new Date(session.savedAt).toLocaleDateString()}</span>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 ml-2">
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
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>

        {/* Profile modal */}
        {showProfile && <ProfileModal onClose={() => setShowProfile(false)} />}
      </div>
    )
  }

  // ── Active / done session ──
  const previousRounds = rounds.slice(0, activeRoundIndex)

  return (
    <div className="flex-1 flex h-full overflow-hidden">
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header bar */}
        <div className="flex items-center justify-between px-4 py-2 border-b border-surface-tertiary">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/chat')}
              className="flex items-center gap-1 p-1.5 rounded-lg text-muted hover:text-foreground hover:bg-surface-secondary transition-colors"
              title="Back to Chat"
            >
              <ArrowLeft size={16} />
            </button>
            <Zap className="w-4 h-4 text-primary-400" />
            <span className="text-sm font-medium text-foreground truncate max-w-md">{topic}</span>
          </div>
          <div className="flex items-center gap-2">
            {phase === 'done' && !viewingSavedId && (
              <button
                onClick={handleSave}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-green-500/10 text-green-400 hover:bg-green-500/20 transition-colors"
              >
                <Save size={14} />
                Save
              </button>
            )}
            {phase !== 'done' && isActive && (
              <button
                onClick={handleStop}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors"
              >
                <StopCircle size={14} />
                Stop
              </button>
            )}
            {phase === 'done' && (
              <button
                onClick={handleNewSession}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs ambient-gradient text-white hover:opacity-90 transition-opacity"
              >
                New Session
              </button>
            )}
          </div>
        </div>

        {/* Main content area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Previous rounds — collapsed cards */}
          {previousRounds.length > 0 && (
            <div ref={roundHistoryRef} className="shrink-0 max-h-48 overflow-y-auto border-b border-surface-tertiary">
              <div className="px-4 py-2 space-y-2">
                {previousRounds.map((round) => (
                  <motion.div
                    key={round.roundIndex}
                    initial={{ opacity: 0, y: -5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-lg bg-surface-secondary/30 border border-surface-tertiary overflow-hidden"
                  >
                    <button
                      onClick={() =>
                        setExpandedRound(expandedRound === round.roundIndex ? null : round.roundIndex)
                      }
                      className="w-full flex items-center justify-between px-3 py-2 text-xs hover:bg-surface-secondary/50 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        {expandedRound === round.roundIndex ? (
                          <ChevronDown size={12} className="text-muted" />
                        ) : (
                          <ChevronRight size={12} className="text-muted" />
                        )}
                        <span className="font-medium text-foreground">
                          Round {round.roundIndex + 1}
                        </span>
                        {round.userInput && (
                          <span className="text-muted truncate max-w-60">— {round.userInput}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-muted">
                        <span>{round.speeches.length} speeches</span>
                        <span>{round.ideas.length} ideas</span>
                      </div>
                    </button>

                    <AnimatePresence>
                      {expandedRound === round.roundIndex && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="px-3 pb-3 space-y-2 max-h-40 overflow-y-auto">
                            {round.speeches.map((s, si) => (
                              <div key={si} className="flex gap-2 text-xs">
                                <span className="font-semibold shrink-0" style={{ color: s.agentColor }}>
                                  {s.agentName}:
                                </span>
                                <span className="text-foreground/70 line-clamp-2">{s.content}</span>
                              </div>
                            ))}
                            {round.finalSynthesis && (
                              <div className="pt-1 border-t border-surface-tertiary/50">
                                <span className="text-xs font-semibold text-primary-400">Synthesis: </span>
                                <span className="text-xs text-foreground/70 line-clamp-2">
                                  {round.finalSynthesis}
                                </span>
                              </div>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                ))}
              </div>
            </div>
          )}

          {/* Current round — agent cards */}
          <div className="flex-1 overflow-hidden">
            <BrainstormStage />
          </div>

          {/* Continue input — shown when current round is done */}
          {phase === 'done' && !viewingSavedId && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="shrink-0 border-t border-surface-tertiary px-4 py-3"
            >
              <div className="flex gap-2">
                <input
                  type="text"
                  value={continueInput}
                  onChange={(e) => setContinueInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleContinue()
                  }}
                  placeholder="Share your thoughts to start another round..."
                  className="flex-1 px-3 py-2 rounded-lg bg-surface-secondary border border-surface-tertiary text-sm text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary-500/50"
                />
                <button
                  onClick={handleContinue}
                  disabled={!continueInput.trim()}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg ambient-gradient text-white text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Send size={14} />
                  Continue
                </button>
              </div>
              <p className="text-xs text-muted mt-1.5">
                Add your thoughts and agents will discuss with awareness of the previous round.
              </p>
            </motion.div>
          )}
        </div>
      </div>

      {/* Right panel */}
      <div className="w-80 lg:w-96 border-l border-surface-tertiary overflow-hidden">
        <BrainstormPanel />
      </div>

      {/* Export confirmation modal */}
      {showExportConfirm && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={doReset} />
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="relative w-full max-w-sm bg-surface rounded-2xl border border-surface-tertiary shadow-2xl p-6 text-center"
          >
            <FileDown size={32} className="mx-auto mb-3 text-primary-400" />
            <h3 className="text-base font-semibold text-foreground mb-2">
              Save as Markdown?
            </h3>
            <p className="text-sm text-muted mb-5">
              Download the brainstorm transcript as a .md file before starting a new session.
            </p>
            <div className="flex gap-3">
              <button
                onClick={doReset}
                className="flex-1 px-4 py-2 rounded-lg text-sm text-muted bg-surface-secondary hover:bg-surface-tertiary transition-colors"
              >
                Skip
              </button>
              <button
                onClick={handleExportAndReset}
                className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-sm ambient-gradient text-white hover:opacity-90 transition-opacity"
              >
                <FileDown size={14} />
                Download MD
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  )
}
