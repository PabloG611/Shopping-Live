import type { HTMLAttributes, ReactNode } from "react";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padding?: "none" | "sm" | "md";
  children: ReactNode;
}

export function Card({ padding = "md", className = "", children, ...rest }: CardProps) {
  return (
    <div className={`sl-card sl-card--pad-${padding} ${className}`} {...rest}>
      {children}
    </div>
  );
}
