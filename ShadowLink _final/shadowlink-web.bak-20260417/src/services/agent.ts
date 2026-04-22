import { api } from './api'
import type { RunningProcess } from '@/types'

export const agentApi = {
  listRunningProcesses(modeId?: string): Promise<RunningProcess[]> {
    const path = modeId
      ? `/ai/agent/processes/running?mode_id=${encodeURIComponent(modeId)}`
      : '/ai/agent/processes/running'
    return api.get<RunningProcess[]>(path)
  },
}
