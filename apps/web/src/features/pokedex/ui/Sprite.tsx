import type { ImgHTMLAttributes, SyntheticEvent } from 'react'

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'alt'> & {
  src: string
  alt?: string
}

/**
 * A picture that fills its box whatever its size: an animated sprite of 60 pixels shows as large as an
 * artwork of 475. Enlarged more than twice, it keeps its pixels sharp instead of blurring them.
 */
export function Sprite({ src, alt = '', onLoad, ...props }: Props) {
  return (
    <img
      {...props}
      src={src}
      alt={alt}
      decoding="async"
      onLoad={(event) => {
        sharpenWhenEnlarged(event)
        onLoad?.(event)
      }}
    />
  )
}

function sharpenWhenEnlarged(event: SyntheticEvent<HTMLImageElement>): void {
  const image = event.currentTarget
  if (image.naturalWidth === 0) {
    return
  }
  const scale = Math.min(
    image.clientWidth / image.naturalWidth,
    image.clientHeight / image.naturalHeight,
  )
  image.dataset.pixelated = String(scale >= 2)
}
