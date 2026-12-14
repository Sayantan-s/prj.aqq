import { operations } from "@/lib/bank-feed/operations";
import { resetDemo } from "@/server/bank-feed/demo";
import { handleApi } from "@/server/http";

export const POST = handleApi(operations.resetDemo, () => resetDemo());
