import type { Metadata } from "next";
import { PrinterSetup } from "@/components/printer-setup";
import { ReceiptPaper } from "@/components/receipt";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Option, Select, Textarea, TextField } from "@/components/ui/field";
import { Card, PageHeader } from "@/components/ui/layout";
import { requirePermission } from "@/server/auth/dal";
import { saveCompany } from "@/server/modules/settings/company-actions";
import { COMPANY_FIELDS, getCompany } from "@/server/modules/settings/company";
import { savePrinter } from "@/server/modules/settings/printer-actions";
import { getPrinter } from "@/server/modules/settings/printer";
import { getT } from "@/server/i18n";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Settings") };
}

const LONG = new Set(["company.address", "company.invoiceFooter"]);

export default async function SettingsPage() {
  await requirePermission("admin:access");
  const t = await getT();
  const [company, printer] = await Promise.all([getCompany(), getPrinter()]);

  return (
    <>
      <div className="no-print">
      <PageHeader title="Settings" description="Company details for invoices, and the printer used for receipts." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Company details" className="max-w-2xl">
          <p className="mb-4 text-sm text-(--muted)">{t("Printed at the top and bottom of every invoice.")}</p>
          <ActionForm action={saveCompany} submitLabel="Save" resetOnSuccess={false}>
            {COMPANY_FIELDS.map((f) =>
              LONG.has(f.key) ? (
                <Field key={f.key} label={f.label} name={f.key}>
                  <Textarea name={f.key} defaultValue={company[f.key]} />
                </Field>
              ) : (
                <TextField key={f.key} label={f.label} name={f.key} defaultValue={company[f.key]} />
              ),
            )}
          </ActionForm>
        </Card>

        <Card title="Printer" className="max-w-2xl">
          <ActionForm action={savePrinter} submitLabel="Save" resetOnSuccess={false}>
            <TextField label="Printer name" name="printer.name" defaultValue={printer.name} hint="A name for this shop printer, for example Front desk." />
            <Field label="Receipt paper" name="printer.paper">
              <Select name="printer.paper" defaultValue={printer.paper}>
                <Option value="80mm">80 mm receipt</Option>
                <Option value="58mm">58 mm receipt</Option>
              </Select>
            </Field>
            <Field
              label="How to print receipts"
              name="printer.mode"
              hint="Browser uses any printer installed on this computer. USB and network send the receipt straight to a thermal printer."
            >
              <Select name="printer.mode" defaultValue={printer.mode}>
                <Option value="browser">Browser print window</Option>
                <Option value="usb">USB thermal printer</Option>
                <Option value="network">Network printer</Option>
              </Select>
            </Field>
            <TextField
              label="Printer IP address"
              name="printer.host"
              defaultValue={printer.host}
              hint="Needed for a network printer, for example 192.168.1.50. The computer running this app must be able to reach that printer."
            />
            <TextField label="Printer port" name="printer.port" defaultValue={String(printer.port)} hint="Usually 9100." />
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" name="printer.autoPrint" defaultChecked={printer.autoPrint} className="size-4 accent-(--teal)" />
              {t("Print new receipts automatically")}
            </label>
          </ActionForm>
          <PrinterSetup />
        </Card>
      </div>
      </div>
      <div className="hidden print:block">
        <ReceiptPaper>
          <p className="text-center font-bold">{printer.name || company["company.name"] || "an-nafi"}</p>
          <p className="text-center">{t("Printer test")}</p>
          <p className="text-center">{printer.paper}</p>
          <p className="text-center">OK</p>
        </ReceiptPaper>
      </div>
    </>
  );
}
