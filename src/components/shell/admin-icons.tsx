import type { SVGProps } from "react";

type IconProps = Omit<SVGProps<SVGSVGElement>, "children">;

const commonProps = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.7,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
  focusable: false,
};

export function OverviewIcon(props: IconProps) {
  return (
    <svg {...commonProps} {...props}>
      <rect x="4" y="4" width="6" height="6" rx="1" />
      <rect x="14" y="4" width="6" height="6" rx="1" />
      <rect x="4" y="14" width="6" height="6" rx="1" />
      <rect x="14" y="14" width="6" height="6" rx="1" />
    </svg>
  );
}

export function ProductsIcon(props: IconProps) {
  return (
    <svg {...commonProps} {...props}>
      <path d="M5 8.5 12 5l7 3.5v7L12 19l-7-3.5z" />
      <path d="m5 8.5 7 3.5 7-3.5" />
      <path d="M12 12v7" />
    </svg>
  );
}

export function CategoriesIcon(props: IconProps) {
  return (
    <svg {...commonProps} {...props}>
      <path d="M4.8 6.5v5.8l7.2 7.2 7.5-7.5-7.2-7.2H6.5a1.7 1.7 0 0 0-1.7 1.7Z" />
      <circle cx="9" cy="9" r="1.25" />
    </svg>
  );
}

export function IngredientsIcon(props: IconProps) {
  return (
    <svg {...commonProps} {...props}>
      <path d="M19.2 4.8C12.5 5 7.5 7.8 6 12.5c-1 3.2.4 5.9 2.7 6.7 2.4.9 5-.5 6.4-3.2 1.5-3 2.3-6.6 4.1-11.2Z" />
      <path d="M5.3 20c2.2-4.8 5.3-8.1 9.5-10.3" />
    </svg>
  );
}

export function SecurityIcon(props: IconProps) {
  return (
    <svg {...commonProps} {...props}>
      <path d="M12 3.6l6.2 2.3v5.3c0 3.9-2.5 7.2-6.2 8.6-3.7-1.4-6.2-4.7-6.2-8.6V5.9Z" />
      <path d="m9.4 11.9 1.9 1.9 3.4-3.6" />
    </svg>
  );
}

export function MenuIcon(props: IconProps) {
  return (
    <svg {...commonProps} {...props}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <svg {...commonProps} {...props}>
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  );
}
