import { forwardRef } from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../utils/cn';

const Button = forwardRef(
  (
    {
      children,
      variant = 'primary',
      size = 'base',
      className,
      disabled,
      loading,
      leftIcon,
      rightIcon,
      fullWidth,
      type = 'button',
      asChild = false,
      ...props
    },
    ref
  ) => {
    const variants = {
      primary: 'btn-primary',
      secondary: 'btn-secondary',
      outline: 'btn-outline',
      ghost: 'btn-ghost',
    };

    const sizes = {
      sm: 'btn-sm',
      base: '',
      lg: 'btn-lg',
    };

    const baseClassName = cn(
      'btn-base',
      variants[variant],
      sizes[size],
      fullWidth && 'w-full',
      className
    );

    const animations = {
      whileHover: { scale: !disabled && !loading ? 1.02 : 1 },
      whileTap: { scale: !disabled && !loading ? 0.98 : 1 },
      transition: { type: 'spring', stiffness: 400, damping: 17 },
    };

    const content = loading ? (
      <svg
        className="animate-spin w-5 h-5"
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <circle
          className="opacity-25"
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="4"
        />
        <path
          className="opacity-75"
          fill="currentColor"
          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
        />
      </svg>
    ) : (
      <>
        {leftIcon && <span className="flex-shrink-0" aria-hidden="true">{leftIcon}</span>}
        <span>{children}</span>
        {rightIcon && <span className="flex-shrink-0" aria-hidden="true">{rightIcon}</span>}
      </>
    );

    if (asChild) {
      return (
        <motion.button
          ref={ref}
          type={type}
          disabled={disabled || loading}
          className={baseClassName}
          {...animations}
          {...props}
        >
          {content}
        </motion.button>
      );
    }

    return (
      <motion.button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        className={baseClassName}
        {...animations}
        {...props}
      >
        {content}
      </motion.button>
    );
  }
);

Button.displayName = 'Button';

export { Button };