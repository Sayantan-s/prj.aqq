import { useEffect, useEffectEvent, useState } from "react";

/** The row in the inspector. Only for this visit: the URL doesn't remember it. */
export function useOpenRow(clientId: string, saveRow: (transactionId: string) => Promise<unknown>) {
  const [opened, setOpened] = useState<{ clientId: string; transactionId: string } | null>(null);
  // Back can change the client under an open row, which belongs to the one being left.
  const openId = opened?.clientId === clientId ? opened.transactionId : null;

  // The drawer keeps showing its row while it closes.
  const [lastId, setLastId] = useState(openId);
  if (openId && openId !== lastId) setLastId(openId);

  // Saves the row being left however that happens: closing it, opening another, or changing client.
  const save = useEffectEvent((transactionId: string) => void saveRow(transactionId));
  useEffect(() => {
    if (openId) return () => save(openId);
  }, [openId]);

  return {
    openId,
    /** The open row, or the last one while the drawer closes. */
    selectedId: openId ?? lastId,
    open: (rowClientId: string, transactionId: string) =>
      setOpened({ clientId: rowClientId, transactionId }),
    close: () => setOpened(null),
    reset: () => {
      setOpened(null);
      setLastId(null);
    },
  };
}
