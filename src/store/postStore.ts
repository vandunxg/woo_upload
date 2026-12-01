// store/postStore.ts
import { create } from "zustand";

type PostFormData = {
  title: string;
  short_description: string;
  description: string;
  image: File | null;
  categories: number[];
  empty: boolean;
};

export type FillableField =
  "title" | "short_description" | "description" | "categories";

// Page order, so the highlight cascades down the form.
const FILL_ORDER: FillableField[] = [
  "title",
  "short_description",
  "description",
  "categories",
];

export type ProductSnapshot = Pick<PostFormData, FillableField>;

// The product being edited in "edit" mode. `original` is what the site had
// when it was fetched; submit sends only the fields that differ from it.
export type EditingProduct = {
  siteId: string;
  productId: number;
  permalink: string;
  status: string;
  original: ProductSnapshot;
  // All current product images, the featured one first.
  imageIds: number[];
  imageSrc: string | null;
};

type PostStore = PostFormData & {
  // Fields written by the last `fill`; a new object per fill so cards can
  // replay their highlight.
  lastFill: { fields: FillableField[] } | null;
  editing: EditingProduct | null;
  setField: <K extends keyof PostFormData>(
    key: K,
    value: PostFormData[K],
  ) => void;
  fill: (data: Partial<ProductSnapshot>) => void;
  // Loads a fetched product into the form; any picked image is dropped so the
  // product keeps its current one unless replaced.
  startEditing: (editing: EditingProduct) => void;
  reset: () => void;
};

export const usePostStore = create<PostStore>((set) => ({
  title: "",
  short_description: "",
  description: "",
  image: null,
  categories: [],
  empty: false,
  lastFill: null,
  editing: null,
  setField: (key, value) => set((state) => ({ ...state, [key]: value })),
  fill: (data) => {
    const fields = FILL_ORDER.filter((key) => data[key] !== undefined);

    if (fields.length === 0) {
      return;
    }

    set({ ...data, empty: false, lastFill: { fields } });
  },
  startEditing: (editing) =>
    set({
      ...editing.original,
      image: null,
      empty: false,
      editing,
      lastFill: { fields: FILL_ORDER },
    }),
  reset: () =>
    set({
      title: "",
      short_description: "",
      description: "",
      image: null,
      categories: [],
      empty: true,
      editing: null,
    }),
}));
