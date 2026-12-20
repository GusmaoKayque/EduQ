import React, { useId } from 'react';

interface EduQLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const EduQLogo: React.FC<EduQLogoProps> = ({ size = 'md', className = '' }) => {
  const uid = useId().replace(/:/g, '');
  const ringGradId = `eduq-ring-${uid}`;
  const tailGradId = `eduq-tail-${uid}`;
  const ringClipId = `eduq-ring-clip-${uid}`;

  const heightClass =
    size === 'lg' ? 'h-[60px]' : size === 'sm' ? 'h-[28px]' : 'h-[36px]';

  return (
    <div className={`inline-flex items-center select-none ${className}`}>
      <svg
        viewBox="0 0 720 232"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="EduQ"
        className={`${heightClass} w-auto shrink-0 text-on-surface`}
      >
        <title>EduQ</title>
        <defs>
          <linearGradient
            id={ringGradId}
            x1="560"
            y1="8"
            x2="628"
            y2="218"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#DF8BFF" />
            <stop offset="38%" stopColor="#A947FF" />
            <stop offset="78%" stopColor="#7C1DF7" />
            <stop offset="100%" stopColor="#6510DE" />
          </linearGradient>
          <linearGradient
            id={tailGradId}
            x1="598"
            y1="126"
            x2="696"
            y2="220"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#CC73FF" />
            <stop offset="55%" stopColor="#9432FC" />
            <stop offset="100%" stopColor="#7A1CF5" />
          </linearGradient>
          <clipPath id={ringClipId}>
            <path
              fillRule="evenodd"
              clipRule="evenodd"
              d="M593 5C656.5 5 708 52 708 110C708 168 656.5 215 593 215C529.5 215 478 168 478 110C478 52 529.5 5 593 5ZM593 51C557.6 51 529 77.4 529 110C529 142.6 557.6 169 593 169C628.4 169 657 142.6 657 110C657 77.4 628.4 51 593 51Z"
            />
          </clipPath>
        </defs>

        {/* E */}
        <path
          fill="currentColor"
          d="M32 29H154C159.5 29 164 33.5 164 39V54C164 59.5 159.5 64 154 64H57C53.7 64 51 66.7 51 70V89C51 92.3 53.7 95 57 95H136C141.5 95 146 99.5 146 105V120C146 125.5 141.5 130 136 130H57C53.7 130 51 132.7 51 136V156C51 159.3 53.7 162 57 162H153C158.5 162 163 166.5 163 172V187C163 192.5 158.5 197 153 197H32C16.5 197 4 184.5 4 169V57C4 41.5 16.5 29 32 29Z"
        />

        {/* d */}
        <path
          fill="currentColor"
          fillRule="evenodd"
          clipRule="evenodd"
          d="M284 29H312C316.4 29 320 32.6 320 37V192C320 196.4 316.4 200 312 200H286C282.3 200 279.1 197.4 278.4 193.8L277.6 190.2C266.8 197 253.8 201 239.5 201C198.4 201 165 170.8 165 133.5C165 96.2 198.4 66 239.5 66C253.5 66 266.3 69.8 276 76.2V37C276 32.6 279.6 29 284 29ZM242 101C222.7 101 207 115.6 207 133.5C207 151.4 222.7 166 242 166C261.3 166 277 151.4 277 133.5C277 115.6 261.3 101 242 101Z"
        />

        {/* u */}
        <path
          fill="currentColor"
          d="M343 68H369C373.4 68 377 71.6 377 76V134C377 152.2 387.8 165 402 165C416.2 165 427 152.2 427 134V76C427 71.6 430.6 68 435 68H461C465.4 68 469 71.6 469 76V192C469 196.4 465.4 200 461 200H436C432.1 200 428.8 197.2 428.1 193.4L427.6 190.4C417.6 197.2 405.4 201 392 201C359.5 201 335 177.2 335 141V76C335 71.6 338.6 68 343 68Z"
        />

        {/* Q ring */}
        <path
          fill={`url(#${ringGradId})`}
          fillRule="evenodd"
          clipRule="evenodd"
          d="M593 5C656.5 5 708 52 708 110C708 168 656.5 215 593 215C529.5 215 478 168 478 110C478 52 529.5 5 593 5ZM593 51C557.6 51 529 77.4 529 110C529 142.6 557.6 169 593 169C628.4 169 657 142.6 657 110C657 77.4 628.4 51 593 51Z"
        />

        {/* Subtle shadow cast by Q tail onto Q ring */}
        <g clipPath={`url(#${ringClipId})`} opacity="0.32">
          <rect
            x="576"
            y="148"
            width="142"
            height="48"
            rx="10"
            fill="#1A0047"
            transform="rotate(42 647 172) translate(0 7)"
          />
        </g>

        {/* Q tail */}
        <rect
          x="577"
          y="149"
          width="140"
          height="46"
          rx="9"
          fill={`url(#${tailGradId})`}
          transform="rotate(42 647 172)"
        />
      </svg>
    </div>
  );
};
