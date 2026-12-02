"use client"; // useReportWebVitals is a client-only hook.

import { useReportWebVitals } from "next/web-vitals";
import { track } from "@/lib/analytics";

/** Reports Core Web Vitals to GA4 when consented (constitution §10.3). */
export function WebVitals() {
  useReportWebVitals((metric) => {
    track("web_vitals", {
      metric_name: metric.name,
      value: Math.round(metric.name === "CLS" ? metric.value * 1000 : metric.value),
      metric_id: metric.id,
    });
  });
  return null;
}
