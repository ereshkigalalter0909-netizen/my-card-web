import { useEffect, useMemo, useState } from 'react'
import type { ChatSession } from './sillytavern/chat'
import { events, type War } from './worldEvents'
import { playlists, storyMood } from './storyMusic'
import { playPlaylist, type Playback } from './storyPlayer'

const preference = 'zhutian.story-music'

function initiallyEnabled() {
  try {
    return (localStorage.getItem(preference) ?? localStorage.getItem('zhutian.entry-music')) !== 'off'
  } catch { return true }
}

export function useStoryMusic(chat: ChatSession) {
  const [enabled, setEnabled] = useState(initiallyEnabled)
  const [dispatch, setDispatch] = useState<War>()
  const [playback, setPlayback] = useState<Playback>('载入中')
  const mood = useMemo(() => storyMood(chat), [chat])
  const tracks = playlists[dispatch ?? mood]
  useEffect(() => {
    if (enabled && tracks.length) return playPlaylist(tracks, setPlayback)
  }, [enabled, tracks])
  function toggle() {
    setEnabled(!enabled)
    try { localStorage.setItem(preference, enabled ? 'off' : 'on') } catch { /* Session only. */ }
  }
  const label = dispatch ? events[dispatch][0] : mood
  const status = !tracks.length ? '未配曲' : enabled ? playback : '已关闭'
  return { enabled, toggle, label, status, setDispatch }
}
