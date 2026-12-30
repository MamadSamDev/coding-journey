"use client";

import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface SectionHeadingProps {
  icon: LucideIcon;
  eyebrow: string;
  title: string;
  description?: string;
  align?: "center" | "start";
}

export function SectionHeading({
  icon: Icon,
  eyebrow,
  title,
  description,
  align = "center",
}: SectionHeadingProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        "mb-10 flex flex-col gap-3",
        align === "center" ? "items-center text-center" : "items-start text-start"
      )}
    >
      <span className="inline-flex items-center gap-2 rounded-full glass px-4 py-1.5 text-xs font-medium text-brand-soft dark:text-brand-soft">
        <Icon className="size-3.5" aria-hidden="true" />
        {eyebrow}
      </span>
      <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight">
        {title}
      </h2>
      {description ? (
        <p className="max-w-2xl text-sm md:text-base text-muted-foreground leading-7">
          {description}
        </p>
      ) : null}
    </motion.div>
  );
}
