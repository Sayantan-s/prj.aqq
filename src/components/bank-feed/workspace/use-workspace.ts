import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { type Topic, toTopic } from "@/components/messenger/conversation";
import { useAnimatedToastStack } from "@/components/motion/animated-toast-stack";
import {
  type IncomingMessage,
  listClientsOptions,
  listConversationsQueryKey,
  type ListConversationsResponse,
  unwrap,
} from "@/lib/api";
import { isInAccountFilter } from "@/lib/bank-feed/account";
import { ViewMode } from "@/lib/bank-feed/enums";
import { ALL_ACCOUNTS, DEFAULT_PLACE, type Place } from "@/lib/bank-feed/place";
import { useBankFeed } from "../data/use-bank-feed";
import { usePlace } from "../data/use-place";
import { demoResetToast, failureToast, replyToast, toastId } from "./toasts";
import { useChat } from "./use-chat";
import { useDemoResetShortcut } from "./use-demo-reset-shortcut";
import { useFeedActions } from "./use-feed-actions";
import { useLeaveWhatIsGone } from "./use-leave-what-is-gone";
import { useOpenRow } from "./use-open-row";
import { useTableView } from "./use-table-view";

/** The open client, where the accountant is in it, and how to get somewhere else. */
export function useWorkspace(initialPlace: Place) {
  const queryClient = useQueryClient();
  const [place, navigate] = usePlace(initialPlace);
  const toasts = useAnimatedToastStack({ defaultDuration: 5200, limit: 4 });
  const { showToast, dismissToast } = toasts;

  const clients = useQuery({ ...listClientsOptions(), select: unwrap });
  const client = clients.data?.find(({ id }) => id === place.client);
  const feed = useBankFeed(place.client, (failure) => showToast(failureToast(failure)));

  // Only for this visit. `place` is what is remembered for the next one.
  const row = useOpenRow(place.client, feed.save);
  const chat = useChat(feed.rows, client);
  const table = useTableView();
  const [logOpen, setLogOpen] = useState(false);
  // Changes on reset, to clear what the views and the messenger remember.
  const [demoRun, setDemoRun] = useState(0);
  const selectedRow = feed.rows.find(({ id }) => id === row.selectedId) ?? null;

  const openRow = (clientId: string, transactionId: string) => {
    navigate({ client: clientId });
    row.open(clientId, transactionId);
    chat.setIsOpen(false);
    for (const id of [toastId.reply, toastId.matchPending, toastId.undo]) {
      dismissToast(id(transactionId));
    }
  };
  const openChat = (topic: Topic) => {
    dismissToast(toastId.reply(topic.transactionId));
    row.close();
    chat.show(topic);
  };

  const { actions, batchState } = useFeedActions({
    feed,
    clientId: place.client,
    openRow: { openId: row.openId, open: openRow, close: row.close },
    toaster: { show: showToast, dismiss: dismissToast },
    askClient: (transactionId) => {
      const about = feed.rows.find(({ id }) => id === transactionId);
      if (about && client) openChat(toTopic(about, client));
    },
    showTable: () => navigate({ view: ViewMode.Table }),
    /** New rows are first in the table, unless a tab, search, sort or scroll is hiding them. */
    showNewRows: (clientId, accountId, transactionIds) => {
      row.close();
      setLogOpen(false);
      table.startOver();
      navigate({ client: clientId, view: ViewMode.Table, account: accountId });
      feed.highlightNew(transactionIds);
    },
  });

  const resetDemo = async () => {
    if (!(await feed.reset())) return;
    navigate(DEFAULT_PLACE);
    row.reset();
    chat.reset();
    table.startOver();
    setLogOpen(false);
    setDemoRun((run) => run + 1);
    showToast(demoResetToast);
  };
  useDemoResetShortcut(() => void resetDemo());

  // An old link or a long absence can point at something that is gone.
  const feedLoaded = !!client && !feed.isPending && !feed.failure;
  const accountGone =
    place.account !== ALL_ACCOUNTS && !feed.accounts.some(({ id }) => id === place.account);
  useLeaveWhatIsGone(clients.isSuccess && !client, () =>
    navigate({ client: DEFAULT_PLACE.client }, { replace: true }),
  );
  useLeaveWhatIsGone(feedLoaded && accountGone, () =>
    navigate({ account: ALL_ACCOUNTS }, { replace: true }),
  );
  useLeaveWhatIsGone(feedLoaded && row.openId !== null && !selectedRow, row.close);

  return {
    place,
    navigate,
    clients,
    client,
    feed,
    rows: feed.rows.filter(({ accountId }) => isInAccountFilter(accountId, place.account)),
    row,
    selectedRow,
    chat,
    table,
    log: { isOpen: logOpen, setIsOpen: setLogOpen },
    toasts,
    actions,
    batchState,
    demoRun,
    openRow,
    resetDemo,
    selectClient: (clientId: string) => {
      row.close();
      navigate({ client: clientId, account: ALL_ACCOUNTS });
    },
    notifyReply: (incoming: IncomingMessage) => {
      const topic = queryClient
        .getQueryData<ListConversationsResponse>(listConversationsQueryKey())
        ?.data.find(({ transactionId }) => transactionId === incoming.transactionId);
      showToast(replyToast(incoming, place.client, topic && (() => openChat(topic))));
    },
  };
}
