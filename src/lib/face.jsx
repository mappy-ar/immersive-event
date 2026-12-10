// Photo avatar for a participant (stable per device id)
export const faceUrl = (id) => `https://i.pravatar.cc/120?u=${encodeURIComponent(id || 'guest')}`

export function Face({ id, size = 40, className = '', ring }) {
  return (
    <img className={`face ${className}`} src={faceUrl(id)} alt="" loading="lazy" width={size} height={size}
      style={{ width: size, height: size, boxShadow: ring ? `0 0 0 2px ${ring}` : undefined }} />
  )
}
