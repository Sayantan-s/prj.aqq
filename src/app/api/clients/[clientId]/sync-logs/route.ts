import { operations } from "@/lib/bank-feed/operations";
import { listSyncLogs } from "@/server/bank-feed/queries";
import { handleApi } from "@/server/http";

export const GET = handleApi(operations.listSyncLogs, ({ params, query }) =>
  listSyncLogs(params.clientId, query.limit),
);
