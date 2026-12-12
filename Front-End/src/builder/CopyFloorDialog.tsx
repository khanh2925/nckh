import { useMemo, useState } from "react";
import { TriangleAlert } from "lucide-react";
import type { FloorDto } from "@indoor-map/core";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "cn";
import { locationApi, planApi, walkwayApi } from "../console/api";
import { useAction } from "../console/ui";
import { FIXED_TYPES, planCopy, type TargetPlan } from "./copyFloor";
import { useWorkspace } from "./Workspace";

const PLAN_TEXT: Record<NonNullable<TargetPlan["plan"]>, string> = {
    full: "Nhận bản vẽ và căn chỉnh",
    calibration: "Giữ bản vẽ riêng, nhận căn chỉnh",
    mismatch: "Bản vẽ khác khổ, phải tự căn"
};

/** Chép tầng nguồn sang các tầng khác của cùng toà, để toà nhiều tầng giống nhau không phải làm lại từng tầng */
export default function CopyFloorDialog({ open, onOpenChange, sourceId: initialSource, buildingId }: {
    open: boolean; onOpenChange(open: boolean): void; sourceId: number; buildingId: number;
}) {
    const { venueId, data, model, reload } = useWorkspace();
    const { busy, run } = useAction();
    const floors = useMemo(() => data.floors.filter(f => f.buildingId === buildingId).sort((a, b) => b.level - a.level), [data.floors, buildingId]);
    const building = data.buildings.find(b => b.id === buildingId);
    const [sourceId, setSourceId] = useState(initialSource);
    const source = floors.find(f => f.id === sourceId) ?? floors[0]!;

    const isEmpty = (f: FloorDto) => !f.plan?.anchor && !data.walkways.nodes.some(n => n.floorId === f.id) && !(model.locationCount.get(f.id) ?? 0);
    const [picked, setPicked] = useState<Set<number>>(() => new Set(floors.filter(f => f.id !== initialSource && isEmpty(f)).map(f => f.id)));

    const srcNodes = data.walkways.nodes.filter(n => n.floorId === source.id);
    const srcZones = data.zones.filter(z => z.floorId === source.id);
    const srcTypes = useMemo(() => {
        const count = new Map<string, number>();
        for (const l of data.locations) if (l.floorId === source.id) count.set(l.type ?? "other", (count.get(l.type ?? "other") ?? 0) + 1);
        return [...count].map(([code, n]) => ({ code, n, name: model.typeOf(code).name })).sort((a, b) => Number(FIXED_TYPES.has(b.code)) - Number(FIXED_TYPES.has(a.code)) || a.name.localeCompare(b.name, "vi"));
    }, [data.locations, source.id, model]);

    const [allTypes, setAllTypes] = useState(false);
    const [opt, setOpt] = useState({ plan: true, walkways: true, linkConnectors: true, zones: false });
    const [types, setTypes] = useState<Set<string>>(() => new Set(srcTypes.filter(t => FIXED_TYPES.has(t.code)).map(t => t.code)));
    const canPlan = Boolean(source.plan?.anchor);
    const options = { plan: opt.plan && canPlan, walkways: opt.walkways && srcNodes.length > 0, linkConnectors: opt.linkConnectors, zones: opt.zones && srcZones.length > 0, types };

    const targets = floors.filter(f => f.id !== source.id && picked.has(f.id));
    const plan = planCopy({ source, targets, floors, buildingCode: building?.code, network: data.walkways, zones: data.zones, locations: data.locations, options });
    const preview = new Map(plan.targets.map(t => [t.floor.id, t]));
    const replaced = plan.targets.filter(t => t.replacedNodes > 0);
    const nothing = !options.plan && !options.walkways && !options.zones && types.size === 0;

    const changeSource = (id: number) => {
        setSourceId(id);
        setPicked(p => { const n = new Set(p); n.delete(id); return n; });
        const codes = new Set(data.locations.filter(l => l.floorId === id).map(l => l.type ?? "other"));
        setTypes(new Set([...codes].filter(c => FIXED_TYPES.has(c))));
    };
    const toggle = (id: number, on: boolean) => setPicked(p => { const n = new Set(p); if (on) n.add(id); else n.delete(id); return n; });
    const others = floors.filter(f => f.id !== source.id);

    const submit = async () => {
        const ok = await run(async () => {
            for (const p of plan.plans) await planApi.setPlan(venueId, p.floorId, p.plan);
            for (const z of plan.zones) await planApi.createZone(venueId, z);
            if (plan.locations.length) await locationApi.importMany(venueId, plan.locations);
            if (plan.network) await walkwayApi.replace(venueId, plan.network);
            return true;
        }, `Đã chép ${source.name} sang ${targets.length} tầng`);
        if (ok) {
            await reload("floors", "zones", "locations", "walkways", "venue");
            onOpenChange(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="gap-0 p-0 sm:max-w-3xl">
                <DialogHeader className="border-b px-6 py-4">
                    <DialogTitle>Chép tầng sang tầng khác</DialogTitle>
                    <DialogDescription>Các tầng giống nhau chỉ cần làm một tầng, rồi chép sang những tầng còn lại và sửa chỗ khác biệt.</DialogDescription>
                </DialogHeader>

                <div className="grid h-[min(520px,64vh)] grid-cols-[minmax(0,1fr)_300px] divide-x">
                    <div className="flex min-h-0 flex-col">
                        <div className="flex items-center gap-3 border-b px-6 py-3">
                            <span className="text-sm text-muted-foreground">Chép từ</span>
                            <Select value={String(source.id)} onValueChange={v => changeSource(Number(v))}>
                                <SelectTrigger className="h-8 w-56" aria-label="Tầng nguồn"><SelectValue /></SelectTrigger>
                                <SelectContent>{floors.map(f => <SelectItem key={f.id} value={String(f.id)}>{f.name}</SelectItem>)}</SelectContent>
                            </Select>
                        </div>
                        <div className="flex items-center justify-between px-6 pt-3 pb-1.5">
                            <p className="text-sm font-medium">Sang tầng <span className="font-normal text-muted-foreground tabular-nums">({targets.length}/{others.length})</span></p>
                            <button type="button" className="text-xs text-primary hover:underline" onClick={() => setPicked(targets.length === others.length ? new Set() : new Set(others.map(f => f.id)))}>
                                {targets.length === others.length ? "Bỏ chọn hết" : "Chọn hết"}
                            </button>
                        </div>
                        <ul className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
                            {others.map(f => {
                                const on = picked.has(f.id);
                                const t = preview.get(f.id);
                                const notes = t ? [t.plan && PLAN_TEXT[t.plan], t.replacedNodes ? `thay ${t.replacedNodes} nút lối đi cũ` : null].filter(Boolean).join(", ") : isEmpty(f) ? "Tầng trống" : "Đã có dữ liệu";
                                return (
                                    <li key={f.id}>
                                        <label className={cn("flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 hover:bg-muted", on && "bg-primary/[.05] hover:bg-primary/[.08]")}>
                                            <Checkbox checked={on} onCheckedChange={v => toggle(f.id, v === true)} />
                                            <span className="w-10 text-xs text-muted-foreground tabular-nums">{f.level > 0 ? `+${f.level}` : f.level}</span>
                                            <span className="min-w-0 flex-1 truncate text-sm font-medium">{f.name}</span>
                                            <span className={cn("shrink-0 text-xs", t?.plan === "mismatch" || t?.replacedNodes ? "text-warning" : "text-muted-foreground")}>{notes}</span>
                                        </label>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>

                    <div className="min-h-0 overflow-y-auto">
                        <p className="px-5 pt-3 pb-1.5 text-sm font-medium">Chép những gì</p>
                        <div className="divide-y px-5">
                            <Option checked={options.plan} disabled={!canPlan} onChange={v => setOpt(o => ({ ...o, plan: v }))}
                                title="Bản vẽ và căn chỉnh" hint={canPlan ? "Tầng chưa có bản vẽ nhận luôn bản vẽ này" : "Tầng nguồn chưa căn bản vẽ"} />
                            <div>
                                <Option checked={options.walkways} disabled={!srcNodes.length} onChange={v => setOpt(o => ({ ...o, walkways: v }))}
                                    title="Lối đi" hint={srcNodes.length ? `${srcNodes.length} nút, thay lối đi cũ của tầng đích` : "Tầng nguồn chưa vẽ lối đi"} />
                                {options.walkways && srcNodes.some(n => n.connector) && (
                                    <div className="pb-3 pl-7">
                                        <Option checked={opt.linkConnectors} onChange={v => setOpt(o => ({ ...o, linkConnectors: v }))} compact
                                            title="Nối thang giữa các tầng" hint="Thang cùng chỗ được nối với tầng liền trên, liền dưới" />
                                    </div>
                                )}
                            </div>
                            <Option checked={options.zones} disabled={!srcZones.length} onChange={v => setOpt(o => ({ ...o, zones: v }))}
                                title="Vùng" hint={srcZones.length ? `${srcZones.length} vùng, chỉ sang tầng cùng khổ bản vẽ` : "Tầng nguồn chưa có vùng"} />
                            <div className="py-3">
                                <p className="text-sm font-medium">Điểm theo loại</p>
                                <p className="text-xs text-muted-foreground">Phòng mỗi tầng một tên nên mặc định không chép</p>
                                {srcTypes.length ? (
                                    <div className="mt-2 grid gap-1.5">
                                        {srcTypes.filter(t => allTypes || FIXED_TYPES.has(t.code) || types.has(t.code)).map(t => (
                                            <label key={t.code} className="flex cursor-pointer items-center gap-2 text-sm">
                                                <Checkbox checked={types.has(t.code)} onCheckedChange={v => setTypes(s => { const n = new Set(s); if (v === true) n.add(t.code); else n.delete(t.code); return n; })} />
                                                <span className="min-w-0 flex-1 truncate">{t.name}</span>
                                                <span className="text-xs text-muted-foreground tabular-nums">{t.n}</span>
                                            </label>
                                        ))}
                                        {!allTypes && srcTypes.some(t => !FIXED_TYPES.has(t.code) && !types.has(t.code)) && (
                                            <button type="button" className="justify-self-start text-xs text-primary hover:underline" onClick={() => setAllTypes(true)}>
                                                Loại khác ({srcTypes.filter(t => !FIXED_TYPES.has(t.code) && !types.has(t.code)).length})
                                            </button>
                                        )}
                                    </div>
                                ) : <p className="mt-2 text-xs text-muted-foreground">Tầng nguồn chưa có điểm</p>}
                            </div>
                        </div>
                    </div>
                </div>

                <DialogFooter className="items-center border-t px-6 py-3 sm:justify-between">
                    <p className={cn("flex items-center gap-1.5 text-xs", replaced.length ? "text-warning" : "text-muted-foreground")}>
                        {replaced.length ? <><TriangleAlert className="size-3.5" />{replaced.length} tầng đã có lối đi, lối đi cũ sẽ bị thay</>
                            : targets.length ? `${plan.nodes} nút lối đi, ${plan.links} chỗ nối thang, ${plan.locations.length} điểm, ${plan.zones.length} vùng` : "Chọn ít nhất một tầng"}
                    </p>
                    <div className="flex gap-2">
                        <Button variant="outline" onClick={() => onOpenChange(false)}>Huỷ</Button>
                        <Button disabled={busy || !targets.length || nothing} onClick={() => void submit()}>
                            {targets.length ? `Chép sang ${targets.length} tầng` : "Chép"}
                        </Button>
                    </div>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

function Option({ checked, disabled, onChange, title, hint, compact }: {
    checked: boolean; disabled?: boolean; onChange(v: boolean): void; title: string; hint: string; compact?: boolean;
}) {
    return (
        <label className={cn("flex items-start gap-2", compact ? "" : "py-3", disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer")}>
            <Checkbox className="mt-0.5" checked={checked} disabled={disabled} onCheckedChange={v => onChange(v === true)} />
            <span className="min-w-0">
                <span className="block text-sm font-medium">{title}</span>
                <span className="block text-xs text-muted-foreground">{hint}</span>
            </span>
        </label>
    );
}
