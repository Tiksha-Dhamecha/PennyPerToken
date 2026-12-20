import { ImageResponse } from "next/og";
import { findPublicReportById, isDatabaseConfigured } from "@/lib/db";
import { isValidUuid } from "@/lib/reports/public-snapshot";
import { formatCurrency } from "@/lib/utils/format";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "PennyPerToken — Estimated LLM Cost Savings";

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let annualLabel = "LLM Cost Optimizer";
  let reductionLine = "Deterministic pricing analysis across 6 providers";
  let footerLeft = "PennyPerToken · Official provider pricing";

  if (isValidUuid(id) && isDatabaseConfigured()) {
    try {
      const record = await findPublicReportById(id);
      if (record && record.annualSavingsUsd !== null && record.savingsPercent !== null) {
        const count = record.workloadsSnapshot.length;
        const word = count === 1 ? "workload" : "workloads";
        annualLabel = formatCurrency(Math.max(0, record.annualSavingsUsd), 0);
        const monthlyStr =
          record.monthlySavingsUsd !== null
            ? `${formatCurrency(Math.max(0, record.monthlySavingsUsd), 0)}/mo`
            : "";
        reductionLine = `${Math.max(0, record.savingsPercent).toFixed(1)}% estimated reduction${monthlyStr ? ` · ${monthlyStr}` : ""}`;
        footerLeft = `${count} LLM ${word} · Official pricing (${record.pricingSnapshotDate})`;
      }
    } catch {
      // Render neutral branded fallback image if DB is temporarily unreachable
    }
  }

  const figLen = annualLabel.length;
  const heroFontSize =
    figLen > 15 ? 68 : figLen > 12 ? 84 : figLen > 9 ? 104 : 118;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background:
            "linear-gradient(135deg, #080A13 0%, #0E1120 55%, #1B1830 100%)",
          color: "#F1EEF9",
          fontFamily: "sans-serif",
          border: "2px solid #29243D",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "12px",
              background: "#101426",
              border: "2px solid #DFC38A",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#DFC38A",
              fontSize: "22px",
              fontWeight: 700,
            }}
          >
            $
          </div>
          <div style={{ fontSize: "30px", fontWeight: 700 }}>PennyPerToken</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div
            style={{
              display: "flex",
              alignSelf: "flex-start",
              padding: "6px 16px",
              borderRadius: "999px",
              border: "1px solid rgba(223,195,138,0.45)",
              background: "#1B1830",
              color: "#DFC38A",
              fontSize: "14px",
              fontWeight: 600,
              letterSpacing: "0.08em",
            }}
          >
            ESTIMATED SAVINGS
          </div>
          <div style={{ fontSize: "28px", color: "#A09DB4" }}>
            Potential annual LLM cost reduction
          </div>
          <div
            style={{
              fontSize: `${heroFontSize}px`,
              fontWeight: 800,
              color: "#DFC38A",
              lineHeight: 1.05,
            }}
          >
            {annualLabel}
          </div>
          <div style={{ fontSize: "28px", color: "#F1EEF9" }}>
            {reductionLine}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            borderTop: "1px solid #29243D",
            paddingTop: "24px",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
            <div style={{ fontSize: "18px", color: "#A09DB4" }}>{footerLeft}</div>
            <div style={{ fontSize: "14px", color: "#77758D" }}>
              Estimated savings · Validate before production migration.
            </div>
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-end",
              gap: "4px",
            }}
          >
            <div style={{ fontSize: "18px", fontWeight: 600, color: "#C4B5FD" }}>
              Every token counts.
            </div>
            <div style={{ fontSize: "15px", color: "#A09DB4" }}>
              pennypertoken.onrender.com
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
