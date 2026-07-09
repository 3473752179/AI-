import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

interface SectionCardProps {
  title: string;
  description?: string;
  className?: string;
  children: ReactNode;
}

export function SectionCard({ title, description, className, children }: SectionCardProps) {
  return (
    <section className={cn("rounded-[28px] border border-white/10 bg-white/5 p-5 shadow-lg shadow-black/10", className)}>
      <div className="mb-5">
        <h3 className="text-lg font-semibold text-white">{title}</h3>
        {description ? <p className="mt-2 text-sm leading-6 text-slate-300">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}
