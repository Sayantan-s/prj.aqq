import { operations } from "@/lib/bank-feed/operations";
import * as service from "@/server/bank-feed/service";
import { handleApi } from "@/server/http";

export const POST = handleApi(operations.undoTransaction, ({ params, body }) =>
  service.undoTransaction(params.transactionId, body.overwriteSyncToken),
);
