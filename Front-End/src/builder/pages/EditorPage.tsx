import { useEffect, useMemo, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import "@geoman-io/leaflet-geoman-free";
import "@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css";
import { AnimatePresence, motion } from "motion/react";
import { Link, useSearchParams } from "react-router-dom";
import { analyzeVenue, normalizeText, type LatLng, type LocationDto, type ZoneDto } from "@indoor-map/core";
import { locationApi, planApi } from "../../console/api";
import { Download, Eye, Layers, MapPinPlus, MousePointer2, Pentagon, Plus, Route, Search, Trash2, TriangleAlert, X, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { EmptyState } from "../../console/page";
import { HeaderStatus, SaveState } from "../../console/Shell";
import { COLORS, useAction, useFeedback } from "../../console/ui";
import EditorMap from "../EditorMap";
import { floorLabel } from "../FloorList";
import { ClickLayer, DropLayer, PlacesLayer, WalkwayPreviewLayer, ZonesLayer } from "../layers";
import { useWorkspace } from "../Workspace";
import { ImageField } from "../ImageField";
import { useLocalDraft } from "../localDraft";

type Tool = "select" | "point" | "zone";
type PlaceDraft = Partial<LocationDto> & { floorId: number; lat: number; lng: number };
type ZoneDraft = Partial<ZoneDto> & { floorId: number };
type Selection =
    | { kind: "place"; draft: PlaceDraft; original: string | null }
    | { kind: "zone"; draft: ZoneDraft; original: string | null }
    | null;

const snapshot = (value: unknown) => JSON.stringify(value);

// Điểm quan tâm / Vùng (Maps-In-doors Design System): dải công cụ có chữ bên trái, bản đồ nền giấy ở giữa
// (bảng loại điểm hoặc danh sách vùng nổi trên bản đồ), panel thuộc tính 320px chỉ trượt ra khi đang chọn.
// Vẽ vùng bằng Leaflet-Geoman (bắt dính vào đỉnh có sẵn); kéo loại điểm từ bảng thả vào bản đồ để đặt điểm.
export default function EditorPage({ mode = "points" }: { mode?: "points" | "zones" }) {
    const { venueId, data, model, patch } = useWorkspace();
    // Ảnh của điểm tải từ máy: backend mới có ô đường dẫn (imageUrl), chưa nhận tệp, nên lưu tạm trên trình duyệt theo id điểm
    const [placeImages, setPlaceImages] = useLocalDraft<Record<number, string>>(`indoor-map.placeImages.${venueId}`, {});
    const { confirm } = useFeedback();
    const { busy, run } = useAction();
    const [params, setParams] = useSearchParams();
    const floorId = Number(params.get("floor")) || model.defaultFloor?.id || model.floors[0]?.id || null;
    const floor = floorId ? model.floorsById.get(floorId) : undefined;
    const projection = floor?.projection ?? null;
    const [tool, setTool] = useState<Tool>("select");
    const [pendingType, setPendingType] = useState<string | null>(null);
    const [selection, setSelection] = useState<Selection>(null);
    const [zonePoints, setZonePoints] = useState<LatLng[]>([]);
    const [show, setShow] = useState({ places: true, zones: true, walkways: false });
    const [typeFilter] = useState("");
    const [query, setQuery] = useState("");
    const [cursor, setCursor] = useState<LatLng | null>(null);
    const [newFacility, setNewFacility] = useState("");
    const report = useMemo(() => analyzeVenue(model), [model]);

    const places = useMemo(
        () => model.locations.filter(l => l.floorId === floorId && (!typeFilter || l.type === typeFilter)),
        [model, floorId, typeFilter]
    );
    const editing = selection?.kind === "place" ? selection.draft : null;
    const zoneDraft = selection?.kind === "zone" ? selection.draft : null;
    const dirty = selection ? selection.original === null || snapshot(selection.draft) !== selection.original : false;
    const shownPlaces = useMemo(() => {
        if (!editing) return places;
        const others = places.filter(p => p.id !== editing.id);
        return [...others, { ...editing, id: editing.id ?? -1, name: editing.name || "Điểm mới" } as (typeof places)[number]];
    }, [places, editing]);

    const typeCounts = useMemo(() => {
        const map = new Map<string, number>();
        model.locations.forEach(l => l.floorId === floorId && map.set(l.type ?? "other", (map.get(l.type ?? "other") ?? 0) + 1));
        return map;
    }, [model, floorId]);
    const types = useMemo(() => {
        const q = normalizeText(query);
        return [...data.types].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)).filter(t => !q || normalizeText(t.name).includes(q) || t.code.includes(q));
    }, [data.types, query]);

    const leaveSelection = async () => {
        if (!dirty) return true;
        return confirm("Bỏ thay đổi chưa lưu?", { detail: "Thuộc tính vừa sửa của mục đang chọn sẽ mất.", okLabel: "Bỏ thay đổi", danger: true });
    };

    const selectFloor = async (id: number) => {
        if (!(await leaveSelection())) return;
        setParams({ floor: String(id) });
        setSelection(null);
        setZonePoints([]);
    };

    const withPixels = (lat: number, lng: number) => {
        const xy = projection?.toImage({ lat, lng });
        return { lat, lng, ...(xy ? { x: Math.round(xy.x * 10) / 10, y: Math.round(xy.y * 10) / 10 } : {}) };
    };

    const startPlace = (ll: LatLng, type: string) => {
        if (!floorId) return;
        setSelection({ kind: "place", draft: { floorId, name: "", type, ...withPixels(ll.lat, ll.lng) }, original: null });
        setTool("select");
        setPendingType(null);
    };

    const onMapClick = (ll: LatLng) => {
        if (!floorId) return;
        if (tool === "point") startPlace(ll, pendingType ?? "other");
        else if (tool === "select" && !dirty) setSelection(null);
    };

    const selectPlace = async (id: number) => {
        if (editing?.id === id) return;
        if (!(await leaveSelection())) return;
        const loc = data.locations.find(l => l.id === id);
        const place = model.locationsById.get(id);
        if (!loc || !place) return;
        const draft = { ...loc, lat: place.lat, lng: place.lng, floorId: place.floorId };
        setSelection({ kind: "place", draft, original: snapshot(draft) });
    };

    const selectZone = async (id: number) => {
        if (!(await leaveSelection())) return;
        const z = data.zones.find(x => x.id === id);
        if (z) setSelection({ kind: "zone", draft: { ...z }, original: snapshot(z) });
    };

    const movePlace = (_id: number, ll: LatLng) => {
        setSelection(s => (s?.kind === "place" ? { ...s, draft: { ...s.draft, ...withPixels(ll.lat, ll.lng) } } : s));
    };

    const finishZone = (points: LatLng[] = zonePoints) => {
        if (!floorId || points.length < 3 || !projection) return;
        const polygon = points.map(p => {
            const xy = projection.toImage(p);
            return [Math.round(xy.x * 10) / 10, Math.round(xy.y * 10) / 10] as [number, number];
        });
        setSelection({ kind: "zone", draft: { floorId, name: "", color: COLORS[1], polygon }, original: null });
        setZonePoints([]);
        setTool("select");
    };

    const savePlace = async () => {
        if (!editing) return;
        const body: Partial<LocationDto> = {
            floorId: editing.floorId, name: editing.name?.trim(), type: editing.type, lat: editing.lat, lng: editing.lng, x: editing.x, y: editing.y,
            area: editing.area?.trim() || undefined, description: editing.description?.trim() || undefined, openingHours: editing.openingHours?.trim() || undefined,
            phone: editing.phone?.trim() || undefined, website: editing.website?.trim() || undefined, imageUrl: editing.imageUrl?.trim() || undefined,
            facilities: editing.facilities
        };
        const saved = await run(() => (editing.id ? locationApi.update(venueId, editing.id, body) : locationApi.create(venueId, body)), editing.id ? "Đã lưu điểm" : "Đã thêm điểm");
        if (!saved) return;
        patch("locations", editing.id ? data.locations.map(l => (l.id === saved.id ? saved : l)) : [...data.locations, saved]);
        const draft = { ...saved, lat: saved.lat ?? editing.lat, lng: saved.lng ?? editing.lng, floorId: saved.floorId };
        setSelection({ kind: "place", draft, original: snapshot(draft) });
    };

    const removePlace = async () => {
        if (!editing?.id) return setSelection(null);
        if (!(await confirm(`Xoá “${editing.name}”?`, { danger: true, okLabel: "Xoá điểm" }))) return;
        if (await run(() => locationApi.remove(venueId, editing.id!), "Đã xoá điểm") !== null) {
            patch("locations", data.locations.filter(l => l.id !== editing.id));
            setSelection(null);
        }
    };

    const saveZone = async () => {
        if (!zoneDraft) return;
        const body = { floorId: zoneDraft.floorId, name: zoneDraft.name?.trim(), color: zoneDraft.color, polygon: zoneDraft.polygon };
        const saved = await run(() => (zoneDraft.id ? planApi.updateZone(venueId, zoneDraft.id, body) : planApi.createZone(venueId, body)), "Đã lưu vùng");
        if (!saved) return;
        patch("zones", zoneDraft.id ? data.zones.map(z => (z.id === saved.id ? saved : z)) : [...data.zones, saved]);
        setSelection({ kind: "zone", draft: saved, original: snapshot(saved) });
    };
    const removeZone = async () => {
        if (!zoneDraft?.id) return setSelection(null);
        if (!(await confirm(`Xoá vùng “${zoneDraft.name}”?`, { danger: true, okLabel: "Xoá vùng" }))) return;
        if (await run(() => planApi.removeZone(venueId, zoneDraft.id!), "Đã xoá vùng") !== null) {
            patch("zones", data.zones.filter(z => z.id !== zoneDraft.id));
            setSelection(null);
        }
    };

    const setDraft = (value: Partial<LocationDto>) => setSelection(s => (s?.kind === "place" ? { ...s, draft: { ...s.draft, ...value } } : s));
    const setZone = (value: Partial<ZoneDto>) => setSelection(s => (s?.kind === "zone" ? { ...s, draft: { ...s.draft, ...value } } : s));
    const floorUnreachable = report.unreachable.filter(p => p.floorId === floorId);
    const floorIsolated = report.isolated.filter(p => p.floorId === floorId).length;
    const floorPlaces = model.locations.filter(l => l.floorId === floorId).length;
    const cursorXY = cursor && projection ? projection.toImage(cursor) : null;
    const canSave = dirty && (editing ? Boolean(editing.name?.trim()) : zoneDraft ? Boolean(zoneDraft.name?.trim()) : false);
    const save = () => void (editing ? savePlace() : saveZone());
    const base = `/builder/v/${venueId}`;

    const armTool = (next: Tool, type: string | null = null) => {
        setTool(next);
        setPendingType(type);
        setZonePoints([]);
    };

    const status = <HeaderStatus><SaveState state={busy ? "saving" : dirty ? "dirty" : "saved"} /></HeaderStatus>;

    const areaSuggestions = useMemo(() => {
        const counts = new Map<string, number>();
        data.locations.forEach(l => l.floorId === floorId && l.area?.trim() && counts.set(l.area.trim(), (counts.get(l.area.trim()) ?? 0) + 1));
        return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
    }, [data.locations, floorId]);

    if (!floor || !floorId) {
        return (
            <div className="mx-auto w-full max-w-3xl px-6 py-10">
                {status}
                <EmptyState icon={<Layers />} title="Tầng nào cũng cần mặt bằng trước" description="Thêm toà nhà và tầng, rồi đặt điểm lên mặt bằng."
                    action={<Button asChild><Link to={`${base}/buildings`}>Thêm toà nhà và tầng</Link></Button>} />
            </div>
        );
    }

    const typeName = editing ? model.typeOf(editing.type).name : "";
    const facilities = editing ? [...new Set([...data.facilities.map(f => f.name), ...(editing.facilities ?? [])])] : [];
    const building = model.buildings.find(b => b.id === floor.buildingId);
    const close = () => void leaveSelection().then(ok => ok && setSelection(null));
    const floorZones = data.zones.filter(z => z.floorId === floorId);
    const panelOpen = Boolean(editing || zoneDraft);

    return (
        <div className="flex min-h-0 flex-1 bg-background">
            {status}

            {/* Dải công cụ 64px: icon kèm chữ, nhóm cách nhau bằng vạch; bật/tắt lớp ở dưới cùng */}
            <div role="toolbar" aria-label="Công cụ" aria-orientation="vertical" className="flex w-16 shrink-0 flex-col items-center gap-0.5 border-r bg-background py-2.5">
                <RailButton icon={MousePointer2} label="Chọn" hint="V" pressed={tool === "select"} onClick={() => armTool("select")} />
                <RailSep />
                {mode === "points"
                    ? <RailButton icon={MapPinPlus} label="Đặt điểm" hint="P" pressed={tool === "point"} onClick={() => armTool(tool === "point" ? "select" : "point", pendingType)} />
                    : <RailButton icon={Pentagon} label="Vẽ vùng" hint="⇧A" pressed={tool === "zone"} disabled={!projection} onClick={() => armTool(tool === "zone" ? "select" : "zone")} />}
                {mode === "points" && <RailLink icon={Download} label="Nhập tệp" to={`${base}/import?floor=${floorId}`} />}
                <div className="flex-1" />
                <RailButton icon={Eye} label="Điểm" pressed={show.places} onClick={() => setShow(s => ({ ...s, places: !s.places }))} />
                <RailButton icon={Pentagon} label="Vùng" pressed={show.zones} onClick={() => setShow(s => ({ ...s, zones: !s.zones }))} />
                <RailButton icon={Route} label="Lối đi" pressed={show.walkways} onClick={() => setShow(s => ({ ...s, walkways: !s.walkways }))} />
            </div>

            {/* Bản đồ nền giấy */}
            <section aria-label="Mặt bằng" className="relative min-w-0 flex-1 [&_.cb-map]:absolute [&_.cb-map]:inset-0 [&_.cb-map]:min-h-0">
                <EditorMap model={model} floorId={floorId} onMouseMove={setCursor} blueprint>
                    {map => (
                        <>
                            <ClickLayer map={map} onClick={onMapClick} cursor={tool === "point"} />
                            <DropLayer map={map} onDrop={(code, ll) => startPlace(ll, code)} />
                            <GeomanPolygon map={map} active={tool === "zone"} onCreate={pts => finishZone(pts)} />
                            {show.walkways && <WalkwayPreviewLayer map={map} network={model.walkways} floorId={floorId} />}
                            {show.zones && <ZonesLayer map={map} zones={floorZones.filter(z => z.id !== zoneDraft?.id)} projection={projection}
                                selectedId={null} onSelect={id => void selectZone(id)} />}
                            {zoneDraft?.polygon && projection && <ZonesLayer map={map} zones={[{ ...zoneDraft, id: zoneDraft.id ?? -1, name: zoneDraft.name || "Vùng mới", polygon: zoneDraft.polygon } as ZoneDto]} projection={projection} selectedId={zoneDraft.id ?? -1} />}
                            {show.places && <PlacesLayer map={map} places={shownPlaces} typeOf={model.typeOf} selectedId={editing ? editing.id ?? -1 : null}
                                onSelect={id => void selectPlace(id)} onMove={movePlace} draggable />}
                        </>
                    )}
                </EditorMap>

                {/* chọn toà + tầng: viên thuốc nổi */}
                <div className="absolute top-4 left-4 z-[800] flex max-w-[calc(100%-2rem)] items-center gap-1 rounded-full bg-background p-1 shadow-[0_1px_2px_rgb(0_0_0/.08),0_0_0_1px_rgb(0_0_0/.04)]">
                    {model.buildings.length > 1 && (
                        <Select value={String(floor.buildingId)} onValueChange={v => { const first = model.floorsOf(Number(v))[0]; if (first) void selectFloor(first.id); }}>
                            <SelectTrigger size="sm" className="h-8! min-h-0! rounded-full border-0 font-semibold shadow-none" aria-label="Toà nhà"><Layers className="size-4" /><SelectValue /></SelectTrigger>
                            <SelectContent>{model.buildings.map(b => <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>)}</SelectContent>
                        </Select>
                    )}
                    <div role="radiogroup" aria-label="Tầng" className="flex items-center gap-0.5 overflow-x-auto">
                        {building && model.floorsOf(building.id).map(f => (
                            <button key={f.id} type="button" role="radio" aria-checked={f.id === floorId} onClick={() => void selectFloor(f.id)}
                                className={`h-8 shrink-0 rounded-full px-3 text-sm whitespace-nowrap transition-colors ${f.id === floorId ? "bg-foreground font-semibold text-background" : "hover:bg-muted"}`}>
                                {f.name}
                            </button>
                        ))}
                    </div>
                </div>

                {/* bảng nổi bên trái: loại điểm để kéo, hoặc danh sách vùng */}
                <AnimatePresence>
                    {!panelOpen && (
                        <motion.aside key={mode} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: .2, ease: [.2, 0, 0, 1] }}
                            aria-label={mode === "points" ? "Thêm điểm" : "Vùng trên tầng"}
                            className="absolute top-16 bottom-4 left-4 z-[800] flex w-60 flex-col overflow-hidden rounded-xl bg-background shadow-[0_1px_2px_rgb(0_0_0/.08),0_0_0_1px_rgb(0_0_0/.04)]">
                            {mode === "points" ? (
                                <>
                                    <div className="p-3 pb-1">
                                        <div className="relative">
                                            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                                            <Input aria-label="Tìm loại điểm" placeholder={`Tìm trong ${floorPlaces} điểm`} value={query} onChange={e => setQuery(e.target.value)} className="h-8! min-h-0! border-0 bg-muted pl-9" />
                                        </div>
                                        <p className="mt-2.5 text-xs text-muted-foreground">Kéo một loại vào bản đồ</p>
                                    </div>
                                    <div className="flex min-h-0 flex-1 flex-col gap-px overflow-y-auto px-2 pb-3">
                                        {types.map(t => {
                                            const armed = tool === "point" && pendingType === t.code;
                                            return (
                                                <motion.button key={t.code} type="button" draggable aria-pressed={armed} whileTap={{ scale: .97 }}
                                                    title="Kéo vào bản đồ, hoặc bấm rồi bấm vào bản đồ"
                                                    onDragStart={(e: unknown) => { const ev = e as DragEvent; ev.dataTransfer?.setData("text/plain", t.code); if (ev.dataTransfer) ev.dataTransfer.effectAllowed = "copy"; }}
                                                    onClick={() => (armed ? armTool("select") : armTool("point", t.code))}
                                                    className={`flex h-8 shrink-0 cursor-grab items-center gap-2.5 rounded-md px-2 text-left transition-colors ${armed ? "bg-blue-50 text-primary" : "hover:bg-muted"}`}>
                                                    <span aria-hidden="true" className={`flex size-5 shrink-0 items-center justify-center rounded-[5px] text-[11px] text-white ${armed ? "bg-primary" : "bg-foreground"}`}>
                                                        <i className={`bi ${t.icon || "bi-geo-alt"}`} />
                                                    </span>
                                                    <span className="min-w-0 flex-1 truncate text-sm">{t.name}</span>
                                                    {typeCounts.get(t.code) ? <span className="text-xs text-muted-foreground tabular-nums">{typeCounts.get(t.code)}</span> : null}
                                                </motion.button>
                                            );
                                        })}
                                        {!types.length && <p className="px-2 py-4 text-sm text-muted-foreground">Không có loại nào khớp.</p>}
                                        <Link to={`${base}/types`} className="mt-1 flex h-8 shrink-0 items-center gap-2.5 rounded-md px-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"><Plus className="size-4" />Thêm loại</Link>
                                    </div>
                                </>
                            ) : (
                                <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
                                    <div className="flex items-baseline justify-between">
                                        <p className="text-sm font-semibold">{floorZones.length ? `${floorZones.length} vùng trên tầng` : "Tầng này chưa có vùng"}</p>
                                    </div>
                                    {floorZones.map(z => (
                                        <button key={z.id} type="button" onClick={() => void selectZone(z.id)} className="flex h-8 items-center gap-3 rounded-md px-2.5 text-left text-sm hover:bg-muted">
                                            <span className="size-3.5 rounded-full" style={{ background: z.color || "#0f68ea" }} />{z.name}
                                        </button>
                                    ))}
                                    {!floorZones.length && <p className="text-sm text-muted-foreground">Vùng giúp khách biết mình đang ở khu nào.</p>}
                                    {areaSuggestions.length > 0 && (
                                        <>
                                            <p className="mt-2 text-sm font-semibold text-muted-foreground">Gợi ý từ dữ liệu điểm</p>
                                            <div className="flex flex-wrap gap-2">
                                                {areaSuggestions.map(([name, n]) => (
                                                    <button key={name} type="button" disabled={!projection} onClick={() => armTool("zone")}
                                                        className="inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-lg bg-muted px-3 py-1 text-left text-sm hover:bg-foreground hover:text-background disabled:opacity-50">
                                                        {name}<span className="opacity-70">· {n}</span>
                                                    </button>
                                                ))}
                                            </div>
                                        </>
                                    )}
                                    <Button className="mt-auto" disabled={!projection} onClick={() => armTool("zone")}><Pentagon />Vẽ vùng mới</Button>
                                </div>
                            )}
                        </motion.aside>
                    )}
                </AnimatePresence>

                {/* gợi ý thao tác đang làm */}
                <AnimatePresence>
                    {(tool === "point" || tool === "zone") && (
                        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: .2 }}
                            className="absolute top-4 left-1/2 z-[800] flex -translate-x-1/2 items-center gap-3 rounded-full bg-foreground py-1.5 pr-1.5 pl-4 text-sm text-background">
                            {tool === "point" ? `Bấm vào bản đồ để đặt ${model.typeOf(pendingType ?? "other").name.toLowerCase()}` : "Bấm từng góc, bấm góc đầu để khép vùng"}
                            <Button size="sm" variant="secondary" className="h-7" onClick={() => armTool("select")}>Huỷ</Button>
                        </motion.div>
                    )}
                </AnimatePresence>

                {floorPlaces === 0 && mode === "points" && !editing && tool === "select" && (
                    <div className="absolute top-1/2 left-1/2 z-[800] w-[360px] -translate-x-1/2 -translate-y-1/2 rounded-xl bg-background p-7 text-center shadow-[0_8px_48px_rgba(0,0,0,.06)]">
                        <p className="text-sm font-semibold">{floor.name} chưa có điểm nào</p>
                        <p className="mt-1 text-sm text-muted-foreground">Kéo một loại vào bản đồ, hoặc nhập nhiều điểm cùng lúc.</p>
                        <Button asChild className="mt-5"><Link to={`${base}/import?floor=${floorId}`}><Download />Nhập điểm từ tệp</Link></Button>
                    </div>
                )}

                {(floorUnreachable.length + floorIsolated > 0 || !projection) && !panelOpen && (
                    <div className="absolute right-20 bottom-4 z-[800] flex flex-col items-end gap-2">
                        {floorUnreachable.length + floorIsolated > 0 && (
                            <Link to={`${base}/walkways?floor=${floorId}`} className="inline-flex h-8 items-center gap-2 rounded-md bg-background px-3 text-sm font-medium shadow-[0_1px_2px_rgb(0_0_0/.08),0_0_0_1px_rgb(0_0_0/.04)] hover:bg-muted">
                                <TriangleAlert className="size-4 text-destructive" />{floorUnreachable.length + floorIsolated} điểm chưa nối lối đi
                            </Link>
                        )}
                        {!projection && (
                            <Link to={`${base}/plan?floor=${floorId}`} className="inline-flex h-8 items-center gap-2 rounded-md bg-background px-3 text-sm font-medium shadow-[0_1px_2px_rgb(0_0_0/.08),0_0_0_1px_rgb(0_0_0/.04)] hover:bg-muted">
                                <TriangleAlert className="size-4 text-warning" />Tầng chưa căn bản vẽ
                            </Link>
                        )}
                    </div>
                )}

                {cursor && (
                    <div className="absolute right-4 bottom-[112px] z-[800] rounded-full bg-background/90 px-3 py-1 text-xs text-muted-foreground tabular-nums">
                        {cursorXY ? `x ${Math.round(cursorXY.x)}, y ${Math.round(cursorXY.y)}` : `${cursor.lat.toFixed(6)}, ${cursor.lng.toFixed(6)}`}
                    </div>
                )}
            </section>

            {/* Panel thuộc tính 320px: chỉ hiện khi đang chọn */}
            <AnimatePresence initial={false}>
                {panelOpen && (
                    <motion.aside key="inspector" aria-label="Thuộc tính" initial={{ width: 0, opacity: 0 }} animate={{ width: 320, opacity: 1 }} exit={{ width: 0, opacity: 0 }}
                        transition={{ duration: .32, ease: [.2, 0, 0, 1] }} className="flex shrink-0 flex-col overflow-hidden border-l bg-background">
                        <div className="flex w-80 min-h-0 flex-1 flex-col">
                            {editing ? (
                                <form className="flex min-h-0 flex-1 flex-col" onSubmit={e => { e.preventDefault(); if (canSave) save(); }}>
                                    <div className="flex items-start gap-3 border-b px-4 pt-4 pb-3">
                                        <span aria-hidden="true" className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-md bg-primary text-base text-white">
                                            <i className={`bi ${model.typeOf(editing.type).icon || "bi-geo-alt"}`} />
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <Input aria-label="Tên điểm" placeholder="Tên điểm" autoFocus={!editing.id} value={editing.name ?? ""} onChange={e => setDraft({ name: e.target.value })}
                                                className="h-8! min-h-0! border-transparent px-1.5! text-sm! font-semibold shadow-none hover:border-input focus-visible:border-ring" />
                                            <p className="mt-0.5 px-1.5 text-sm text-muted-foreground">{editing.id ? typeName : "Điểm mới"} · {floorLabel(model, floor)}</p>
                                        </div>
                                        <Button type="button" variant="ghost" size="icon" className="size-9" aria-label="Bỏ chọn" onClick={close}><X /></Button>
                                    </div>
                                    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
                                        <div className="grid gap-2">
                                            <Label>Loại</Label>
                                            <Select value={editing.type ?? "other"} onValueChange={v => setDraft({ type: v })}>
                                                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                                                <SelectContent>
                                                    {!data.types.some(t => t.code === (editing.type ?? "other")) && <SelectItem value={editing.type ?? "other"}>{typeName}</SelectItem>}
                                                    {data.types.map(t => <SelectItem key={t.code} value={t.code}>{t.name}</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="grid grid-cols-2 gap-3">
                                            <Field id="pl-area" label="Khu vực" value={editing.area} placeholder="Sảnh A" onChange={v => setDraft({ area: v })} />
                                            <Field id="pl-hours" label="Giờ mở cửa" value={editing.openingHours} placeholder="05:00–22:00" onChange={v => setDraft({ openingHours: v })} />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="pl-desc">Mô tả cho khách</Label>
                                            <Textarea id="pl-desc" rows={2} className="min-h-16" placeholder="Ví dụ: đối diện cửa hàng miễn thuế" value={editing.description ?? ""} onChange={e => setDraft({ description: e.target.value })} />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label>Tiện ích</Label>
                                            <div className="flex flex-wrap gap-2">
                                                {facilities.map(name => {
                                                    const on = editing.facilities?.includes(name) ?? false;
                                                    return (
                                                        <button key={name} type="button" aria-pressed={on}
                                                            onClick={() => setDraft({ facilities: on ? (editing.facilities ?? []).filter(f => f !== name) : [...(editing.facilities ?? []), name] })}
                                                            className={`h-7 rounded-full px-2.5 text-xs transition-colors ${on ? "bg-foreground text-background" : "bg-muted hover:bg-muted/70"}`}>{name}</button>
                                                    );
                                                })}
                                            </div>
                                            <div className="flex gap-2">
                                                <Input aria-label="Tiện ích mới" placeholder="Thêm tiện ích" value={newFacility} onChange={e => setNewFacility(e.target.value)} />
                                                <Button type="button" variant="outline" disabled={!newFacility.trim()} onClick={() => { setDraft({ facilities: [...new Set([...(editing.facilities ?? []), newFacility.trim()])] }); setNewFacility(""); }}>Thêm</Button>
                                            </div>
                                        </div>
                                        <div className="grid gap-2">
                                            <Label>Ảnh</Label>
                                            <ImageField label="Ảnh của điểm" ratio="16/9" disabled={!editing.id} hint={editing.id ? "Tải ảnh lên" : "Lưu điểm rồi thêm ảnh"}
                                                value={editing.id ? placeImages[editing.id] ?? editing.imageUrl : null}
                                                onChange={v => editing.id && setPlaceImages(all => {
                                                    const next = { ...all };
                                                    if (v) next[editing.id!] = v; else delete next[editing.id!];
                                                    return next;
                                                })} />
                                        </div>
                                        <p className="text-xs text-muted-foreground tabular-nums">Kéo ô trên bản đồ để dời · {editing.lat.toFixed(5)}, {editing.lng.toFixed(5)}</p>
                                    </div>
                                    <div className="flex items-center gap-2 border-t px-4 py-3">
                                        <Button type="button" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => void removePlace()}><Trash2 />{editing.id ? "Xoá điểm" : "Bỏ điểm"}</Button>
                                        <Button type="submit" className="ml-auto" disabled={!canSave} title={canSave ? undefined : dirty ? "Cần đặt tên trước khi lưu" : "Chưa có thay đổi"}>Lưu điểm</Button>
                                    </div>
                                </form>
                            ) : zoneDraft ? (
                                <form className="flex min-h-0 flex-1 flex-col" onSubmit={e => { e.preventDefault(); if (canSave) save(); }}>
                                    <div className="flex items-start gap-3 border-b px-4 pt-4 pb-3">
                                        <div className="min-w-0 flex-1">
                                            <Input aria-label="Tên vùng" placeholder="Tên vùng" autoFocus={!zoneDraft.id} value={zoneDraft.name ?? ""} onChange={e => setZone({ name: e.target.value })}
                                                className="h-8! min-h-0! border-transparent px-1.5! text-sm! font-semibold shadow-none hover:border-input focus-visible:border-ring" />
                                            <p className="mt-0.5 px-1.5 text-sm text-muted-foreground">{zoneDraft.id ? "Vùng" : "Vùng mới"} · {zoneDraft.polygon?.length ?? 0} góc · {floorLabel(model, floor)}</p>
                                        </div>
                                        <Button type="button" variant="ghost" size="icon" className="size-9" aria-label="Bỏ chọn" onClick={close}><X /></Button>
                                    </div>
                                    <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4">
                                        {areaSuggestions.length > 0 && !zoneDraft.id && (
                                            <div className="grid gap-2">
                                                <Label>Đặt tên theo khu có sẵn</Label>
                                                <div className="flex flex-wrap gap-2">
                                                    {areaSuggestions.map(([name, n]) => (
                                                        <button key={name} type="button" onClick={() => setZone({ name })}
                                                            className={`h-8 rounded-full px-3 text-sm ${zoneDraft.name === name ? "bg-foreground text-background" : "bg-muted hover:bg-muted/70"}`}>{name} · {n}</button>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                        <div className="grid gap-2">
                                            <Label>Màu nền</Label>
                                            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Màu nền">
                                                {COLORS.map(c => (
                                                    <button key={c} type="button" role="radio" aria-checked={(zoneDraft.color ?? "").toLowerCase() === c} aria-label={c}
                                                        className="size-7 rounded-full ring-offset-2 ring-offset-background aria-checked:ring-2 aria-checked:ring-primary" style={{ background: c }} onClick={() => setZone({ color: c })} />
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2 border-t px-4 py-3">
                                        <Button type="button" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => void removeZone()}><Trash2 />{zoneDraft.id ? "Xoá vùng" : "Bỏ vùng"}</Button>
                                        <Button type="submit" className="ml-auto" disabled={!canSave}>Lưu vùng</Button>
                                    </div>
                                </form>
                            ) : null}
                        </div>
                    </motion.aside>
                )}
            </AnimatePresence>
        </div>
    );
}

function Field({ id, label, value, onChange, placeholder, type = "text" }: { id: string; label: string; value?: string | null; onChange(v: string): void; placeholder?: string; type?: string }) {
    return (
        <div className="grid gap-2">
            <Label htmlFor={id}>{label}</Label>
            <Input id={id} type={type} value={value ?? ""} placeholder={placeholder} onChange={e => onChange(e.target.value)} />
        </div>
    );
}

/** Nút trên dải công cụ: icon + nhãn chữ (menu và công cụ luôn có chữ), phím tắt trong gợi ý */
function RailButton({ icon: Icon, label, hint, pressed, disabled, onClick }: { icon: LucideIcon; label: string; hint?: string; pressed: boolean; disabled?: boolean; onClick(): void }) {
    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <button type="button" aria-pressed={pressed} disabled={disabled} onClick={onClick}
                    className={`flex w-14 flex-col items-center gap-1 rounded-md pt-2 pb-1.5 transition-colors disabled:opacity-40 ${pressed ? "bg-blue-50 text-primary" : "text-foreground hover:bg-muted"}`}>
                    <Icon className="size-5" />
                    <span className="text-[11px] leading-tight font-medium">{label}</span>
                </button>
            </TooltipTrigger>
            {hint && <TooltipContent side="right">{label} <span className="opacity-60">{hint}</span></TooltipContent>}
        </Tooltip>
    );
}
function RailLink({ icon: Icon, label, to }: { icon: LucideIcon; label: string; to: string }) {
    return (
        <Link to={to} className="flex w-14 flex-col items-center gap-1 rounded-md pt-2 pb-1.5 text-foreground transition-colors hover:bg-muted">
            <Icon className="size-5" /><span className="text-[11px] leading-tight font-medium">{label}</span>
        </Link>
    );
}
function RailSep() {
    return <div className="my-1.5 h-px w-8 bg-border" />;
}

/** Vẽ đa giác bằng Leaflet-Geoman (bắt dính vào đỉnh có sẵn), trả về các góc rồi bỏ lớp tạm */
function GeomanPolygon({ map, active, onCreate }: { map: Leaflet.Map; active: boolean; onCreate(points: LatLng[]): void }) {
    const cb = useRef(onCreate);
    useEffect(() => {
        cb.current = onCreate;
    }, [onCreate]);
    useEffect(() => {
        if (!active) return undefined;
        const blue = "#0f68ea";
        map.pm.enableDraw("Polygon", {
            snappable: true, snapDistance: 18, continueDrawing: false,
            templineStyle: { color: blue, weight: 2.5 }, hintlineStyle: { color: blue, dashArray: "6 6", weight: 2 },
            pathOptions: { color: blue, weight: 2.5, fillColor: blue, fillOpacity: .08 }
        });
        const handler = (e: { layer: Leaflet.Layer }) => {
            const layer = e.layer as Leaflet.Polygon;
            const rings = layer.getLatLngs() as Leaflet.LatLng[][];
            const pts = (rings[0] ?? []).map(ll => ({ lat: ll.lat, lng: ll.lng }));
            layer.remove();
            cb.current(pts);
        };
        map.on("pm:create", handler as unknown as Leaflet.LeafletEventHandlerFn);
        return () => {
            map.off("pm:create", handler as unknown as Leaflet.LeafletEventHandlerFn);
            map.pm.disableDraw();
        };
    }, [map, active]);
    return null;
}
