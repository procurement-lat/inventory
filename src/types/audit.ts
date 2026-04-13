export interface AuditEntry {
  timestamp: string
  userEmail: string
  action: string
  targetId: string
  fieldChanged: string
  oldValue: string
  newValue: string
  notes: string
}
