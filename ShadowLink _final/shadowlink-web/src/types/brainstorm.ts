export type BrainstormPhase = 'init' | 'diverge' | 'converge' | 'conclude' | 'done'

export interface BrainstormAgent {
  id: string
  name: string
  nameZh: string
  color: string
  icon: string
  status: 'idle' | 'speaking' | 'thinking'
}

export interface AgentSpeech {
  agentId: string
  agentName: string
  agentColor: string
  content: string
  round: number
  phase: string
  timestamp: number
}

export interface BrainstormIdea {
  id: string
  content: string
  author: string
  round: number
}

export interface UserFeedback {
  speechIndex: number
  agentId: string
  vote: 'up' | 'down' | null
  comment: string | null
  timestamp: number
}

export interface BrainstormRound {
  roundIndex: number
  topic: string
  userInput?: string
  speeches: AgentSpeech[]
  ideas: BrainstormIdea[]
  finalSynthesis: string | null
  feedback: UserFeedback[]
}

export interface SavedBrainstorm {
  id: string
  topic: string
  rounds: BrainstormRound[]
  savedAt: number
}

export interface UserPreferenceProfile {
  agentPreferences: Record<string, number>
  topicInterests: string[]
  feedbackHistory: UserFeedback[]
}
