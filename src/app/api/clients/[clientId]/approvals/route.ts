import { operations } from "@/lib/bank-feed/operations";
import { approveTransactions } from "@/server/bank-feed/approval";
import { handleApi } from "@/server/http";

export const POST = handleApi(operations.approveTransactions, ({ params, body }) =>
  approveTransactions(params.clientId, body.transactionIds),
);
