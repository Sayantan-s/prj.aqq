import { operations } from "@/lib/bank-feed/operations";
import { listConversations } from "@/server/bank-feed/messages";
import { handleApi } from "@/server/http";

export const GET = handleApi(operations.listConversations, () => listConversations());
