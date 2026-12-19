import { formatCurrency } from "@/lib/utils/format";
import type { MultiWorkloadCostReport } from "@/types";

export interface ShareCardData {
  brandName: string;
  tagline: string;
  siteUrl: string;
  pricingDate: string;
  workloadCount: number;
  estimatedAnnualSavingsLabel: string;
  estimatedMonthlySavingsLabel: string;
  reductionPercentLabel: string;
  subtitle: string;
  hasSavings: boolean;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Extracts strictly non-sensitive aggregate data for the 1200x630 social card.
 * Never includes private workload names, prompts, or proprietary model IDs.
 */
export function buildShareCardData(
  report: MultiWorkloadCostReport
): ShareCardData {
  const count = report.workloadReports.length;
  const word = count === 1 ? "workload" : "workloads";
  const annual = report.totals.totalAnnualizedSavingsUsd;
  const monthly = report.totals.totalMonthlySavingsUsd;
  const pct = report.totals.overallSavingsPercent;
  const isComplete =
    report.completenessStatus === "complete" &&
    annual !== null &&
    monthly !== null &&
    pct !== null;

  const hasSavings = isComplete && annual > 0;

  return {
    brandName: "PennyPerToken",
    tagline: "Every token counts.",
    siteUrl: "pennypertoken.onrender.com",
    pricingDate: report.reportPricingDate,
    workloadCount: count,
    estimatedAnnualSavingsLabel: isComplete
      ? formatCurrency(Math.max(0, annual), 0)
      : "Incomplete",
    estimatedMonthlySavingsLabel: isComplete
      ? `${formatCurrency(Math.max(0, monthly), 0)}/mo`
      : "Pending pricing",
    reductionPercentLabel: isComplete ? `${Math.max(0, pct).toFixed(1)}%` : "—",
    subtitle: `${count} LLM ${word} · Official pricing (${report.reportPricingDate})`,
    hasSavings,
  };
}

/**
 * Generates a crisp 1200x630 midnight-violet-gold SVG share card.
 */
export function renderShareCardSvg(data: ShareCardData): string {
  const figLen = data.estimatedAnnualSavingsLabel.length;
  const heroFontSize =
    figLen > 15 ? 70 : figLen > 12 ? 84 : figLen > 9 ? 104 : 124;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" fill="none">
  <defs>
    <radialGradient id="glow" cx="84%" cy="18%" r="55%">
      <stop offset="0%" stop-color="#A78BFA" stop-opacity="0.34"/>
      <stop offset="55%" stop-color="#21183B" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#080A13" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="bg" x1="0" y1="0" x2="1200" y2="630" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#080A13"/>
      <stop offset="55%" stop-color="#0E1120"/>
      <stop offset="100%" stop-color="#1B1830"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <rect x="24" y="24" width="1152" height="582" rx="28" stroke="#29243D" stroke-width="2" fill="none"/>
  <circle cx="1010" cy="180" r="210" stroke="#DFC38A" stroke-opacity="0.16" stroke-width="1.5"/>
  <circle cx="1010" cy="180" r="310" stroke="#A78BFA" stroke-opacity="0.12" stroke-width="1.5"/>

  <!-- Brand mark -->
  <g transform="translate(80, 72)">
    <rect width="48" height="48" rx="12" fill="#101426" stroke="#29243D" stroke-width="2"/>
    <circle cx="20" cy="24" r="9.5" stroke="#DFC38A" stroke-width="3"/>
    <circle cx="28" cy="24" r="9.5" stroke="#A78BFA" stroke-width="3"/>
    <path d="M24 17V31" stroke="#DFC38A" stroke-width="2.5" stroke-linecap="round"/>
    <text x="66" y="33" fill="#F1EEF9" font-family="ui-sans-serif, system-ui, -apple-system, sans-serif" font-size="30" font-weight="600" letter-spacing="-0.5">${escapeXml(data.brandName)}</text>
  </g>

  <!-- Estimated label badge -->
  <g transform="translate(80, 178)">
    <rect width="236" height="38" rx="19" fill="#1B1830" stroke="#DFC38A" stroke-opacity="0.45" stroke-width="1.5"/>
    <text x="118" y="25" text-anchor="middle" fill="#DFC38A" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" font-weight="600" letter-spacing="1.2">ESTIMATED SAVINGS</text>
  </g>

  <text x="80" y="268" fill="#A09DB4" font-family="ui-sans-serif, system-ui, -apple-system, sans-serif" font-size="28" font-weight="500">Potential annual LLM cost reduction</text>

  <text x="80" y="392" fill="#DFC38A" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="${heroFontSize}" font-weight="700" letter-spacing="-3">${escapeXml(data.estimatedAnnualSavingsLabel)}</text>

  <text x="80" y="452" fill="#F1EEF9" font-family="ui-sans-serif, system-ui, -apple-system, sans-serif" font-size="28" font-weight="500">${escapeXml(data.reductionPercentLabel)} estimated reduction  ·  ${escapeXml(data.estimatedMonthlySavingsLabel)}</text>

  <line x1="80" y1="506" x2="1120" y2="506" stroke="#29243D" stroke-width="1.5"/>

  <!-- Two-column non-overlapping footer -->
  <text x="80" y="544" fill="#A09DB4" font-family="ui-sans-serif, system-ui, -apple-system, sans-serif" font-size="16" font-weight="500">${escapeXml(data.subtitle)}</text>
  <text x="80" y="570" fill="#77758D" font-family="ui-sans-serif, system-ui, -apple-system, sans-serif" font-size="13">Estimated savings · Validate before production migration.</text>
  <text x="1120" y="544" text-anchor="end" fill="#C4B5FD" font-family="ui-sans-serif, system-ui, -apple-system, sans-serif" font-size="17" font-weight="600">${escapeXml(data.tagline)}</text>
  <text x="1120" y="570" text-anchor="end" fill="#A09DB4" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14">${escapeXml(data.siteUrl)}</text>
</svg>`;
}

/**
 * Renders the 1200x630 SVG card onto an HTMLCanvasElement and triggers a PNG download.
 */
export async function downloadShareCardPng(
  data: ShareCardData,
  filename: string
): Promise<void> {
  const svg = renderShareCardSvg(data);
  const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () =>
        reject(new Error("Unable to rasterize share card image."));
      image.src = svgUrl;
    });

    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 630;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas 2D context is unavailable in this browser.");
    }
    ctx.drawImage(img, 0, 0, 1200, 630);

    const pngUrl = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = pngUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}
