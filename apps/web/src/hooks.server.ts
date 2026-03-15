import type { Handle } from "@sveltejs/kit";
import { sequence } from "@sveltejs/kit/hooks";
import { paraglideMiddleware } from "$lib/paraglide/server";

const ALLOWED_ORIGINS = [
  "capacitor://localhost",
  "http://localhost",
];

function isAllowedOrigin(origin: string | null): boolean {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  // Allow http://localhost:<any-port> for dev
  if (/^http:\/\/localhost:\d+$/.test(origin)) return true;
  return false;
}

const handleCors: Handle = async ({ event, resolve }) => {
  const { pathname } = event.url;
  if (!pathname.startsWith("/api/")) {
    return resolve(event);
  }

  const origin = event.request.headers.get("origin");
  const allowed = isAllowedOrigin(origin);

  // Preflight
  if (event.request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        ...(allowed && origin ? { "Access-Control-Allow-Origin": origin } : {}),
<<<<<<< HEAD
<<<<<<< HEAD
        "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "content-type, x-tenant-id, x-device-token",
=======
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "content-type, x-tenant-id",
>>>>>>> gsd/M002/S01
=======
        "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "content-type, x-tenant-id, x-device-token",
>>>>>>> gsd/M002/S02
        "Access-Control-Max-Age": "86400",
      },
    });
  }

  const response = await resolve(event);

  if (allowed && origin) {
    response.headers.set("Access-Control-Allow-Origin", origin);
<<<<<<< HEAD
<<<<<<< HEAD
    response.headers.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    response.headers.set("Access-Control-Allow-Headers", "content-type, x-tenant-id, x-device-token");
=======
    response.headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    response.headers.set("Access-Control-Allow-Headers", "content-type, x-tenant-id");
>>>>>>> gsd/M002/S01
=======
    response.headers.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    response.headers.set("Access-Control-Allow-Headers", "content-type, x-tenant-id, x-device-token");
>>>>>>> gsd/M002/S02
  }

  return response;
};

const handleTenant: Handle = async ({ event, resolve }) => {
  const tenantId = event.request.headers.get("x-tenant-id") ?? undefined;
  event.locals.tenantId = tenantId;
  return resolve(event);
};

const handleParaglide: Handle = ({ event, resolve }) =>
  paraglideMiddleware(event.request, ({ request, locale }) => {
    event.request = request;

    return resolve(event, {
      transformPageChunk: ({ html }) =>
        html.replace("%paraglide.lang%", locale),
    });
  });

export const handle: Handle = sequence(handleCors, handleTenant, handleParaglide);
