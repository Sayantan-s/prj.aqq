import { useState } from "react";
import { TableTab } from "../table/table-tabs";

/** The table's tab and search, kept here so they survive a visit to the board. */
export function useTableView() {
  const [tab, setTab] = useState<TableTab>(TableTab.All);
  const [query, setQuery] = useState("");
  const [run, setRun] = useState(0);

  return {
    tab,
    setTab,
    query,
    setQuery,
    /** Changes to start the table again, unsorted and at the top. */
    run,
    startOver: () => {
      setTab(TableTab.All);
      setQuery("");
      setRun((previous) => previous + 1);
    },
  };
}
