import { defineConfig, loadEnv } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";
import { nitro } from "nitro/vite";

export default defineConfig(({ mode }) => {
  const cpanel = mode === "cpanel";
  const env = loadEnv(mode, process.cwd(), "");
  // Only these public connection values may enter the browser bundle.
  const url = env["VITE_SUPABASE_URL"] || env["SUPABASE_URL"] || env["NEXT_PUBLIC_SUPABASE_URL"];
  const key = env["VITE_SUPABASE_PUBLISHABLE_KEY"] || env["SUPABASE_PUBLISHABLE_KEY"] || env["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"];
  return {
    define: {
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(url || ""),
      "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(key || ""),
    },
    plugins: [
      tsconfigPaths(), tailwindcss(),
      tanstackStart({
        server: { entry: "server" },
        ...(cpanel ? {
          spa: { enabled: true, prerender: { outputPath: "/index" } },
          prerender: { crawlLinks: false }, sitemap: { enabled: false },
        } : {}),
      }),
      ...(!cpanel ? [nitro({
        preset: "vercel",
        noExternals: true,
        vercel: { functions: { runtime: "nodejs22.x" } },
      })] : []),
      react(),
    ],
    resolve: { dedupe: ["react", "react-dom", "@tanstack/react-router"] },
  };
});
