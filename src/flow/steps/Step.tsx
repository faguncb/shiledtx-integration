import type { ReactNode } from "react";

export function Step({
  n,
  title,
  why,
  children,
}: {
  n: string;
  title: string;
  why: string;
  children: ReactNode;
}) {
  return (
    <li className="step">
      <header className="step-heading">
        <span className="step-index">{n}</span>
        <div>
          <h2>{title}</h2>
          <p>{why}</p>
        </div>
      </header>
      <div className="step-body">{children}</div>
    </li>
  );
}
