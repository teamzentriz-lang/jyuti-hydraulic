"use server";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { inquiries, products } from "@/db/schema";
import { sendEnquiryEmail } from "@/lib/mail";
import { getSettings } from "@/lib/cms/queries";
import { sendPushToAllSubscribers } from "@/lib/push";

export type InquiryState =
  { ok: true; message: string } | { error: string } | null;

const inquirySchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180),
  phone: z.string().trim().max(40).optional().default(""),
  company: z.string().trim().max(160).optional().default(""),
  subject: z.string().trim().max(200).optional().default(""),
  message: z.string().trim().min(4).max(5000),
  requirements: z.string().trim().max(400),
  source: z.enum(["contact", "quote", "product"]).optional().default("quote"),
  pagePath: z.string().trim().max(300).optional().default(""),
});

export async function submitInquiryAction(
  _prev: InquiryState,
  formData: FormData,
): Promise<InquiryState> {
  if (String(formData.get("companyWebsite") ?? "").trim()) {
    return { ok: true, message: "Thanks. Our team will contact you shortly." };
  }

  const parsed = inquirySchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    company: formData.get("company"),
    subject: formData.get("subject"),
    message: formData.get("message"),
    requirements: formData.get("requirements") ?? "",
    source: formData.get("source") || "quote",
    pagePath: formData.get("pagePath"),
  });
  if (!parsed.success) {
    return {
      error: "Please add your name, a valid email, and a short message.",
    };
  }

  const message = [parsed.data.message, parsed.data.requirements && `Requirements: ${parsed.data.requirements}`]
    .filter(Boolean).join("\n");
  const productId = String(formData.get("productId") ?? "").trim();
  let productEmail: string | null = null;
  try {
    const [product] = z.string().uuid().safeParse(productId).success
      ? await getDb().select({ id: products.id, email: products.enquiryEmail }).from(products)
          .where(and(eq(products.id, productId), eq(products.status, "published"))).limit(1)
      : [];
    productEmail = product?.email ?? null;
    await getDb()
      .insert(inquiries)
      .values({
        name: parsed.data.name,
        email: parsed.data.email,
        phone: parsed.data.phone,
        company: parsed.data.company,
        subject: parsed.data.subject,
        message,
        source: parsed.data.source,
        pagePath: parsed.data.pagePath || null,
        productId: product?.id ?? null,
      });
  } catch {
    return {
      error: "We could not save your enquiry. Please call us or try again.",
    };
  }

  try {
    await sendPushToAllSubscribers({
      title: "New website enquiry",
      body: `${parsed.data.name}${parsed.data.subject ? ` — ${parsed.data.subject}` : ""}`,
      url: "/admin/inquiries/",
      tag: "new-enquiry",
    });
  } catch {
    // Notification delivery should never block a successful website enquiry.
  }

  try {
    const settings = await getSettings();
    const to = productEmail || settings.enquiryToEmail || settings.emailPrimary;
    const lines = [
      `Name: ${parsed.data.name}`,
      `Email: ${parsed.data.email}`,
      parsed.data.phone ? `Phone: ${parsed.data.phone}` : "",
      parsed.data.company ? `Company: ${parsed.data.company}` : "",
      parsed.data.subject ? `Product: ${parsed.data.subject}` : "",
      parsed.data.pagePath ? `Page: ${parsed.data.pagePath}` : "",
      "",
      message,
    ].filter((line) => line !== "");
    await sendEnquiryEmail({
      to,
      replyTo: parsed.data.email,
      subject: parsed.data.subject
        ? `Quote enquiry: ${parsed.data.subject}`
        : `Quote enquiry from ${parsed.data.name}`,
      text: lines.join("\n"),
    });
  } catch {
    // The enquiry is already saved for the admin inbox.
  }

  return { ok: true, message: "Thanks. Our team will contact you shortly." };
}

export async function subscribeNewsletterAction(
  _prev: InquiryState,
  formData: FormData,
): Promise<InquiryState> {
  if (String(formData.get("companyWebsite") ?? "").trim()) {
    return { ok: true, message: "You are subscribed." };
  }
  const email = z
    .string()
    .trim()
    .email()
    .max(180)
    .safeParse(formData.get("email"));
  if (!email.success) return { error: "Enter a valid email address." };
  const name =
    email.data
      .split("@")[0]
      ?.replace(/[._-]+/g, " ")
      .trim()
      .slice(0, 120) || "Subscriber";
  try {
    await getDb().insert(inquiries).values({
      name,
      email: email.data,
      subject: "Newsletter",
      message: "Newsletter subscription",
      source: "contact",
      pagePath: "/",
    });
  } catch {
    return { error: "We could not save that email. Please try again." };
  }
  return { ok: true, message: "You are subscribed." };
}
