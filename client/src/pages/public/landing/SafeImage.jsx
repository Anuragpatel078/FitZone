import { useState } from 'react'
import { resolveMediaUrl } from '../../../services/mediaUrl'

function SafeImage({
  src,
  alt,
  className = '',
  fallbackClassName = '',
}) {
  const [failed, setFailed] = useState(false)

  if (failed) {
    return (
      <div
        className={`safe-image-fallback ${fallbackClassName}`.trim()}
        role="img"
        aria-label={alt}
      />
    )
  }

  return (
    <img
      src={resolveMediaUrl(src)}
      alt={alt}
      className={className}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  )
}

export default SafeImage
