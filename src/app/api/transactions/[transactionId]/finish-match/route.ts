import { operations } from "@/lib/bank-feed/operations";
import { finishMatch } from "@/server/bank-feed/recovery";
import { handleApi } from "@/server/http";

export const POST = handleApi(operations.finishMatch, ({ params }) =>
  finishMatch(params.transactionId),
);
