import { operations } from "@/lib/bank-feed/operations";
import * as service from "@/server/bank-feed/service";
import { handleApi } from "@/server/http";

export const POST = handleApi(operations.acceptQboVersion, ({ params, body }) =>
  service.acceptQboVersion(params.transactionId, body.syncToken),
);
