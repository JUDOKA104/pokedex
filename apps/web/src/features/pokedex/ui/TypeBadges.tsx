import { Fragment } from 'react'
import { TypeBadge } from './TypeBadge'

interface Props {
  types: string[]
  size?: 'medium' | 'large'
}

export function TypeBadges({ types, size }: Props) {
  return (
    <span className="type-badges">
      {types.map((type, index) => (
        <Fragment key={type}>
          {index > 0 && ' '}
          <TypeBadge type={type} size={size} />
        </Fragment>
      ))}
    </span>
  )
}
