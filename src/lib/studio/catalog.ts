import { isFlatVariant } from "@/lib/api/model-modality";
import { withResolvedVendor } from "@/lib/api/model-vendor";
import { hasRealVendor } from "@/lib/utils/base";
import { demosFor, type StudioMediaType } from "./demo-manifest";
import { studioMediaType, type StudioCatalogModel } from "./studio-params";

/**
 * The studio's view of the public catalog. Nothing is added to it: a model
 * shows up here only while the catalog lists it as callable.
 */

/** Image or video models that can be called now, newest first. */
export function selectStudioModels(
  models: readonly StudioCatalogModel[] | null | undefined,
  mediaType: StudioMediaType,
): StudioCatalogModel[] {
  return (models ?? [])
    .map(withResolvedVendor)
    .filter(
      (model) =>
        model.online &&
        !isFlatVariant(model) &&
        hasRealVendor(model.vendor) &&
        studioMediaType(model) === mediaType,
    )
    .sort(
      (a, b) =>
        (b.release_ts || 0) - (a.release_ts || 0) ||
        a.model_name.localeCompare(b.model_name),
    );
}

/** A callable image or video model by its exact id, else null. */
export function findStudioModel(
  models: readonly StudioCatalogModel[] | null | undefined,
  modelId: string | null | undefined,
): StudioCatalogModel | null {
  if (!modelId) return null;
  const hit = (models ?? []).find((model) => model.model_name === modelId);
  if (!hit || !hit.online || !studioMediaType(hit)) return null;
  return withResolvedVendor(hit);
}

/**
 * The model a blank form starts on: the first demo model the catalog lists
 * now, else the newest listed model of that kind, else none.
 */
export function defaultStudioModel(
  models: readonly StudioCatalogModel[] | null | undefined,
  mediaType: StudioMediaType,
): StudioCatalogModel | null {
  const listed = selectStudioModels(models, mediaType);
  for (const entry of demosFor(mediaType)) {
    const hit = listed.find((model) => model.model_name === entry.modelId);
    if (hit) return hit;
  }
  return listed[0] ?? null;
}

/** The distinct demo models of one kind, in manifest order. */
export function demoModelIds(mediaType: StudioMediaType): string[] {
  return [...new Set(demosFor(mediaType).map((entry) => entry.modelId))];
}
