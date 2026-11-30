import { createServerFn } from "@tanstack/react-start";
import {
  requireNesFeatureMiddleware,
  requireProjectContext,
} from "./middleware";
import { GoogleMapsService } from "@/server/features/local-seo/services/GoogleMapsService";
import { localProjectSchema } from "@/types/schemas/local-seo";
import { googleMapsViewportSchema } from "@/types/schemas/google-maps";

// neslead: off unless LOCAL_SEO_ENABLED=true (src/server/lib/nes-features.ts).
const localSeoContext = [
  requireNesFeatureMiddleware("LOCAL_SEO_ENABLED"),
  ...requireProjectContext,
] as const;

export const getLocalMapCopyright = createServerFn({ method: "POST" })
  .middleware(localSeoContext)
  .validator(localProjectSchema.extend({ viewport: googleMapsViewportSchema }))
  .handler(({ data }) => GoogleMapsService.getCopyright(data.viewport));
