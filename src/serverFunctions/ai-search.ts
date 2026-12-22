import { createServerFn } from "@tanstack/react-start";
import { getBrandLookup } from "@/server/features/ai-search/services/brandLookup";
import { explorePrompt as runExplorePrompt } from "@/server/features/ai-search/services/promptExplorer";
import { assertPaidAiSearchPlan } from "@/server/features/ai-search/services/access";
import {
  requireNesFeatureMiddleware,
  requireProjectContext,
} from "@/serverFunctions/middleware";
import {
  brandLookupInputSchema,
  promptExplorerInputSchema,
} from "@/types/schemas/ai-search";

// neslead: off unless AI_VISIBILITY_ENABLED=true (src/server/lib/nes-features.ts).
const aiVisibilityContext = [
  requireNesFeatureMiddleware("AI_VISIBILITY_ENABLED"),
  ...requireProjectContext,
] as const;

export const lookupBrand = createServerFn({ method: "POST" })
  .middleware(aiVisibilityContext)
  .validator(brandLookupInputSchema)
  .handler(async ({ data, context }) => {
    await assertPaidAiSearchPlan(context.organizationId, "Brand Lookup");
    return getBrandLookup(
      {
        ...data,
        projectId: context.projectId,
        locationCode: context.project.locationCode,
        languageCode: context.project.languageCode,
      },
      context,
    );
  });

export const explorePrompt = createServerFn({ method: "POST" })
  .middleware(aiVisibilityContext)
  .validator(promptExplorerInputSchema)
  .handler(async ({ data, context }) => {
    return runExplorePrompt({ ...data, projectId: context.projectId }, context);
  });
