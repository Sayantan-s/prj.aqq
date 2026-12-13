import { operations } from "@/lib/bank-feed/operations";
import * as service from "@/server/bank-feed/service";
import { handleApi } from "@/server/http";

export const PUT = handleApi(operations.saveCorrection, ({ params, body }) =>
  service.saveCorrection(params.transactionId, body),
);

export const DELETE = handleApi(operations.discardCorrection, ({ params }) =>
  service.discardCorrection(params.transactionId),
);
