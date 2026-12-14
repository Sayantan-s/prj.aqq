import { operations } from "@/lib/bank-feed/operations";
import { getTransaction } from "@/server/bank-feed/queries";
import { updateTransaction } from "@/server/bank-feed/review";
import { handleApi } from "@/server/http";

export const GET = handleApi(operations.getTransaction, ({ params }) =>
  getTransaction(params.transactionId),
);

export const PATCH = handleApi(operations.updateTransaction, ({ params, body }) =>
  updateTransaction(params.transactionId, body),
);
