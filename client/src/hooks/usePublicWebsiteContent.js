import { useEffect, useState } from 'react'
import { getPublicWebsite } from '../services/cms.service'

export default function usePublicWebsiteContent() {
  const [state, setState] = useState({
    status: 'loading',
    content: null,
    error: null,
    retry: 0,
  })

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    getPublicWebsite({ signal: controller.signal })
      .then((content) => {
        if (active) {
          setState((current) => ({
            ...current,
            status: 'success',
            content,
            error: null,
          }))
        }
      })
      .catch((error) => {
        if (active && !controller.signal.aborted) {
          setState((current) => ({
            ...current,
            status: 'error',
            error,
          }))
        }
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [state.retry])

  const retry = () => setState((current) => ({
    ...current,
    status: 'loading',
    error: null,
    retry: current.retry + 1,
  }))

  return { ...state, retry }
}
