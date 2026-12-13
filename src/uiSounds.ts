const preference = 'zhutian.ui-sounds'
let enabled = true
try { enabled = localStorage.getItem(preference) !== 'off' } catch { /* Session only. */ }

const cues = ['hover', 'tap', 'tapSoft', 'page', 'pageSoft', 'open', 'back', 'action', 'confirm', 'enter'] as const
type Cue = typeof cues[number]
const files = new Map<Cue, Promise<ArrayBuffer | undefined>>()
const samples = new Map<Cue, Promise<AudioBuffer | undefined>>()
let context: AudioContext | undefined
let current: { source: AudioBufferSourceNode; level: GainNode } | undefined
let lastPlayed = -Infinity
let lastHover = -Infinity
let lastCue: Cue | undefined
let sequence = 0

function load(cue: Cue) {
  const cached = files.get(cue)
  if (cached) return cached
  const file = fetch(import.meta.env.BASE_URL + 'audio/ui/' + cue + '.wav')
    .then(response => response.ok ? response.arrayBuffer() : undefined)
    .catch(() => undefined)
  files.set(cue, file)
  return file
}

async function sample(audio: AudioContext, cue: Cue) {
  const bytes = await load(cue)
  if (!bytes) {
    files.delete(cue)
    return
  }
  // decodeAudioData takes ownership of its input. Keep the original for re-enabling audio.
  return audio.decodeAudioData(bytes.slice(0))
}

async function play(cue: Cue) {
  if (!enabled || !window.AudioContext) return
  const now = performance.now()
  const gap = now - lastPlayed
  // Hover is a separate layer. It must not unlock audio or interrupt a click.
  const hover = cue === 'hover'
  if (hover) {
    if (context?.state !== 'running' || gap < 160 || now - lastHover < 115) return
    lastHover = now
  } else {
    if (gap < 60 && (cue === 'tap' || cue === 'page')) return
    if (gap < 380 && cue === lastCue) {
      if (cue === 'tap') cue = 'tapSoft'
      else if (cue === 'page') cue = 'pageSoft'
    }
    lastCue = cue
    lastPlayed = now
    sequence++
  }
  const id = sequence
  try {
    const audio = context ??= new AudioContext({ latencyHint: 'interactive' })
    if (audio.state !== 'running') await audio.resume()
    if (id !== sequence) return
    let ready = samples.get(cue)
    if (!ready) {
      ready = sample(audio, cue)
      samples.set(cue, ready)
    }
    const buffer = await ready
    if (!buffer) samples.delete(cue)
    if (!buffer || id !== sequence || performance.now() - now > (hover ? 100 : 350)) return

    const start = audio.currentTime
    // Keep the new attack clear when flipping through several volumes quickly.
    if (current && !hover) {
      current.level.gain.setTargetAtTime(0, start, .018)
      current.source.stop(start + .095)
    }
    const source = audio.createBufferSource()
    source.buffer = buffer
    if (hover || cue.startsWith('tap') || cue.startsWith('page')) source.playbackRate.value = .95 + Math.random() * .1
    const level = audio.createGain()
    level.gain.value = hover ? .49 : gap < 175 ? .43 : .75
    source.connect(level).connect(audio.destination)
    if (!hover) current = { source, level }
    source.onended = () => {
      source.disconnect()
      level.disconnect()
      if (current?.source === source) current = undefined
    }
    source.start()
  } catch {
    samples.delete(cue)
    files.delete(cue)
  }
}

export function soundsEnabled() {
  return enabled
}

export function toggleSounds() {
  enabled = !enabled
  try { localStorage.setItem(preference, enabled ? 'on' : 'off') } catch { /* Session only. */ }
  if (enabled) void play('open')
  else {
    sequence++
    lastPlayed = -Infinity
    current = undefined
    samples.clear()
    void context?.close().catch(() => {})
    context = undefined
  }
  return enabled
}

function cueFor(control: Element): Cue {
  const explicit = control.getAttribute('data-sound')
  // Keep the long entry cue only when the scored ink transition is skipped.
  if (explicit === 'enter' && !matchMedia('(prefers-reduced-motion: reduce)').matches) return 'tapSoft'
  for (const cue of cues) if (cue === explicit) return cue
  if (control.matches('details[open] > summary, #btn-stop-generation, #btn-rewind')) return 'back'
  if (control.matches('.action-grid button, #btn-send-command, #btn-regenerate')) return 'action'
  if (control.matches('[id^="tab-"], [id^="btn-opening-"], .shop-tabs button, .cast-faces button, summary')) return 'page'
  if (control.matches('.primary, .entry-submit, [id^="btn-save-"], [id^="btn-system-offer-redeem-"], [id^="btn-redeem-"]')) return 'confirm'
  if (control.matches('.ink-tab, .system-item, .person-overview, .entity, .resource-link, .cast-caption, [id$="-snapshot"], [id*="-detail-"]')) return 'open'
  return 'tap'
}

export function installUiSounds(root: HTMLElement) {
  if (enabled && window.AudioContext) cues.forEach(load)
  root.addEventListener('pointerover', event => {
    if (event.pointerType !== 'mouse' || event.buttons || !(event.target instanceof Element)) return
    const item = event.target.closest('.ink-tab, .system-item, .person-overview, .origins nav button, .cast-faces button, .shop-tabs button, .action-grid button')
    if (!item || item.matches(':disabled, [aria-disabled="true"]')) return
    if (event.relatedTarget instanceof Node && item.contains(event.relatedTarget)) return
    void play('hover')
  })
  // Capture before React replaces a view. Keyboard activation fires the same click.
  root.addEventListener('click', event => {
    const target = event.target
    if (!(target instanceof Element)) return
    if (target instanceof HTMLDialogElement) {
      const box = target.getBoundingClientRect()
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) void play('back')
      return
    }
    const control = target.closest('button, summary')
    if (!control || control.matches(':disabled, [aria-disabled="true"], .sound-toggle, .ink-unlock')) return
    void play(cueFor(control))
  }, true)
  root.addEventListener('change', event => {
    if (event.target instanceof Element && event.target.matches('select, input[type="checkbox"]')) void play('tap')
  }, true)
  root.addEventListener('cancel', event => {
    if (event.target instanceof HTMLDialogElement && !event.target.matches('.ink-curtain')) void play('back')
  }, true)
}
