import { baseConfig } from "@monorepo/configs/next/base";
import type { NextConfig } from "next";

/**
 * Where the backend lives. Read at BUILD time, because rewrite destinations are
 * baked into `.next/routes-manifest.json` — that is the whole point of using a
 * rewrite instead of a route handler, and it is why a missing build arg fails
 * loudly here instead of silently at the first request.
 */
const API = process.env.AUTH_API_URL || "http://localhost:1001";

const nextConfig: NextConfig = {
	...baseConfig,
	/**
	 * `next build` empties its distDir before compiling, so building into the
	 * live `.next` took the running site down for the whole build — and kept it
	 * down when the build failed. Nucleus/deploy/update.sh builds into
	 * `.next-build` and swaps it in only after the build succeeds. `next start`
	 * never sets this, so it always serves `.next`.
	 */
	distDir: process.env.NEXT_DIST_DIR || ".next",
	// Turbopack is enabled by default in Next.js 16
	allowedDevOrigins: ["*"],
	experimental: {
		...baseConfig.experimental,
		useTypeScriptCli: true,
		// /reports/* is proxied to the API and an Excel export with embedded
		// photos can take minutes; the default (30 s) cut the request off.
		proxyTimeout: 180_000,
	},
	/**
	 * The browser reaches the backend through these, never through
	 * `app/api/**\/route.ts`. Six handlers used to sit here re-implementing the
	 * same cookie forwarding and error shaping once per file; the browser already
	 * sends its cookies, and a rewrite forwards them, so none of that code needs
	 * to exist.
	 *
	 *   /cdn/*     file bytes — real Content-Type, Range requests, derivatives
	 *   /reports/* dashboard aggregates and the Excel export
	 *   /files/*   the files CRUD, including multipart upload
	 *   /auth/oauth/* Microsoft sign-in: the browser itself goes to the start and
	 *              comes back from Microsoft to the callback, so both legs have
	 *              to be on this host. The API's 302s and Set-Cookie headers
	 *              pass through untouched, and its relative redirects ("/",
	 *              "/login?error=...") resolve against this host.
	 *   /auth/kurumsal/start, /callback, /saml/acs and /saml/finish: the corporate
	 *              sign-in (OIDC and SAML 2.0), same reason: the IdP sends the browser
	 *              back (a SAML response arrives by POST at the ACS address). Exactly
	 *              these four and no wildcard: the API's /auth/kurumsal/broker/*
	 *              endpoints are server-to-server and must not be reachable from a browser.
	 */
	async rewrites() {
		return [
			{ source: "/auth/oauth/:path*", destination: `${API}/auth/oauth/:path*` },
			{ source: "/auth/kurumsal/start", destination: `${API}/auth/kurumsal/start` },
			{ source: "/auth/kurumsal/callback", destination: `${API}/auth/kurumsal/callback` },
			{ source: "/auth/kurumsal/saml/acs", destination: `${API}/auth/kurumsal/saml/acs` },
			{ source: "/auth/kurumsal/saml/finish", destination: `${API}/auth/kurumsal/saml/finish` },
			{ source: "/cdn/:path*", destination: `${API}/cdn/:path*` },
			{ source: "/reports/:path*", destination: `${API}/reports/:path*` },
			{ source: "/files/:path*", destination: `${API}/files/:path*` },
		];
	},
};

export default nextConfig;
