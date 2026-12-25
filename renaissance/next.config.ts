import { withPayload } from "@payloadcms/next/withPayload";
import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  // Reads its font files from disk while it runs.
  serverExternalPackages: ["pdfkit"],
  // The repository holds other sites; keep the build rooted in this folder.
  turbopack: { root: import.meta.dirname },
  redirects: async () => [{ source: "/", destination: "/pt", permanent: false }],
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        { key: "X-Frame-Options", value: "DENY" },
      ],
    },
  ],
};
export default withPayload(config, { devBundleServerPackages: false });
