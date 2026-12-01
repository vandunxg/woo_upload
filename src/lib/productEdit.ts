import { normalizeSiteBaseUrl } from "@/lib/site";
import { EditingProduct, ProductSnapshot } from "@/store/postStore";
import { WooCategory, WooProduct } from "@/types/woo";

export type ProductRef = { id: number } | { slug: string };

export type ParsedProductLink =
  { ok: true; ref: ProductRef } | { ok: false; error: string };

// Fields of a product update; only the ones that changed are present.
export type ProductChanges = {
  name?: string;
  short_description?: string;
  description?: string;
  categoryIds?: number[];
};

// Strict on purpose: auto-fetch on paste should only fire for real links.
export const isHttpUrl = (text: string) =>
  /^https?:\/\/\S+$/i.test(text.trim());

const stripWww = (hostname: string) => hostname.replace(/^www\./i, "");

const toPositiveId = (value: string | null) => {
  const id = Number(value);

  return Number.isInteger(id) && id > 0 ? id : null;
};

const decodeSegment = (segment: string) => {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
};

// Resolves a link on the active site to a product: pretty permalinks
// (/product/<slug>/), ?p=<id>, ?product=<slug> and wp-admin edit links
// (post.php?post=<id>).
export const parseProductLink = (
  input: string,
  siteBaseUrl: string,
): ParsedProductLink => {
  const value = input.trim();

  if (!value) {
    return { ok: false, error: "Hãy dán link sản phẩm" };
  }

  let url: URL;
  let site: URL;

  try {
    url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    site = new URL(normalizeSiteBaseUrl(siteBaseUrl));
  } catch {
    return { ok: false, error: "Link không hợp lệ" };
  }

  if (stripWww(url.hostname) !== stripWww(site.hostname)) {
    return {
      ok: false,
      error: `Link không thuộc site đang chọn (${site.hostname})`,
    };
  }

  const params = url.searchParams;
  const isAdminEdit = /\/wp-admin\/post\.php$/i.test(url.pathname);
  const id = toPositiveId(params.get(isAdminEdit ? "post" : "p"));

  if (id) {
    return { ok: true, ref: { id } };
  }

  const slugParam = params.get("product")?.trim();

  if (slugParam) {
    return { ok: true, ref: { slug: slugParam } };
  }

  // Ignore the site's own sub-directory (WordPress installed under /shop).
  const sitePath = site.pathname.replace(/\/+$/, "");
  const path =
    sitePath && url.pathname.startsWith(`${sitePath}/`)
      ? url.pathname.slice(sitePath.length)
      : url.pathname;
  const segments = path.split("/").filter(Boolean);
  const lastSegment = segments[segments.length - 1];
  const slug = lastSegment ? decodeSegment(lastSegment).trim() : "";

  if (!slug || isAdminEdit) {
    return { ok: false, error: "Link không trỏ tới sản phẩm nào" };
  }

  return { ok: true, ref: { slug } };
};

export const toEditingProduct = (
  siteId: string,
  product: WooProduct,
): EditingProduct => {
  const images = product.images ?? [];

  return {
    siteId,
    productId: product.id,
    permalink: product.permalink ?? "",
    status: product.status ?? "",
    original: {
      title: product.name ?? "",
      short_description: product.short_description ?? "",
      description: product.description ?? "",
      categories: (product.categories ?? []).map((category) => category.id),
    },
    imageIds: images.map((image) => image.id),
    imageSrc: images[0]?.src ?? null,
  };
};

// Adds each selected category's direct parent, as product creation does.
export const withParentCategories = (
  categoryIds: number[],
  categoriesById: Map<number, WooCategory>,
) => {
  const result = new Set<number>(categoryIds);

  categoryIds.forEach((categoryId) => {
    const parentId = categoriesById.get(categoryId)?.parent;

    if (parentId) {
      result.add(parentId);
    }
  });

  return [...result];
};

const sameIds = (a: number[], b: number[]) => {
  const setA = new Set(a);
  const setB = new Set(b);

  return setA.size === setB.size && [...setA].every((id) => setB.has(id));
};

// Compares the form with the fetched product. Categories are compared as the
// user picked them; parents are added only when the selection changed, so an
// untouched product never gets categories it didn't have.
export const buildProductChanges = (
  original: ProductSnapshot,
  current: ProductSnapshot,
  categoriesById: Map<number, WooCategory>,
): ProductChanges => {
  const changes: ProductChanges = {};

  if (current.title !== original.title) {
    changes.name = current.title;
  }

  if (current.short_description !== original.short_description) {
    changes.short_description = current.short_description;
  }

  if (current.description !== original.description) {
    changes.description = current.description;
  }

  if (!sameIds(current.categories, original.categories)) {
    changes.categoryIds = withParentCategories(
      current.categories,
      categoriesById,
    );
  }

  return changes;
};
