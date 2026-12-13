import { operations } from "@/lib/bank-feed/operations";
import * as service from "@/server/bank-feed/service";
import { handleApi } from "@/server/http";

export const GET = handleApi(operations.listSyncLogs, ({ params, query }) =>
  service.listSyncLogs(params.clientId, query.limit),
);
