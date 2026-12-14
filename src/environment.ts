import { isRecord } from './session'
import type { ChatSession, Variables } from './sillytavern/chat'

export const sceneFiles = {
  屋内:'reading-room-preview.jpg', 荒地:'ash-crossing.webp', 山林:'mist-valley.webp',
  闹市:'market.webp', 雪地:'northern-mine.webp', 洞窟:'dragon-cavern.webp',
  墓穴:'burial-stairs.webp', 沙漠:'desert.webp', 宗门:'clan-hall.webp',
  酒馆:'inn.webp', 山村:'village.webp', 海上:'wreck-bay.webp',
}
export type Environment = keyof typeof sceneFiles
export function validScene(value: unknown): value is Environment {
  return typeof value === 'string' && Object.hasOwn(sceneFiles,value)
}
type Data = Record<string,unknown>
const paths = ['state','stat_data','世界定位']
function strip(data: Data): Data {
  const next = {...data}
  for (const key of Object.keys(next)) {
    if (key === '当前环境' || /^(?:(?:state|stat_data|世界定位)\.)+当前环境$/.test(key)) delete next[key]
  }
  for (const key of paths) {
    const value = data[key]
    if (!isRecord(value)) continue
    const clean = strip(value)
    if (Object.keys(clean).length || !Object.keys(value).length) next[key] = clean
    else delete next[key]
  }
  return next
}

// Only the environment event may supply this field. Keep other model changes intact.
export function scenePatch(data: Data, trusted?: unknown): Data {
  const next = strip(data)
  if (validScene(trusted)) next.当前环境 = trusted
  return next
}

function restored(data: Data, fallback?: Environment): Environment | undefined {
  if (validScene(data.当前环境)) return data.当前环境
  for (const key of paths) {
    const obj = data[key]
    if (isRecord(obj) && validScene(obj.当前环境)) return obj.当前环境
  }
  return fallback
}

// Migrate old saves lazily, never borrowing a scene from a future floor.
export function restoreScenes(chat: ChatSession): ChatSession {
  if (!chat.variables.cardData) return chat
  let previous: Environment | undefined
  function clean(v: Variables) {
    if (!v.cardData) return v
    previous = restored(v.cardData,previous)
    return {...v,cardData:scenePatch(v.cardData,previous)}
  }
  const messages = chat.messages.map(m=>({...m,variablesAfter:clean(m.variablesAfter)}))
  return {...chat,messages,variables:clean(chat.variables)}
}
