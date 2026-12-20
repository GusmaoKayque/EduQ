import React from 'react';

interface IconProps {
  name: string;
  size?: number;
  filled?: boolean;
  className?: string;
  label?: string;
}

export const Icon: React.FC<IconProps> = ({
  name,
  size = 22,
  filled = false,
  className = '',
  label,
}) => {
  return (
    <span
      className={`material-symbols-outlined shrink-0 ${filled ? 'icon-filled' : ''} ${className}`}
      style={{ fontSize: `${size}px` }}
      aria-hidden={label ? undefined : true}
      aria-label={label}
    >
      {name}
    </span>
  );
};
