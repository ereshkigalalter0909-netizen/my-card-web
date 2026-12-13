const rate = 32000
const tau = 2 * Math.PI
const { exp, sin } = Math

export function render(seconds, peak, score) {
  const size = Math.round(seconds * rate)
  const dry = new Float32Array(size)
  let seed = 97
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647

  function tone(at, hz, gain, decay, attack, bend = 0, glide = .029) {
    const start = Math.round(at * rate)
    const length = Math.min(size - start, Math.ceil(rate * decay * 8))
    const phase = random() * tau
    for (let i = 0; i < length; i++) {
      const t = i / rate
      const envelope = (1 - exp(-t / attack)) * exp(-t / decay)
      dry[start + i] += gain * envelope * sin(tau * hz * (t + bend * glide * (1 - exp(-t / glide))) + phase)
    }
  }

  // A travelling band of grain, with irregular pressure along the stroke.
  function stroke(at, duration, gain, from, to, width = .39, texture = 1) {
    const start = Math.round(at * rate)
    const length = Math.round(duration * rate)
    let a = 0, b = 0, low = 0, pressure = 0, target = 0
    for (let i = 0; i < length && start + i < size; i++) {
      const x = i / length
      if (i % 83 === 0) target = .22 + random() * texture + .5 * (1 - texture)
      pressure += .06 * (target - pressure)
      const k = 1 - exp(-tau * from * (to / from) ** x / rate)
      a += k * (random() * 2 - 1 - a)
      b += k * (a - b)
      low += width * k * (b - low)
      dry[start + i] += (b - low) * pressure * gain * sin(Math.PI * x) ** 1.42
    }
  }

  // The faint dry edge is also used alone when moving across a row of items.
  function grain(at, length, gain) {
    stroke(at, length, gain, 8300, 2700, .79)
    for (let i = 0; i < 13; i++) {
      const t = random() ** 2
      const hz = 3350 + random() * 3300
      tone(at + length * t, hz, gain * (.024 + random() * .09) * (1 - t), .002 + random() * .005, .00055)
    }
  }

  // A hard edge followed by a second, quieter contact with the fitting.
  function clasp(at, pitch, gain) {
    grain(at, .032, 1.14 * gain)
    stroke(at, .013, 1.12 * gain, 5500, 1290)
    stroke(at + .011, .024, .66 * gain, 4300, 950)
    for (const [hz, level, decay] of [[297,.35,.017], [434,.23,.012], [847,.11,.027],
      [1638,.09,.032], [2670,.058,.057], [4293,.039,.036], [5636,.028,.019]]) {
      tone(at + random() * .003, hz * pitch, level * gain, decay, .00065, .008)
    }
  }

  // Low impact, plus a shorter midrange resonance for small speakers.
  function body(at, pitch, gain, decay) {
    tone(at, 72 * pitch, gain, decay, .005, .43)
    tone(at + .003, 113 * pitch, gain * .52, decay * .7, .003, .38)
    tone(at, 207 * pitch, gain * .48, decay * .4, .0025, .25)
    stroke(at, .084, gain * 2.8, 980, 158)
    stroke(at, decay * 2.7, gain * 2.3, 380, 91)
  }

  function sweep(at, duration, gain) {
    stroke(at, duration * .61, gain * 1.26, 890, 4450)
    stroke(at + duration * .21, duration * .79, gain, 3200, 455)
    grain(at + duration * .13, duration * .56, gain * 1.08)
  }
  score({ grain, clasp, body, sweep, stroke, tone })

  // Early reflections give the transient width while the long tail stays dark.
  const channels = [-1, 1].map(side => {
    const out = dry.slice()
    for (const [ms, gain] of [[13, .13], [27, .094], [41, .061]]) {
      const lag = Math.round(rate * (ms + side * 1.7) / 1000)
      for (let i = lag; i < size; i++) out[i] += gain * dry[i - lag]
    }
    for (let n = 0; n < 11; n++) {
      const lag = Math.round(rate * (.023 + (n + random()) * .0039))
      const delay = new Float32Array(lag)
      let smooth = 0
      for (let i = 0; i < size; i++) {
        const index = i % lag
        smooth += .38 * (delay[index] - smooth)
        out[i] += smooth * .077
        delay[index] = dry[i] + .8 * smooth
      }
    }
    return out
  })
  const max = Math.max(...channels.map(c => c.reduce((m, v) => Math.max(m, Math.abs(v)), 0)))
  for (const c of channels) for (let i = 0; i < size; i++) {
    c[i] *= peak / max * Math.min(1, (size - 1 - i) / (rate * .07))
  }
  return channels
}

export function wav([left, right]) {
  const data = Buffer.alloc(44 + left.length * 4)
  data.write('RIFF')
  data.writeUInt32LE(data.length - 8, 4)
  data.write('WAVEfmt ', 8)
  data.writeUInt32LE(16, 16)
  data.writeUInt16LE(1, 20)
  data.writeUInt16LE(2, 22)
  data.writeUInt32LE(rate, 24)
  data.writeUInt32LE(rate * 4, 28)
  data.writeUInt16LE(4, 32)
  data.writeUInt16LE(16, 34)
  data.write('data', 36)
  data.writeUInt32LE(data.length - 44, 40)
  for (let i = 0; i < left.length; i++) {
    data.writeInt16LE(Math.round(left[i] * 32767), 44 + i * 4)
    data.writeInt16LE(Math.round(right[i] * 32767), 46 + i * 4)
  }
  return data
}
