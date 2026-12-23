import assert from "node:assert/strict";
import test from "node:test";
import { groupCertificates } from "../src/lib/cms/certificates";

function scan(filename: string, certificateNumber = "") {
  return { id: filename, filename, src: "/" + filename, certificateNumber, title: "certificates", caption: "" };
}

test("imported GST and Udyam pages stay together and open with their covers", () => {
  const groups = groupCertificates([
    scan("Jyoti_Hydraulic_GST_Page_2-scaled.jpg"),
    scan("MSME-CERTIFICATE_page-0001.jpg"),
    scan("JYOTI-HYDRAULIC-ISO-Certificate-1-scaled.jpg"),
    scan("JYOTI_HYDRAULIC_GST_CERTIFICATE_Page1.jpg"),
    scan("Udyam-reGISTRATION_page-0001.jpg"),
    scan("Udyam-resistrati_page-0001.jpg"),
  ]);
  assert.deepEqual(groups.map(group => group.length), [2, 1, 1, 2]);
  assert.deepEqual(groups[0].map(page => page.title), ["GST registration certificate", "GST registration annexure A"]);
  assert.equal(groups[3][0].title, "Udyam registration certificate");
});

test("CMS grouping keeps sort order, leaves standalone scans separate and omits private numbers", () => {
  const groups = groupCertificates([
    scan("front.jpg", " Test-123 "),
    scan("single.jpg"),
    scan("back.jpg", "test-123"),
    scan("other.jpg"),
  ]);
  assert.deepEqual(groups.map(group => group.map(page => page.id)), [["front.jpg", "back.jpg"], ["single.jpg"], ["other.jpg"]]);
  assert.doesNotMatch(JSON.stringify(groups), /test-123/i);
});
