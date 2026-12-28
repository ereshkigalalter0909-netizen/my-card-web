import type { ChatSession } from './chat'
import { characterName, characterPanels, uniqueCharacterNames } from './character-panels'

export function activeCompanions(chat: ChatSession) {
  const roster = uniqueCharacterNames(chat.variables.companions)
  if (!roster.length) return []
  const panels = characterPanels(chat, undefined, new Set(roster))
  return roster.filter(name => !panels.get(name)?.dead)
}

export function toggleCompanion(chat: ChatSession, label: string): ChatSession {
  const name = characterName(label)
  const roster = uniqueCharacterNames(chat.variables.companions)
  const leaving = roster.includes(name)
  if (!name || (!leaving && (!chat.variables.state.在场人物.some(p => characterName(p.姓名) === name) ||
      characterPanels(chat, undefined, new Set([name])).get(name)?.dead))) return chat

  const companions = leaving ? roster.filter(n => n !== name) : [...roster, name]
  // Only the current floor changes. A branch from before this decision keeps its own roster.
  const messages = chat.messages.map((message, i) => i === chat.messages.length - 1
    ? { ...message, variablesAfter: { ...message.variablesAfter, companions: [...companions] } }
    : message)
  return { ...chat, variables: { ...chat.variables, companions }, messages, updatedAt: Date.now() }
}
