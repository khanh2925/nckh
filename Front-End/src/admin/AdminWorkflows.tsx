import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useLocalDraft } from "../builder/localDraft";
import { Section } from "../console/page";
import { useFeedback } from "../console/ui";
import { SampleBadge } from "./AdminSystem";

// Use case "Quản lý danh mục", phần quy trình mẫu: mẫu mà chủ địa điểm chọn khi tạo quy trình trong Builder.
// Backend chưa có API nên danh sách lưu tạm trên trình duyệt; ba mẫu đầu trùng với mẫu Builder đang đưa ra.
type Step = { title: string; minutes: number };
type Workflow = { id: number; kind: string; name: string; steps: Step[] };

const KIND: Record<string, string> = { school: "Trường học", airport: "Sân bay", hospital: "Bệnh viện", mall: "TTTM", office: "Văn phòng" };
const s = (title: string, minutes: number): Step => ({ title, minutes });
const DEFAULTS: Workflow[] = [
    { id: 1, kind: "school", name: "Buổi học đầu tiên", steps: [s("Vào sảnh chính", 2), s("Ghé văn phòng khoa", 10), s("Làm thẻ thư viện", 10), s("Tới phòng học", 3)] },
    { id: 2, kind: "airport", name: "Đi máy bay", steps: [s("Làm thủ tục, ký gửi hành lý", 15), s("Kiểm tra an ninh", 10), s("Ra cửa máy bay", 5)] },
    { id: 3, kind: "hospital", name: "Khám bệnh", steps: [s("Lấy số, đăng ký khám", 10), s("Đóng phí khám", 5), s("Vào phòng khám", 20), s("Nhận thuốc", 10)] },
    { id: 4, kind: "hospital", name: "Tái khám", steps: [s("Xác nhận lịch hẹn", 5), s("Vào phòng khám", 15), s("Nhận thuốc", 10)] },
    { id: 5, kind: "office", name: "Khách tới làm việc", steps: [s("Đăng ký ở lễ tân", 5), s("Nhận thẻ khách", 2), s("Lên phòng họp", 4)] }
];

