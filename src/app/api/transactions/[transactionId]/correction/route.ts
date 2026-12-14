import { operations } from "@/lib/bank-feed/operations";
import { discardCorrection, saveCorrection } from "@/server/bank-feed/corrections";
import { handleApi } from "@/server/http";

export const PUT = handleApi(operations.saveCorrection, ({ params, body }) =>
  saveCorrection(params.transactionId, body),
);

export const DELETE = handleApi(operations.discardCorrection, ({ params }) =>
  discardCorrection(params.transactionId),
);
