import { operations } from "@/lib/bank-feed/operations";
import * as service from "@/server/bank-feed/service";
import { handleApi } from "@/server/http";

export const GET = handleApi(operations.listTransactions, ({ params, query }) =>
  service.listTransactions(params.clientId, query),
);
