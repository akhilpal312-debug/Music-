/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    formats: ["image/avif", "image/webp"],
  },
  async headers() {
    return [
      {
        source: "/downloads/:file*",
        headers: [
          {
            // No filename: the URL already ends in the versioned name the
            // download button links to, so the browser saves the file as
            // Comfort-v1.2.0.apk by itself. A filename written here instead
            // was the name of a release from three versions ago, and every
            // download since was saved under it.
            key: "Content-Disposition",
            value: "attachment",
          },
          { key: "Content-Type", value: "application/vnd.android.package-archive" },
        ],
      },
    ];
  },
};

export default nextConfig;
