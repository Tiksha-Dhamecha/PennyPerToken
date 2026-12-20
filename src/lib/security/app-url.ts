/**
 * Resolves the explicit canonical application base URL from environment config.
 * Never constructs public URLs from untrusted HTTP Host or X-Forwarded-Host headers.
 */
export function getAppBaseUrl(): string {
  const configured =
    process.env.APP_BASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    "http://localhost:3000";

  try {
    const parsed = new URL(configured);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return "http://localhost:3000";
    }
    return parsed.origin;
  } catch {
    return "http://localhost:3000";
  }
}

export function buildPublicReportUrl(reportId: string): string {
  return `${getAppBaseUrl()}/reports/${encodeURIComponent(reportId)}`;
}

export function buildPublicReportOgImageUrl(reportId: string): string {
  return `${getAppBaseUrl()}/reports/${encodeURIComponent(reportId)}/opengraph-image`;
}
