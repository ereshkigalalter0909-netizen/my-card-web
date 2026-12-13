// Run with node scripts/render-ui-audio.mjs. All sounds are synthesized locally.
import { mkdirSync, writeFileSync } from 'node:fs'
import { render, wav } from './audio-synth.mjs'

const dir = new URL('../public/audio/ui/', import.meta.url)
mkdirSync(dir, { recursive: true })
const cues = {
  hover: render(.114, .044, ({ grain }) => {
    grain(0, .042, 1)
    grain(.026, .036, .28)
  }),
  tap: render(.34, .145, ({ clasp, body }) => {
    clasp(0, 1.07, .86)
    body(.005, 1.28, .48, .041)
  }),
  tapSoft: render(.23, .121, ({ clasp, body }) => {
    clasp(0, .96, .79)
    body(.004, 1.36, .41, .034)
  }),
  page: render(.55, .167, ({ grain, clasp, body, sweep }) => {
    grain(0, .047, .61)
    sweep(0, .138, .96)
    clasp(.018, .94, .65)
    body(.032, 1.06, 1, .073)
  }),
  pageSoft: render(.36, .147, ({ clasp, body, sweep }) => {
    sweep(0, .085, .69)
    clasp(.006, 1.12, .6)
    body(.018, 1.18, .78, .052)
  }),
  open: render(.88, .203, ({ grain, clasp, body, sweep, stroke }) => {
    grain(0, .057, .6)
    clasp(.005, 1.11, .54)
    sweep(.006, .21, 1.11)
    stroke(.007, .123, 1.55, 350, 2240)
    clasp(.058, .84, .82)
    body(.069, .94, 1.16, .103)
  }),
  back: render(.5, .155, ({ stroke, clasp, body }) => {
    stroke(0, .118, 1.44, 4800, 420)
    clasp(.002, .89, .69)
    body(.014, .98, .83, .062)
  }),
  action: render(.46, .159, ({ sweep, clasp, body }) => {
    clasp(0, 1.19, .71)
    sweep(.004, .114, .79)
    body(.016, 1.13, .86, .068)
  }),
  confirm: render(.96, .207, ({ grain, clasp, body, sweep, tone }) => {
    clasp(0, .83, .73)
    body(.01, .88, 1.02, .12)
    sweep(.007, .183, .73)
    grain(.062, .091, .57)
    clasp(.068, 1.25, .51)
    tone(.067, 914, .078, .14, .005)
    tone(.068, 1568, .04, .093, .004)
  }),
  enter: render(1.8, .228, ({ grain, clasp, body, sweep, stroke, tone }) => {
    clasp(0, .89, .73)
    sweep(.005, .344, 1.04)
    stroke(0, .312, 2, 186, 1250)
    body(.027, 1.09, .49, .084)
    grain(.127, .185, .87)
    clasp(.149, .81, 1.05)
    body(.16, .82, 1.18, .21)
    stroke(.18, .83, 1.38, 645, 110)
    for (const [hz, gain, decay] of [[171,.21,.31], [384,.115,.28], [622,.069,.2], [957,.049,.19], [1590,.035,.14]]) {
      tone(.169, hz, gain, decay, .015, -.019)
    }
  }),
}

for (const [name, channels] of Object.entries(cues)) {
  writeFileSync(new URL(name + '.wav', dir), wav(channels))
}
