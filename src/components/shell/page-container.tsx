import type { ReactNode } from "react";

interface PageContainerProps {
  readonly children: ReactNode;
  readonly className?: string;
}

export function PageContainer({ children, className = "" }: PageContainerProps) {
  return <div className={["nash-content-frame", className].filter(Boolean).join(" ")}>{children}</div>;
}
