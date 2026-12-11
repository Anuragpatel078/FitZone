function StatusBadge({
  children,
  tone = 'neutral',
  className = '',
  ...props
}) {
  const classes = [
    'status-badge',
    tone !== 'neutral' ? `status-badge--${tone}` : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <span className={classes} {...props}>
      {children}
    </span>
  )
}

export default StatusBadge
