import { forwardRef } from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../utils/cn';

const Card = forwardRef(
  (
    {
      children,
      className,
      variant = 'base',
      hover = false,
      padding = 'none',
      as: Component = 'div',
      ...props
    },
    ref
  ) => {
    const variants = {
      base: 'card-base',
      hover: 'card-hover',
      glass: 'glass rounded-xl border border-border/50',
      glassStrong: 'glass-strong rounded-xl',
    };

    const paddings = {
      none: '',
      sm: 'p-4',
      base: 'p-6',
      lg: 'p-8',
    };

    return (
      <motion.div
        ref={ref}
        as={Component}
        className={cn(variants[variant], paddings[padding], className)}
        whileHover={hover ? { y: -4, boxShadow: 'var(--shadow-glow)' } : {}}
        transition={{ duration: 0.3, ease: 'easeOut' }}
        {...props}
      >
        {children}
      </motion.div>
    );
  }
);

Card.displayName = 'Card';

export const CardHeader = forwardRef(
  ({ children, className, ...props }, ref) => (
    <div ref={ref} className={cn('mb-4', className)} {...props}>
      {children}
    </div>
  )
);
CardHeader.displayName = 'CardHeader';

export const CardTitle = forwardRef(
  ({ children, className, ...props }, ref) => (
    <h3 ref={ref} className={cn('text-xl font-semibold text-text', className)} {...props}>
      {children}
    </h3>
  )
);
CardTitle.displayName = 'CardTitle';

export const CardDescription = forwardRef(
  ({ children, className, ...props }, ref) => (
    <p ref={ref} className={cn('text-muted-text text-sm mt-1', className)} {...props}>
      {children}
    </p>
  )
);
CardDescription.displayName = 'CardDescription';

export const CardContent = forwardRef(
  ({ children, className, ...props }, ref) => (
    <div ref={ref} className={cn(className)} {...props}>
      {children}
    </div>
  )
);
CardContent.displayName = 'CardContent';

export const CardFooter = forwardRef(
  ({ children, className, ...props }, ref) => (
    <div ref={ref} className={cn('mt-4 pt-4 border-t border-border/50 flex items-center gap-3', className)} {...props}>
      {children}
    </div>
  )
);
CardFooter.displayName = 'CardFooter';

export { Card };