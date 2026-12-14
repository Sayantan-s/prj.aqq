import { operations } from "@/lib/bank-feed/operations";
import { pullAccount } from "@/server/bank-feed/pull";
import { handleApi } from "@/server/http";

export const POST = handleApi(operations.pullAccount, ({ params }) =>
  pullAccount(params.clientId, params.accountId),
);
