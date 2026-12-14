import { operations } from "@/lib/bank-feed/operations";
import { markConversationRead } from "@/server/bank-feed/messages";
import { handleApi } from "@/server/http";

export const POST = handleApi(operations.markConversationRead, ({ params }) =>
  markConversationRead(params.transactionId),
);
