import { X, Brain } from 'lucide-react'
import { useBrainstormStore, DEFAULT_AGENTS } from '@/stores/brainstorm-store'

interface ProfileModalProps {
  onClose: () => void
}

function generateSummary(prefs: Record<string, number>, feedbackCount: number): string {
  const entries = Object.entries(prefs).filter(([, v]) => v !== 0)
  if (entries.length === 0 || feedbackCount === 0) return ''

  entries.sort((a, b) => b[1] - a[1])
  const topAgent = DEFAULT_AGENTS.find((a) => a.id === entries[0][0])
  const bottomAgent = entries.length > 1
    ? DEFAULT_AGENTS.find((a) => a.id === entries[entries.length - 1][0])
    : null

  let text = `Based on ${feedbackCount} interactions: `
  if (topAgent) {
    text += `You resonate most with ${topAgent.nameZh} (${topAgent.name})'s perspective. `
  }
  if (bottomAgent && entries[entries.length - 1][1] < 0) {
    text += `You tend to challenge ${bottomAgent.nameZh} (${bottomAgent.name})'s views.`
  }
  return text
}

export function ProfileModal({ onClose }: ProfileModalProps) {
  const userProfile = useBrainstormStore((s) => s.userProfile)
  const usePersonalityGuide = useBrainstormStore((s) => s.usePersonalityGuide)
  const togglePersonalityGuide = useBrainstormStore((s) => s.togglePersonalityGuide)

  const totalFeedback = userProfile.feedbackHistory.length
  const prefs = userProfile.agentPreferences
  const maxScore = Math.max(1, ...Object.values(prefs).map(Math.abs))
  const summary = generateSummary(prefs, totalFeedback)
  const hasData = totalFeedback > 0 || Object.values(prefs).some((v) => v !== 0)

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md bg-surface rounded-2xl border border-surface-tertiary shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-surface-tertiary">
          <div className="flex items-center gap-2">
            <Brain size={18} className="text-primary-400" />
            <h2 className="text-base font-semibold text-foreground">User Profile</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted hover:text-foreground hover:bg-surface-secondary transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Content */}
        <div className="px-5 py-4 space-y-5">
          {!hasData ? (
            <div className="text-center py-6">
              <Brain size={32} className="mx-auto mb-3 text-muted" />
              <p className="text-sm text-muted">
                No feedback data yet. Start brainstorming and rate agent contributions to build your profile.
              </p>
            </div>
          ) : (
            <>
              {/* Summary */}
              {summary && (
                <div className="rounded-lg bg-primary-500/5 border border-primary-500/20 px-4 py-3">
                  <p className="text-sm text-foreground/90 leading-relaxed">{summary}</p>
                </div>
              )}

              {/* Agent preference bars */}
              <div className="space-y-3">
                <h3 className="text-xs font-semibold text-muted uppercase tracking-wider">
                  Agent Preferences
                </h3>
                {DEFAULT_AGENTS.map((agent) => {
                  const score = prefs[agent.id] ?? 0
                  const barWidth = Math.abs(score) / maxScore * 100
                  const isPositive = score >= 0
                  return (
                    <div key={agent.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: agent.color }}
                          />
                          <span className="text-foreground/80">
                            {agent.nameZh} ({agent.name})
                          </span>
                        </div>
                        <span
                          className="font-mono text-xs"
                          style={{ color: score > 0 ? '#10B981' : score < 0 ? '#EF4444' : '#6B7280' }}
                        >
                          {score > 0 ? '+' : ''}{score}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-surface-tertiary/50 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${barWidth}%`,
                            backgroundColor: isPositive ? agent.color : '#EF4444',
                            opacity: score === 0 ? 0 : 0.7,
                          }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Stats */}
              <div className="flex items-center gap-4 text-xs text-muted">
                <span>{totalFeedback} total interactions</span>
                {userProfile.topicInterests.length > 0 && (
                  <span>{userProfile.topicInterests.length} topics explored</span>
                )}
              </div>
            </>
          )}

          {/* Personality guide toggle */}
          <div className="border-t border-surface-tertiary pt-4">
            <label className="flex items-center justify-between cursor-pointer">
              <div className="space-y-0.5">
                <p className="text-sm font-medium text-foreground">
                  Personality-guided brainstorming
                </p>
                <p className="text-xs text-muted">
                  When enabled, agents receive your preference profile from the very first round.
                </p>
              </div>
              <button
                onClick={togglePersonalityGuide}
                className={`relative w-10 h-5 rounded-full transition-colors ${
                  usePersonalityGuide ? 'bg-primary-500' : 'bg-surface-tertiary'
                }`}
              >
                <span
                  className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                    usePersonalityGuide ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </label>
          </div>
        </div>
      </div>
    </div>
  )
}
