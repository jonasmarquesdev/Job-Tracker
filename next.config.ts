import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // pdf.js (via unpdf) roda como módulo Node puro, sem ser empacotado
  serverExternalPackages: ["unpdf"],
  experimental: {
    serverActions: { bodySizeLimit: "10mb" }, // upload de currículos em PDF
  },
};

export default nextConfig;
