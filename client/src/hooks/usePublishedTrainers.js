import { useEffect, useState } from 'react'
import { getPublishedTrainers } from '../services/cms.service'

export default function usePublishedTrainers() {
  const [state, setState] = useState({
    status: 'loading',
    trainers: [],
    error: null,
    retry: 0,
  })

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    getPublishedTrainers({ signal: controller.signal })
      .then((trainers) => {
        if (active) {
          setState((current) => ({
            ...current,
            status: 'success',
            trainers,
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
