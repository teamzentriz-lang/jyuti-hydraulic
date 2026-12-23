"use client";

import type { AboutContent } from "@/lib/cms/about";
import type { MediaItem } from "@/lib/cms/queries";
import { WhyEditor } from "./editors";
import { MediaPicker } from "./media-picker";
import { inputClass, labelClass } from "./styles";

export function AboutEditor({ initial, media }: { initial: AboutContent; media: MediaItem[] }) {
  function field(key: Exclude<keyof AboutContent, "reasons" | "values" | "offers">, label: string, rows = 0) {
    const value = initial[key];
    const props = {
      name: "about." + key,
      defaultValue: Array.isArray(value) ? value.join("\n") : value,
      className: inputClass,
    };
    return (
      <label className="block">
        <span className={labelClass}>{label}</span>
        {rows ? <textarea {...props} rows={rows} /> : <input {...props} required={key === "welcomeTitle"} />}
      </label>
    );
  }

  function images(key: "welcomeImage" | "whyImage" | "values" | "offers", label: string) {
    const refs = initial[key];
    return (
      <div>
        <span className={labelClass}>{label}</span>
        <MediaPicker name={"about." + key} known={media} imagesOnly multiple={Array.isArray(refs)}
          initialIds={Array.isArray(refs) ? refs : refs ? [refs] : []} />
      </div>
    );
  }

  return (
    <div className="space-y-6 md:col-span-2">
      <section className="space-y-3 border-t border-line pt-4">
        <h2 className="text-lg font-bold text-navy">About Us introduction</h2>
        {field("welcomeTitle", "Welcome heading")}
        {field("intro", "Introduction", 6)}
        {images("welcomeImage", "Welcome image")}
        {field("products", "Product highlights (one per line)", 4)}
        {field("button", "Products button text (leave empty to hide)")}
      </section>
      <section className="space-y-3 border-t border-line pt-4">
        <h2 className="text-lg font-bold text-navy">Why Choose Us</h2>
        {field("whyHeading", "Section heading")}
        {field("whyTitle", "Subheading")}
        {field("whyBody", "Description", 4)}
        {images("whyImage", "Supporting image")}
        <span className={labelClass}>Expandable reasons</span>
        <WhyEditor name="about.reasons" initial={initial.reasons} />
      </section>
      <div className="grid gap-5 border-t border-line pt-4 md:grid-cols-2">
        <div className="space-y-3">
          {field("visionHeading", "Vision heading")}
          {field("vision", "Vision", 5)}
        </div>
        <div className="space-y-3">
          {field("missionHeading", "Mission heading")}
          {field("mission", "Mission", 5)}
        </div>
      </div>
      <section className="space-y-3 border-t border-line pt-4">
        <h2 className="text-lg font-bold text-navy">Values and offers</h2>
        {field("valuesHeading", "Values heading")}
        {images("values", "Values images")}
        {field("offersHeading", "Offers heading")}
        {images("offers", "Offers images")}
      </section>
    </div>
  );
}
