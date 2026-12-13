export function SceneBackdrop() {
  // Keep the preview fixed until the role card defines how scenes select artwork.
  return <div className="scene-backdrop" aria-hidden="true">
    <img src="/scenes/reading-room-preview.jpg" alt="" decoding="async" draggable={false} />
  </div>
}
