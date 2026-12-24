import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

// In `npm run dev` there is no Vercel, so this serves POST /api/lead with the
// same code that runs in production (server/lead.ts). Values come from .env.local.
function leadApiDev(env: Record<string, string>): Plugin {
  return {
    name: "lead-api-dev",
    configureServer(server) {
      server.middlewares.use("/api/lead", (req, res) => {
        if (req.method !== "POST") {
          res.statusCode = 405;
          res.end();
          return;
        }
        let data = "";
        req.on("data", (c) => (data += c));
        req.on("end", async () => {
          let body: unknown = null;
          try { body = JSON.parse(data); } catch { /* invalid */ }
          const { handleLead } = await server.ssrLoadModule("/server/lead.ts");
          const out = await handleLead(body, {
            env: { ...env, NODE_ENV: "development" },
            ip: req.socket.remoteAddress,
            origin: req.headers.origin ?? null,
          });
          res.statusCode = out.status;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(out.body));
        });
      });
    },
  };
}

// Everything else under /api (blog, admin, tracking) goes through the same router the
// Vercel function uses.
function appApiDev(env: Record<string, string>): Plugin {
  return {
    name: "app-api-dev",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url || "/", "http://localhost");
        if (!url.pathname.startsWith("/api/") || url.pathname === "/api/lead") return next();
        let raw = "";
        req.on("data", (c) => (raw += c));
        req.on("end", async () => {
          let body: unknown = null;
          try { body = raw ? JSON.parse(raw) : null; } catch { /* invalid */ }
          const headers: Record<string, string | undefined> = {};
          for (const [k, v] of Object.entries(req.headers)) headers[k.toLowerCase()] = Array.isArray(v) ? v[0] : v;
          const { handleApi } = await server.ssrLoadModule("/server/router.ts");
          const out = await handleApi(
            { method: req.method || "GET", path: url.pathname, query: Object.fromEntries(url.searchParams), headers, body, ip: req.socket.remoteAddress },
            { ...env, NODE_ENV: "development" },
          );
          for (const [k, v] of Object.entries(out.headers as Record<string, string | string[]>)) res.setHeader(k, v);
          res.statusCode = out.status;
          if (out.body === null || out.status === 204) return res.end();
          if (typeof out.body === "string" || Buffer.isBuffer(out.body)) return res.end(out.body);
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.end(JSON.stringify(out.body));
        });
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react(), leadApiDev(env), appApiDev(env)],
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            "vendor-react": ["react", "react-dom", "react-router-dom"],
          },
        },
      },
    },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    server: {
      port: 3000,
      host: "0.0.0.0",
      allowedHosts: true,
    },
  };
});
