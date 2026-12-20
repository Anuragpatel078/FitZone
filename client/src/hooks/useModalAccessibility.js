import { useEffect, useRef } from 'react'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

export default function useModalAccessibility(open, dialogRef, onClose) {
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!open || !dialog) {
      return undefined
    }

    const previousFocus = document.activeElement
    const getFocusable = () => [...dialog.querySelectorAll(FOCUSABLE_SELECTOR)]
      .filter((element) => element.getClientRects().length > 0)
    const focusables = getFocusable()
    const initialTarget = dialog.querySelector(
      'input:not([disabled]), select:not([disabled]), textarea:not([disabled])',
    ) || focusables[0]

    if (initialTarget) {
      initialTarget.focus()
    } else {
      dialog.setAttribute('tabindex', '-1')
      dialog.focus()
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCloseRef.current?.()
        return
      }

      if (event.key !== 'Tab') {
        return
      }

      const currentFocusable = getFocusable()
      if (currentFocusable.length === 0) {
        event.preventDefault()
        dialog.focus()
        return
      }

      const first = currentFocusable[0]
      const last = currentFocusable[currentFocusable.length - 1]
      if (event.shiftKey && (
        document.activeElement === first
        || !dialog.contains(document.activeElement)
      )) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (
        document.activeElement === last
        || !dialog.contains(document.activeElement)
      )) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      if (previousFocus?.isConnected) {
        previousFocus.focus()
      }
    }
  }, [open, dialogRef])
}
