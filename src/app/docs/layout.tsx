import { DocsLayout } from "fumadocs-ui/layouts/docs";
import type { ReactNode } from "react";

import { baseOptions } from "@/lib/layout.shared";
import { source } from "@/lib/source";

type DocsLayoutParams = {
  children: ReactNode;
};

export default function DocsLayoutComponent({
  children,
}: Readonly<DocsLayoutParams>) {
  const tree = source.pageTree;

  return (
    <DocsLayout
      tree={tree}
      {...baseOptions()}
      nav={{
        ...baseOptions().nav,
      }}
      themeSwitch={{
        enabled: false,
      }}
      sidebar={{
        enabled: true,
        tabs: false,
        defaultOpenLevel: Infinity,
      }}
    >
      {children}
    </DocsLayout>
  );
}
