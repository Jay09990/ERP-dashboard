import type { NextConfig } from "next";

const cspHeader = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' ws: wss:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: cspHeader },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  { key: "X-XSS-Protection", value: "1; mode=block" },
];

const nextConfig: NextConfig = {
  env: {
    // Where BOQs are kept: "api" (the backend) or "browser" (this browser
    // only). Preview deployments use the browser until the backend has the
    // BOQ routes; set NEXT_PUBLIC_BOQ_STORE=api in Vercel to switch them.
    NEXT_PUBLIC_BOQ_STORE:
      process.env.NEXT_PUBLIC_BOQ_STORE ||
      (process.env.VERCEL_ENV === "preview" ? "browser" : "api"),
  },
  compress: true,
  poweredByHeader: false,
  experimental: {
    // @altrex/ui is left out on purpose: its barrel rewrite cached a stale
    // export map and made DataTable undefined after it moved files.
    optimizePackageImports: ["lucide-react", "recharts"],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
