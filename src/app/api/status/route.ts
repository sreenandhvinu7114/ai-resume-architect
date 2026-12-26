import { getAIProvider } from "@/lib/ai";
import { jsonNoStore } from "@/lib/security/headers";

export const dynamic = "force-dynamic";

export async function GET() {
  const provider = getAIProvider();
  return jsonNoStore(provider.getStatus());
}
