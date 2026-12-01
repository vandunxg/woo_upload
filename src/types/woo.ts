export type WooCategory = {
  id: number;
  name: string;
  slug: string;
  parent: number;
};

// Product as returned by `wc/v3/products` with `context=edit` (raw content,
// not rendered HTML).
export type WooProduct = {
  id: number;
  name: string;
  slug: string;
  permalink: string;
  status: string;
  short_description: string;
  description: string;
  categories: Array<{ id: number; name: string; slug: string }>;
  images: Array<{ id: number; src: string }>;
};
