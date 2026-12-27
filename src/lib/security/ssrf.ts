/**
 * SSRF-safe public GitHub repository URL validator and bounded fetcher.
 * Only permits https://github.com/<owner>/<repo> and https://api.github.com/repos/<owner>/<repo>
 * with strict timeouts, no arbitrary redirects, and response byte caps.
 */

export interface ParsedGitHubRepo {
  owner: string;
  repo: string;
  canonicalUrl: string;
  apiBaseUrl: string;
}

const OWNER_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,38})$/;
const REPO_RE = /^[a-zA-Z0-9._-]{1,100}$/;
const ALLOWED_HOSTS = new Set(["github.com", "www.github.com"]);
const ALLOWED_API_HOSTS = new Set(["api.github.com", "raw.githubusercontent.com"]);

export function parseGitHubRepoUrl(rawUrl: string): {
  ok: true;
  repo: ParsedGitHubRepo;
} | {
  ok: false;
  error: string;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 300) {
    return { ok: false, error: "Please enter a valid public GitHub repository URL." };
  }
  // Check raw input before URL normalization strips dot-segments
  if (trimmed.includes("..") || /%2e/i.test(trimmed) || trimmed.includes("\\")) {
    return { ok: false, error: "Path traversal segments are not allowed in repository URLs." };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
  } catch {
    return { ok: false, error: "Invalid URL format." };
  }

  if (parsed.protocol !== "https:") {
    return { ok: false, error: "Only HTTPS GitHub URLs are allowed." };
  }
  if (parsed.port) {
    return { ok: false, error: "Custom ports are not allowed." };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: "URL credentials are not allowed." };
  }
  if (!ALLOWED_HOSTS.has(parsed.hostname.toLowerCase())) {
    return { ok: false, error: "Only public github.com repository URLs are supported." };
  }

  const segments = parsed.pathname
    .split("/")
    .map((s) => s.trim())
    .filter(Boolean);

  if (segments.length < 2) {
    return { ok: false, error: "URL must follow https://github.com/<owner>/<repo>." };
  }

  const owner = segments[0]!;
  const repoRaw = segments[1]!.replace(/\.git$/i, "");

  if (owner === ".." || owner === "." || repoRaw === ".." || repoRaw === ".") {
    return { ok: false, error: "Invalid repository path." };
  }
  if (!OWNER_RE.test(owner) || !REPO_RE.test(repoRaw)) {
    return { ok: false, error: "Invalid GitHub owner or repository name." };
  }

  return {
    ok: true,
    repo: {
      owner,
      repo: repoRaw,
      canonicalUrl: `https://github.com/${owner}/${repoRaw}`,
      apiBaseUrl: `https://api.github.com/repos/${owner}/${repoRaw}`,
    },
  };
}

export async function safeGitHubFetchText(
  url: string,
  options: { timeoutMs?: number; maxBytes?: number; accept?: string } = {}
): Promise<{ ok: true; text: string; status: number } | { ok: false; status: number; error: string }> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { ok: false, status: 400, error: "Invalid target URL." };
  }

  if (parsed.protocol !== "https:" || !ALLOWED_API_HOSTS.has(parsed.hostname.toLowerCase())) {
    return { ok: false, status: 403, error: "Blocked non-GitHub outbound request." };
  }

  const timeoutMs = options.timeoutMs ?? 8_000;
  const maxBytes = options.maxBytes ?? 256_000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers: Record<string, string> = {
    Accept: options.accept ?? "application/vnd.github+json",
    "User-Agent": "AI-Resume-Architect/2.0",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  const ghToken = process.env.GITHUB_API_TOKEN?.trim();
  if (ghToken) {
    headers.Authorization = `Bearer ${ghToken}`;
  }

  try {
    const res = await fetch(parsed.toString(), {
      method: "GET",
      headers,
      redirect: "error",
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error:
          res.status === 404
            ? "Repository or file not found (it must be public)."
            : res.status === 403 || res.status === 429
              ? "GitHub API rate limit reached. Try again later."
              : `GitHub returned HTTP ${res.status}.`,
      };
    }

    const declaredLen = Number(res.headers.get("content-length") ?? "0");
    if (declaredLen > maxBytes) {
      return { ok: false, status: 413, error: "GitHub response exceeded safe size limit." };
    }

    const reader = res.body?.getReader();
    if (!reader) {
      const text = (await res.text()).slice(0, maxBytes);
      return { ok: true, text, status: res.status };
    }

    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        break;
      }
      chunks.push(value);
    }
    const merged = new Uint8Array(Math.min(total, maxBytes));
    let offset = 0;
    for (const chunk of chunks) {
      const slice = chunk.subarray(0, merged.byteLength - offset);
      merged.set(slice, offset);
      offset += slice.byteLength;
      if (offset >= merged.byteLength) break;
    }
    const text = new TextDecoder("utf-8", { fatal: false }).decode(merged);
    return { ok: true, text, status: res.status };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return { ok: false, status: 504, error: "GitHub request timed out." };
    }
    return { ok: false, status: 502, error: "Unable to reach GitHub safely." };
  } finally {
    clearTimeout(timer);
  }
}
