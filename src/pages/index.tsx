import { useMemo, useState } from "react";
import { Button } from "@heroui/button";

import JsonImport from "./JsonImport";

import DefaultLayout from "@/layouts/default";
import CategoryCard from "@/components/CategoryCard";
import UploadCard from "@/components/UploadCard";
import DescriptionCard from "@/components/DescriptionCard";
import ShortDescriptionCard from "@/components/ShortDescriptionCard";
import TitleCard from "@/components/TitleCard";
import ProductLinkImport from "@/components/ProductLinkImport";
import { useSiteCategories } from "@/hooks/useSiteCategories";
import { usePostStore } from "@/store/postStore";
import { pushNotification } from "@/lib/utils";
import { buildProductChanges, withParentCategories } from "@/lib/productEdit";
import { useSiteStore } from "@/store/siteStore";
import { useAppModeStore } from "@/store/appModeStore";
import { useUploadQueueStore } from "@/store/uploadQueueStore";
import { WatermarkSettings } from "@/types/watermark";
import { BackgroundSettings } from "@/types/background";
import { useWatermarkSettingsStore } from "@/store/watermarkSettingsStore";
import { useBackgroundSettingsStore } from "@/store/backgroundSettingsStore";

const pickWatermarkSettings = (): WatermarkSettings => {
  const { enabled, logoDataUrl, opacity, sizePercent, position } =
    useWatermarkSettingsStore.getState();

  return { enabled, logoDataUrl, opacity, sizePercent, position };
};

const pickBackgroundSettings = (): BackgroundSettings => {
  const { enabled, fit, color, width, height } =
    useBackgroundSettingsStore.getState();

  return { enabled, fit, color, width, height };
};

const CHANGE_LABELS = {
  name: "Title",
  short_description: "Short Desc",
  description: "Description",
  categoryIds: "Category",
} as const;

