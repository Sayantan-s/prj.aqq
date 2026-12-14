import { operations } from "@/lib/bank-feed/operations";
import { attachPayrollReport } from "@/server/bank-feed/review";
import { handleApi } from "@/server/http";

export const POST = handleApi(operations.attachPayrollReport, ({ params }) =>
  attachPayrollReport(params.transactionId),
);
