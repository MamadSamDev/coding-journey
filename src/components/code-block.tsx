"use client";

import { memo, useEffect, useMemo, useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

/* استایل VS Code Dark Plus — با بارگذاری تنبل برای بهینه‌سازی حجم باندل اولیه */
let highlighterPromise: Promise<React.ComponentType<Record<string, unknown>>> | null = null;

async function loadHighlighter() {
  if (!highlighterPromise) {
    highlighterPromise = (async () => {
      const mod = await import("react-syntax-highlighter");
      const Prism = (mod as unknown as { Prism?: React.ComponentType<Record<string, unknown>> }).Prism;
      if (!Prism) throw new Error("highlighter unavailable");
      return Prism;
    })();
  }
  return highlighterPromise;
}

async function loadTheme() {
  const styles = await import("react-syntax-highlighter/dist/esm/styles/prism");
  return (styles as { vscDarkPlus?: Record<string, React.CSSProperties> }).vscDarkPlus ?? {};
}

const FALLBACK_THEME: Record<string, React.CSSProperties> = {
  "code[class*='language-']": { color: "#d6dcff", background: "transparent" },
};

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

interface CodeBlockProps {
  code: string;
  language?: string;
  showLineNumbers?: boolean;
  showCopy?: boolean;
  className?: string;
}

function CodeBlockInner({
  code,
  language = "javascript",
  showLineNumbers = true,
  showCopy = true,
  className,
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const [Highlighter, setHighlighter] = useState<React.ComponentType<Record<string, unknown>> | null>(null);
  const [theme, setTheme] = useState<Record<string, React.CSSProperties>>(FALLBACK_THEME);

  useEffect(() => {
    let alive = true;
    loadHighlighter()
      .then((C) => {
        if (alive) setHighlighter(() => C);
      })
      .catch(() => undefined);
    loadTheme()
      .then((t) => {
        if (alive && t && Object.keys(t).length > 0) setTheme(t);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const lineCount = useMemo(() => code.split("\n").length, [code]);

  const onCopy = async () => {
    const ok = await copyToClipboard(code);
    if (ok) {
      setCopied(true);
      toast.success("کد در کلیپ‌بورد کپی شد");
      setTimeout(() => setCopied(false), 1600);
    } else {
      toast.error("کپی انجام نشد؛ لطفاً دستی انتخاب و کپی کنید");
    }
  };

  return (
    <div
      dir="ltr"
      className={cn(
        "relative rounded-xl overflow-hidden border border-white/8 bg-[#0d1022]/90",
        className
      )}
    >
      {showCopy && (
        <button
          type="button"
          onClick={onCopy}
          aria-label="کپی کد"
          className="absolute top-2.5 end-2.5 z-10 inline-flex items-center gap-1.5 rounded-lg glass px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:border-brand-500/40 transition-colors"
        >
          {copied ? (
            <Check className="size-3.5 text-emerald-400" aria-hidden="true" />
          ) : (
            <Copy className="size-3.5" aria-hidden="true" />
          )}
          {copied ? "کپی شد" : "کپی"}
        </button>
      )}

      <div className="flex overflow-x-auto slim-scroll text-start">
        {showLineNumbers && (
          <div
            aria-hidden="true"
            className="select-none py-3.5 ps-4 pe-3 text-[12.5px] leading-6 font-mono text-white/25 border-e border-white/8 shrink-0"
          >
            {Array.from({ length: lineCount }, (_, i) => (
              <div key={i}>{i + 1}</div>
            ))}
          </div>
        )}
        <div className="py-3.5 px-4 flex-1 min-w-0 font-mono text-[12.5px] leading-6">
          {Highlighter ? (
            <Highlighter
              language={language}
              style={theme}
              wrapLongLines={false}
              showLineNumbers={false}
              codeTagProps={{ style: { fontFamily: "inherit", background: "transparent" } }}
            >
              {code}
            </Highlighter>
          ) : (
            <pre className="m-0 font-mono text-[12.5px] leading-6 text-[#d6dcff] whitespace-pre">
              <code>{code}</code>
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}

export const CodeBlock = memo(CodeBlockInner);
