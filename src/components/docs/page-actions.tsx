"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";
import { buttonVariants } from "fumadocs-ui/components/ui/button";

export function MarkdownCopyButton({ markdownUrl }: { markdownUrl: string }) {
  const [checked, setChecked] = useState(false);
  const [isLoading, setLoading] = useState(false);
  const checkedTimeout = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(
    () => () => {
      if (checkedTimeout.current) clearTimeout(checkedTimeout.current);
    },
    [],
  );

  async function copyMarkdown() {
    setLoading(true);

    try {
      const response = await fetch(markdownUrl);
      if (!response.ok) {
        throw new Error(`Markdown request failed with ${response.status}`);
      }

      await navigator.clipboard.writeText(await response.text());
      setChecked(true);
      if (checkedTimeout.current) clearTimeout(checkedTimeout.current);
      checkedTimeout.current = setTimeout(() => setChecked(false), 1500);
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      disabled={isLoading}
      className={cn(
        buttonVariants({
          color: "secondary",
          size: "sm",
          className: "gap-2 [&_svg]:size-3.5 [&_svg]:text-fd-muted-foreground",
        }),
      )}
      onClick={() => void copyMarkdown()}
    >
      {checked ? <Check /> : <Copy />}
      Copy Markdown
    </button>
  );
}
