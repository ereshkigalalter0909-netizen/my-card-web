// Catbox filenames also version the same-origin fallback generated at build time.
export const sceneFiles = {
  屋内:'oypvwp.webp', 荒地:'vz31kv.webp', 山林:'nkpbr2.webp',
  闹市:'rt1n42.webp', 雪地:'rftys0.webp', 洞窟:'g0y5nm.webp',
  墓穴:'fjfp90.webp', 沙漠:'oqe2aj.webp', 宗门:'vh0sky.png',
  酒馆:'e1tnoa.webp', 山村:'rcfwtu.webp', 海上:'f7ul60.webp',
}
export type Environment = keyof typeof sceneFiles
export const sceneUrl = (scene: Environment) => 'https://files.catbox.moe/' + sceneFiles[scene]
export const cachedSceneUrl = (scene: Environment) => '/scenes/catbox/' + sceneFiles[scene].replace(/\.png$/, '.webp')
