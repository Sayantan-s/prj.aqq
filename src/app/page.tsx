import { BankFeedWorkspace } from "@/components/bank-feed/workspace/BankFeedWorkspace";
import { parsePlace } from "@/lib/bank-feed/place";

// Wait for the URL instead of sending a shell first: the shell could only guess the view, and
// returning to the table would flash the board.
export const instant = false;

export default async function Home({ searchParams }: PageProps<"/">) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") params.set(key, value);
  }
  return <BankFeedWorkspace initialPlace={parsePlace(params)} />;
}
