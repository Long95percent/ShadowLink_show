import { Compass, ShieldAlert, Merge, UserCheck, type LucideIcon } from 'lucide-react'

export const ICON_MAP: Record<string, LucideIcon> = {
  'compass': Compass,
  'shield-alert': ShieldAlert,
  'merge': Merge,
  'user-check': UserCheck,
}

export function getAgentIcon(icon: string): LucideIcon {
  return ICON_MAP[icon] ?? UserCheck
}
