import { useState } from 'react'

export default function useNotificationMutation(markOne, markAll, onSuccess) {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(null)

  async function submit(id) {
    if (busy) return
    setBusy(true)
    setFailed(null)
    try {
      if (id) await markOne(id)
      else await markAll()
      onSuccess()
    } catch {
      setFailed({ id })
    } finally {
      setBusy(false)
    }
  }

  return {
    busy,
    markOne: submit,
    markAll: () => submit(),
    retry: failed ? () => submit(failed.id) : null,
  }
}
