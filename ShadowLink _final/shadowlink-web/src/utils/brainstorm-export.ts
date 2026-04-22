import type { BrainstormRound } from '@/types/brainstorm'

const AGENT_NAMES: Record<string, string> = {
  explorer: 'Explorer (创意探索者)',
  critic: 'Critic (批判分析师)',
  synthesizer: 'Synthesizer (综合者)',
  moderator: 'Moderator (主持人)',
}

export function generateBrainstormMarkdown(topic: string, rounds: BrainstormRound[]): string {
  const lines: string[] = []
  const date = new Date().toLocaleString()

  lines.push(`# Brainstorm: ${topic}`)
  lines.push(``)
  lines.push(`*Generated: ${date}*`)
  lines.push(``)
  lines.push(`---`)
  lines.push(``)

  for (const round of rounds) {
    const roundLabel = round.userInput
      ? `Round ${round.roundIndex + 1} — User: "${round.userInput}"`
      : `Round ${round.roundIndex + 1}`
    lines.push(`## ${roundLabel}`)
    lines.push(``)

    for (const speech of round.speeches) {
      const name = AGENT_NAMES[speech.agentId] ?? speech.agentName
      lines.push(`### ${name}`)
      lines.push(``)
      lines.push(speech.content)
      lines.push(``)
    }

    if (round.finalSynthesis) {
      lines.push(`### Final Synthesis`)
      lines.push(``)
      lines.push(round.finalSynthesis)
      lines.push(``)
    }

    if (round.ideas.length > 0) {
      lines.push(`### Ideas Generated`)
      lines.push(``)
      for (const idea of round.ideas) {
        const author = AGENT_NAMES[idea.author] ?? idea.author
        lines.push(`- ${idea.content} — *${author}*`)
      }
      lines.push(``)
    }

    if (round.feedback.length > 0) {
      const voted = round.feedback.filter((f) => f.vote || f.comment)
      if (voted.length > 0) {
        lines.push(`### User Feedback`)
        lines.push(``)
        for (const fb of voted) {
          const agent = AGENT_NAMES[fb.agentId] ?? fb.agentId
          const parts: string[] = []
          if (fb.vote) parts.push(fb.vote === 'up' ? '👍' : '👎')
          if (fb.comment) parts.push(`"${fb.comment}"`)
          lines.push(`- ${agent}: ${parts.join(' ')}`)
        }
        lines.push(``)
      }
    }

    lines.push(`---`)
    lines.push(``)
  }

  return lines.join('\n')
}

export function downloadMarkdown(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export function sanitizeFilename(topic: string): string {
  return topic
    .replace(/[^a-zA-Z0-9\u4e00-\u9fff\s-]/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 30)
}
