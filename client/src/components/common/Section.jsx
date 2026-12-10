import { cn } from '../../utils/cn';

export function Section({
  children,
  className,
  id,
  variant = 'default',
  ...props
}) {
  const variants = {
    default: 'section',
    narrow: 'section px-4 md:px-6 lg:px-8 max-w-6xl mx-auto',
    full: 'section w-full',
    compact: 'py-10 md:py-16 lg:py-20',
  };

  return (
    <section
      id={id}
      className={cn(variants[variant], className)}
      {...props}
    >
      {children}
    </section>
  );
}

export function SectionHeader({
  title,
  subtitle,
  className,
  align = 'center',
  ...props
}) {
  const alignClasses = {
    center: 'text-center',
    left: 'text-left',
    right: 'text-right',
  };

  return (
    <header className={cn('section-title', alignClasses[align], className)} {...props}>
      {title && <h2 className="section-title-main">{title}</h2>}
      {subtitle && <p className="section-title-sub">{subtitle}</p>}
    </header>
  );
}

export function Container({ children, className, size = 'default', ...props }) {
  const sizes = {
    default: 'container',
    narrow: 'container max-w-3xl',
    wide: 'container max-w-7xl',
    full: 'w-full px-4 md:px-6 lg:px-8',
  };

  return (
    <div className={cn(sizes[size], className)} {...props}>
      {children}
    </div>
  );
}