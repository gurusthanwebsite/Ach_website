import React from "react";
import { cn } from "@/lib/utils";

interface InfoCardProps {
  icon?: React.ReactNode;
  title: string;
  subtitle?: string;
  description: string;
  badge?: string;
  className?: string;
  children?: React.ReactNode;
}

export function InfoCard({
  icon,
  title,
  subtitle,
  description,
  badge,
  className,
  children,
}: InfoCardProps) {
  return (
    <div
      className={cn(
        "group relative bg-spiritual-ivory p-8 rounded-sm border border-spiritual-gold/25 shadow-sm hover:shadow-sacred transition-all duration-500 hover:-translate-y-1 flex flex-col justify-between",
        className
      )}
    >
      <div>
        <div className="flex items-center justify-between mb-6">
          {icon && (
            <div className="w-12 h-12 rounded-full bg-spiritual-gold/15 text-spiritual-goldDark flex items-center justify-center transition-colors duration-300 group-hover:bg-spiritual-gold group-hover:text-spiritual-charcoal">
              {icon}
            </div>
          )}
          {badge && (
            <span className="text-[11px] font-semibold tracking-wider uppercase px-2.5 py-1 rounded bg-spiritual-sand/40 text-spiritual-earth border border-spiritual-sand">
              {badge}
            </span>
          )}
        </div>

        {subtitle && (
          <p className="text-xs uppercase tracking-widest text-spiritual-goldDark font-medium mb-1">
            {subtitle}
          </p>
        )}

        <h3 className="text-2xl font-serif text-spiritual-earth mb-3 group-hover:text-spiritual-forest transition-colors">
          {title}
        </h3>

        <p className="text-spiritual-earth/80 text-sm md:text-base leading-relaxed font-light">
          {description}
        </p>
      </div>

      {children && <div className="mt-6 pt-6 border-t border-spiritual-sand/40">{children}</div>}
    </div>
  );
}
