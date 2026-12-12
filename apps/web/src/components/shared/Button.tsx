import React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  href?: string;
  variant?: "primary" | "secondary" | "outline" | "gold" | "text";
  size?: "sm" | "md" | "lg";
  children: React.ReactNode;
  className?: string;
}

export function Button({
  href,
  variant = "primary",
  size = "md",
  children,
  className,
  ...props
}: ButtonProps) {
  const baseStyles =
    "inline-flex items-center justify-center font-medium tracking-wider uppercase transition-all duration-300 rounded-sm cursor-pointer active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-spiritual-gold/60 focus-visible:ring-offset-2 focus-visible:ring-offset-spiritual-ivory disabled:opacity-50 disabled:pointer-events-none";

  const sizeStyles = {
    sm: "text-xs px-4 py-2 tracking-widest",
    md: "text-xs md:text-sm px-6 py-3 tracking-widest",
    lg: "text-sm md:text-base px-8 py-4 tracking-widest",
  };

  const variantStyles = {
    primary:
      "bg-spiritual-earth text-spiritual-ivory hover:bg-spiritual-forest hover:shadow-sacred border border-spiritual-earth",
    secondary:
      "bg-spiritual-forest text-spiritual-ivory hover:bg-spiritual-earth hover:shadow-sacred border border-spiritual-forest",
    outline:
      "border border-spiritual-earth text-spiritual-earth hover:bg-spiritual-earth hover:text-spiritual-ivory",
    gold:
      "bg-spiritual-gold text-spiritual-charcoal hover:bg-spiritual-goldDark hover:text-spiritual-ivory font-semibold shadow-sm hover:shadow-gold-glow",
    text:
      "text-spiritual-goldDark hover:text-spiritual-earth underline-offset-8 hover:underline p-0",
  };

  const combinedClasses = cn(baseStyles, sizeStyles[size], variantStyles[variant], className);

  if (href) {
    return (
      <Link href={href} className={combinedClasses}>
        {children}
      </Link>
    );
  }

  return (
    <button className={combinedClasses} {...props}>
      {children}
    </button>
  );
}
