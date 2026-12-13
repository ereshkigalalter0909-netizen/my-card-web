import { render, wav } from './audio-synth.mjs'

// The original water transition clears at five seconds.
export function inkAudio(revealAt = 5, clearDuration = 1.1) {
  const extra = revealAt - 5
  return wav(render(revealAt + clearDuration, .188, ({ stroke, tone }) => {
    function wind(at, duration, gain, from, to, width) {
      stroke(at, duration, gain, from, to, width, .09)
    }

    // A single drop. A contracting bubble glides upward into a short, hollow ring.
    function ripple(at, gain) {
      stroke(at, .024, gain * 1.75, 3200, 530)
      tone(at, 126, gain * .24, .023, .0018, .28)
      tone(at + .006, 931, gain * .71, .031, .0015, -.52, .004)
      tone(at + .012, 1003, gain * .29, .048, .003, -.28, .011)
      tone(at + .019, 1891, gain * .072, .02, .003, -.22, .01)
    }
    ripple(.07, .88)
    ripple(.28, .21)
    tone(.298, 1134, .066, .022, .004, -.32, .01)
    stroke(.279, .064, .55, 4880, 1610)
    for (const hz of [904, 919, 947, 972, 995]) {
      tone(.09, hz, .082, .187, .04)
    }
    ripple(.45, .065)
    stroke(.082, .055, .47, 3470, 1120)
    tone(.121, 1514, .068, .012, .002, -.49, .006)

    // Pull air into the drop, then widen the wake from a deep gust to mist.
    wind(.2, .66, .84, 2250, 490)
    wind(.27, .68, 2.9, 470, 153)
    wind(.51, .39, 4.9, 320, 71, .25)
    tone(.655, 46, .57, .32, .016, .9, .063)
    tone(.679, 85, .28, .18, .012, .35, .053)
    wind(.62, .39, 13, 185, 64, .28)
    wind(.62, 1.96, 11.5, 80, 43, .27)
    wind(.63, 1.1, 1.4, 870, 380)
    wind(.74, 2.05, .84, 1840, 510)
    wind(.7, 3.59 + extra, 5.6, 173, 52, .3)
    wind(1.47, 3.08 + extra, .52, 1550, 310)
    wind(2.24, 2.36 + extra, 1.85, 355, 85)

    // The cut itself stays quiet. A shorter, softer wash opens the new scene.
    wind(4.85 + extra, .59, .67, 290, 1850)
    wind(5 + extra, clearDuration * .79, 1.7, 710, 142)
    wind(5.04 + extra, clearDuration * .82, 4.84, 180, 59, .26)
    tone(5.09 + extra, 98, .19, .166, .026, .23)
    tone(5.11 + extra, 196, .067, .19, .048)
  }))
}

