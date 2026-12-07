// The rules for the table of the dataset (scripts/lib/dataset-table.js), as
// a script for the CMS page. The field "Excel file" of the CMS
// (public/admin/dataset-field.js) imports it, so the check before a save
// uses the same file as the scripts of the data pipeline.
import source from "../../../scripts/lib/dataset-table.js?raw";

export function GET() {
  return new Response(source, {
    headers: { "Content-Type": "text/javascript; charset=utf-8" },
  });
}
