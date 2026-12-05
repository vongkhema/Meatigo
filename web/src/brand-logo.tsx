import { useState } from 'react'

// Put the real Meatigo logo at web/public/brand/logo.png (or .svg: change the path below).
export function BrandLogo() {
  const [missing, setMissing] = useState(false)
  if (missing) {
    return (
      <span className="brand-lockup">
        <span className="brand-word">Meatigo</span>
      </span>
    )
  }
  return <img className="brand-img" src="/brand/logo.png" alt="Meatigo" onError={() => setMissing(true)} />
}
