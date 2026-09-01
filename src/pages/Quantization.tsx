import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

export function Quantization() {
  const navigate = useNavigate()
  const { search } = useLocation()
  useEffect(() => {
    const suffix = search ? `&${search.slice(1)}` : ''
    navigate(`/training?tab=quantize${suffix}`, { replace: true })
  }, [navigate, search])
  return null
}
