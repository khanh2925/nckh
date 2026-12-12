import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Building2, Clock, ExternalLink, MapPin, LayoutGrid, List, MoreHorizontal, Plus, QrCode, Route, Search, Settings } from "lucide-react";
import type { VenueDto } from "@indoor-map/core";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { planApi, venueApi } from "../../console/api";
import { EmptyState, ErrorState, Page } from "../../console/page";

// eslint-disable-next-line react-refresh/only-export-components
export const KIND_LABEL: Record<string, string> = {
    airport: "Sân bay", hospital: "Bệnh viện", school: "Trường học", mall: "Trung tâm thương mại", park: "Công viên", office: "Văn phòng", other: "Khác"
};

type Filter = "all" | "published" | "draft";
const FILTERS: [Filter, string][] = [["all", "Tất cả"], ["published", "Công khai"], ["draft", "Bản nháp"]];

function StatusPill({ status }: { status?: string }) {
    const [label, cls, dot] = status === "PUBLISHED" ? ["Công khai", "bg-success/10 text-success", "bg-success"]
        : status === "HIDDEN" ? ["Bị ẩn", "bg-destructive/10 text-destructive", "bg-destructive"]
            : ["Bản nháp", "bg-warning/10 text-warning", "bg-warning"];
    return <span className={`inline-flex h-5 items-center gap-1.5 rounded-full px-2 text-xs font-medium ${cls}`}><span className={`size-1.5 rounded-full ${dot}`} aria-hidden="true" />{label}</span>;
}

/** Hình khối khuôn viên: đường bao thật (lat/lng) tô đặc trên ô vuông, đủ nhận ra từng nơi mà không chiếm chỗ */
function Footprint({ venue }: { venue: VenueDto }) {
    const shape = useMemo(() => outlinePoints(venue, 36, 6), [venue]);
    const live = venue.status === "PUBLISHED";
    return (
        <span aria-hidden="true" className={`flex size-9 shrink-0 items-center justify-center rounded-md ${live ? "bg-muted" : "bg-muted/60"}`}>
            {shape ? (
                <svg viewBox="0 0 36 36" className="size-9"><polygon points={shape} fill={live ? "#1d1d1f" : "#a3a8b0"} strokeLinejoin="round" /></svg>
            ) : (
                <span className={`text-sm font-semibold ${live ? "text-foreground" : "text-muted-foreground"}`}>{venue.name.trim().charAt(0).toUpperCase()}</span>
            )}
        </span>
    );
}

