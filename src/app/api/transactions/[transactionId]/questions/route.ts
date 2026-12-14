import { operations } from "@/lib/bank-feed/operations";
import { askClient } from "@/server/bank-feed/messages";
import { handleApi } from "@/server/http";

export const POST = handleApi(operations.askClient, ({ params, body }) =>
  askClient(params.transactionId, body.text),
);
