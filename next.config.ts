import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  htmlLimitedBots: /.*/,
  outputFileTracingIncludes: {
    "/panel/dokumenty/**": ["./src/lib/assessment/font-assets/*.ttf"],
    "/administracja/finanse/dokumenty/**": [
      "./src/lib/assessment/font-assets/*.ttf",
    ],
    "/certyfikaty/pliki/**": ["./src/lib/assessment/font-assets/*.ttf"],
    "/administracja/certyfikaty/**/plik": [
      "./src/lib/assessment/font-assets/*.ttf",
    ],
  },
  poweredByHeader: false,
  devIndicators: false,
  allowedDevOrigins: ["127.0.0.1"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Content-Security-Policy",
            value:
              "object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'",
          },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
      ...[
        "/newsletter/:section(potwierdzenie|preferencje|wypisz)",
        "/auth/potwierdzenie",
        "/reset-hasla",
        "/weryfikacja/:token",
      ].map((source) => ({
        source,
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "Cache-Control", value: "private, no-store" },
        ],
      })),
    ];
  },
};

export default nextConfig;
