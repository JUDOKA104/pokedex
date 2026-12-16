import { useEffect, useState } from 'react'

/**
 * Where a picture is drawn, as shares of its size: a sprite leaves empty margins round its Pokémon,
 * larger or smaller from one to the next. The height chart sizes and places the Pokémon by this box,
 * not by its picture, or a Pikachu lost in a wide frame would look smaller than it is.
 */
export interface Silhouette {
  top: number
  bottom: number
  left: number
  right: number
  /** Width over height of the whole picture. */
  ratio: number
}

/** The whole picture: what is drawn before it is measured, or when it cannot be. */
export const WHOLE: Silhouette = { top: 0, bottom: 1, left: 0, right: 1, ratio: 1 }

/** Below this opacity, a pixel is a shadow or a smoothed edge: not the Pokémon. */
const OPAQUE = 40

/** The box of the pixels that are drawn, from the RGBA pixels of a picture. */
export function measure(pixels: Uint8ClampedArray, width: number, height: number): Silhouette {
  let top = height
  let bottom = -1
  let left = width
  let right = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3]! < OPAQUE) continue
      if (y < top) top = y
      if (y > bottom) bottom = y
      if (x < left) left = x
      if (x > right) right = x
    }
  }
  if (bottom < 0) return { ...WHOLE, ratio: width / height }

  return {
    top: top / height,
    bottom: (bottom + 1) / height,
    left: left / width,
    right: (right + 1) / width,
    ratio: width / height,
  }
}

const known = new Map<string, Promise<Silhouette>>()

/** Measured once per picture. Pictures of another site are asked with CORS; refused, the whole picture. */
function silhouetteOf(src: string): Promise<Silhouette> {
  let silhouette = known.get(src)
  if (!silhouette) {
    silhouette = new Promise<Silhouette>((resolve) => {
      const image = new Image()
      image.crossOrigin = 'anonymous'
      image.decoding = 'async'
      image.onload = () => {
        try {
          const canvas = document.createElement('canvas')
          canvas.width = image.naturalWidth
          canvas.height = image.naturalHeight
          const context = canvas.getContext('2d', { willReadFrequently: true })
          if (!context || canvas.width === 0) return resolve(WHOLE)
          context.drawImage(image, 0, 0)
          const { data } = context.getImageData(0, 0, canvas.width, canvas.height)
          resolve(measure(data, canvas.width, canvas.height))
        } catch {
          resolve(WHOLE)
        }
      }
      image.onerror = () => resolve(WHOLE)
      image.src = src
    })
    known.set(src, silhouette)
  }

  return silhouette
}

/** The silhouettes of pictures, in their order; null for one still measured. */
export function useSilhouettes(sources: Array<string | null>): Array<Silhouette | null> {
  const [measured, setMeasured] = useState<ReadonlyMap<string, Silhouette>>(new Map())
  const key = sources.join('|')

  useEffect(() => {
    let current = true
    for (const src of key.split('|').filter(Boolean)) {
      void silhouetteOf(src).then(
        (silhouette) =>
          current &&
          setMeasured((known) => (known.has(src) ? known : new Map(known).set(src, silhouette))),
      )
    }
    return () => {
      current = false
    }
  }, [key])

  return sources.map((src) => (src === null || src === '' ? WHOLE : (measured.get(src) ?? null)))
}

/** Width over height of what is drawn: a whale is wide, a snake standing up narrow. */
export function drawnAspect(silhouette: Silhouette): number {
  const height = Math.max(0.01, silhouette.bottom - silhouette.top)

  return ((silhouette.right - silhouette.left) * silhouette.ratio) / height
}
