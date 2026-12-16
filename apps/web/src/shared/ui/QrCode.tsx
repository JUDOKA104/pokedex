import { useEffect, useState } from 'react'
import './qr-code.css'

interface Props {
  value: string
  label: string
  /** Said when the encoder cannot load (a new version put online meanwhile, a lost connection). */
  failed: string
}

/**
 * A QR code drawn as an SVG, computed in the browser: the secret it holds never goes to another site.
 * The encoder loads with the first code shown, never with the rest of the app.
 */
export function QrCode({ value, label, failed }: Props) {
  const [modules, setModules] = useState<boolean[][] | 'failed' | null>(null)

  useEffect(() => {
    let current = true
    import('uqr').then(
      ({ encode }) => {
        if (current) setModules(encode(value, { border: 2 }).data)
      },
      () => {
        if (current) setModules('failed')
      },
    )
    return () => {
      current = false
    }
  }, [value])

  if (modules === null) {
    return <div className="qr-code" role="img" aria-label={label} aria-busy />
  }
  if (modules === 'failed') {
    return (
      <p className="qr-code failed" role="alert">
        {failed}
      </p>
    )
  }

  const size = modules.length
  const path = modules
    .flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : '')))
    .join('')

  return (
    <svg
      className="qr-code"
      role="img"
      aria-label={label}
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
    >
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  )
}
