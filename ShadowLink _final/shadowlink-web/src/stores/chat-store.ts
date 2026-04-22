/**
 * Chat store — manages sessions and messages for the chat panel.
 */

import { create } from 'zustand'
import { immer } from 'zustand/middleware/immer'
import type { ChatSession, ChatMessage } from '@/types'

interface ChatState {
  /** All loaded sessions */
  sessions: ChatSession[]
  /** Currently active session ID */
  activeSessionId: string | null
  /** Messages for the active session */
  messages: ChatMessage[]
  /** Cached messages per session, to support background streaming */
  messagesBySession: Record<string, ChatMessage[]>
  /** Whether a message is being sent / streamed */
  isSending: boolean
  /** Input text draft */
  inputDraft: string
  /** Whether to use local resources / RAG */
  useResources: boolean

  // Actions
  setSessions: (sessions: ChatSession[]) => void
  setActiveSession: (sessionId: string) => void
  setMessages: (sessionId: string, messages: ChatMessage[]) => void
  addMessage: (message: ChatMessage) => void
  updateMessage: (sessionId: string, id: string, patch: Partial<ChatMessage>) => void
  appendToMessage: (sessionId: string, id: string, token: string) => void
  setIsSending: (v: boolean) => void
  setInputDraft: (v: string) => void
  setUseResources: (v: boolean) => void
  deleteSession: (sessionId: string) => void
  renameSession: (sessionId: string, title: string) => void
  clearMessages: () => void
  /** Reset to a new chat state */
  resetChat: () => void
}

export const useChatStore = create<ChatState>()(
  immer((set) => ({
    sessions: [],
    activeSessionId: null,
    messages: [],
    messagesBySession: {},
    isSending: false,
    inputDraft: '',
    useResources: true,

    setSessions: (sessions) =>
      set((s) => { s.sessions = sessions }),

    setActiveSession: (sessionId) =>
      set((s) => {
        s.activeSessionId = sessionId
        s.messages = s.messagesBySession[sessionId] ?? []
      }),

    setMessages: (sessionId, messages) =>
      set((s) => {
        s.messagesBySession[sessionId] = messages
        if (s.activeSessionId === sessionId) {
          s.messages = messages
        }
      }),

    addMessage: (message) =>
      set((s) => {
        if (!s.messagesBySession[message.sessionId]) {
          s.messagesBySession[message.sessionId] = []
        }
        s.messagesBySession[message.sessionId].push(message)
        if (s.activeSessionId === message.sessionId) {
          s.messages.push(message)
        }
      }),

    updateMessage: (sessionId, id, patch) =>
      set((s) => {
        const sessionMessages = s.messagesBySession[sessionId]
        const msg = sessionMessages?.find((m) => m.id === id)
        if (msg) Object.assign(msg, patch)
        if (s.activeSessionId === sessionId) {
          const activeMsg = s.messages.find((m) => m.id === id)
          if (activeMsg) Object.assign(activeMsg, patch)
        }
      }),

    appendToMessage: (sessionId, id, token) =>
      set((s) => {
        const sessionMessages = s.messagesBySession[sessionId]
        const msg = sessionMessages?.find((m) => m.id === id)
        if (msg) msg.content += token
        if (s.activeSessionId === sessionId) {
          const activeMsg = s.messages.find((m) => m.id === id)
          if (activeMsg) activeMsg.content += token
        }
      }),

    setIsSending: (v) =>
      set((s) => { s.isSending = v }),

    setInputDraft: (v) =>
      set((s) => { s.inputDraft = v }),
      
    setUseResources: (v) =>
      set((s) => { s.useResources = v }),

    deleteSession: (sessionId) =>
      set((s) => {
        s.sessions = s.sessions.filter((sess) => sess.sessionId !== sessionId)
        delete s.messagesBySession[sessionId]
        if (s.activeSessionId === sessionId) {
          s.activeSessionId = s.sessions[0]?.sessionId ?? null
          s.messages = s.activeSessionId ? (s.messagesBySession[s.activeSessionId] ?? []) : []
        }
      }),

    renameSession: (sessionId, title) =>
      set((s) => {
        const sess = s.sessions.find((ss) => ss.sessionId === sessionId)
        if (sess) sess.title = title
      }),

    clearMessages: () =>
      set((s) => {
        s.messages = []
        if (s.activeSessionId) {
          s.messagesBySession[s.activeSessionId] = []
        }
      }),

    resetChat: () =>
      set((s) => {
        s.activeSessionId = null
        s.messages = []
        s.messagesBySession = {}
        s.isSending = false
      }),
  })),
)
