import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@heroui/button";
import { Card, CardBody, CardHeader } from "@heroui/card";
import { Input } from "@heroui/input";
import { ExternalLink, Link2, Loader2 } from "lucide-react";

import {
  isHttpUrl,
  parseProductLink,
  toEditingProduct,
} from "@/lib/productEdit";
import { pushNotification } from "@/lib/utils";
import { fetchProductFromSite } from "@/lib/wooRequests";
import { usePostStore } from "@/store/postStore";
import { useSiteStore } from "@/store/siteStore";

const isEditableTarget = (target: EventTarget | null) => {
  const element = target as HTMLElement | null;
  const tag = element?.tagName;

  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    (element?.isContentEditable ?? false)
  );
};

// Edit mode entry point: paste a product link (into the field, or anywhere
// outside a text field) and the product is fetched and loaded into the form.
const ProductLinkImport = () => {
  const editing = usePostStore((state) => state.editing);
  const startEditing = usePostStore((state) => state.startEditing);
  const [link, setLink] = useState("");
  const [isFetching, setIsFetching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Bumped per fetch (and on unmount) so only the latest response lands.
  const requestRef = useRef(0);

  useEffect(
    () => () => {
      requestRef.current += 1;
    },
    [],
  );

  const fetchLink = useCallback(
    async (raw: string) => {
      const site = useSiteStore.getState().getActiveSite();

      if (!site) {
        setError("No active site selected");

        return;
      }

      const parsed = parseProductLink(raw, site.baseUrl);

      if (!parsed.ok) {
        setError(parsed.error);
        pushNotification(parsed.error, "danger");

        return;
      }

      const requestId = ++requestRef.current;

      setIsFetching(true);
      setError(null);

      try {
        const product = await fetchProductFromSite(site.id, parsed.ref);

        if (requestId !== requestRef.current) return;

        startEditing(toEditingProduct(site.id, product));
        pushNotification(`Đã tải "${product.name}" để sửa`, "success");
      } catch (err) {
        if (requestId !== requestRef.current) return;

        const message = (err as Error)?.message || "Không tải được sản phẩm";

        setError(message);
        pushNotification(message, "danger");
      } finally {
        if (requestId === requestRef.current) {
          setIsFetching(false);
        }
      }
    },
    [startEditing],
  );

  const handlePastedLink = useCallback(
    (event: { preventDefault: () => void }, text: string) => {
      const value = text.trim();

      if (!isHttpUrl(value)) {
        return;
      }

      // Replace the field instead of inserting into it, then fetch.
      event.preventDefault();
      setLink(value);
      void fetchLink(value);
    },
    [fetchLink],
  );

  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      // Links pasted into the description etc. are just text.
      if (event.defaultPrevented || isEditableTarget(event.target)) {
        return;
      }

      handlePastedLink(event, event.clipboardData?.getData("text/plain") ?? "");
    };

    window.addEventListener("paste", handlePaste);

    return () => {
      window.removeEventListener("paste", handlePaste);
    };
  }, [handlePastedLink]);

  return (
    <Card className="w-full">
      <CardHeader className="flex items-center gap-2">
        <Link2 className="h-4 w-4" />
        <h3 className="text-lg font-semibold">Product Link</h3>
      </CardHeader>
      <CardBody className="space-y-3">
        <div className="flex gap-2">
          <Input
            aria-label="Product link"
            placeholder="Paste product link (Ctrl + V) to fetch and edit"
            value={link}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void fetchLink(link);
              }
            }}
            onPaste={(event) =>
              handlePastedLink(event, event.clipboardData.getData("text/plain"))
            }
            onValueChange={(value) => {
              setLink(value);
              setError(null);
            }}
          />
          <Button
            color="primary"
            isDisabled={!link.trim()}
            isLoading={isFetching}
            type="button"
            onPress={() => void fetchLink(link)}
          >
            Fetch
          </Button>
        </div>

        {error && <p className="text-sm text-danger">{error}</p>}

        {isFetching && (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Loader2 className="size-3 animate-spin" /> Fetching product...
          </p>
        )}

        {editing && (
          <div className="flex items-center justify-between gap-3 rounded-md border bg-default-50 px-3 py-2 text-xs duration-300 animate-in fade-in-0">
            <div className="min-w-0">
              <p className="font-semibold">
                Editing product #{editing.productId}
                {editing.status && editing.status !== "publish" && (
                  <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 font-medium text-amber-700">
                    {editing.status}
                  </span>
                )}
              </p>
              <p className="truncate text-muted-foreground">
                {editing.permalink}
              </p>
            </div>
            {editing.permalink && (
              <a
                className="flex shrink-0 items-center gap-1 text-primary hover:underline"
                href={editing.permalink}
                rel="noreferrer"
                target="_blank"
              >
                Open <ExternalLink className="size-3" />
              </a>
            )}
          </div>
        )}
      </CardBody>
    </Card>
  );
};

export default ProductLinkImport;
