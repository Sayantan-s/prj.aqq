import { operations } from "@/lib/bank-feed/operations";
import { recheckTransaction } from "@/server/bank-feed/recovery";
import { handleApi } from "@/server/http";

export const POST = handleApi(operations.recheckTransaction, ({ params }) =>
  recheckTransaction(params.transactionId),
);
