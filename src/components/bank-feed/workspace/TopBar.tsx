"use client";

import { Database, Kanban, Table2 } from "lucide-react";
import { Button } from "@/components/motion/button/base";
import { Tabs, TabsList, TabsTrigger } from "@/components/motion/tabs";
import { CountSlot } from "@/components/shared/Skeleton";
import { ViewMode } from "@/lib/bank-feed/enums";

interface TopBarProps {
  view: ViewMode;
  onViewChange: (view: ViewMode) => void;
  rowCount: number;
  loading: boolean;
  onOpenLog: () => void;
  /** The client switcher. */
  children: React.ReactNode;
}

/**
 * Every control is 32px tall with the same corners, and none is sized by the client's data, so
 * changing clients moves nothing.
 */
export function TopBar({ children, ...controls }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 shrink-0 border-b border-border bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:flex-nowrap">
        <div className="flex w-full flex-wrap items-center gap-3 sm:flex-nowrap lg:w-auto lg:max-w-[616px] lg:min-w-0 lg:flex-1">
          <Brand />
          <div className="hidden h-6 w-px shrink-0 bg-border sm:block" />
          {children}
        </div>
        <ViewControls {...controls} />
      </div>
    </header>
  );
}

function Brand() {
  return (
    <div className="flex shrink-0 items-center gap-2.5">
      <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground shadow-xs">
        A
      </div>
      <div>
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-semibold tracking-tight text-foreground">Aqqrue</span>
          <span className="rounded border border-border bg-card px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
            Bank Feed
          </span>
        </div>
        <p className="text-[11px] whitespace-nowrap text-muted-foreground">
          Every bank line, accounted for.
        </p>
      </div>
    </div>
  );
}

function ViewControls({
  view,
  onViewChange,
  rowCount,
  loading,
  onOpenLog,
}: Omit<TopBarProps, "children">) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Tabs
        value={view}
        onValueChange={(chosen) => onViewChange(chosen as ViewMode)}
        variant="segment"
        className="min-w-0"
      >
        <TabsList className="rounded-lg text-muted-foreground">
          <TabsTrigger
            value={ViewMode.Kanban}
            icon={<Kanban className="size-3.5" />}
            className="h-7 rounded-md px-2.5 py-0 text-xs"
            indicatorClassName="rounded-md!"
          >
            Exception Kanban
          </TabsTrigger>
          <TabsTrigger
            value={ViewMode.Table}
            icon={<Table2 className="size-3.5" />}
            className="h-7 rounded-md px-2.5 py-0 text-xs"
            indicatorClassName="rounded-md!"
          >
            Feed Table <CountSlot value={rowCount} loading={loading} />
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <Button
        variant="secondary"
        size="sm"
        onClick={onOpenLog}
        className="h-8 w-[130px] shrink-0 rounded-lg"
      >
        <Database className="size-3.5" />
        QBO Sync Log
      </Button>
    </div>
  );
}
