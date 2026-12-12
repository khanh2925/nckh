import { useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import type * as Leaflet from "leaflet";
import type React from "react";
import { anchorsFromTwoPoints, controlDistance, createProjection, describeProjection, svgPixelsPerMeter, withMeasuredDistance, type ControlPoint, type FloorDto, type PlanDto } from "@indoor-map/core";
import { Check, ChevronRight, CircleCheck, Layers, LoaderCircle, MapPin, Minus, MousePointerClick, Plus, RotateCcw, Search, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import L from "../../lib/leaflet";
import { api } from "../../lib/data";
import { buildPlanOverlay, parsePlanSvg, rasterAsSvg } from "../../lib/planSvg";
import { planApi } from "../../console/api";
import { EmptyState } from "../../console/page";
import { HeaderActions, HeaderStatus, SaveState } from "../../console/Shell";
import { useAction, useFeedback } from "../../console/ui";
import { mapColors, signIcon } from "../layers";
import { useWorkspace } from "../Workspace";
import { geocode } from "../LocationPicker";

// Tải bản vẽ mặt bằng và chấm 2 cặp điểm mốc: bấm trên bản vẽ (pixel), rồi bấm điểm tương ứng trên bản đồ (lat/lng).
type Pick = "a-img" | "a-map" | "b-img" | "b-map" | null;
interface Source {
    svg?: string;
    imageUrl?: string;
    width: number;
    height: number;
    fileName?: string;
}
interface Mark {
    image?: [number, number];
    latlng?: [number, number];
}

const MAX_BYTES = 8 * 1024 * 1024;
const STEPS = ["Tải bản vẽ", "Chấm 2 cặp mốc", "Đo và lưu"];
const PICK_TEXT: Record<Exclude<Pick, null>, string> = {
    "a-img": "Bấm mốc A trên bản vẽ (khung trái), ví dụ một góc tường hoặc chân cột",
    "a-map": "Bấm đúng chỗ đó trên bản đồ (khung phải), hoặc dán toạ độ của nó vào ô tìm rồi nhấn Enter",
    "b-img": "Bấm mốc B trên bản vẽ, chọn chỗ cách xa A, ví dụ góc tường đối diện",
    "b-map": "Bấm đúng chỗ B đó trên bản đồ, hoặc dán toạ độ của nó vào ô tìm rồi nhấn Enter"
};

function sourceFromPlan(plan?: PlanDto): Source | null {
    if (!plan?.width || !plan.height || (!plan.svg && !plan.imageUrl)) return null;
    return { svg: plan.svg, imageUrl: plan.imageUrl, width: plan.width, height: plan.height };
}

/** URL dùng được trong <img>/L.imageOverlay cho bản vẽ */
function sourceUrl(source: Source, svgText: string | null): string | null {
    if (source.svg ?? svgText) return `data:image/svg+xml;charset=utf-8,${encodeURIComponent((source.svg ?? svgText)!)}`;
    return source.imageUrl ?? null;
}

async function readFile(file: File): Promise<Source> {
    if (file.size > MAX_BYTES) throw new Error("Tệp lớn hơn 8 MB. Hãy nén ảnh hoặc xuất SVG gọn hơn.");
    if (file.type === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg")) {
        const text = await file.text();
        const doc = new DOMParser().parseFromString(text, "image/svg+xml").documentElement;
        if (!doc || doc.nodeName.toLowerCase() !== "svg") throw new Error("Tệp SVG không hợp lệ.");
        const vb = doc.getAttribute("viewBox")?.trim().split(/[\s,]+/).map(Number);
        const width = vb?.[2] || parseFloat(doc.getAttribute("width") || "0");
        const height = vb?.[3] || parseFloat(doc.getAttribute("height") || "0");
        if (!width || !height) throw new Error("SVG thiếu viewBox hoặc width/height.");
        return { svg: text, width, height, fileName: file.name };
    }
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error("Chỉ nhận SVG, PNG, JPG hoặc WebP. PDF: hãy xuất sang SVG/PNG trước.");
    const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Không đọc được tệp"));
        reader.readAsDataURL(file);
    });
    const size = await new Promise<{ w: number; h: number }>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
        img.onerror = () => reject(new Error("Ảnh hỏng"));
        img.src = dataUrl;
    });
    return { imageUrl: dataUrl, width: size.w, height: size.h, fileName: file.name };
}

export default function CalibratePage() {
    const { venueId, data, model, reload } = useWorkspace();
    const { toast, confirm } = useFeedback();
    const { busy, run } = useAction();
    const [params, setParams] = useSearchParams();
    const floors = useMemo(() => [...data.floors].sort((a, b) => a.buildingId - b.buildingId || b.level - a.level), [data.floors]);
    const floorId = Number(params.get("floor")) || floors[0]?.id || null;
    const floor = floors.find(f => f.id === floorId);

    if (!floor) {
        return (
            <div className="mx-auto w-full max-w-3xl px-6 py-6">
                <EmptyState icon={<Layers />} title="Chưa có tầng" description="Thêm toà nhà và tầng trước, rồi tải bản vẽ cho từng tầng."
                    action={<Button asChild><Link to={`/builder/v/${venueId}/buildings`}>Thêm toà nhà và tầng</Link></Button>} />
            </div>
        );
    }
    return <Calibrator key={floor.id} floor={floor} floors={floors} onFloor={id => setParams({ floor: String(id) })}
        busy={busy} model={model} save={async plan => {
            const saved = await run(() => planApi.setPlan(venueId, floor.id, plan), plan ? "Đã lưu mặt bằng và điểm mốc" : "Đã gỡ mặt bằng");
            if (saved) await reload("floors");
            return Boolean(saved);
        }} toast={toast} confirm={confirm} buildingCode={id => data.buildings.find(b => b.id === id)?.code ?? ""}
        multiBuilding={data.buildings.length > 1} />;
}

