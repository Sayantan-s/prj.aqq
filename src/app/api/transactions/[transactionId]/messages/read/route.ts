import { operations } from "@/lib/bank-feed/operations";
import * as service from "@/server/bank-feed/service";
import { handleApi } from "@/server/http";

export const POST = handleApi(operations.markConversationRead, ({ params }) =>
  service.markConversationRead(params.transactionId),
);
