import { operations } from "@/lib/bank-feed/operations";
import { undoTransaction } from "@/server/bank-feed/undo";
import { handleApi } from "@/server/http";

export const POST = handleApi(operations.undoTransaction, ({ params, body }) =>
  undoTransaction(params.transactionId, body.overwriteSyncToken),
);
