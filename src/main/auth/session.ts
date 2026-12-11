export interface CurrentSession {
  userId: string
  username: string
  role: 'ADMIN' | 'STAFF'
}

let currentSession: CurrentSession | null = null

export function setCurrentSession(session: CurrentSession | null): void {
  currentSession = session
}

export function getCurrentSession(): CurrentSession | null {
  return currentSession
}
