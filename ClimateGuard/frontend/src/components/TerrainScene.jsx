import { useEffect, useRef } from 'react'

// A decorative terrain model. Its heights are independent of the live risk map.
function elevation(x, y) {
  const peak = (cx, cy, width, height) =>
    height * Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / width)
  return peak(0.36, 0.43, 0.028, 0.53) + peak(0.65, 0.35, 0.022, 0.37)
    + peak(0.73, 0.60, 0.025, 0.22) + peak(0.20, 0.64, 0.018, 0.16)
}

export default function TerrainScene() {
  const canvas = useRef(null)
  useEffect(() => {
    const element = canvas.current
    const ctx = element.getContext('2d')
    if (!ctx) return
    const motion = window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)')
    let angle = 0.70
    let frame = 0
    function draw() {
      const w = element.clientWidth, h = element.clientHeight
      if (!w || !h) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      element.width = Math.round(w * dpr)
      element.height = Math.round(h * dpr)
      const scale = Math.min(w / 1.57, h / 1.12)
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, w * dpr * 0.5, h * dpr * 0.60)
      const point = (x, y, z) => [
        (x - 0.5) * Math.cos(angle) - (y - 0.5) * Math.sin(angle),
        ((x - 0.5) * Math.sin(angle) + (y - 0.5) * Math.cos(angle)) * 0.44 - z
      ]
      function polygon(points, fill, stroke) {
        ctx.beginPath()
        points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))
        ctx.closePath()
        ctx.fillStyle = fill
        ctx.fill()
        ctx.strokeStyle = stroke
        ctx.lineWidth = 0.65 / scale
        ctx.stroke()
      }
      for (const depth of [0.085, 0.058, 0.030]) {
        polygon([[0,0],[1,0],[1,1],[0,1]].map(([x,y]) => point(x,y,-depth)), '#113c3d', '#569893')
      }
      const n = 26
      for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
          const corners = [[x,y],[x+1,y],[x+1,y+1],[x,y+1]].map(([i,j]) => {
            const a = i/n, b = j/n
            return { p: point(a,b,elevation(a,b)), z: elevation(a,b) }
          })
          for (const [a,b,c] of [[0,1,2],[0,2,3]]) {
            const height = corners[a].z
            const light = Math.max(19, Math.min(84, 34 + height * 59 + (corners[b].z - height) * 185))
            polygon([corners[a].p,corners[b].p,corners[c].p],
              'hsl(' + (168 - height * 90) + ' 43% ' + light + '%)', 'rgba(180,245,211,.22)')
          }
        }
      }
    }
    function schedule() {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(draw)
    }
    function move(event) {
      if (!motion.matches) return
      const rect = element.getBoundingClientRect()
      angle = 0.70 + ((event.clientX - rect.left) / rect.width - 0.5) * 0.28
      schedule()
    }
    function reset() { angle = 0.70; schedule() }
    const observer = new ResizeObserver(schedule)
    observer.observe(element)
    element.addEventListener('pointermove', move)
    element.addEventListener('pointerleave', reset)
    motion.addEventListener('change', reset)
    draw()
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      element.removeEventListener('pointermove', move)
      element.removeEventListener('pointerleave', reset)
      motion.removeEventListener('change', reset)
    }
  }, [])
  return <canvas ref={canvas} className="terrain-scene" aria-hidden="true" />
}