export default function IndexPage() {
  const [formKey, setFormKey] = useState(0);
  const mode = useAppModeStore((state) => state.mode);
  const isEditMode = mode === "edit";
  const { categories: siteCategories } = useSiteCategories();
  const {
    title,
    short_description,
    description,
    image,
    categories: selectedCategoryIds,
    editing,
    reset,
  } = usePostStore();
  const categoriesById = useMemo(
    () => new Map(siteCategories.map((category) => [category.id, category])),
    [siteCategories],
  );

  // Edit mode: what would be sent if submitted now.
  const changes = useMemo(
    () =>
      editing
        ? buildProductChanges(
            editing.original,
            {
              title,
              short_description,
              description,
              categories: selectedCategoryIds,
            },
            categoriesById,
          )
        : null,
    [
      categoriesById,
      description,
      editing,
      selectedCategoryIds,
      short_description,
      title,
    ],
  );
  const changedLabels = useMemo(() => {
    const labels = changes
      ? (Object.keys(changes) as Array<keyof typeof CHANGE_LABELS>).map(
          (key) => CHANGE_LABELS[key],
        )
      : [];

    return image ? [...labels, "Image"] : labels;
  }, [changes, image]);

  const missingFields = useMemo(() => {
    const missing: string[] = [];

    if (isEditMode && !editing) {
      missing.push("Product link");
    }

    if (!title) {
      missing.push("Title");
    }

    // Edit mode keeps the product's current image and description.
    if (!isEditMode && !image) {
      missing.push("Image");
    }

    if (!isEditMode && !description) {
      missing.push("Description");
    }

    if (selectedCategoryIds.length === 0) {
      missing.push("Category");
    }

    return missing;
  }, [
    description,
    editing,
    image,
    isEditMode,
    selectedCategoryIds.length,
    title,
  ]);
  const isReadyToSubmit =
    missingFields.length === 0 && (!isEditMode || changedLabels.length > 0);

  const clearForm = () => {
    reset();
    setFormKey((prev) => prev + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const submitCreate = () => {
    if (!image) {
      pushNotification("Image is required", "danger");

      return;
    }

    if (!title) {
      pushNotification("Title is required", "danger");

      return;
    }

    if (selectedCategoryIds.length === 0) {
      pushNotification("Please select at least one category", "danger");

      return;
    }

    if (!description) {
      pushNotification("Description is required", "danger");

      return;
    }

    const site = useSiteStore.getState().getActiveSite();

    if (!site) {
      pushNotification("No active site selected", "danger");

      return;
    }

    useUploadQueueStore.getState().enqueue({
      kind: "create",
      siteId: site.id,
      siteName: site.name,
      title,
      short_description,
      description,
      categoryIds: withParentCategories(selectedCategoryIds, categoriesById),
      image,
      watermark: pickWatermarkSettings(),
      background: pickBackgroundSettings(),
    });

    clearForm();
    pushNotification(`Queued "${title}" for upload`, "success");
  };

  const submitUpdate = () => {
    if (!editing || !changes) {
      pushNotification("Paste a product link to edit first", "danger");

      return;
    }

    const site = useSiteStore.getState().getActiveSite();

    // Categories come from the active site, so it must be the product's site.
    if (!site || site.id !== editing.siteId) {
      pushNotification(
        "This product belongs to another site, fetch it again",
        "danger",
      );

      return;
    }

    if (!title) {
      pushNotification("Title is required", "danger");

      return;
    }

    if (selectedCategoryIds.length === 0) {
      pushNotification("Please select at least one category", "danger");

      return;
    }

    if (changedLabels.length === 0) {
      pushNotification("Không có thay đổi nào để cập nhật", "warning");

      return;
    }

    useUploadQueueStore.getState().enqueue({
      kind: "update",
      siteId: site.id,
      siteName: site.name,
      title,
      productId: editing.productId,
      changes,
      image,
      galleryImageIds: editing.imageIds.slice(1),
      watermark: pickWatermarkSettings(),
      background: pickBackgroundSettings(),
    });

    clearForm();
    pushNotification(
      `Queued update for "${title}" (${changedLabels.join(", ")})`,
      "success",
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (isEditMode) {
      submitUpdate();
    } else {
      submitCreate();
    }
  };

  const handleReset = () => {
    reset();
    setFormKey((prev) => prev + 1);
    pushNotification("Form reset", "default");
  };

  const statusLabel = isReadyToSubmit
    ? isEditMode
      ? "Ready to update"
      : "Ready to publish"
    : isEditMode && editing && missingFields.length === 0
      ? "No changes"
      : "Incomplete";

  return (
    <DefaultLayout>
      <form className="pb-8 pt-4 md:pt-6" onSubmit={handleSubmit}>
        <div className="mb-4 rounded-xl border bg-content1 p-4">
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="flex items-center gap-2 text-xl font-semibold">
                {isEditMode ? "Edit Product" : "Fast Product Upload"}
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    isEditMode
                      ? "bg-amber-100 text-amber-700"
                      : "bg-primary-100 text-primary-700"
                  }`}
                >
                  {isEditMode ? "Edit mode" : "Post mode"}
                </span>
              </h1>
              <p className="text-sm text-muted-foreground">
                {isEditMode
                  ? "Paste a product link, edit what you need; only changed fields are updated."
                  : "Follow the fast lane: paste JSON, upload image, check categories, then finish description."}
              </p>
            </div>
            <div
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors duration-300 ${
                isReadyToSubmit
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-amber-100 text-amber-700"
              }`}
            >
              {statusLabel}
            </div>
          </div>
          {missingFields.length > 0 && (
            <p className="mt-2 text-xs text-muted-foreground">
              Missing: {missingFields.join(", ")}
            </p>
          )}
        </div>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
          <section className="space-y-4">
            {isEditMode ? (
              <ProductLinkImport key={formKey} />
            ) : (
              <JsonImport
                key={formKey}
                onImport={(data) => usePostStore.getState().fill(data)}
              />
            )}

            <TitleCard />

            <ShortDescriptionCard />

            <DescriptionCard />
          </section>

          <aside className="space-y-4 xl:sticky xl:top-20 xl:self-start">
            <div className="rounded-xl border bg-content1 p-4">
              <h3 className="text-sm font-semibold">
                {isEditMode ? "Update Action" : "Publish Action"}
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {isEditMode
                  ? "Workflow: paste link, edit, then update. Unchanged image is kept as is."
                  : "Workflow: paste JSON, image, categories, description, then publish."}
              </p>

              {isEditMode ? (
                <div className="mt-3 rounded-md border p-2 text-xs">
                  {editing ? (
                    changedLabels.length > 0 ? (
                      <>Changed: {changedLabels.join(", ")}</>
                    ) : (
                      <span className="text-muted-foreground">
                        No changes yet
                      </span>
                    )
                  ) : (
                    <span className="text-muted-foreground">
                      No product loaded
                    </span>
                  )}
                </div>
              ) : (
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-md border p-2">
                    Title: {title ? "OK" : "-"}
                  </div>
                  <div className="rounded-md border p-2">
                    Image: {image ? "OK" : "-"}
                  </div>
                  <div className="rounded-md border p-2">
                    Category: {selectedCategoryIds.length ? "OK" : "-"}
                  </div>
                  <div className="rounded-md border p-2">
                    Short Desc: {short_description ? "OK" : "-"}
                  </div>
                  <div className="rounded-md border p-2 col-span-2">
                    Description: {description ? "OK" : "-"}
                  </div>
                </div>
              )}

              <div className="mt-4 space-y-2">
                <Button className="w-full" color="primary" type="submit">
                  {isEditMode ? "Update Product" : "Publish Product"}
                </Button>
                <Button
                  className="w-full"
                  type="button"
                  variant="bordered"
                  onPress={handleReset}
                >
                  Reset Form
                </Button>
              </div>
            </div>

            <UploadCard />

            <CategoryCard />
          </aside>
        </div>
      </form>
    </DefaultLayout>
  );
}
