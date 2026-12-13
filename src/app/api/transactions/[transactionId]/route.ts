import { operations } from "@/lib/bank-feed/operations";
import * as service from "@/server/bank-feed/service";
import { handleApi } from "@/server/http";

export const GET = handleApi(operations.getTransaction, ({ params }) =>
  service.getTransaction(params.transactionId),
);

export const PATCH = handleApi(operations.updateTransaction, ({ params, body }) =>
  service.updateTransaction(params.transactionId, body),
);
