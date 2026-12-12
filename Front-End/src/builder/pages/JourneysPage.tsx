import { useEffect, useMemo, useState } from "react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
    formatMeters, isStepSkipped, planJourney, searchPlaces, stepCandidates,
    type JourneyAnswers, type JourneyDto, type JourneyStepDto, type Place, type VenueModel
} from "@indoor-map/core";
import { ChevronsUpDown, CircleAlert, Clock, Flag, GripVertical, HelpCircle, MapPin, Plus, Route, Search, Trash2, Workflow, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "cn";
import { HeaderActions, HeaderStatus } from "../../console/Shell";
import { journeyApi } from "../../console/api";
import { ErrorState } from "../../console/page";
import { useAction, useFeedback } from "../../console/ui";
import { floorLabel } from "../FloorList";
import { useWorkspace } from "../Workspace";
import JourneyMap from "../JourneyMap";

const MAX_STEPS = 15;
const MAX_QUESTIONS = 3;
const MAX_INSTRUCTION = 280;
const newStep = (n: number): JourneyStepDto => ({ title: `Bước ${n}`, targetType: null, targetLocationId: null, optional: false, skipIf: [], dwellMinutes: null, mustConfirm: true });
const newJourney = (): JourneyDto => ({ id: 0, name: "Quy trình mới", description: "", status: "DRAFT", questions: [], steps: [newStep(1), newStep(2)] });

function placeLabel(model: VenueModel, place: Place): string {
    const floor = model.floorsById.get(place.floorId);
    return `${place.name}${floor ? `, ${floorLabel(model, floor)}` : ""}`;
}

/** Đích của bước, viết ngắn để hiện trên thẻ bước */
function targetText(model: VenueModel, step: JourneyStepDto): string | null {
    if (step.targetLocationId != null) {
        const place = model.locationsById.get(step.targetLocationId);
        return place ? placeLabel(model, place) : "Điểm đã bị xoá";
    }
    if (step.targetType) {
        const count = model.locations.filter(l => l.type === step.targetType).length;
        return `${model.typeOf(step.targetType).name} gần nhất trong ${count} nơi`;
    }
    return null;
}

function Idle({ icon, text }: { icon: React.ReactNode; text: string }) {
    return (
        <div className="flex flex-col items-center gap-2 px-4 py-14 text-center">
            <span className="flex shrink-0 items-center justify-center text-muted-foreground [&_svg]:size-7 [&_svg]:stroke-[1.5]">{icon}</span>
            <p className="text-sm text-muted-foreground">{text}</p>
        </div>
    );
}

/** Tìm và chọn một điểm của địa điểm (705 điểm ở sân bay: tìm thay vì danh sách thả xuống) */
function PlacePicker({ model, value, onChange, label }: { model: VenueModel; value: number | null; onChange(id: number): void; label: string }) {
    const [query, setQuery] = useState("");
    const selected = value != null ? model.locationsById.get(value) : undefined;
    const hits = useMemo(() => (query.trim() ? searchPlaces(model, query, { limit: 8 }).map(h => h.place) : []), [model, query]);
    return (
        <div className="space-y-2">
            {selected && (
                <p className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm">
                    <MapPin className="size-4 shrink-0 text-primary" /><span className="min-w-0 flex-1 truncate">{placeLabel(model, selected)}</span>
                </p>
            )}
            <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={query} onChange={e => setQuery(e.target.value)} placeholder={selected ? "Đổi điểm khác" : "Tìm tên điểm"} aria-label={label} className="pl-9" />
            </div>
            {hits.length > 0 && (
                <ul className="max-h-56 overflow-y-auto rounded-md border p-1" aria-label="Kết quả">
                    {hits.map(p => (
                        <li key={p.id}>
                            <button type="button" onClick={() => { onChange(p.id); setQuery(""); }} className="flex w-full flex-col items-start rounded px-2 py-1.5 text-left hover:bg-muted">
                                <span className="text-sm">{p.name}</span>
                                <span className="text-xs text-muted-foreground">{model.typeOf(p.type).name}, {floorLabel(model, model.floorsById.get(p.floorId))}</span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}

// Quy trình (docs/DAC_TA_QUY_TRINH.md, UC027): chuỗi bước dẫn khách qua nhiều nơi (thủ tục → an ninh → cửa ra).
// Cột soạn: tên (kèm ô đổi quy trình), câu hỏi đầu, các bước (bấm một bước để sửa ngay tại chỗ). Phải: bản đồ hoặc sơ đồ, có ô thử tuyến.
export default function JourneysPage() {
    const { venueId, model } = useWorkspace();
    const { confirm } = useFeedback();
    const { busy, run } = useAction();
    const [list, setList] = useState<JourneyDto[] | null>(null);
    const [error, setError] = useState<Error | null>(null);
    const [attempt, setAttempt] = useState(0);
    const [draft, setDraft] = useState<JourneyDto | null>(null);
    const [dirty, setDirty] = useState(false);
    const [stepIndex, setStepIndex] = useState<number | null>(null);
    const [startId, setStartId] = useState<number | null>(null);
    const [answers, setAnswers] = useState<JourneyAnswers>({});
    const [view, setView] = useState<"list" | "flow">("list");
    const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

    useEffect(() => {
        let alive = true;
        journeyApi.list(venueId).then(rows => {
            if (!alive) return;
            setList(rows);
            setError(null);
            // Mở sẵn quy trình đầu tiên để thấy ngay tuyến trên bản đồ
            if (rows[0]) setDraft(d => d ?? structuredClone(rows[0]!));
        }).catch((err: Error) => alive && setError(err));
        return () => {
            alive = false;
        };
    }, [venueId, attempt]);

    const edit = (fn: (j: JourneyDto) => void) => {
        setDraft(current => {
            if (!current) return current;
            const next = structuredClone(current);
            fn(next);
            return next;
        });
        setDirty(true);
    };
    const editStep = (i: number, fn: (s: JourneyStepDto) => void) => edit(j => fn(j.steps[i]!));

    const open = async (journey: JourneyDto) => {
        if (dirty && !(await confirm("Bỏ thay đổi chưa lưu?", { okLabel: "Bỏ thay đổi", danger: true }))) return;
        setDraft(structuredClone(journey));
        setDirty(journey.id === 0);
        setStepIndex(null);
        setAnswers({});
    };

    const save = async (status?: JourneyDto["status"]) => {
        if (!draft) return;
        const body = { ...draft, status: status ?? draft.status };
        const saved = await run(
            () => (draft.id ? journeyApi.update(venueId, draft.id, body) : journeyApi.create(venueId, body)),
            status === "PUBLISHED" ? "Đã công khai quy trình" : status === "DRAFT" ? "Đã chuyển về nháp" : "Đã lưu quy trình"
        );
        if (!saved) return;
        setDraft(saved);
        setDirty(false);
        setList(rows => {
            const others = (rows ?? []).filter(r => r.id !== saved.id);
            return [...others, saved].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.id - b.id);
        });
    };

    const remove = async () => {
        if (!draft) return;
        if (!draft.id) {
            setDraft(null);
            setDirty(false);
            return;
        }
        if (!(await confirm(`Xoá quy trình "${draft.name}"?`, { detail: "Khách sẽ không thấy quy trình này nữa.", danger: true, okLabel: "Xoá" }))) return;
        if (await run(() => journeyApi.remove(venueId, draft.id), "Đã xoá quy trình") !== null) {
            setList(rows => (rows ?? []).filter(r => r.id !== draft.id));
            setDraft(null);
            setDirty(false);
        }
    };

    // Điểm thử tuyến: mặc định là một lối vào / quầy thông tin, không có thì điểm đầu tiên
    const start = useMemo(() => {
        const chosen = startId != null ? model.locationsById.get(startId) : undefined;
        return chosen ?? model.locations.find(l => l.type === "entrance") ?? model.locations.find(l => l.type === "information") ?? model.locations[0];
    }, [model, startId]);
    const plan = useMemo(() => (draft && start ? planJourney(model, start, draft, answers) : null), [model, draft, start, answers]);
    const missingTarget = draft?.steps.findIndex(s => s.targetLocationId == null && !s.targetType) ?? -1;
    const publishBlock = !draft ? null
        : draft.steps.length < 2 ? "Cần ít nhất 2 bước"
            : missingTarget >= 0 ? `Bước ${missingTarget + 1} chưa chọn nơi đến`
                : plan?.error ?? null;

    const step = draft && stepIndex != null ? draft.steps[stepIndex] : undefined;
    const typesWithPlaces = useMemo(() => [...new Set(model.locations.map(l => l.type ?? "other"))]
        .map(code => ({ code, name: model.typeOf(code).name, count: model.locations.filter(l => (l.type ?? "other") === code).length }))
        .sort((a, b) => a.name.localeCompare(b.name, "vi")), [model]);

    const stepEditor = draft && stepIndex != null && step ? (
        <div className="space-y-4 border-t px-3.5 pt-3.5 pb-3">
                <div className="space-y-2">
                    <Label htmlFor="st-title">Tên bước</Label>
                    <Input id="st-title" value={step.title} onChange={e => editStep(stepIndex, s => { s.title = e.target.value; })} />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="st-ins">Hướng dẫn tại bước</Label>
                    <Textarea id="st-ins" rows={3} maxLength={MAX_INSTRUCTION} value={step.instruction ?? ""} placeholder="Chuẩn bị CCCD và thẻ lên máy bay"
                        onChange={e => editStep(stepIndex, s => { s.instruction = e.target.value; })} />
                    <p className="text-right text-xs text-muted-foreground tabular-nums">{(step.instruction ?? "").length}/{MAX_INSTRUCTION}</p>
                </div>
                <div className="space-y-2">
                    <Label>Nơi đến</Label>
                    <Select value={step.targetLocationId != null ? "place" : "type"}
                        onValueChange={v => editStep(stepIndex, s => {
                            if (v === "place") { s.targetType = null; s.targetLocationId = s.targetLocationId ?? null; } else { s.targetLocationId = null; }
                        })}>
                        <SelectTrigger className="w-full" aria-label="Cách chọn nơi đến"><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="type">Theo loại: hệ thống chọn nơi hợp lý nhất</SelectItem>
                            <SelectItem value="place">Một điểm cụ thể</SelectItem>
                        </SelectContent>
                    </Select>
                    {step.targetLocationId != null ? (
                        <PlacePicker model={model} value={step.targetLocationId} label="Điểm đến của bước"
                            onChange={id => editStep(stepIndex, s => { s.targetLocationId = id; s.targetType = null; })} />
                    ) : (
                        <>
                            <Select value={step.targetType ?? ""} onValueChange={v => editStep(stepIndex, s => { s.targetType = v; s.targetLocationId = null; })}>
                                <SelectTrigger className="w-full" aria-label="Loại điểm"><SelectValue placeholder="Chọn loại điểm" /></SelectTrigger>
                                <SelectContent>
                                    {typesWithPlaces.map(t => <SelectItem key={t.code} value={t.code}>{t.name} ({t.count})</SelectItem>)}
                                </SelectContent>
                            </Select>
                            <button type="button" className="text-xs text-primary underline-offset-4 hover:underline"
                                onClick={() => editStep(stepIndex, s => { s.targetType = null; s.targetLocationId = stepCandidates(model, step)[0]?.id ?? model.locations[0]?.id ?? null; })}>
                                Hoặc chọn một điểm cụ thể
                            </button>
                        </>
                    )}
                </div>
                <div className="space-y-2">
                    <Label htmlFor="st-dwell">Thời gian ở bước (phút, ước tính)</Label>
                    <Input id="st-dwell" type="number" min={0} max={600} value={step.dwellMinutes ?? ""} placeholder="Xếp hàng, làm thủ tục"
                        onChange={e => editStep(stepIndex, s => { s.dwellMinutes = e.target.value === "" ? null : Math.max(0, Math.min(600, Number(e.target.value))); })} />
                </div>
                <label className="flex items-start justify-between gap-3">
                    <span className="space-y-0.5">
                        <span className="block text-sm font-medium">Bước tuỳ chọn</span>
                        <span className="block text-xs text-muted-foreground">Khách tự bỏ qua được</span>
                    </span>
                    <Switch checked={Boolean(step.optional)} onCheckedChange={v => editStep(stepIndex, s => { s.optional = v; })} />
                </label>
                <label className="flex items-start justify-between gap-3">
                    <span className="space-y-0.5">
                        <span className="block text-sm font-medium">Bấm "Đã xong" mới sang bước sau</span>
                        <span className="block text-xs text-muted-foreground">Tắt: tới nơi là tự sang bước sau</span>
                    </span>
                    <Switch checked={step.mustConfirm !== false} onCheckedChange={v => editStep(stepIndex, s => { s.mustConfirm = v; })} />
                </label>
                {draft.questions.length > 0 && (
                    <div className="space-y-2">
                        <Label>Bỏ qua bước khi</Label>
                        <p className="text-xs text-muted-foreground">Bỏ khi mọi điều kiện đã chọn đều đúng.</p>
                        {draft.questions.map(q => {
                            const cond = step.skipIf?.find(c => c.questionId === q.id);
                            return (
                                <div key={q.id} className="space-y-1">
                                    <p className="truncate text-xs">{q.text || q.id}</p>
                                    <Select value={cond ? (cond.answer ? "yes" : "no") : "any"}
                                        onValueChange={v => editStep(stepIndex, s => {
                                            const rest = (s.skipIf ?? []).filter(c => c.questionId !== q.id);
                                            s.skipIf = v === "any" ? rest : [...rest, { questionId: q.id, answer: v === "yes" }];
                                        })}>
                                        <SelectTrigger className="w-full" aria-label={`Điều kiện: ${q.text}`}><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="any">Không xét</SelectItem>
                                            <SelectItem value="yes">Khách trả lời Có</SelectItem>
                                            <SelectItem value="no">Khách trả lời Không</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            );
                        })}
                    </div>
                )}
            <div className="flex items-center justify-between border-t pt-3">
                <Button variant="ghost" size="sm" className="-ml-2 text-destructive hover:text-destructive" disabled={draft.steps.length <= 1}
                    onClick={() => { edit(j => { j.steps.splice(stepIndex, 1); }); setStepIndex(null); }}><Trash2 />Xoá bước</Button>
                <Button variant="outline" size="sm" onClick={() => setStepIndex(null)}>Xong</Button>
            </div>
        </div>
    ) : null;

    return (
        <div className="flex min-h-0 flex-1">
            <HeaderStatus>
                {draft && <Badge variant={draft.status === "PUBLISHED" ? "default" : "secondary"}>{draft.status === "PUBLISHED" ? "Công khai" : "Nháp"}</Badge>}
            </HeaderStatus>
            <HeaderActions>
                {draft && (
                    <>
                        <Button variant="ghost" size="icon" onClick={() => void remove()} disabled={busy} aria-label="Xoá quy trình" title="Xoá quy trình"><Trash2 /></Button>
                        {draft.status === "PUBLISHED"
                            ? <Button variant="outline" onClick={() => void save("DRAFT")} disabled={busy || !draft.id}>Về nháp</Button>
                            : <Button variant="outline" onClick={() => void save("PUBLISHED")} disabled={busy || Boolean(publishBlock)} title={publishBlock ?? undefined}>Công khai</Button>}
                        <Button onClick={() => void save()} disabled={busy || !dirty}>Lưu</Button>
                    </>
                )}
            </HeaderActions>

            {/* Giữa: quy trình đang soạn */}
            <section aria-label="Quy trình đang soạn" className="flex min-w-0 flex-1 bg-paper">
                {!draft ? (
                    <div className="m-auto w-96 overflow-hidden rounded-xl border bg-background">
                        {error && <div className="p-3"><ErrorState error={error} onRetry={() => setAttempt(a => a + 1)} /></div>}
                        {!list && !error && <div className="space-y-2 p-3">{[0, 1].map(i => <Skeleton key={i} className="h-10 rounded-md" />)}</div>}
                        {list?.length === 0 && <Idle icon={<Workflow />} text="Tạo quy trình đầu tiên, ví dụ: làm thủ tục, kiểm tra an ninh, ra cửa máy bay." />}
                        {list && list.length > 0 && (
                            <ul className="divide-y">
                                {list.map(j => (
                                    <li key={j.id}>
                                        <button type="button" onClick={() => void open(j)} className="flex w-full flex-col items-start px-4 py-2.5 text-left hover:bg-muted">
                                            <span className="text-sm font-medium">{j.name}</span>
                                            <span className="text-xs text-muted-foreground">{j.steps.length} bước, {j.status === "PUBLISHED" ? "công khai" : "nháp"}</span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                        <div className="border-t p-3"><Button className="w-full" onClick={() => void open(newJourney())}><Plus />Tạo quy trình</Button></div>
                    </div>
                ) : (
                    <>
                    <div className="flex w-[400px] shrink-0 flex-col divide-y overflow-y-auto border-r bg-background">

                        <div className="space-y-3 p-4">
                            <div className="flex items-center gap-1.5">
                                <Input id="jr-name" aria-label="Tên quy trình" value={draft.name} maxLength={120} className="h-9 font-semibold"
                                    onChange={e => edit(j => { j.name = e.target.value; })} />
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button variant="outline" size="icon" className="size-9 shrink-0" aria-label="Đổi quy trình" title="Đổi quy trình"><ChevronsUpDown /></Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end" className="w-72">
                                        {(list ?? []).map(j => (
                                            <DropdownMenuItem key={j.id} onSelect={() => j.id !== draft.id && void open(j)} className="flex-col items-start gap-0">
                                                <span className={cn("w-full truncate text-sm", j.id === draft.id && "font-semibold text-primary")}>{j.id === draft.id ? draft.name : j.name}</span>
                                                <span className="text-xs text-muted-foreground">{j.steps.length} bước, {j.status === "PUBLISHED" ? "công khai" : "nháp"}{j.id === draft.id && dirty ? ", chưa lưu" : ""}</span>
                                            </DropdownMenuItem>
                                        ))}
                                        {(list?.length ?? 0) > 0 && <DropdownMenuSeparator />}
                                        <DropdownMenuItem onSelect={() => void open(newJourney())}><Plus />Tạo quy trình mới</DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </div>
                            <Textarea id="jr-desc" aria-label="Mô tả cho khách" rows={2} placeholder="Mô tả cho khách" value={draft.description ?? ""} onChange={e => edit(j => { j.description = e.target.value; })} />
                        </div>

                        <div className="space-y-3 p-4">
                            <div className="flex items-center justify-between gap-3">
                                <p className="text-sm font-semibold">Câu hỏi đầu <span className="font-normal text-muted-foreground">{draft.questions.length ? `(${draft.questions.length}/${MAX_QUESTIONS})` : "Hỏi Có/Không để bỏ bước không cần"}</span></p>
                                <Button variant="ghost" size="sm" className="-mr-2 text-primary" disabled={draft.questions.length >= MAX_QUESTIONS}
                                    onClick={() => edit(j => {
                                        const used = new Set(j.questions.map(q => q.id));
                                        let n = 1;
                                        while (used.has(`q${n}`)) n++;
                                        j.questions.push({ id: `q${n}`, text: "" });
                                    })}><Plus />Thêm</Button>
                            </div>
                            {draft.questions.map((q, qi) => (
                                <div key={q.id} className="flex items-center gap-2">
                                    <Input value={q.text} placeholder="Bạn đã check-in trực tuyến chưa?" aria-label={`Câu hỏi ${qi + 1}`}
                                        onChange={e => edit(j => { j.questions[qi]!.text = e.target.value; })} />
                                    <Button variant="ghost" size="icon" aria-label="Xoá câu hỏi" onClick={() => edit(j => {
                                        j.questions.splice(qi, 1);
                                        j.steps.forEach(s => { s.skipIf = (s.skipIf ?? []).filter(c => c.questionId !== q.id); });
                                    })}><X /></Button>
                                </div>
                            ))}
                        </div>

                        <div className="space-y-3 p-4">
                            <div className="flex items-baseline justify-between gap-3">
                                <p className="text-sm font-semibold">Các bước <span className="font-normal text-muted-foreground">({draft.steps.length})</span></p>
                                {plan && !plan.error && (
                                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums"><Clock className="size-3.5" />
                                        {Math.max(1, Math.round(plan.walkSeconds / 60))} phút đi bộ{plan.dwellMinutes ? `, chờ ${plan.dwellMinutes} phút` : ""}
                                    </p>
                                )}
                            </div>
                            {plan?.error && (
                                <p role="alert" className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                                    <CircleAlert className="mt-0.5 size-4 shrink-0" />{plan.error}
                                </p>
                            )}
                            {(
                                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={({ active, over }) => {
                                    if (!over || active.id === over.id) return;
                                    const from = Number(String(active.id).slice(2)), to = Number(String(over.id).slice(2));
                                    edit(j => { j.steps = arrayMove(j.steps, from, to); });
                                    setStepIndex(to);
                                }}>
                                    <SortableContext items={draft.steps.map((_, i) => `s-${i}`)} strategy={verticalListSortingStrategy}>
                                        <ol className="space-y-1.5">
                                            {draft.steps.map((s, i) => {
                                                const sp = plan?.steps[i];
                                                return (
                                                    <SortableStep key={i} id={`s-${i}`} index={i} step={s} target={targetText(model, s)} selected={stepIndex === i}
                                                        skipped={Boolean(isStepSkipped(s, answers) || sp?.skipped)} skipReason={sp?.skipped ? sp.skipReason : undefined}
                                                        arrive={!sp?.skipped && sp?.route ? formatMeters(sp.route.distance) : undefined}
                                                        onSelect={() => setStepIndex(stepIndex === i ? null : i)}>{stepIndex === i ? stepEditor : null}</SortableStep>
                                                );
                                            })}
                                        </ol>
                                    </SortableContext>
                                </DndContext>
                            )}
                            <Button variant="outline" size="sm" disabled={draft.steps.length >= MAX_STEPS}
                                onClick={() => { edit(j => { j.steps.push(newStep(j.steps.length + 1)); }); setStepIndex(draft.steps.length); }}><Plus />Thêm bước</Button>
                        </div>
                    </div>
                    <div className="relative min-w-0 flex-1">
                        {view === "flow" ? (
                            <div className="absolute inset-0 overflow-auto bg-paper bg-[linear-gradient(#eef0f3_1px,transparent_1px),linear-gradient(90deg,#eef0f3_1px,transparent_1px)] bg-[size:24px_24px] p-8">
                                <JourneyFlow model={model} journey={draft} start={start} plan={plan} stepIndex={stepIndex} onSelect={setStepIndex} />
                            </div>
                        ) : <JourneyMap model={model} plan={plan} start={start} stepIndex={stepIndex} onSelectStep={setStepIndex} className="absolute inset-0" />}
                        <div aria-label="Thử tuyến" className="absolute top-3 left-3 z-[900] w-72 overflow-hidden rounded-lg bg-background shadow-[0_2px_8px_rgb(0_0_0/.08),0_0_0_1px_rgb(0_0_0/.06)]">
                            <div className="space-y-1.5 p-3">
                                <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><Route className="size-3.5" />Thử tuyến, khách bắt đầu từ</p>
                                <PlacePicker model={model} value={start?.id ?? null} onChange={setStartId} label="Điểm thử tuyến" />
                            </div>
                            {draft.questions.length > 0 && (
                                <div className="space-y-2 border-t p-3">
                                    <p className="text-xs font-medium text-muted-foreground">Khách trả lời Có</p>
                                    {draft.questions.map(q => (
                                        <label key={q.id} className="flex items-center gap-2 text-sm">
                                            <Switch checked={answers[q.id] === true} onCheckedChange={v => setAnswers(a => ({ ...a, [q.id]: v }))} />
                                            <span className="min-w-0 truncate">{q.text || q.id}</span>
                                        </label>
                                    ))}
                                </div>
                            )}
                        </div>
                        <div role="tablist" aria-label="Cách xem" className="absolute top-3 right-3 z-[900] inline-flex gap-0.5 rounded-lg bg-background p-0.5 shadow-[0_1px_2px_rgb(0_0_0/.08),0_0_0_1px_rgb(0_0_0/.04)]">
                            {([["list", "Bản đồ"], ["flow", "Sơ đồ"]] as const).map(([v, label]) => (
                                <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => setView(v)}
                                    className={cn("h-7 rounded-md px-3 text-sm", view === v ? "bg-foreground font-medium text-background" : "text-muted-foreground hover:text-foreground")}>{label}</button>
                            ))}
                        </div>
                    </div>
                    </>
                )}
            </section>

        </div>
    );
}

/** Một bước trong danh sách: kéo tay nắm để đổi thứ tự (dnd-kit, có cả bàn phím: Space rồi mũi tên). Bấm để mở phần sửa ngay dưới. */
function SortableStep({ id, index, step, target, selected, skipped, skipReason, arrive, onSelect, children }: {
    id: string; index: number; step: JourneyStepDto; target: string | null; selected: boolean; skipped: boolean; skipReason?: string; arrive?: string; onSelect(): void; children?: React.ReactNode;
}) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
    const meta = [target, step.dwellMinutes ? `${step.dwellMinutes} phút` : null, step.optional ? "tuỳ chọn" : null, (step.skipIf?.length ?? 0) > 0 ? "có điều kiện" : null].filter(Boolean).join(", ");
    return (
        <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }}
            className={cn("rounded-lg border bg-background transition-colors", selected && "border-primary ring-1 ring-primary",
                skipped && !selected && "opacity-60", isDragging && "relative z-10 shadow-[0_8px_48px_rgba(0,0,0,.12)]")}>
            <div className="flex items-center gap-2 py-2 pr-3 pl-1.5">
                <button type="button" aria-label={`Kéo để đổi thứ tự bước ${index + 1}`} className="flex h-7 w-5 cursor-grab touch-none items-center justify-center rounded text-muted-foreground hover:text-foreground active:cursor-grabbing" {...attributes} {...listeners}>
                    <GripVertical className="size-4" />
                </button>
                <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-md text-xs font-semibold text-white", selected ? "bg-primary" : "bg-foreground")}>{index + 1}</span>
                <button type="button" onClick={onSelect} aria-expanded={selected} className="min-w-0 flex-1 text-left">
                    <span className="flex items-baseline gap-2">
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{step.title || "Chưa đặt tên"}</span>
                        {arrive && <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{arrive}</span>}
                    </span>
                    {target
                        ? <span className="block truncate text-xs text-muted-foreground">{skipReason ?? meta}</span>
                        : <span className="flex items-center gap-1 text-xs text-destructive"><CircleAlert className="size-3.5" />Chưa chọn nơi đến</span>}
                </button>
            </div>
            {children}
        </li>
    );
}

function Line() {
    return <span aria-hidden="true" className="mx-auto block h-6 w-0.5 bg-[#c8ccd3]" />;
}

/** Sơ đồ quy trình: bắt đầu → câu hỏi → từng bước; bước có điều kiện thì vẽ nhánh "bỏ qua" vòng bên phải */
function JourneyFlow({ model, journey, start, plan, stepIndex, onSelect }: {
    model: VenueModel; journey: JourneyDto; start: Place | undefined; plan: ReturnType<typeof planJourney> | null; stepIndex: number | null; onSelect(i: number): void;
}) {
    const qText = (qid: string) => journey.questions.find(q => q.id === qid)?.text || qid;
    return (
        <div className="mx-auto w-full max-w-2xl">
            <div className="mx-auto flex w-full max-w-md flex-col">
                <div className="mx-auto flex items-center gap-2 rounded-full bg-foreground px-4 py-2 text-sm font-semibold text-background">
                    <Flag className="size-4" />Bắt đầu{start ? ` tại ${start.name}` : ""}
                </div>
                {journey.questions.map(q => (
                    <div key={q.id} className="contents">
                        <Line />
                        <div className="mx-auto flex max-w-full items-center gap-2 rounded-lg border-2 border-dashed border-[#c8ccd3] bg-background px-4 py-2.5 text-sm">
                            <HelpCircle className="size-4 shrink-0 text-muted-foreground" /><span className="truncate">{q.text || "Câu hỏi chưa nhập"}</span>
                            <span className="shrink-0 text-muted-foreground">Có / Không</span>
                        </div>
                    </div>
                ))}
                {journey.steps.map((s, i) => {
                    const sp = plan?.steps[i];
                    const conds = s.skipIf ?? [];
                    return (
                        <div key={i} className="contents">
                            <Line />
                            <div className="relative">
                                <button type="button" onClick={() => onSelect(i)}
                                    className={cn("flex w-full items-center gap-3 rounded-lg border bg-background px-4 py-3 text-left transition-colors hover:border-foreground/30",
                                        s.optional && "border-dashed", stepIndex === i && "border-primary ring-1 ring-primary", sp?.skipped && "opacity-60")}>
                                    <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-[8px] text-sm font-semibold text-white", stepIndex === i ? "bg-primary" : "bg-foreground")}>{i + 1}</span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate font-semibold">{s.title || "Chưa đặt tên"}</span>
                                        <span className="block truncate text-[13px] text-muted-foreground">
                                            {sp?.place ? placeLabel(model, sp.place) : targetText(model, s) ?? "Chưa chọn nơi đến"}
                                            {s.dwellMinutes ? ` · ${s.dwellMinutes} phút` : ""}
                                        </span>
                                        {(conds.length > 0 || s.optional) && (
                                            <span className="mt-1 block text-xs text-muted-foreground">
                                                ↷ {conds.length ? `Bỏ qua khi ${conds.map(c => `${qText(c.questionId).replace(/\?$/, "")}: ${c.answer ? "Có" : "Không"}`).join(", ")}` : "Khách tự bỏ qua được"}
                                            </span>
                                        )}
                                    </span>
                                    {sp?.route && !sp.skipped && <span className="shrink-0 text-[13px] font-semibold text-primary tabular-nums">{formatMeters(sp.route.distance)}</span>}
                                </button>
                            </div>
                        </div>
                    );
                })}
                <Line />
                <div className="mx-auto flex items-center gap-2 rounded-full border-2 border-foreground bg-background px-4 py-2 text-sm font-semibold">
                    <MapPin className="size-4" />Hoàn tất{plan && !plan.error ? ` · ${Math.max(1, Math.round(plan.walkSeconds / 60)) + plan.dwellMinutes} phút` : ""}
                </div>
            </div>
        </div>
    );
}
