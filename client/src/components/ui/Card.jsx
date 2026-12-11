function Card({
  as: Component = 'section',
  children,
  interactive = false,
  className = '',
  ...props
}) {
  const classes = [
    'card',
    interactive ? 'card--interactive' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <Component className={classes} {...props}>
      {children}
    </Component>
  )
}

export default Card
