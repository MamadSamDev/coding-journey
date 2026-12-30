import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  /* خروجی standalone همیشه داخل همین پروژه ساخته شود، نه یک لول بالاتر */
  outputFileTracingRoot: __dirname,
  allowedDevOrigins: ["*.space-z.ai"],
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
};

export default nextConfig;
