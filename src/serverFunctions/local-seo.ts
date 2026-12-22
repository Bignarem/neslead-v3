import { createServerFn } from "@tanstack/react-start";
import { LocalSeoService } from "@/server/features/local-seo/services/LocalSeoService";
import {
  requireNesFeatureMiddleware,
  requireProjectContext,
} from "./middleware";
import {
  createLocalTrackerSchema,
  localLookupSchema,
  localProjectSchema,
  localScanIdSchema,
  localTrackerIdSchema,
  startLocalCheckSchema,
  updateLocalAreaSchema,
  updateLocalKeywordsSchema,
} from "@/types/schemas/local-seo";

// neslead: off unless LOCAL_SEO_ENABLED=true (src/server/lib/nes-features.ts).
const localSeoContext = [
  requireNesFeatureMiddleware("LOCAL_SEO_ENABLED"),
  ...requireProjectContext,
] as const;

export const listLocalTrackers = createServerFn({ method: "POST" })
  .middleware(localSeoContext)
  .validator(localProjectSchema)
  .handler(({ context }) => LocalSeoService.listTrackers(context.projectId));
export const lookupLocalBusiness = createServerFn({ method: "POST" })
  .middleware(localSeoContext)
  .validator(localLookupSchema)
  .handler(({ data, context }) =>
    LocalSeoService.lookupBusiness(
      context.projectId,
      data.query,
      data.locationName,
      context.project.languageCode,
      context,
    ),
  );
export const createLocalTracker = createServerFn({ method: "POST" })
  .middleware(localSeoContext)
  .validator(createLocalTrackerSchema)
  .handler(({ data, context }) =>
    LocalSeoService.createTracker(
      { ...data, projectId: context.projectId },
      context.project.languageCode,
    ),
  );
export const getLocalTracker = createServerFn({ method: "POST" })
  .middleware(localSeoContext)
  .validator(localTrackerIdSchema)
  .handler(({ data, context }) =>
    LocalSeoService.getTracker(context.projectId, data.trackerId),
  );
export const updateLocalKeywords = createServerFn({ method: "POST" })
  .middleware(localSeoContext)
  .validator(updateLocalKeywordsSchema)
  .handler(({ data, context }) =>
    LocalSeoService.updateKeywords({ ...data, projectId: context.projectId }),
  );
export const updateLocalArea = createServerFn({ method: "POST" })
  .middleware(localSeoContext)
  .validator(updateLocalAreaSchema)
  .handler(({ data, context }) =>
    LocalSeoService.updateArea({ ...data, projectId: context.projectId }),
  );
export const deleteLocalTracker = createServerFn({ method: "POST" })
  .middleware(localSeoContext)
  .validator(localTrackerIdSchema)
  .handler(async ({ data, context }) => ({
    deleted: await LocalSeoService.deleteTracker(
      context.projectId,
      data.trackerId,
    ),
  }));
export const startLocalCheck = createServerFn({ method: "POST" })
  .middleware(localSeoContext)
  .validator(startLocalCheckSchema)
  .handler(({ data, context }) =>
    LocalSeoService.startCheck(
      { ...data, projectId: context.projectId },
      { ...context, projectId: context.projectId },
    ),
  );
export const getLocalScan = createServerFn({ method: "POST" })
  .middleware(localSeoContext)
  .validator(localScanIdSchema)
  .handler(({ data, context }) =>
    LocalSeoService.getScan(context.projectId, data.scanId),
  );
