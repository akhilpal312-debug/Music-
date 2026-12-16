/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Static export: every page is pre-rendered and served by Cloudflare Pages.
  // Server work (download counting, admin login, lyrics, charts, updater) runs
  // in Pages Functions under website/functions/api.
  output: "export",
  images: { unoptimized: true },
};

export default nextConfig;
