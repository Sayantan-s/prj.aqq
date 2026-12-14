"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Messenger } from "@/components/messenger/Messenger";
import { AnimatedToastStack } from "@/components/motion/animated-toast-stack";
import { TooltipProvider } from "@/components/motion/tooltip";
import { ViewMode } from "@/lib/bank-feed/enums";
import type { Place } from "@/lib/bank-feed/place";
import { buildRoutineClusters, findClusterPosition } from "@/lib/bank-feed/routine-clusters";
import { cn } from "@/lib/utils";
import { BankFeedActionsProvider } from "../bank-feed-actions";
import { InspectorDrawer } from "../inspector/InspectorDrawer";
import { SyncLogDrawer } from "../sync-log/SyncLogDrawer";
import { ClientSwitcher } from "./ClientSwitcher";
import { FeedError } from "./FeedError";
import { FeedViews } from "./FeedViews";
import { NarrowScreenNotice } from "./NarrowScreenNotice";
import { TopBar } from "./TopBar";
import { useWorkspace } from "./use-workspace";

export function BankFeedWorkspace({ initialPlace }: { initialPlace: Place }) {
  const queryClient = useQueryClient();
  const workspace = useWorkspace(initialPlace);
  const { place, navigate, clients, client, feed, rows, row, log } = workspace;

  const isTable = place.view === ViewMode.Table;
  const isLoading = !client || feed.isPending;
  const loadFailure =
    (clients.isLoadingError ? clients.error : null) ??
    // Until the clients are here, this could be a client that doesn't exist, which fixes itself.
    (client ? feed.failure : null);

  return (
    <TooltipProvider delay={160} skipDelay={300}>
      <BankFeedActionsProvider actions={workspace.actions}>
        <NarrowScreenNotice />
        <div
          className={cn(
            "bg-background text-foreground",
            isTable ? "flex min-h-screen flex-col md:h-screen md:overflow-hidden" : "min-h-screen",
          )}
        >
          <TopBar
            view={place.view}
            onViewChange={(view) => navigate({ view })}
            rowCount={rows.length}
            loading={isLoading}
            onOpenLog={() => log.setIsOpen(true)}
          >
            <ClientSwitcher
              clients={clients.data ?? []}
              activeClient={client}
              loading={clients.isPending}
              onSelect={workspace.selectClient}
            />
          </TopBar>

          <main
            className={cn(
              "mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-4 py-4 sm:px-6",
              isTable && "min-h-0 flex-1",
            )}
          >
            {loadFailure ? (
              <FeedError
                failure={loadFailure}
                onRetry={() => void queryClient.invalidateQueries()}
                onReset={() => void workspace.resetDemo()}
              />
            ) : (
              <FeedViews
                feed={feed}
                client={client}
                place={place}
                rows={rows}
                selectedTransactionId={row.selectedId}
                batchState={workspace.batchState}
                table={workspace.table}
                demoRun={workspace.demoRun}
                onSelectAccount={(account) => navigate({ account })}
              />
            )}
          </main>

          <Overlays workspace={workspace} isLoading={isLoading} />
        </div>
      </BankFeedActionsProvider>
    </TooltipProvider>
  );
}

/** What opens over the feed, whichever view is showing. */
function Overlays({
  workspace,
  isLoading,
}: {
  workspace: ReturnType<typeof useWorkspace>;
  isLoading: boolean;
}) {
  const { place, client, feed, rows, row, selectedRow, chat, log, toasts } = workspace;
  const inspectorOpen = row.openId !== null;

  return (
    <>
      <InspectorDrawer
        transaction={selectedRow}
        account={feed.accounts.find(({ id }) => id === selectedRow?.accountId)}
        clientContactName={client?.contactName ?? "Client"}
        clusterPosition={findClusterPosition(buildRoutineClusters(rows), row.selectedId)}
        open={inspectorOpen}
        onClose={row.close}
      />

      <SyncLogDrawer
        open={log.isOpen}
        onOpenChange={log.setIsOpen}
        onOpenRow={(transactionId) => {
          log.setIsOpen(false);
          workspace.openRow(place.client, transactionId);
        }}
        client={client}
        accounts={feed.accounts}
        transactions={feed.rows}
        logs={feed.logs}
        loading={isLoading}
        logsLoading={feed.logsPending}
      />

      <Messenger
        key={workspace.demoRun}
        activeClientId={place.client}
        open={chat.isOpen}
        chatId={chat.chatId}
        fallbackTopic={chat.topic}
        feedLoading={isLoading}
        onOpenChange={chat.setIsOpen}
        onChatChange={chat.setChatId}
        onNotify={workspace.notifyReply}
        onReview={workspace.openRow}
      />

      <AnimatedToastStack
        toasts={toasts.toasts}
        onDismiss={toasts.dismissToast}
        onPause={toasts.pause}
        onResume={toasts.resume}
        position="top-center"
        sound
        placement="fixed"
        maxVisible={4}
        // Clear of whatever else is in the same corner.
        className={cn(
          "bottom-20 sm:right-6",
          chat.isOpen && "lg:right-[432px] lg:bottom-6",
          inspectorOpen && "lg:right-[584px] lg:bottom-6",
        )}
      />
    </>
  );
}
