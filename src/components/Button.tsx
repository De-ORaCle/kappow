import React from 'react';
import { motion } from 'motion/react';
import { useSound } from '../hooks/useSound';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'success' | 'outline' | 'purple' | 'pink';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
}

const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  onClick,
  disabled,
  type = 'button',
  ...props
}) => {
  const { playSound } = useSound();

  const handlePointerDown = () => {
    if (!disabled) playSound('click');
  };

  const variants = {
    primary: 'game-button-3d',
    secondary: 'game-button-blue-3d',
    success: 'game-button-success-3d',
    pink: 'game-button-pink-3d',
    purple: 'game-button-purple-3d',
    outline: 'game-button-outline-3d',
  };

  const sizes = {
    xs: 'px-3 py-1.5 text-xs',
    sm: 'px-4 py-2 text-xs sm:text-sm',
    md: 'px-5 py-2.5 sm:px-7 sm:py-3.5 text-sm sm:text-base',
    lg: 'px-5 py-3 sm:px-8 sm:py-4 text-base sm:text-xl',
  };

  const textShadowClass =
    variant === 'success' ? '' : 'drop-shadow-[0_2px_0_rgba(0,0,0,0.3)]';

  return (
    <motion.button
      type={type}
      whileHover={!disabled ? { scale: 1.01 } : {}}
      whileTap={!disabled ? { scale: 0.98 } : {}}
      onPointerDown={handlePointerDown}
      onClick={onClick}
      disabled={disabled}
      className={`
        game-button-base
        ${variants[variant]}
        ${sizes[size]}
        ${fullWidth ? 'w-full' : ''}
        ${disabled ? 'opacity-50 cursor-not-allowed grayscale pointer-events-none' : ''}
        overflow-hidden
        ${className}
      `}
      {...props}
    >
      {!disabled && variant !== 'outline' && (
        <div
          className="absolute inset-0 pointer-events-none z-10"
          style={{
            background:
              'linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 45%)',
          }}
        />
      )}

      <span className={`relative z-20 flex items-center justify-center gap-2 ${textShadowClass}`}>
        {children}
      </span>
    </motion.button>
  );
};

export default Button;
