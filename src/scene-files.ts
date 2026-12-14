import study from './scenes/scene-study.webp'
import wasteland from './scenes/scene-wasteland.webp'
import forest from './scenes/scene-forest.webp'
import market from './scenes/scene-market.webp'
import snow from './scenes/scene-snow.webp'
import cave from './scenes/scene-cave.webp'
import tomb from './scenes/scene-tomb.webp'
import desert from './scenes/scene-desert.webp'
import sect from './scenes/scene-sect.webp'
import inn from './scenes/scene-inn.webp'
import village from './scenes/scene-village.webp'
import sea from './scenes/scene-sea.webp'

// Vite emits individual content-hashed assets. Importing their URLs downloads no images.
export const sceneFiles = {
  屋内: study, 荒地: wasteland, 山林: forest, 闹市: market,
  雪地: snow, 洞窟: cave, 墓穴: tomb, 沙漠: desert,
  宗门: sect, 酒馆: inn, 山村: village, 海上: sea,
}
export type Environment = keyof typeof sceneFiles