/** Ảnh bìa: bản vẽ thật của toà chính; chưa có bản vẽ thì vẽ đường bao khuôn viên */
type Cover = { src: string } | null;
const coverCache = new Map<number, Promise<Cover>>();
function loadCover(venueId: number): Promise<Cover> {
    let hit = coverCache.get(venueId);
    if (!hit) {
        hit = planApi.floors(venueId).then(floors => {
            // Toà có nhiều tầng vẽ nhất là toà chính (sân bay: nhà ga, không phải bản tổng thể), lấy tầng thấp nhất của toà đó
            const drawn = floors.filter(f => f.plan?.svg || f.plan?.imageUrl);
            const perBuilding = new Map<number, number>();
            drawn.forEach(f => perBuilding.set(f.buildingId, (perBuilding.get(f.buildingId) ?? 0) + 1));
            const main = [...perBuilding].sort((x, y) => y[1] - x[1])[0]?.[0];
            const plan = drawn.filter(f => f.buildingId === main).sort((x, y) => x.level - y.level)[0]?.plan;
            if (!plan) return null;
            return { src: plan.svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(plan.svg)}` : plan.imageUrl! };
        }).catch(() => null);
        coverCache.set(venueId, hit);
    }
    return hit;
}

function outlinePoints(venue: VenueDto, size: number, pad: number) {
    const pts = venue.outline ?? [];
    if (pts.length < 3) return null;
    const lat0 = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const k = Math.cos((lat0 * Math.PI) / 180);
    const xy = pts.map(([lat, lng]) => [lng * k, -lat] as const);
    const xs = xy.map(p => p[0]), ys = xy.map(p => p[1]);
    const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const sc = Math.min((size - pad * 2) / (maxX - minX || 1), (size - pad * 2) / (maxY - minY || 1));
    const ox = (size - (maxX - minX) * sc) / 2, oy = (size - (maxY - minY) * sc) / 2;
    return xy.map(([x, y]) => `${(ox + (x - minX) * sc).toFixed(1)},${(oy + (y - minY) * sc).toFixed(1)}`).join(" ");
}

function VenueCover({ venue }: { venue: VenueDto }) {
    const [cover, setCover] = useState<Cover | undefined>(undefined);
    useEffect(() => {
        let alive = true;
        loadCover(venue.id).then(c => alive && setCover(c));
        return () => { alive = false; };
    }, [venue.id]);
    const outline = useMemo(() => outlinePoints(venue, 100, 14), [venue]);
    if (cover === undefined) return <Skeleton className="absolute inset-0 rounded-none" />;
    if (cover) return <img src={cover.src} alt="" loading="lazy" draggable={false} className="absolute inset-0 size-full bg-white object-contain p-4" />;
    if (outline) {
        return (
            <svg viewBox="0 0 100 100" aria-hidden="true" className="absolute inset-0 m-auto h-3/4 drop-shadow-[0_6px_12px_rgba(15,104,234,.18)]">
                <polygon points={outline} fill="color-mix(in oklab, var(--primary) 14%, white)" stroke="var(--primary)" strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            </svg>
        );
    }
    return (
        <span aria-hidden="true" className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs text-muted-foreground">
            <Building2 className="size-7 text-primary/60" strokeWidth={1.5} />
            Chưa có bản vẽ, chưa khoanh vùng
        </span>
    );
}

const fmtEdited = (iso?: string) => (iso ? new Date(iso).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" }).replace(",", "") : "");

/** Ngày sửa gọn cho thẻ: "22:28, 11/12" trong năm nay, "11/12/2025" nếu năm khác */
function shortEdited(iso?: string) {
    if (!iso) return "";
    const d = new Date(iso);
    const p2 = (n: number) => String(n).padStart(2, "0");
    return d.getFullYear() === new Date().getFullYear()
        ? `${p2(d.getHours())}:${p2(d.getMinutes())}, ${p2(d.getDate())}/${p2(d.getMonth() + 1)}`
        : `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** Nền ô ảnh bìa: giấy kẻ ô xanh nhạt, gợi bản đồ */
const COVER_BG = "bg-[#eef3fa] bg-[linear-gradient(rgba(15,104,234,.06)_1px,transparent_1px),linear-gradient(90deg,rgba(15,104,234,.06)_1px,transparent_1px)] bg-[size:16px_16px]";

/** Một địa điểm: ảnh bìa và phần chữ chung một thẻ, bấm vào đâu cũng mở địa điểm (trừ nút ba chấm) */
function VenueCard({ venue }: { venue: VenueDto }) {
    const to = `/builder/v/${venue.id}/buildings`;
    const points = venue.locationCount ?? 0;
    return (
        <div className="group relative flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card shadow-[0_1px_2px_rgba(15,40,80,.04)] transition-[border-color,box-shadow] hover:border-primary/30 hover:shadow-[0_8px_24px_-8px_rgba(15,40,80,.18)] has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-primary/25">
            <div className={`relative aspect-[16/10] border-b ${COVER_BG}`}>
                <VenueCover venue={venue} />
                <span className="absolute top-2.5 left-2.5"><StatusPill status={venue.status} /></span>
            </div>
            <div className="flex items-start gap-2 px-4 pt-3 pb-3.5">
                <div className="min-w-0 flex-1">
                    <Link to={to} className="block truncate text-sm font-semibold outline-none after:absolute after:inset-0">{venue.name}</Link>
                    <p className="mt-1 flex items-center gap-3 text-xs text-muted-foreground tabular-nums">
                        <span className="flex min-w-0 items-center gap-1"><Clock className="size-3.5 shrink-0" aria-hidden="true" /><span className="truncate" title={fmtEdited(venue.updatedAt)}>Sửa {shortEdited(venue.updatedAt)}</span></span>
                        <span className="flex shrink-0 items-center gap-1"><MapPin className="size-3.5" aria-hidden="true" />{points.toLocaleString("vi-VN")} điểm</span>
                    </p>
                </div>
                <div className="relative z-10 -mt-1 -mr-2"><CardMenu venue={venue} /></div>
            </div>
        </div>
    );
}

function CardMenu({ venue }: { venue: VenueDto }) {
    const base = `/builder/v/${venue.id}`;
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-8" aria-label={`Thao tác khác với ${venue.name}`} onClick={e => e.stopPropagation()}><MoreHorizontal /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuItem asChild><Link to={`${base}/test`}><Route />Thử chỉ đường</Link></DropdownMenuItem>
                <DropdownMenuItem asChild><Link to={`${base}/qr`}><QrCode />Mã QR định vị</Link></DropdownMenuItem>
                <DropdownMenuItem asChild><Link to={`${base}/settings`}><Settings />Thông tin địa điểm</Link></DropdownMenuItem>
                {venue.status === "PUBLISHED" && (
                    <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem asChild><a href={`/v/${venue.slug}/map`} target="_blank" rel="noreferrer"><ExternalLink />Mở bản đồ cho khách</a></DropdownMenuItem>
                    </>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

const fmtDate = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" }) : "");

export default function VenuesPage() {
    const [venues, setVenues] = useState<VenueDto[] | null>(null);
    const [error, setError] = useState<unknown>(null);
    const [attempt, setAttempt] = useState(0);
    const [query, setQuery] = useState("");
    const [filter, setFilter] = useState<Filter>("all");
    const [sort, setSort] = useState<"edited" | "name">("edited");
    const [view, setView] = useState<"grid" | "list">(() => (localStorage.getItem("builder.venues.view") === "list" ? "list" : "grid"));
    useEffect(() => { localStorage.setItem("builder.venues.view", view); }, [view]);
    const navigate = useNavigate();

    useEffect(() => {
        let alive = true;
        venueApi.mine().then(list => {
            if (!alive) return;
            setVenues(list);
            setError(null);
        }).catch(e => alive && setError(e));
        return () => {
            alive = false;
        };
    }, [attempt]);

    const shown = useMemo(() => {
        const q = query.trim().toLowerCase();
        return venues?.filter(v => (!q || v.name.toLowerCase().includes(q) || v.slug.includes(q))
            && (filter === "all" || (filter === "published" ? v.status === "PUBLISHED" : v.status !== "PUBLISHED")))
            .sort((a, b) => (sort === "name" ? a.name.localeCompare(b.name, "vi") : (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""))) ?? null;
    }, [venues, query, filter, sort]);

    const create = <Button asChild><Link to="/builder/new"><Plus />Tạo địa điểm</Link></Button>;

    const toolbar = venues && venues.length > 0 ? (
        <>
            <div role="tablist" aria-label="Lọc theo trạng thái" className="inline-flex gap-0.5 rounded-lg bg-muted p-0.5">
                {FILTERS.map(([key, label]) => (
                    <button key={key} type="button" role="tab" aria-selected={filter === key} onClick={() => setFilter(key)}
                        className={`h-7 rounded-md px-3 text-sm transition-colors ${filter === key ? "bg-background font-medium shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>{label}</button>
                ))}
            </div>
            <div className="flex items-center gap-2">
                <Select value={sort} onValueChange={v => setSort(v as "edited" | "name")}>
                    <SelectTrigger size="sm" className="w-40" aria-label="Sắp xếp"><SelectValue /></SelectTrigger>
                    <SelectContent align="end">
                        <SelectItem value="edited">Sửa gần nhất</SelectItem>
                        <SelectItem value="name">Tên A–Z</SelectItem>
                    </SelectContent>
                </Select>
                <label className="flex h-8 w-64 items-center gap-2 rounded-md border bg-background px-2.5 text-muted-foreground focus-within:border-primary">
                    <Search className="size-4" />
                    <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Tìm địa điểm" aria-label="Tìm địa điểm" className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none" />
                </label>
                <div role="radiogroup" aria-label="Cách xem" className="inline-flex rounded-md border bg-background p-0.5">
                    {([["grid", LayoutGrid, "Lưới"], ["list", List, "Danh sách"]] as const).map(([key, Icon, label]) => (
                        <button key={key} type="button" role="radio" aria-checked={view === key} aria-label={label} title={label} onClick={() => setView(key)}
                            className={`flex size-7 items-center justify-center rounded-[5px] transition-colors ${view === key ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground"}`}><Icon className="size-4" /></button>
                    ))}
                </div>
            </div>
        </>
    ) : null;

    return (
        <Page actions={venues?.length ? create : undefined} width="full" aside={toolbar}>
            {error ? <ErrorState error={error} onRetry={() => setAttempt(a => a + 1)} />
                : venues && venues.length === 0 ? (
                    <EmptyState icon={<Building2 />} title="Dựng bản đồ đầu tiên của bạn" description="Tạo địa điểm, thêm toà nhà và tầng, rồi tải bản vẽ mặt bằng cho từng tầng."
                        action={create} />
                ) : view === "grid" ? (
                    shown?.length === 0 ? <p className="py-16 text-center text-sm text-muted-foreground">Không có địa điểm khớp “{query}”.</p> : (
                        <div className="grid grid-cols-[repeat(auto-fill,minmax(248px,1fr))] gap-4" aria-busy={!venues || undefined}>
                            {!shown ? [0, 1, 2, 3, 4].map(i => (
                                <div key={i} className="overflow-hidden rounded-xl border bg-card"><Skeleton className="aspect-[16/10] w-full rounded-none" /><div className="px-4 py-3"><Skeleton className="h-4 w-2/3" /><Skeleton className="mt-2 h-3 w-1/2" /></div></div>
                            )) : shown.map(v => <VenueCard key={v.id} venue={v} />)}
                        </div>
                    )
                ) : (
                    <div className="flex flex-col gap-5">
                        <div className="overflow-hidden rounded-xl border bg-card" aria-busy={!venues || undefined}>
                            <Table>
                                <TableHeader>
                                    <TableRow className="hover:bg-transparent">
                                        <TableHead className="pl-4">Địa điểm</TableHead>
                                        <TableHead className="w-32">Trạng thái</TableHead>
                                        <TableHead className="w-20 text-right">Toà</TableHead>
                                        <TableHead className="w-20 text-right">Tầng</TableHead>
                                        <TableHead className="w-24 text-right">Điểm</TableHead>
                                        <TableHead className="w-32">Sửa lần cuối</TableHead>
                                        <TableHead className="w-12" />
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {!shown ? [0, 1, 2, 3].map(i => (
                                        <TableRow key={i}><TableCell colSpan={7} className="pl-4"><Skeleton className="h-8 w-full" /></TableCell></TableRow>
                                    )) : shown.map(v => (
                                        <TableRow key={v.id} className="cursor-pointer" onClick={() => navigate(`/builder/v/${v.id}/buildings`)}>
                                            <TableCell className="py-2 pl-4">
                                                <div className="flex items-center gap-3">
                                                    <Footprint venue={v} />
                                                    <div className="min-w-0">
                                                        <Link to={`/builder/v/${v.id}/buildings`} className="block truncate font-medium hover:underline" onClick={e => e.stopPropagation()}>{v.name}</Link>
                                                        <p className="truncate text-xs text-muted-foreground">{KIND_LABEL[v.kind ?? "other"] ?? v.kind}, /v/{v.slug}</p>
                                                    </div>
                                                </div>
                                            </TableCell>
                                            <TableCell><StatusPill status={v.status} /></TableCell>
                                            <TableCell className="text-right tabular-nums">{v.buildingCount ?? 0}</TableCell>
                                            <TableCell className="text-right tabular-nums">{v.floorCount ?? 0}</TableCell>
                                            <TableCell className="text-right tabular-nums">{(v.locationCount ?? 0).toLocaleString("vi-VN")}</TableCell>
                                            <TableCell className="text-muted-foreground tabular-nums">{fmtDate(v.updatedAt)}</TableCell>
                                            <TableCell className="pr-2 text-right" onClick={e => e.stopPropagation()}><CardMenu venue={v} /></TableCell>
                                        </TableRow>
                                    ))}
                                    {shown && shown.length === 0 && (
                                        <TableRow className="hover:bg-transparent"><TableCell colSpan={7} className="py-10 text-center text-muted-foreground">Không có địa điểm khớp “{query}”.</TableCell></TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    </div>
                )}
        </Page>
    );
}