interface CalibratorProps {
    floor: FloorDto;
    floors: FloorDto[];
    onFloor(id: number): void;
    busy: boolean;
    model: ReturnType<typeof useWorkspace>["model"];
    save(plan: PlanDto | null): Promise<boolean>;
    toast(text: string, kind?: "ok" | "err"): void;
    confirm: ReturnType<typeof useFeedback>["confirm"];
    buildingCode(id: number): string;
    multiBuilding: boolean;
}

function Calibrator({ floor, floors, onFloor, busy, model, save, toast, confirm, buildingCode, multiBuilding }: CalibratorProps) {
    const [source, setSource] = useState<Source | null>(() => sourceFromPlan(floor.plan));
    const [svgText, setSvgText] = useState<string | null>(null);
    const [a, setA] = useState<Mark>(() => (floor.plan?.anchor ? { image: floor.plan.anchor.image, latlng: floor.plan.anchor.latlng } : {}));
    const [b, setB] = useState<Mark>(() => (floor.plan?.end ? { image: floor.plan.end.image, latlng: floor.plan.end.latlng } : {}));
    const [depthScale, setDepthScale] = useState(floor.plan?.depthScale ?? 1);
    const [pick, setPick] = useState<Pick>(() => (floor.plan?.anchor ? null : "a-img"));
    const [opacity, setOpacity] = useState(0.6);
    const [dirty, setDirty] = useState(false);
    // Khoảng cách thật giữa 2 mốc (m), người dùng gõ; trống = tự lấy từ tỉ lệ khai trong SVG, hoặc theo bản đồ
    const [measured, setMeasured] = useState("");
    const fileInput = useRef<HTMLInputElement>(null);

    // Bản vẽ dạng tệp (/plans/...svg): tải chữ SVG để vẽ lớp chồng
    useEffect(() => {
        if (!source || source.svg || !source.imageUrl || source.imageUrl.startsWith("data:")) return;
        let alive = true;
        void api.fetchPlanSvg({ imageUrl: source.imageUrl }).then(text => alive && setSvgText(text));
        return () => {
            alive = false;
        };
    }, [source]);

    const pxPerMeter = useMemo(() => svgPixelsPerMeter(source?.svg ?? svgText ?? ""), [source, svgText]);
    const pixelGap = a.image && b.image ? Math.hypot(b.image[0] - a.image[0], b.image[1] - a.image[1]) : null;
    const typed = Number(measured.replace(",", "."));
    const autoMeters = pxPerMeter && pixelGap ? pixelGap / pxPerMeter : null;
    const meters = typed > 0 ? typed : autoMeters;
    const ctrlA = a.image && a.latlng ? ({ image: a.image, latlng: a.latlng } as ControlPoint) : null;
    const ctrlB = b.image && b.latlng ? ({ image: b.image, latlng: b.latlng } as ControlPoint) : null;
    const mapMeters = ctrlA && ctrlB ? controlDistance(ctrlA, ctrlB) : null;
    // Có số đo: B trên bản đồ được kéo dọc hướng A→B tới đúng khoảng cách đó
    const fixedB = ctrlA && ctrlB && meters ? withMeasuredDistance(ctrlA, ctrlB, meters) : ctrlB;
    const anchors = ctrlA && fixedB ? anchorsFromTwoPoints(ctrlA, fixedB) : null;
    const draft: PlanDto | null = source && anchors ? { ...source, anchor: anchors.anchor, end: anchors.end, depthScale } : null;
    const projection = useMemo(() => (draft ? createProjection(draft) : null), [draft?.anchor?.latlng[0], draft?.anchor?.latlng[1], draft?.end?.latlng[0], draft?.end?.latlng[1], depthScale, source]); // eslint-disable-line react-hooks/exhaustive-deps
    const info = draft ? describeProjection(draft) : null;
    const overlay = useMemo(() => (projection && draft ? { projection, plan: draft, svgText: source?.svg ?? svgText, opacity } : null),
        [projection, svgText, opacity, source]); // eslint-disable-line react-hooks/exhaustive-deps

    const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (file) await takeFile(file);
    };
    const [dragging, setDragging] = useState(false);
    const takeFile = async (file: File) => {
        try {
            const next = await readFile(file);
            setSource(next);
            setSvgText(null);
            setA({});
            setB({});
            setDepthScale(1);
            setMeasured("");
            setPick("a-img");
            setDirty(true);
            toast(`Đã tải ${file.name}, ${Math.round(next.width)}×${Math.round(next.height)}. Chấm 2 cặp mốc.`);
        } catch (err) {
            toast((err as Error).message, "err");
        }
    };

    const doSave = async () => {
        if (!source) return;
        const plan: PlanDto = { width: source.width, height: source.height, ...(source.svg ? { svg: source.svg } : { imageUrl: source.imageUrl }) };
        if (anchors) Object.assign(plan, { anchor: anchors.anchor, end: anchors.end, depthScale });
        if (await save(plan)) setDirty(false);
    };

    const removePlan = async () => {
        if (!(await confirm(`Gỡ mặt bằng của ${floor.name}?`, { danger: true, okLabel: "Gỡ mặt bằng", detail: "Địa điểm và lối đi vẫn giữ nguyên (theo lat/lng)." }))) return;
        if (await save(null)) {
            setSource(null);
            setA({});
            setB({});
        }
    };

    const hasA = Boolean(a.image && a.latlng);
    const hasB = Boolean(b.image && b.latlng);
    const pairs = Number(hasA) + Number(hasB);
    const step = !source ? 0 : pairs < 2 ? 1 : 2;
    const mpp = info ? (info.metersPerPixel < 0.1 ? `${(info.metersPerPixel * 100).toFixed(2).replace(".", ",")} cm/px` : `${info.metersPerPixel.toFixed(3).replace(".", ",")} m/px`) : "—";
    const gap = typed > 0 && mapMeters != null ? Math.abs(mapMeters - typed) : null;
    const canSave = Boolean(source) && (dirty || !floor.plan);
    const pickImage = pick === "a-img" || pick === "b-img";
    const pickMap = pick === "a-map" || pick === "b-map";
    const pickFile = () => fileInput.current?.click();
    const resetMarks = () => {
        setA({});
        setB({});
        setPick("a-img");
        setDirty(true);
    };

    return (
        <div className="flex min-h-0 flex-1 flex-col">
            {source && <HeaderStatus><SaveState state={busy ? "saving" : dirty ? "dirty" : "saved"} /></HeaderStatus>}
            {source && <HeaderActions>
                <Button disabled={!canSave || busy} title={source && pairs < 2 ? `Cần thêm ${2 - pairs} cặp mốc để căn chỉnh` : undefined} onClick={() => void doSave()}>
                    {anchors ? "Lưu căn chỉnh" : "Lưu bản vẽ"}
                </Button>
            </HeaderActions>}
            <input ref={fileInput} type="file" accept=".svg,image/svg+xml,image/png,image/jpeg,image/webp" hidden onChange={e => void onFile(e)} />

            {/* Trên: chọn tầng bên trái, tiến độ 3 bước (không đánh số, tránh lẫn với số bước ở thanh bên) và tệp đang mở bên phải */}
            <div className="flex h-12 shrink-0 items-center gap-4 border-b bg-background px-4">
                <nav aria-label="Tầng" className="flex min-w-0 items-center gap-1 overflow-x-auto">
                    <span className="mr-1 shrink-0 text-xs text-muted-foreground">Tầng</span>
                    {floors.map(f => {
                        const active = f.id === floor.id;
                        return (
                            <button key={f.id} type="button" aria-current={active ? "true" : undefined} onClick={() => onFloor(f.id)}
                                className={`flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-sm transition-colors ${active ? "bg-primary/10 font-medium text-primary" : "text-foreground hover:bg-muted"}`}>
                                {multiBuilding && <span className={`text-xs ${active ? "" : "text-muted-foreground"}`}>{buildingCode(f.buildingId)}</span>}
                                <span className="max-w-40 truncate">{f.name}</span>
                                {f.plan?.anchor && <CircleCheck className="size-3.5 text-success" aria-label="Đã căn chỉnh" />}
                            </button>
                        );
                    })}
                </nav>
                <ol aria-label="Các bước" className="ml-auto flex shrink-0 items-center gap-1 text-[13px]">
                    {STEPS.map((label, i) => (
                        <li key={label} aria-current={i === step ? "step" : undefined} className="flex items-center gap-1">
                            {i > 0 && <ChevronRight className="size-3.5 text-muted-foreground/60" aria-hidden="true" />}
                            <span className={`flex items-center gap-1 rounded-md px-1.5 py-1 ${i < step ? "text-muted-foreground" : i === step ? "font-medium text-primary" : "text-muted-foreground"}`}>
                                {i < step && <Check className="size-3.5 text-success" strokeWidth={2.5} aria-hidden="true" />}
                                {label}
                                {i < step && <span className="sr-only">(xong)</span>}
                            </span>
                        </li>
                    ))}
                </ol>
                {source && (
                    <span className="hidden max-w-56 shrink-0 truncate border-l pl-4 text-xs text-muted-foreground tabular-nums xl:block" title={source.fileName}>
                        {source.fileName ?? "Bản vẽ đã lưu"}, {Math.round(source.width)} × {Math.round(source.height)} px
                    </span>
                )}
            </div>

            <div className="flex min-h-0 flex-1">
            {/* Giữa: bản vẽ (pixel) và bản đồ nền (lat/lng) cạnh nhau */}
            {!source ? (
                <section aria-label="Bản vẽ mặt bằng" className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_340px] gap-4 bg-paper p-4"
                    onDragOver={e => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)}
                    onDrop={e => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files?.[0]; if (f) void takeFile(f); }}>
                    <div className="flex min-h-0 flex-col overflow-hidden rounded-xl border bg-card">
                        <div className="flex h-12 shrink-0 items-center border-b px-4">
                            <h2 className="text-sm font-semibold">Tệp bản vẽ, {multiBuilding ? `${buildingCode(floor.buildingId)}, ` : ""}{floor.name}</h2>
                        </div>
                        <div className="flex min-h-0 flex-1 p-4">
                            <button type="button" onClick={pickFile}
                                className={`flex flex-1 flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed text-center outline-none transition-colors focus-visible:border-primary ${dragging ? "border-primary bg-primary/[.05]" : "border-border bg-muted/30 hover:border-primary/50 hover:bg-primary/[.03]"}`}>
                                <Upload className={`size-7 stroke-[1.5] ${dragging ? "text-primary" : "text-muted-foreground"}`} aria-hidden="true" />
                                <span className="text-base font-medium">{dragging ? "Thả tệp để tải lên" : "Kéo thả bản vẽ vào đây"}</span>
                                <span className="text-sm text-muted-foreground">hoặc</span>
                                <span className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">Chọn tệp trên máy</span>
                            </button>
                        </div>
                        <dl className="grid shrink-0 grid-cols-3 border-t text-sm">
                            <div className="border-r px-4 py-2.5"><dt className="text-xs text-muted-foreground">Định dạng</dt><dd className="font-medium">SVG, PNG, JPG, WebP</dd></div>
                            <div className="border-r px-4 py-2.5"><dt className="text-xs text-muted-foreground">Dung lượng</dt><dd className="font-medium">Tối đa 8 MB</dd></div>
                            <div className="px-4 py-2.5"><dt className="text-xs text-muted-foreground">Bản vẽ PDF</dt><dd className="font-medium">Xuất sang SVG hoặc PNG trước</dd></div>
                        </dl>
                    </div>
                    <aside aria-label="Sau khi tải lên" className="flex min-h-0 flex-col overflow-hidden rounded-xl border bg-card">
                        <div className="flex h-12 shrink-0 items-center border-b px-4">
                            <h2 className="text-sm font-semibold">Sau khi tải lên</h2>
                        </div>
                        <div className="flex justify-center border-b bg-muted/30 px-4 py-5"><AnchorDiagram /></div>
                        <ul className="divide-y text-sm">
                            {([
                                [MousePointerClick, "Chấm A, B trên bản vẽ", "Hai góc tường dễ nhận ra, càng xa nhau càng chính xác"],
                                [MapPin, "Chấm đúng 2 chỗ đó trên bản đồ", "Tìm tên nơi hoặc dán toạ độ để tới đúng toà nhà"],
                                [CircleCheck, "Kiểm tra rồi lưu", "Bản vẽ tự xoay, co giãn và chồng lên bản đồ để so"]
                            ] as const).map(([Icon, title, sub]) => (
                                <li key={title} className="flex gap-3 px-4 py-3">
                                    <Icon className="mt-0.5 size-[18px] shrink-0 stroke-[1.75] text-muted-foreground" aria-hidden="true" />
                                    <div><p className="font-medium">{title}</p><p className="text-xs text-muted-foreground">{sub}</p></div>
                                </li>
                            ))}
                        </ul>
                        <p className="mt-auto border-t px-4 py-3 text-xs text-muted-foreground">Bản vẽ không cần đúng hướng bắc.</p>
                    </aside>
                </section>
            ) : (
                <section aria-label="Căn chỉnh" className="flex min-w-0 flex-1 flex-col bg-paper">
                    <div role="status" className={`flex h-11 shrink-0 items-center gap-3 border-b px-4 text-sm ${pick ? "bg-primary/[.06]" : "bg-background"}`}>
                        {pick ? (
                            <>
                                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-white">{pick[0]!.toUpperCase()}</span>
                                <span className="min-w-0 flex-1 truncate">{PICK_TEXT[pick]}</span>
                                <Button size="sm" variant="ghost" className="h-7" onClick={() => setPick(null)}>Dừng chấm</Button>
                            </>
                        ) : pairs === 2 ? (
                            <span className="flex items-center gap-2 text-muted-foreground"><CircleCheck className="size-4 text-success" />Đủ 2 cặp mốc. Bản vẽ đã chồng lên bản đồ bên phải, kiểm tra tường có khớp không rồi lưu.</span>
                        ) : (
                            <span className="text-muted-foreground">Chọn một mốc ở cột bên phải để chấm tiếp.</span>
                        )}
                    </div>
                    <div className="grid min-h-0 flex-1 grid-cols-2">
                    <div role="region" aria-label="Bản vẽ mặt bằng" className="relative min-w-0 overflow-hidden">
                        {pickImage && <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[790] ring-2 ring-primary ring-inset" />}
                        <ImagePane source={source} url={sourceUrl(source, svgText)} a={a.image} b={b.image} picking={pickImage}
                            onPick={xy => {
                                setDirty(true);
                                if (pick === "a-img") { setA(m => ({ ...m, image: xy })); setPick("a-map"); }
                                else if (pick === "b-img") { setB(m => ({ ...m, image: xy })); setPick("b-map"); }
                            }} />
                        <PaneTag title="Bản vẽ" unit="pixel" />
                        <div role="toolbar" aria-label="Điểm mốc" className="absolute bottom-4 left-1/2 z-[800] flex -translate-x-1/2 items-center gap-1 rounded-full bg-background p-1.5 shadow-[0_8px_48px_rgba(0,0,0,.08)] ring-1 ring-black/5">
                            <ToolButton label="Chấm lại mốc A" pressed={pick === "a-img" || pick === "a-map"} onClick={() => setPick("a-img")}><span className="text-sm font-semibold">A</span></ToolButton>
                            <ToolButton label="Chấm lại mốc B" pressed={pick === "b-img" || pick === "b-map"} onClick={() => setPick("b-img")}><span className="text-sm font-semibold">B</span></ToolButton>
                            <ToolButton label="Xoá cả hai mốc, chấm lại" onClick={resetMarks}><RotateCcw /></ToolButton>
                            <Separator orientation="vertical" className="mx-1 data-[orientation=vertical]:h-5" />
                            <ToolButton label="Thay bản vẽ" onClick={pickFile}><Upload /></ToolButton>
                        </div>
                    </div>
                    <div role="region" aria-label="Bản đồ nền" className="relative min-w-0 overflow-hidden border-l">
                        {pickMap && <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[790] ring-2 ring-primary ring-inset" />}
                        <WorldPane model={model} floor={floor} a={a.latlng} b={fixedB?.latlng ?? b.latlng} picking={pickMap} overlay={overlay}
                            onPick={ll => {
                                setDirty(true);
                                if (pick === "a-map") { setA(m => ({ ...m, latlng: ll })); setPick(b.image && b.latlng ? null : "b-img"); }
                                else if (pick === "b-map") { setB(m => ({ ...m, latlng: ll })); setPick(null); }
                            }} />
                        <PaneTag title="Bản đồ nền" unit="lat/lng" />
                    </div>
                    </div>
                </section>
            )}

            {/* Phải: kết quả căn chỉnh (chỉ khi đã có bản vẽ) */}
            {(source || floor.plan) && <aside aria-label="Kết quả" className="flex w-80 shrink-0 flex-col border-l bg-background">
                <div className="border-b p-4">
                    <h2 className="text-base font-semibold">Kết quả</h2>
                    <p className="mt-1 text-xs text-muted-foreground">{multiBuilding ? `${buildingCode(floor.buildingId)}, ` : ""}{floor.name}</p>
                </div>
                {source ? (
                    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
                        <ol aria-label="Các lần chấm mốc" className="overflow-hidden rounded-lg border">
                            {([["a-img", "A trên bản vẽ", a.image], ["a-map", "A trên bản đồ", a.latlng], ["b-img", "B trên bản vẽ", b.image], ["b-map", "B trên bản đồ", b.latlng]] as const).map(([key, label, at]) => {
                                const current = pick === key;
                                const where = at ? (key.endsWith("img") ? `${Math.round(at[0])}, ${Math.round(at[1])} px` : `${at[0].toFixed(6)}, ${at[1].toFixed(6)}`) : null;
                                return (
                                    <li key={key} className="border-b last:border-b-0">
                                        <button type="button" onClick={() => setPick(key)} aria-current={current ? "step" : undefined}
                                            className={`flex w-full items-center gap-3 px-3 py-2 text-left transition-colors ${current ? "bg-primary/[.06]" : "hover:bg-muted/60"}`}>
                                            <span className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${where ? "bg-success text-white" : current ? "bg-primary text-white" : "border text-muted-foreground"}`}>
                                                {where ? <Check className="size-3.5" strokeWidth={3} /> : key[0]!.toUpperCase()}
                                            </span>
                                            <span className="min-w-0 flex-1">
                                                <span className={`block text-sm ${current ? "font-medium text-primary" : ""}`}>{label}</span>
                                                <span className="block truncate text-xs text-muted-foreground tabular-nums">{where ?? (current ? "Đang chờ bấm" : "Chưa chấm")}</span>
                                            </span>
                                            {where && <span className="text-xs text-muted-foreground">Chấm lại</span>}
                                        </button>
                                    </li>
                                );
                            })}
                        </ol>
                        {pairs < 2 && (
                            <p className="text-xs leading-5 text-muted-foreground">Chọn 2 chỗ dễ nhận ra ở cả bản vẽ lẫn bản đồ, càng xa nhau càng chính xác, ví dụ hai góc tường đối diện của toà. Bản vẽ tự xoay và co giãn theo 2 cặp mốc này.</p>
                        )}
                        {pairs === 2 && (
                            <dl className="grid grid-cols-[5rem_1fr] items-center gap-y-2 rounded-lg bg-muted/50 px-3 py-2 text-sm">
                                <dt className="text-xs text-muted-foreground">Góc xoay</dt>
                                <dd className="font-medium tabular-nums">{info ? `${String(info.rotation).replace(".", ",").replace("-", "−")}°` : "—"}</dd>
                                <dt className="text-xs text-muted-foreground">Tỉ lệ</dt>
                                <dd className="font-medium tabular-nums">{mpp}</dd>
                            </dl>
                        )}
                        {pairs === 2 && <>
                        <div className="grid gap-2">
                            <Label htmlFor="measured">Khoảng cách thật A–B</Label>
                            <div className="relative">
                                <Input id="measured" inputMode="decimal" autoComplete="off" className="h-8 pr-8"
                                    placeholder={autoMeters ? autoMeters.toFixed(2).replace(".", ",") : "vd. 22,3"} value={measured}
                                    onChange={e => { setMeasured(e.target.value.replace(/[^\d.,]/g, "")); setDirty(true); }} />
                                <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">m</span>
                            </div>
                            <p className="text-xs text-muted-foreground">
                                {typed > 0
                                    ? "Tỉ lệ theo số đo, bản đồ chỉ quyết định vị trí và hướng."
                                    : autoMeters
                                        ? `Bản vẽ khai ${pxPerMeter} px = 1 m, đã tự áp dụng.`
                                        : "Để trống thì tỉ lệ ước theo bản đồ."}
                            </p>
                        </div>
                        <div role="status" className="flex items-center gap-2 rounded-lg border px-3 py-2">
                            <div className="min-w-0 flex-1">
                                <p className="text-xs text-muted-foreground">Chênh với bản đồ</p>
                                {gap != null
                                    ? <p className="text-lg font-semibold tabular-nums">{gap.toFixed(1).replace(".", ",")} m</p>
                                    : <p className="text-sm text-muted-foreground">{pairs < 2 ? "Cần đủ 2 cặp mốc" : "Nhập khoảng cách thật để so"}</p>}
                            </div>
                            {measured && <Button type="button" variant="ghost" size="sm" onClick={() => { setMeasured(""); setDirty(true); }}>Xoá số đo</Button>}
                        </div>
                        <div className="grid gap-2">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="depth">Co giãn chiều sâu</Label>
                                <span className="text-xs text-muted-foreground tabular-nums">{depthScale.toFixed(2).replace(".", ",")}</span>
                            </div>
                            <Slider id="depth" min={0.3} max={1.6} step={0.01} value={[depthScale]} onValueChange={([v]) => { setDepthScale(v ?? 1); setDirty(true); }} />
                        </div>
                        <div className="grid gap-2">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="op">Độ trong lớp chồng</Label>
                                <span className="text-xs text-muted-foreground tabular-nums">{Math.round(opacity * 100)}%</span>
                            </div>
                            <Slider id="op" min={0} max={1} step={0.05} value={[opacity]} onValueChange={([v]) => setOpacity(v ?? 0)} />
                        </div>
                        </>}
                    </div>
                ) : null}
                {(source || floor.plan) && (
                    <div className="flex items-center gap-2 border-t p-3">
                        {floor.plan && <Button type="button" variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => void removePlan()}><Trash2 />Gỡ mặt bằng</Button>}
                        {source && (pairs === 2
                            ? <span className="ml-auto text-xs text-muted-foreground">2/2 cặp mốc{info ? `, ${mpp}` : ""}</span>
                            : <span className="ml-auto text-xs text-warning">Cần thêm {2 - pairs} cặp mốc</span>)}
                    </div>
                )}
            </aside>}
            </div>
        </div>
    );
}

/** Hình minh hoạ cách căn: bản vẽ (pixel) bên trái, bản đồ (lat/lng) bên phải, cùng cặp mốc A, B nối sang nhau */
function AnchorDiagram() {
    const dot = (x: number, y: number, t: string) => (
        <g><circle cx={x} cy={y} r="9" fill="var(--primary)" /><text x={x} y={y + 3.5} textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff">{t}</text></g>
    );
    return (
        <svg viewBox="0 0 360 150" aria-hidden="true" className="w-[300px] max-w-full">
            <g>
                <rect x="1" y="1" width="140" height="110" rx="8" fill="#fff" stroke="#d5d9e0" />
                <path d="M20 22h100v66H20zM20 52h46M66 22v66M92 52h28" fill="none" stroke="#9aa1ac" strokeWidth="1.5" />
                {dot(20, 22, "A")}{dot(120, 88, "B")}
                <text x="71" y="134" textAnchor="middle" fontSize="11" fill="#6b7280">Bản vẽ</text>
            </g>
            <g>
                <rect x="219" y="1" width="140" height="110" rx="8" fill="#eef3fa" stroke="#d5d9e0" />
                <path d="M219 40c30 6 60-4 140 8M262 1c-4 40 8 80 2 110" fill="none" stroke="#fff" strokeWidth="5" />
                <path d="m262 30 72 18-14 52-72-18z" fill="none" stroke="#9aa1ac" strokeWidth="1.5" strokeDasharray="4 3" />
                {dot(262, 30, "A")}{dot(320, 100, "B")}
                <text x="289" y="134" textAnchor="middle" fontSize="11" fill="#6b7280">Bản đồ</text>
            </g>
            <path d="M150 50h56M150 70h56" stroke="var(--primary)" strokeWidth="1.5" strokeDasharray="3 4" />
            <path d="m200 45 6 5-6 5M200 65l6 5-6 5" fill="none" stroke="var(--primary)" strokeWidth="1.5" />
        </svg>
    );
}

function PaneTag({ title, unit }: { title: string; unit: string }) {
    return (
        <div className="absolute top-3 left-3 z-[800] flex items-center gap-1.5 rounded-full bg-background px-3 py-1 text-xs shadow-[0_1px_2px_rgb(0_0_0/.08),0_0_0_1px_rgb(0_0_0/.04)]">
            <span className="font-medium">{title}</span><span className="text-muted-foreground">{unit}</span>
        </div>
    );
}

function ToolButton({ label, pressed, onClick, children }: { label: string; pressed?: boolean; onClick(): void; children: ReactNode }) {
    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <Button type="button" variant={pressed ? "default" : "ghost"} size="icon" className="size-8" aria-label={label} aria-pressed={pressed} onClick={onClick}>{children}</Button>
            </TooltipTrigger>
            <TooltipContent side="top">{label}</TooltipContent>
        </Tooltip>
    );
}

/** Nút phóng to, thu nhỏ nổi ở góc phải dưới của mỗi khung bản đồ */
function ZoomControls({ onZoom }: { onZoom(delta: 1 | -1): void }) {
    return (
        <div className="absolute right-3 bottom-4 z-[800] flex flex-col gap-1 rounded-full bg-background p-1 shadow-[0_1px_2px_rgb(0_0_0/.08),0_0_0_1px_rgb(0_0_0/.04)]">
            <Button type="button" variant="ghost" size="icon" className="size-8" aria-label="Phóng to" onClick={() => onZoom(1)}><Plus /></Button>
            <Button type="button" variant="ghost" size="icon" className="size-8" aria-label="Thu nhỏ" onClick={() => onZoom(-1)}><Minus /></Button>
        </div>
    );
}

/**
 * Lớp chứa Leaflet phủ kín khung. className của chính div Leaflet phải cố định: React ghi lại className
 * sẽ xoá các lớp Leaflet tự thêm (leaflet-container…) làm bản đồ mất hiển thị. Con trỏ chữ thập đặt ở lớp bọc ngoài.
 */
function LeafletBox({ boxRef, picking }: { boxRef: React.RefObject<HTMLDivElement | null>; picking: boolean }) {
    return (
        <div className={picking ? "contents [&_.leaflet-container]:cursor-crosshair [&_.leaflet-interactive]:cursor-crosshair" : "contents"}>
            <div ref={boxRef} className="absolute inset-0 [&.leaflet-container]:bg-transparent" />
        </div>
    );
}

/** Mốc A ô than chì, mốc B ô vàng (như bản thiết kế), nhãn ghi toạ độ của khung đó */
function anchorIcon(label: "A" | "B", coords: string) {
    const c = mapColors();
    return signIcon({ inner: label, label: `${label} (${coords})`, color: label === "A" ? c.graphite : c.signal, ink: label === "A" ? c.surface : c.graphite, showLabel: true });
}

/** Bản vẽ trong hệ toạ độ phẳng: pixel (x, y) <-> L.latLng(−y, x) */
function ImagePane({ source, url, a, b, picking, onPick }: { source: Source; url: string | null; a?: [number, number]; b?: [number, number]; picking: boolean; onPick(xy: [number, number]): void }) {
    const box = useRef<HTMLDivElement>(null);
    const mapRef = useRef<Leaflet.Map | null>(null);
    const marks = useRef<Leaflet.LayerGroup | null>(null);
    const pickRef = useRef({ picking, onPick });
    useEffect(() => {
        pickRef.current = { picking, onPick };
    }, [picking, onPick]);

    useEffect(() => {
        if (!box.current || !url) return undefined;
        const bounds = L.latLngBounds([-source.height, 0], [0, source.width]);
        const map = L.map(box.current, { crs: L.CRS.Simple, minZoom: -12, maxZoom: 6, zoomSnap: 0.25, zoomControl: false, attributionControl: false, rotateControl: false, doubleClickZoom: false });
        L.imageOverlay(url, bounds).addTo(map);
        map.fitBounds(bounds, { paddingTopLeft: [24, 56], paddingBottomRight: [64, 72] });
        marks.current = L.layerGroup().addTo(map);
        map.on("click", e => {
            if (!pickRef.current.picking) return;
            const x = Math.round(e.latlng.lng * 10) / 10;
            const y = Math.round(-e.latlng.lat * 10) / 10;
            if (x < 0 || y < 0 || x > source.width || y > source.height) return;
            pickRef.current.onPick([x, y]);
        });
        mapRef.current = map;
        return () => {
            map.stop();
            map.remove();
        };
    }, [url, source.width, source.height]);

    useEffect(() => {
        const group = marks.current;
        if (!group) return;
        group.clearLayers();
        if (a) group.addLayer(L.marker([-a[1], a[0]], { icon: anchorIcon("A", `${Math.round(a[0])}, ${Math.round(a[1])}`), interactive: false }));
        if (b) group.addLayer(L.marker([-b[1], b[0]], { icon: anchorIcon("B", `${Math.round(b[0])}, ${Math.round(b[1])}`), interactive: false }));
    }, [a, b, url]);

    return (
        <>
            <LeafletBox boxRef={box} picking={picking} />
            <ZoomControls onZoom={d => (d > 0 ? mapRef.current?.zoomIn() : mapRef.current?.zoomOut())} />
        </>
    );
}

interface Overlay {
    projection: NonNullable<ReturnType<typeof createProjection>>;
    plan: PlanDto;
    svgText: string | null;
    opacity: number;
}

function WorldPane({ model, floor, a, b, picking, overlay, onPick }: {
    model: ReturnType<typeof useWorkspace>["model"]; floor: FloorDto; a?: [number, number]; b?: [number, number]; picking: boolean; overlay: Overlay | null; onPick(ll: [number, number]): void;
}) {
    const box = useRef<HTMLDivElement>(null);
    const mapRef = useRef<Leaflet.Map | null>(null);
    const marks = useRef<Leaflet.LayerGroup | null>(null);
    const over = useRef<Leaflet.LayerGroup | null>(null);
    const pickRef = useRef({ picking, onPick });
    useEffect(() => {
        pickRef.current = { picking, onPick };
    }, [picking, onPick]);

    useEffect(() => {
        if (!box.current) return undefined;
        const building = model.buildingsById.get(floor.buildingId);
        const center: [number, number] = a ?? (building?.centerLat != null && building.centerLng != null ? [building.centerLat, building.centerLng] : [model.venue.centerLat ?? 10.8, model.venue.centerLng ?? 106.66]);
        const map = L.map(box.current, { center, zoom: 18, maxZoom: 22, zoomSnap: 0.25, zoomControl: false, rotateControl: false, doubleClickZoom: false });
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 22, maxNativeZoom: 19, attribution: "&copy; OpenStreetMap" }).addTo(map);
        over.current = L.layerGroup().addTo(map);
        marks.current = L.layerGroup().addTo(map);
        map.on("click", e => pickRef.current.picking && pickRef.current.onPick([Math.round(e.latlng.lat * 1e7) / 1e7, Math.round(e.latlng.lng * 1e7) / 1e7]));
        mapRef.current = map;
        if (overlay) map.fitBounds(L.latLngBounds(overlay.projection.bounds.map(p => L.latLng(p.lat, p.lng))), { animate: false });
        return () => {
            map.stop();
            map.remove();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        const group = marks.current;
        if (!group) return;
        group.clearLayers();
        if (a) group.addLayer(L.marker(a, { icon: anchorIcon("A", `${a[0].toFixed(6)}, ${a[1].toFixed(6)}`), interactive: false, zIndexOffset: 1000 }));
        if (b) group.addLayer(L.marker(b, { icon: anchorIcon("B", `${b[0].toFixed(6)}, ${b[1].toFixed(6)}`), interactive: false, zIndexOffset: 1000 }));
    }, [a, b]);

    useEffect(() => {
        const group = over.current;
        if (!group) return;
        group.clearLayers();
        if (!overlay) return;
        const bounds = L.latLngBounds(overlay.projection.bounds.map(p => L.latLng(p.lat, p.lng)));
        const svg = overlay.svgText ? parsePlanSvg(overlay.svgText) : overlay.plan.imageUrl ? rasterAsSvg(overlay.plan.imageUrl, overlay.plan.width ?? 1, overlay.plan.height ?? 1) : null;
        if (!svg) return;
        const layer = L.svgOverlay(buildPlanOverlay(svg, overlay.plan, overlay.projection), bounds, { interactive: false, opacity: overlay.opacity });
        group.addLayer(layer);
    }, [overlay]);

    return (
        <>
            <LeafletBox boxRef={box} picking={picking} />
            <MapSearch picking={picking} onGo={at => mapRef.current?.setView(at, 19)}
                onCoords={at => { if (pickRef.current.picking) pickRef.current.onPick([Math.round(at[0] * 1e7) / 1e7, Math.round(at[1] * 1e7) / 1e7]); }} />
            <ZoomControls onZoom={d => (d > 0 ? mapRef.current?.zoomIn() : mapRef.current?.zoomOut())} />
        </>
    );
}

/**
 * Ô tìm trên bản đồ nền: gõ tên nơi (OpenStreetMap) hoặc dán "lat, lng" để nhảy tới.
 * Đang chấm mốc trên bản đồ mà dán toạ độ thì chấm luôn tại toạ độ đó, khỏi phải bấm lên bản đồ.
 */
function MapSearch({ picking, onGo, onCoords }: { picking: boolean; onGo(at: [number, number]): void; onCoords(at: [number, number]): void }) {
    const [q, setQ] = useState("");
    const [busy, setBusy] = useState(false);
    const [results, setResults] = useState<Awaited<ReturnType<typeof geocode>>>([]);
    const [error, setError] = useState("");
    const go = async () => {
        const text = q.trim();
        setError("");
        setResults([]);
        const m = text.match(/^(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)$/);
        if (m) { const at: [number, number] = [Number(m[1]), Number(m[2])]; onGo(at); if (picking) { onCoords(at); setQ(""); } return; }
        if (text.length < 3) return;
        setBusy(true);
        try {
            const found = await geocode(text, new AbortController().signal);
            if (!found.length) setError("Không tìm thấy nơi này");
            else if (found.length === 1) onGo(found[0]!.at as [number, number]);
            else setResults(found);
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setBusy(false);
        }
    };
    return (
        <div className="absolute top-3 right-3 z-[800] w-72 max-w-[calc(100%-10rem)]">
            <form role="search" onSubmit={e => { e.preventDefault(); void go(); }}
                className="flex h-9 items-center gap-2 rounded-full bg-background pr-1 pl-3 shadow-[0_1px_2px_rgb(0_0_0/.08),0_0_0_1px_rgb(0_0_0/.06)]">
                <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <input value={q} onChange={e => setQ(e.target.value)} aria-label="Tìm nơi hoặc dán toạ độ" placeholder={picking ? "Dán toạ độ để chấm luôn, hoặc tìm nơi" : "Tìm nơi hoặc dán toạ độ"}
                    className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
                {busy && <LoaderCircle className="mr-2 size-4 shrink-0 animate-spin text-muted-foreground" aria-label="Đang tìm" />}
            </form>
            {(results.length > 0 || error) && (
                <div className="mt-1 overflow-hidden rounded-xl bg-background text-sm shadow-[0_8px_24px_rgba(0,0,0,.12),0_0_0_1px_rgb(0_0_0/.06)]">
                    {error ? <p className="px-3 py-2 text-muted-foreground">{error}</p> : results.map((r, i) => (
                        <button key={i} type="button" onClick={() => { onGo(r.at as [number, number]); setResults([]); }} className="block w-full px-3 py-2 text-left hover:bg-muted">
                            <span className="block truncate font-medium">{r.label}</span>
                            <span className="block truncate text-xs text-muted-foreground">{r.detail}</span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
