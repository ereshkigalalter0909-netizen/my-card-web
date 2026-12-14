import { evaluate } from './runtime-vm'
self.onmessage = async ({data}) => {
  try {
    self.postMessage(await evaluate(data))
  } catch {
    self.postMessage(null)
  }
}
