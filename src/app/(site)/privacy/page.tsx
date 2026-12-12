import Link from "next/link";
import { siteOrigin } from "@/lib/paths";

export const metadata = { title: "Enquiry and newsletter privacy", description: "How Jyoti Hydraulic uses enquiry details and newsletter subscriptions, and how to contact the team about information you submitted.", alternates: { canonical: siteOrigin() + "/privacy/" } };

export default function PrivacyPage() {
  return <main className="site-container section-shell">
    <h1>Enquiry and newsletter privacy</h1>
    <h2>Requesting a quote</h2>
    <p>Jyoti Hydraulic records the contact details and requirements you submit, along with the enquiry page and selected product. The sales team uses these details to respond and prepare your quote.</p>
    <h2>Newsletter subscriptions</h2>
    <p>When you subscribe, we record your email address to send company updates. You can ask us to stop sending updates or ask about information you submitted through our <Link href="/contact/">contact page</Link>.</p>
  </main>;
}
