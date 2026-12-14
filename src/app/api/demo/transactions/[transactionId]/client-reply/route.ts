import { operations } from "@/lib/bank-feed/operations";
import { simulateClientReply } from "@/server/bank-feed/messages";
import { handleApi } from "@/server/http";

export const POST = handleApi(operations.simulateClientReply, ({ params }) =>
  simulateClientReply(params.transactionId),
);
