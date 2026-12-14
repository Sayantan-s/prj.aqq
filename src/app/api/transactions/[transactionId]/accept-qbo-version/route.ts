import { operations } from "@/lib/bank-feed/operations";
import { acceptQboVersion } from "@/server/bank-feed/undo";
import { handleApi } from "@/server/http";

export const POST = handleApi(operations.acceptQboVersion, ({ params, body }) =>
  acceptQboVersion(params.transactionId, body.syncToken),
);
