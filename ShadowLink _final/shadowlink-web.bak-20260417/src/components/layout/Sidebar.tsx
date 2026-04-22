/**
 * Sidebar — session list + mode switcher.
 */

import { useLocation, useNavigate } from 'react-router-dom'
import { Zap, Trash2, Pencil, Check, X } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useAmbientStore, useChatStore } from '@/stores'
import { sessionApi } from '@/services'
import { ModeSwitcher } from '../ambient/ModeSwitcher'

interface SidebarProps {
  collapsed: boolean
}

function formatRelativeTime(dateStr: string): string {
  const now = Date.now()
  const then = new Date(dateStr).getTime()
  const diffMs = now - then
  const mins = Math.floor(diffMs / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Date(dateStr).toLocaleDateString()
}

export function Sidebar({ collapsed }: SidebarProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const sessions = useChatStore((s) => s.sessions)
  const activeSessionId = useChatStore((s) => s.activeSessionId)
  const setActiveSession = useChatStore((s) => s.setActiveSession)
  const setSessions = useChatStore((s) => s.setSessions)
  const deleteSessionFromStore = useChatStore((s) => s.deleteSession)
  const renameSessionInStore = useChatStore((s) => s.renameSession)
  const resetChat = useChatStore((s) => s.resetChat)
  const activeModeId = useAmbientStore((s) => s.activeModeId)
  const [isCreating, setIsCreating] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')

  const handleNewChat = useCallback(async () => {
    if (isCreating) return
    setIsCreating(true)
    try {
      const newSession = await sessionApi.create(activeModeId, 'New Chat')
      setSessions([newSession, ...sessions])
      setActiveSession(newSession.sessionId)
      navigate('/')
    } catch (error) {
      console.error('Failed to create new session:', error)
      resetChat()
    } finally {
      setIsCreating(false)
    }
  }, [activeModeId, isCreating, navigate, resetChat, sessions, setActiveSession, setSessions])

  const handleDelete = useCallback(async (sessionId: string) => {
    try {
      await sessionApi.delete(sessionId)
      deleteSessionFromStore(sessionId)
    } catch (error) {
      console.error('Failed to delete session:', error)
    }
  }, [deleteSessionFromStore])

  const handleStartRename = useCallback((sessionId: string, currentTitle: string) => {
    setEditingId(sessionId)
    setEditTitle(currentTitle || 'New Chat')
  }, [])

  const handleConfirmRename = useCallback(async () => {
    if (!editingId || !editTitle.trim()) return
    try {
      await sessionApi.rename(editingId, editTitle.trim())
      renameSessionInStore(editingId, editTitle.trim())
    } catch (error) {
      console.error('Failed to rename session:', error)
    }
    setEditingId(null)
  }, [editingId, editTitle, renameSessionInStore])

  return (
    <aside
      className="flex flex-col border-r border-surface-tertiary bg-surface transition-all duration-300"
      style={{ width: collapsed ? 0 : 'var(--sidebar-width)' }}
    >
      {!collapsed && (
        <>
          {/* Logo / Brand */}
          <div className="flex items-center gap-2 px-4 py-4 border-b border-surface-tertiary">
            <div className="w-8 h-8 rounded-lg ambient-gradient flex items-center justify-center text-white font-bold text-sm">
              SL
            </div>
            <span className="font-semibold text-foreground truncate">ShadowLink</span>
          </div>

          {/* Brainstorm Entry */}
          <div className="px-3 pt-2">
            <button
              onClick={() => navigate('/brainstorm')}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                location.pathname === '/brainstorm'
                  ? 'ambient-gradient text-white'
                  : 'text-muted hover:bg-surface-secondary hover:text-foreground'
              }`}
            >
              <Zap size={16} />
              Brainstorm
            </button>
          </div>

          {/* Mode Switcher */}
          <div className="px-3 py-2">
            <ModeSwitcher />
          </div>

          {/* Session List */}
          <div className="flex-1 overflow-y-auto px-2 py-1">
            {sessions.length === 0 ? (
              <p className="text-muted text-sm text-center py-8">No conversations yet</p>
            ) : (
              <ul className="space-y-0.5">
                {sessions.map((session) => {
                  const isActive = session.sessionId === activeSessionId
                  const isEditing = editingId === session.sessionId

                  return (
                    <li key={session.sessionId} className="group relative">
                      {isEditing ? (
                        <div className="flex items-center gap-1 px-2 py-1.5">
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleConfirmRename()
                              if (e.key === 'Escape') setEditingId(null)
                            }}
                            className="flex-1 px-2 py-1 rounded bg-surface-tertiary/50 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary-500/50"
                            autoFocus
                          />
                          <button
                            onClick={handleConfirmRename}
                            className="p-1 rounded text-green-400 hover:bg-green-500/10"
                          >
                            <Check size={12} />
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="p-1 rounded text-muted hover:bg-surface-tertiary"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => {
                            setActiveSession(session.sessionId)
                            if (location.pathname !== '/') navigate('/')
                          }}
                          className={`w-full text-left px-3 py-2 rounded-lg transition-colors ${
                            isActive
                              ? 'bg-surface-secondary text-foreground border-l-2 border-primary-500'
                              : 'text-muted hover:bg-surface-secondary hover:text-foreground border-l-2 border-transparent'
                          }`}
                        >
                          <p className="text-sm truncate pr-12">
                            {session.title || 'New Chat'}
                          </p>
                          {session.updatedAt && (
                            <p className="text-[10px] text-muted/60 mt-0.5">
                              {formatRelativeTime(session.updatedAt)}
                            </p>
                          )}
                        </button>
                      )}

                      {/* Hover actions */}
                      {!isEditing && (
                        <div className="absolute right-1.5 top-1/2 -translate-y-1/2 hidden group-hover:flex items-center gap-0.5">
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              handleStartRename(session.sessionId, session.title)
                            }}
                            className="p-1 rounded text-muted hover:text-foreground hover:bg-surface-tertiary transition-colors"
                            title="Rename"
                          >
                            <Pencil size={12} />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              handleDelete(session.sessionId)
                            }}
                            className="p-1 rounded text-muted hover:text-red-400 hover:bg-red-500/10 transition-colors"
                            title="Delete"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          {/* New Chat Button */}
          <div className="px-3 py-3 border-t border-surface-tertiary">
            <button
              onClick={handleNewChat}
              disabled={isCreating}
              className="w-full px-3 py-2 rounded-lg ambient-gradient text-white text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {isCreating ? 'Creating...' : '+ New Chat'}
            </button>
          </div>
        </>
      )}
    </aside>
  )
}
