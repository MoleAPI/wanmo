"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ReactNode } from "react";

/** Code samples, one tab each. The first tab is the default, so callers put
 *  the most relevant SDK first (Anthropic for Claude models). */
export function CodeExamplesTabs(props: {
  tabs: { id: string; label: string; node: ReactNode }[];
}) {
  const first = props.tabs[0]?.id;
  if (!first) return null;
  return (
    <Tabs defaultValue={first}>
      <TabsList variant="line" className="max-w-full overflow-x-auto">
        {props.tabs.map((tab) => (
          <TabsTrigger key={tab.id} value={tab.id}>
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {props.tabs.map((tab) => (
        <TabsContent key={tab.id} value={tab.id} keepMounted>
          {tab.node}
        </TabsContent>
      ))}
    </Tabs>
  );
}
