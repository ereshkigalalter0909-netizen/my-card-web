// Keep the preset's structured forecast and clock in the transcript sent to the
// model, while displaying only their human-readable values in the reader.
export function waveBody(text: string, streaming = false) {
  if (streaming) text = text.replace(/<[^>\n]*$/, '')
  const weather = text.match(/<wave_weather>([\s\S]*?)(?:<\/wave_weather>|$)/i)?.[1].trim()
  const clock = text.match(/^\s*>?\s*\*{0,2}(🕰[^\n<]*?)(?:\*\*|\s*<!--|\n|$)/u)?.[1]?.trim()
  const story = text
    .replace(/<!--\s*wave-clock:[\s\S]*?(?:-->|$)/gi, '')
    .replace(/<wave_weather>[\s\S]*?(?:<\/wave_weather>|$)/gi, '')
    .replace(/^\s*>?\s*\*{0,2}🕰[^\n]*/u, '')
    .trim()
  return { clock, weather, story }
}

// A stream may end halfway through a character's thoughts.
export function wavePassages(story: string) {
  return story.split(/<wave_mind>([\s\S]*?)(?:<\/wave_mind>|$)/i)
    .map((text, index) => ({ mind: index % 2 === 1, text: text.trim() }))
    .filter(part => part.text)
}
