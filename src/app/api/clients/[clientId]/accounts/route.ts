import { operations } from "@/lib/bank-feed/operations";
import { listAccounts } from "@/server/bank-feed/queries";
import { handleApi } from "@/server/http";

export const GET = handleApi(operations.listAccounts, ({ params }) =>
  listAccounts(params.clientId),
);
