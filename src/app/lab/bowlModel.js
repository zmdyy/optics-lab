/*
 * Geometry model for the "bowl coin" interactive experiment.
 *
 * A coin rests at the bottom of a bowl. A slider raises / lowers the water
 * surface; for every water level we compute
 *   - the clipped water polygon (filled as a Glass object with n = 1.33)
 *   - the surface point where a ray from the coin refracts toward the eye
 * so that the ray tracing shows whether / how the coin becomes visible.
 */

export const BOWL_INTERIOR = [
  [-245, 60], [245, 60], [238, 116], [206, 162], [150, 196], [82, 214],
  [14, 220], [-52, 214], [-118, 198], [-176, 166], [-214, 126], [-240, 82]
]

export const BOWL_COIN = { x: 35, y: 200 }
export const BOWL_EYE = { x: -330, y: 25 }
export const BOWL_WATER_N = 1.33
export const BOWL_DEFAULT_RATIO = 0.8
export const BOWL_RIM_Y = 50
export const BOWL_OPENING_LEFT = -248

/** Water surface height (scene y, larger = lower) for a 0..1 fill ratio. */
export function bowlWaterY(ratio) {
  const r = Math.max(0, Math.min(1, Number(ratio) || 0))
  return 219 - 157 * r
}

/** Horizontal chord [xLeft, xRight] of the bowl interior at height yw. */
export function bowlChord(yw) {
  const xs = []
  for (let i = 0; i < BOWL_INTERIOR.length; i++) {
    const a = BOWL_INTERIOR[i]
    const b = BOWL_INTERIOR[(i + 1) % BOWL_INTERIOR.length]
    if (a[1] === b[1]) continue
    if ((a[1] - yw) * (b[1] - yw) <= 0) {
      const t = (yw - a[1]) / (b[1] - a[1])
      if (t >= 0 && t <= 1) {
        xs.push(a[0] + t * (b[0] - a[0]))
      }
    }
  }
  if (xs.length < 2) return null
  xs.sort((a, b) => a - b)
  return [xs[0], xs[xs.length - 1]]
}

/** Clip the bowl interior polygon to the region below the water surface. */
export function bowlWaterPath(yw) {
  const src = BOWL_INTERIOR.map(([x, y]) => ({ x, y, arc: false }))
  const out = []
  for (let i = 0; i < src.length; i++) {
    const a = src[i]
    const b = src[(i + 1) % src.length]
    const ain = a.y >= yw - 1e-6
    const bin = b.y >= yw - 1e-6
    if (ain) out.push({ x: a.x, y: a.y, arc: false })
    if (ain !== bin) {
      const t = (yw - a.y) / (b.y - a.y)
      out.push({ x: a.x + t * (b.x - a.x), y: yw, arc: false })
    }
  }
  // Remove consecutive duplicates (the water surface endpoints may coincide
  // with existing vertices when the bowl is completely full).
  const cleaned = []
  for (const p of out) {
    const prev = cleaned[cleaned.length - 1]
    if (prev && Math.abs(prev.x - p.x) < 1e-6 && Math.abs(prev.y - p.y) < 1e-6) continue
    cleaned.push(p)
  }
  if (cleaned.length > 2) {
    const first = cleaned[0]
    const last = cleaned[cleaned.length - 1]
    if (Math.abs(first.x - last.x) < 1e-6 && Math.abs(first.y - last.y) < 1e-6) cleaned.pop()
  }
  if (cleaned.length < 3) {
    // Tiny invisible sliver keeps the Glass object valid when the bowl is dry.
    return [
      { x: 12, y: 218, arc: false },
      { x: 17, y: 218, arc: false },
      { x: 14.5, y: 220, arc: false }
    ]
  }
  return cleaned
}

/**
 * Compute the refracted path coin -> water surface -> eye for a fill ratio.
 * Returns { yw, P, visible, blocked, chord }.
 */
export function solveBowlRay(ratio) {
  const yw = bowlWaterY(ratio)
  const coin = BOWL_COIN
  const eye = BOWL_EYE
  const chord = bowlChord(yw)
  if (!chord) return { yw, P: null, visible: false, blocked: 'empty', chord: null }
  if (!(yw < coin.y - 0.5)) return { yw, P: null, visible: false, blocked: 'dry', chord }
  if (!(eye.y < yw - 1)) return { yw, P: null, visible: false, blocked: 'eye', chord }

  const g = (x) => {
    const dw = Math.hypot(x - coin.x, coin.y - yw)
    const da = Math.hypot(eye.x - x, yw - eye.y)
    return Math.abs(eye.x - x) / da - BOWL_WATER_N * Math.abs(x - coin.x) / dw
  }
  let lo = eye.x
  let hi = coin.x
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2
    if (g(mid) < 0) lo = mid
    else hi = mid
  }
  const x = (lo + hi) / 2
  if (!(x > chord[0] + 1 && x < chord[1] - 1)) {
    return { yw, P: null, visible: false, blocked: 'wall', chord }
  }
  // Does the outgoing ray clear the rim lip?
  let crossX = null
  if (yw > BOWL_RIM_Y && eye.y < BOWL_RIM_Y) {
    const t = (BOWL_RIM_Y - yw) / (eye.y - yw)
    crossX = x + t * (eye.x - x)
    if (crossX < BOWL_OPENING_LEFT) {
      return { yw, P: { x, y: yw }, visible: false, blocked: 'rim', chord, crossX }
    }
  }
  return { yw, P: { x, y: yw }, visible: true, blocked: null, chord, crossX }
}
