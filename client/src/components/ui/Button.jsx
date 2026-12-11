function Button({
  children,
  variant = 'primary',
  size,
  fullWidth = false,
  className = '',
  type = 'button',
  ...props
}) {
  const classes = [
    'button',
    `button--${variant}`,
    size ? `button--${size}` : '',
    fullWidth ? 'button--full' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <button type={type} className={classes} {...props}>
      {children}
    </button>
  )
}

export default Button
