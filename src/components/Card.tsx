import React from 'react';
import { motion, HTMLMotionProps } from 'motion/react';

export type CardVariant = 'orange' | 'blue' | 'green' | 'purple' | 'yellow' | 'pink' | 'dark';

interface CardProps extends HTMLMotionProps<'div'> {
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
  variant?: CardVariant;
  isSlant?: boolean;
}

const Card: React.FC<CardProps> = ({
  children,
  className = '',
  innerClassName = '',
  variant = 'dark',
  isSlant = false,
  ...props
}) => {
  const getBackgroundAsset = () => {
    if (isSlant) {
      if (variant === 'orange') return '/assets/slant-orange-bg.svg';
      return '/assets/slant-purple-bg.svg';
    }
    if (variant === 'blue') return '/assets/bg-blue.svg';
    if (variant === 'purple') return '/assets/bg-purple.svg';
    if (variant === 'yellow') return '/assets/bg-yellow.svg';
    return null;
  };

  const bgAsset = getBackgroundAsset();

  const variantBg: Record<CardVariant, string> = {
    orange: 'bg-kapoww-orange',
    blue: 'bg-kapoww-blue',
    green: 'bg-kapoww-green',
    purple: 'bg-kapoww-purple-dark',
    yellow: 'bg-kapoww-warning',
    pink: 'bg-kapoww-pink',
    dark: 'bg-[#1D1333]',
  };

  const variantShadow: Record<CardVariant, string> = {
    orange: 'shadow-[0_8px_0_0_#C96D00]',
    blue: 'shadow-[0_8px_0_0_#1A8278]',
    green: 'shadow-[0_8px_0_0_#3F7F00]',
    purple: 'shadow-[0_8px_0_0_#4E187C]',
    yellow: 'shadow-[0_8px_0_0_#C7A600]',
    pink: 'shadow-[0_8px_0_0_#A60046]',
    dark: 'shadow-[0_8px_0_0_rgba(0,0,0,0.45)]',
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className={`
        relative rounded-2xl sm:rounded-[2rem] border-[3px] sm:border-[5px] border-white overflow-hidden
        ${variantBg[variant]}
        ${variantShadow[variant]}
        ${className}
      `}
      {...props}
    >
      {bgAsset && (
        <div
          className="absolute inset-0 pointer-events-none opacity-95"
          style={{
            backgroundImage: `url(${bgAsset})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        />
      )}

      {/* Subtle Halftone Texture */}
      <div
        className="absolute inset-0 opacity-[0.06] pointer-events-none z-10"
        style={{
          backgroundImage: 'url(/assets/halftone.svg)',
          backgroundSize: '140px',
        }}
      />

      {/* Soft Top Highlight */}
      <div className="absolute inset-x-0 top-0 h-16 bg-linear-to-b from-white/15 to-transparent pointer-events-none z-10" />

      <div className={`relative z-20 w-full h-full p-4 sm:p-6 ${innerClassName}`}>
        {children}
      </div>
    </motion.div>
  );
};

export default Card;
