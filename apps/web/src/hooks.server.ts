import type { Handle } from "@sveltejs/kit";
import { sequence } from "@sveltejs/kit/hooks";
import { paraglideMiddleware } from "$lib/paraglide/server";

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

export const handle: Handle = sequence(handleTenant, handleParaglide);
