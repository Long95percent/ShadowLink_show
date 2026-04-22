/**
 * MessageBubble — renders a single chat message with markdown support.
 */

import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import type { ChatMessage } from '@/types'

interface MessageBubbleProps {
  message: ChatMessage
}

function extractReadableText(value: unknown): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim()
    return trimmed.length > 0 ? trimmed : null
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const text = extractReadableText(item)
      if (text) return text
    }
    return null
  }

  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>
    const priorityKeys = ['content', 'message', 'response', 'text', 'answer', 'output', 'result']
    for (const key of priorityKeys) {
      const text = extractReadableText(record[key])
      if (text) return text
    }

    for (const nested of Object.values(record)) {
      const text = extractReadableText(nested)
      if (text) return text
    }
  }

  return null
}

function normalizeAssistantMessage(content: string): string {
  const trimmed = content.trim()
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
    return content
  }

  try {
    const parsed = JSON.parse(trimmed)
    return extractReadableText(parsed) ?? content
  } catch {
    return content
  }
}

export function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === 'user'
  const assistantContent = isUser ? message.content : normalizeAssistantMessage(message.content)

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} animate-fade-in`}>
      <div
        className={`max-w-[80%] px-4 py-3 text-sm leading-relaxed break-words [overflow-wrap:anywhere]
          ${isUser
            ? 'ambient-gradient text-white rounded-2xl rounded-br-md shadow-sm'
            : 'glass-card text-foreground rounded-bl-md'
          }
          ${message.isStreaming && !isUser ? 'iridescent-border' : ''}
        `}
      >
        {isUser ? (
          <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{assistantContent}</p>
        ) : (
          <div className="prose prose-invert prose-sm max-w-none break-words [overflow-wrap:anywhere] prose-p:my-1 prose-pre:whitespace-pre-wrap prose-pre:break-words prose-code:break-words">
            <ReactMarkdown
              remarkPlugins={[remarkGfm, remarkMath]}
              rehypePlugins={[rehypeKatex]}
            >
              {assistantContent}
            </ReactMarkdown>
            {message.isStreaming && (
              <span className="inline-block w-2 h-4 ml-0.5 bg-current animate-pulse-subtle" />
            )}
          </div>
        )}
      </div>
    </div>
  )
}
