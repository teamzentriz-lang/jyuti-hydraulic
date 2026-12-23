"use client";

import { useActionState, useState } from "react";
import { RelationManyField } from "@/components/admin/editors";
import { Notice } from "@/components/admin/page-header";
import { inputClass, labelClass, primaryButtonClass } from "@/components/admin/styles";
import type { listingSettings } from "@/lib/cms/product-listing";
import { saveListing } from "./save";

export function ListingForm({ options, settings, initialIds }: {
  options: { value: string; label: string }[];
  settings: ReturnType<typeof listingSettings>;
  initialIds: string[];
}) {
  const [state, action, pending] = useActionState(saveListing, null);
  const [custom, setCustom] = useState(settings.ids.length > 0);
  return (
    <form action={action} className="space-y-5">
      <section className="grid gap-4 rounded-lg border border-line bg-white p-4 md:grid-cols-2">
        <label>
          <span className={labelClass}>Cards per batch</span>
          <input className={inputClass} type="number" name="batchSize" min={1} max={60} required defaultValue={settings.batchSize} />
        </label>
        <label>
          <span className={labelClass}>View More button text</span>
          <input className={inputClass} name="buttonLabel" maxLength={50} required defaultValue={settings.buttonLabel} />
        </label>
      </section>
      <section className="space-y-4 rounded-lg border border-line bg-white p-4">
        <label className={labelClass}>
          <input type="checkbox" name="custom" checked={custom} onChange={event => setCustom(event.target.checked)} />
          {" "}Choose and arrange cards manually
        </label>
        <p className="text-sm text-muted">
          {custom ? "Add cards below, then use First, Up or Down to position them. Only selected cards appear on All Products. Selected top-level categories also appear as filters."
            : "All published top-level categories appear automatically in category sort order. Enable manual selection to include individual products."}
        </p>
        <div hidden={!custom}>
          <RelationManyField name="ids" options={options} initialIds={initialIds} listing />
        </div>
      </section>
      {state && <Notice tone={state.error ? "error" : "ok"}>{state.error || "Product listing saved."}</Notice>}
      <button type="submit" className={primaryButtonClass} disabled={pending}>{pending ? "Saving…" : "Save listing"}</button>
    </form>
  );
}
