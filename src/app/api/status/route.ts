import { getAIProvider } from "@/lib/ai";
import { isConsentSecretPersistent } from "@/lib/privacy/consent";
import { jsonNoStore } from "@/lib/security/headers";
import { getRateLimitMode } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function GET() {
  const provider = getAIProvider();
  return jsonNoStore({
    ...provider.getStatus(),
    rateLimitMode: getRateLimitMode(),
    consentSecretPersistent: isConsentSecretPersistent(),
    consentEnforced: true,
    databaseConnected: false,
    version: "2.0.0",
  });
}
