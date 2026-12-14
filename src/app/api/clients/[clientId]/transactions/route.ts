import { operations } from "@/lib/bank-feed/operations";
import { listTransactions } from "@/server/bank-feed/queries";
import { handleApi } from "@/server/http";

export const GET = handleApi(operations.listTransactions, ({ params, query }) =>
  listTransactions(params.clientId, query),
);
