import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers(){ return [{source:"/(.*)",headers:[
    {key:"X-Content-Type-Options",value:"nosniff"},
    {key:"X-Frame-Options",value:"DENY"},
    {key:"Referrer-Policy",value:"strict-origin-when-cross-origin"},
    {key:"Permissions-Policy",value:"geolocation=(self), camera=(), microphone=()"},
    {key:"Strict-Transport-Security",value:"max-age=31536000; includeSubDomains"},
  ]}]; },
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
