import { operations } from "@/lib/bank-feed/operations";
import { approveCorrection } from "@/server/bank-feed/corrections";
import { handleApi } from "@/server/http";

export const POST = handleApi(operations.approveCorrection, ({ params }) =>
  approveCorrection(params.transactionId),
);
