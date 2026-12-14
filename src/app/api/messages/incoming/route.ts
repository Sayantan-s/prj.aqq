import { operations } from "@/lib/bank-feed/operations";
import { listIncomingMessages } from "@/server/bank-feed/messages";
import { handleApi } from "@/server/http";

export const GET = handleApi(operations.listIncomingMessages, ({ query }) =>
  listIncomingMessages(query.after),
);
