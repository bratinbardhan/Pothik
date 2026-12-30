import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

export interface FloatingPlannerBarProps {
  header?: ReactNode;
  children: ReactNode;
  vibeSlot?: ReactNode;
  className?: string;
  id?: string;
  dataTestId?: string;
}

export function FloatingPlannerBar({
  header,
  children,
  vibeSlot,
  className,
  id,
  dataTestId = "floating-planner-bar",
}: FloatingPlannerBarProps) {
  return (
    <section
      id={id}
      data-testid={dataTestId}
      aria-label="Corridor and trip parameters"
      className={cn(
        "pothik-card-floating relative z-20 mx-auto -mt-6 w-[calc(100%-0.5rem)] max-w-5xl scroll-mt-24 rounded-[24px] p-4 sm:-mt-10 sm:w-[calc(100%-2rem)] sm:rounded-[28px] sm:p-6 lg:-mt-12 lg:p-7 print:mt-0 print:w-full print:max-w-none print:rounded-none print:border print:border-[#D8D2C5] print:bg-[#FFFFFF] print:shadow-none",
        className
      )}
    >
      {header ? (
        <div className="mb-4 border-b border-[color:var(--pothik-hairline)] pb-4 sm:mb-5">
          {header}
        </div>
      ) : null}

      <div className="min-w-0">{children}</div>

      {vibeSlot ? <div className="mt-4 min-w-0 sm:mt-5">{vibeSlot}</div> : null}
    </section>
  );
}
