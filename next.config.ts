import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: {
    // The dev-only indicator defaults to bottom-left, where it sits directly on
    // top of the sidebar's Log out button and looks like a UI defect during
    // review. It does not exist in a production build; moving it keeps
    // development screenshots honest.
    position: "bottom-right",
  },
};

export default nextConfig;
