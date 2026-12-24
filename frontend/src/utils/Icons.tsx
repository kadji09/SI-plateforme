import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement> & { size?: number };

const base = (size: number, vb: number): SVGProps<SVGSVGElement> => ({
  width: size,
  height: size,
  viewBox: `0 0 ${vb} ${vb}`,
  'aria-hidden': true,
});
const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8 } as const;

export const Caret = ({ size = 12, className, ...r }: P) => (
  <svg {...base(size, 12)} fill="none" stroke="currentColor" strokeWidth={2} className={className} {...r}>
    <path d="M2 4l4 4 4-4" />
  </svg>
);

export const ThemeIcon = ({ size = 18, ...r }: P) => (
  <svg {...base(size, 20)} {...r}>
    <circle cx="10" cy="10" r="7.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
    <path d="M10 2.5a7.5 7.5 0 0 1 0 15z" fill="currentColor" />
  </svg>
);

export const SearchIcon = ({ size = 18, ...r }: P) => (
  <svg {...base(size, 20)} {...line} {...r}>
    <circle cx="9" cy="9" r="6" />
    <path d="M14 14l4 4" />
  </svg>
);

export const BackIcon = ({ size = 14, ...r }: P) => (
  <svg {...base(size, 16)} fill="none" stroke="currentColor" strokeWidth={2} style={{ marginRight: 6 }} {...r}>
    <path d="M10 3L5 8l5 5" />
  </svg>
);

export const ExpandIcon = ({ size = 14, ...r }: P) => (
  <svg {...base(size, 16)} {...line} {...r}>
    <path d="M3 6V3h3M13 6V3h-3M3 10v3h3M13 10v3h-3" />
  </svg>
);

export const ExternalIcon = ({ size = 16, ...r }: P) => (
  <svg {...base(size, 16)} {...line} {...r}>
    <path d="M6 3H3v10h10v-3M9 3h4v4M13 3L7 9" />
  </svg>
);

export const RefreshIcon = ({ size = 14, ...r }: P) => (
  <svg {...base(size, 16)} {...line} {...r}>
    <path d="M13 8a5 5 0 1 1-1.5-3.5M13 2v3h-3" />
  </svg>
);

export const CloseIcon = ({ size = 12, ...r }: P) => (
  <svg {...base(size, 16)} fill="none" stroke="currentColor" strokeWidth={2} {...r}>
    <path d="M3 3l10 10M13 3L3 13" />
  </svg>
);

/* pictogrammes de la sidebar */
export const CatalogueIcon = ({ size = 18, ...r }: P) => (
  <svg {...base(size, 20)} {...line} {...r}>
    <path d="M4 4h12v14H4zM8 4v14" />
  </svg>
);
export const UsersIcon = ({ size = 18, ...r }: P) => (
  <svg {...base(size, 20)} {...line} {...r}>
    <circle cx="9" cy="7" r="3" />
    <path d="M3 18c0-3 3-5 6-5s6 2 6 5" />
  </svg>
);
export const JournalIcon = ({ size = 18, ...r }: P) => (
  <svg {...base(size, 20)} {...line} {...r}>
    <path d="M5 4h10M5 9h10M5 14h10" />
  </svg>
);
export const LogoutIcon = ({ size = 18, ...r }: P) => (
  <svg {...base(size, 20)} {...line} {...r}>
    <path d="M9 4H4v12h5M11 7l4 3-4 3M7 10h8" />
    <path d="M13 3h4v14h-4" />
  </svg>
);
