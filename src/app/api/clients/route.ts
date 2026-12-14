import { operations } from "@/lib/bank-feed/operations";
import { listClients } from "@/server/bank-feed/queries";
import { handleApi } from "@/server/http";

export const GET = handleApi(operations.listClients, () => listClients());