export function WorkflowTemplates() {
    const { toast, confirm } = useFeedback();
    const [list, setList] = useLocalDraft<Workflow[]>("indoor-map.workflowTemplates", DEFAULTS);
    const [openId, setOpenId] = useState<number | null>(list[0]?.id ?? null);
    const current = list.find(w => w.id === openId) ?? null;
    const patch = (next: Partial<Workflow>) => setList(old => old.map(w => (w.id === openId ? { ...w, ...next } : w)));
    const setStep = (i: number, next: Partial<Step>) => current && patch({ steps: current.steps.map((st, n) => (n === i ? { ...st, ...next } : st)) });
    const move = (i: number, by: number) => {
        if (!current) return;
        const steps = [...current.steps];
        const [item] = steps.splice(i, 1);
        if (!item) return;
        steps.splice(i + by, 0, item);
        patch({ steps });
    };
    const add = () => {
        const id = Math.max(0, ...list.map(w => w.id)) + 1;
        setList(old => [...old, { id, kind: "hospital", name: "Quy trình mới", steps: [s("Bước 1", 5)] }]);
        setOpenId(id);
    };
    const remove = async () => {
        if (!current) return;
        if (!(await confirm(`Xoá mẫu “${current.name}”?`, { danger: true, okLabel: "Xoá", detail: "Quy trình mà địa điểm đã tạo từ mẫu này giữ nguyên." }))) return;
        setList(old => old.filter(w => w.id !== current.id));
        setOpenId(list.find(w => w.id !== current.id)?.id ?? null);
        toast("Đã xoá mẫu");
    };
    const minutes = (w: Workflow) => w.steps.reduce((sum, st) => sum + (Number.isFinite(st.minutes) ? st.minutes : 0), 0);

    return (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
            <Section title="Quy trình mẫu" flush actions={<span className="flex items-center gap-3"><SampleBadge /><Button size="sm" onClick={add}><Plus />Thêm</Button></span>}>
                <ul className="divide-y">
                    {list.length === 0 && <li className="px-5 py-8 text-center text-sm text-muted-foreground">Chưa có mẫu nào. Bấm Thêm để tạo mẫu đầu tiên.</li>}
                    {list.map(w => (
                        <li key={w.id}>
                            <button type="button" onClick={() => setOpenId(w.id)} aria-current={w.id === openId || undefined}
                                className="flex w-full items-center gap-3 px-5 py-2.5 text-left text-sm hover:bg-muted/60 aria-[current]:bg-primary/5">
                                <span className="min-w-0 flex-1 truncate font-medium">{w.name}</span>
                                <span className="w-24 shrink-0 text-muted-foreground">{KIND[w.kind] ?? w.kind}</span>
                                <span className="w-28 shrink-0 text-right text-xs text-muted-foreground tabular-nums">{w.steps.length} bước, {minutes(w)} phút</span>
                            </button>
                        </li>
                    ))}
                </ul>
            </Section>

            {current ? (
                <Section title="Sửa mẫu" actions={<Button variant="outline" size="sm" className="text-destructive" onClick={() => void remove()}><Trash2 />Xoá</Button>}>
                    <div className="grid gap-4">
                        <div className="grid grid-cols-[minmax(0,1fr)_11rem] gap-3">
                            <div className="grid gap-1.5">
                                <Label htmlFor="wf-name">Tên quy trình</Label>
                                <Input id="wf-name" value={current.name} onChange={e => patch({ name: e.target.value })} />
                            </div>
                            <div className="grid gap-1.5">
                                <Label>Loại hình</Label>
                                <Select value={current.kind} onValueChange={kind => patch({ kind })}>
                                    <SelectTrigger aria-label="Loại hình"><SelectValue /></SelectTrigger>
                                    <SelectContent>{Object.entries(KIND).map(([k, label]) => <SelectItem key={k} value={k}>{label}</SelectItem>)}</SelectContent>
                                </Select>
                            </div>
                        </div>
                        <ol className="grid gap-2">
                            {current.steps.map((st, i) => (
                                <li key={i} className="flex items-center gap-2">
                                    <span className="flex size-6 shrink-0 items-center justify-center rounded bg-foreground text-[11px] font-semibold text-background">{i + 1}</span>
                                    <Input aria-label={`Tên bước ${i + 1}`} value={st.title} onChange={e => setStep(i, { title: e.target.value })} className="h-8 flex-1" />
                                    <Input type="number" min={1} aria-label={`Số phút bước ${i + 1}`} value={Number.isFinite(st.minutes) ? st.minutes : ""}
                                        onChange={e => setStep(i, { minutes: e.target.valueAsNumber })} className="h-8 w-16 text-right tabular-nums" />
                                    <span className="w-8 text-xs text-muted-foreground">phút</span>
                                    <Button variant="ghost" size="icon" className="size-8" aria-label={`Đưa bước ${i + 1} lên`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button>
                                    <Button variant="ghost" size="icon" className="size-8" aria-label={`Đưa bước ${i + 1} xuống`} disabled={i === current.steps.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button>
                                    <Button variant="ghost" size="icon" className="size-8" aria-label={`Xoá bước ${i + 1}`} disabled={current.steps.length === 1}
                                        onClick={() => patch({ steps: current.steps.filter((_, n) => n !== i) })}><Trash2 /></Button>
                                </li>
                            ))}
                        </ol>
                        <div><Button variant="outline" size="sm" onClick={() => patch({ steps: [...current.steps, s(`Bước ${current.steps.length + 1}`, 5)] })}><Plus />Thêm bước</Button></div>
                    </div>
                </Section>
            ) : (
                <div className="rounded-xl border border-dashed px-6 py-10 text-center text-sm text-muted-foreground">Chọn một mẫu ở danh sách bên trái để sửa.</div>
            )}
        </div>
    );
}
