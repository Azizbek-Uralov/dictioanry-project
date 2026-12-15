import { PageHeader } from "../components/ui/PageHeader";
import { ImportWizard } from "../features/import/components/ImportWizard";

export default function ImportPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Ma'lumotlarni import qilish"
        description="JSON fayldan tillar, turkumlar, kategoriyalar, lug'atlar va so'zlarni ommaviy qo'shish."
      />

      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <ImportWizard scope="bundle" />
      </div>
    </div>
  );
}
