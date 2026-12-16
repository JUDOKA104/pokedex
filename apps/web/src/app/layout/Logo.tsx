// 72 pixels: sharp on screens of double density, 5 KB.
import logo from './logo.webp'

/** The mark of the app: a chrome P on its orbit, drawn for this project rather than borrowed from the games. */
export function Logo() {
  return <img className="brand-logo" src={logo} alt="" width={36} height={36} />
}
