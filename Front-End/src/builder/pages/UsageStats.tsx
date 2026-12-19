import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import type { JourneyDto, VenueDto, VenueMapDto } from "@indoor-map/core";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { journeyApi } from "../../console/api";
import { Section } from "../../console/page";

// Thống kê sử dụng của một địa điểm: khách xem bản đồ, chỉ đường, quét mã, tìm gì, đi quy trình tới đâu.
// Giao diện đã chốt; backend chưa ghi sự kiện của khách nên số liệu ở đây là DỮ LIỆU MẪU sinh từ chính
// các điểm và quy trình của địa điểm (cùng địa điểm, cùng khoảng ngày thì luôn ra cùng số). Khi có API
// sự kiện, thay sampleUsage() bằng lời gọi API, phần hiển thị giữ nguyên.

export const RANGES = [[7, "7 ngày"], [30, "30 ngày"], [90, "90 ngày"]] as const;
export type Range = (typeof RANGES)[number][0];

/** Bộ sinh số giả ngẫu nhiên có hạt giống (mulberry32) */
function seeded(seed: number) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

interface Usage {
    days: { date: Date; views: number; routes: number }[];
    totals: { label: string; value: number; previous: number; lowerIsBetter?: boolean }[];
    places: { name: string; type: string; count: number }[];
    queries: { text: string; count: number; found: boolean }[];
    failed: { from: string; to: string; count: number }[];
    journeys: { name: string; started: number; finished: number; stuck: string | null }[];
}

function sampleUsage(venue: VenueDto, bundle: VenueMapDto, journeys: JourneyDto[], range: Range): Usage {
    const rand = seeded(venue.id * 7919 + 13);
    const places = bundle.locations;
    const scale = Math.max(12, Math.min(420, 18 + places.length * 1.4));
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    // Sinh gấp đôi số ngày: nửa sau là kỳ đang xem, nửa trước để so sánh
    const all = Array.from({ length: range * 2 }, (_, i) => {
        const date = new Date(today);
        date.setDate(today.getDate() - (range * 2 - 1 - i));
        const weekend = date.getDay() === 0 || date.getDay() === 6;
        const trend = 0.82 + (i / (range * 2)) * 0.36;
        const views = Math.round(scale * trend * (weekend ? 0.55 : 1) * (0.8 + rand() * 0.4));
        return { date, views, routes: Math.round(views * (0.3 + rand() * 0.12)) };
    });
    const now = all.slice(range), before = all.slice(0, range);
    const sum = (rows: typeof all, key: "views" | "routes") => rows.reduce((n, r) => n + r[key], 0);
    const routes = sum(now, "routes"), routesBefore = sum(before, "routes");
    const ranked = [...places].map(p => ({ p, w: rand() })).sort((a, b) => b.w - a.w).slice(0, 6);
    const top = ranked.map(({ p }, i) => ({ name: p.name, type: p.type ?? "other", count: Math.max(1, Math.round(routes * (0.2 - i * 0.027) * (0.9 + rand() * 0.2))) }))
        .sort((a, b) => b.count - a.count);
    const asked = ranked.slice(0, 4).map(({ p }) => p.name.toLowerCase());
    const missing = ["máy bán nước", "phòng y tế", "chỗ gửi xe"].filter(q => !places.some(p => p.name.toLowerCase().includes(q)));
    const queries = [
        ...asked.map((text, i) => ({ text, count: Math.max(2, Math.round(routes * (0.16 - i * 0.03))), found: true })),
        ...missing.slice(0, 2).map((text, i) => ({ text, count: Math.max(1, Math.round(routes * (0.045 - i * 0.015))), found: false }))
    ].sort((a, b) => b.count - a.count);
    const failedTotal = Math.round(routes * 0.018), failedBefore = Math.round(routesBefore * 0.026);
    const failed = places.length < 4 || failedTotal === 0 ? [] : [0, 1].map(i => ({
        from: ranked[i]!.p.name, to: ranked[ranked.length - 1 - i]!.p.name, count: Math.max(1, Math.round(failedTotal * (i ? 0.3 : 0.6)))
    }));
    return {
        days: now,
        totals: [
            { label: "Lượt xem bản đồ", value: sum(now, "views"), previous: sum(before, "views") },
            { label: "Lượt chỉ đường", value: routes, previous: routesBefore },
            { label: "Lượt quét mã QR", value: Math.round(routes * 0.42), previous: Math.round(routesBefore * 0.38) },
            { label: "Tuyến không tìm được", value: failedTotal, previous: failedBefore, lowerIsBetter: true }
        ],
        places: top,
        queries,
        failed,
        journeys: journeys.map((j, i) => {
            const started = Math.max(3, Math.round(routes * (0.14 - i * 0.04)));
            const rate = 0.52 + rand() * 0.3;
            return { name: j.name, started, finished: Math.round(started * rate), stuck: j.steps[Math.min(j.steps.length - 1, 1 + Math.floor(rand() * 2))]?.title ?? null };
        })
    };
}

const number = (n: number) => n.toLocaleString("vi-VN");
const dayLabel = (d: Date) => `${d.getDate()}/${d.getMonth() + 1}`;

function Delta({ value, previous, lowerIsBetter }: { value: number; previous: number; lowerIsBetter?: boolean }) {
    if (!previous) return <span className="text-xs text-muted-foreground">Kỳ trước chưa có</span>;
    const change = Math.round(((value - previous) / previous) * 100);
    const good = change === 0 ? null : (change > 0) !== Boolean(lowerIsBetter);
    const Icon = change >= 0 ? ArrowUpRight : ArrowDownRight;
    return (
        <span className={`inline-flex items-center gap-0.5 text-xs tabular-nums ${good == null ? "text-muted-foreground" : good ? "text-success" : "text-destructive"}`}>
            <Icon className="size-3.5" aria-hidden="true" />{Math.abs(change)}% so với kỳ trước
        </span>
    );
}

/** Biểu đồ đường hai chuỗi theo ngày, rê chuột để đọc số từng ngày */
function DailyChart({ days }: { days: Usage["days"] }) {
    const box = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(720);
    // Biểu đồ cao theo cửa sổ để cả tab Tổng quan vừa một màn hình, không phải cuộn
    const fit = () => Math.max(200, Math.min(520, window.innerHeight - 400));
    const [height, setHeight] = useState(fit);
    useEffect(() => {
        const onResize = () => setHeight(fit());
        window.addEventListener("resize", onResize);
        return () => window.removeEventListener("resize", onResize);
    }, []);
    const [hover, setHover] = useState<number | null>(null);
    useEffect(() => {
        const el = box.current;
        if (!el) return undefined;
        const observer = new ResizeObserver(([entry]) => entry && setWidth(Math.max(320, entry.contentRect.width)));
        observer.observe(el);
        return () => observer.disconnect();
    }, []);
    const left = 40, right = 12, top = 12, bottom = 26;
    const peak = Math.max(1, ...days.map(d => d.views));
    const step = Math.pow(10, Math.floor(Math.log10(peak)));
    // Đỉnh trục là số tròn chia đôi được (10, 20, 40, 50, 100...) để vạch giữa cũng tròn
    const max = [1, 2, 4, 5, 10].map(k => k * step).find(v => v >= peak) ?? peak;
    const x = (i: number) => left + (days.length === 1 ? 0 : (i / (days.length - 1)) * (width - left - right));
    const y = (v: number) => top + (1 - v / max) * (height - top - bottom);
    const line = (key: "views" | "routes") => days.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(d[key]).toFixed(1)}`).join(" ");
    const every = Math.ceil(days.length / Math.max(2, Math.floor((width - left - right) / 64)));
    const at = hover != null ? days[hover] : undefined;
    return (
        <div ref={box} className="relative">
            <div className="mb-2 flex items-center gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5"><span className="h-0.5 w-3 rounded bg-primary" />Xem bản đồ</span>
                <span className="flex items-center gap-1.5"><span className="h-0.5 w-3 rounded bg-foreground" />Chỉ đường</span>
            </div>
            <svg width={width} height={height} role="img" aria-label="Lượt xem bản đồ và lượt chỉ đường theo ngày" className="block"
                onMouseLeave={() => setHover(null)}
                onMouseMove={e => {
                    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
                    const i = Math.round(((px - left) / (width - left - right)) * (days.length - 1));
                    setHover(Math.max(0, Math.min(days.length - 1, i)));
                }}>
                {[0, 0.5, 1].map(f => (
                    <g key={f}>
                        <line x1={left} x2={width - right} y1={y(max * f)} y2={y(max * f)} stroke="var(--border)" strokeDasharray={f ? "3 3" : undefined} />
                        <text x={left - 8} y={y(max * f) + 4} textAnchor="end" fontSize={12} fill="var(--muted-foreground)">{number(Math.round(max * f))}</text>
                    </g>
                ))}
                {days.map((d, i) => (i % every === 0 || i === days.length - 1) && (i === days.length - 1 || days.length - 1 - i >= every) && (
                    <text key={i} x={x(i)} y={height - 6} textAnchor={i === days.length - 1 ? "end" : i === 0 ? "start" : "middle"} fontSize={12} fill="var(--muted-foreground)">{dayLabel(d.date)}</text>
                ))}
                <path d={`${line("views")} L${x(days.length - 1)} ${y(0)} L${x(0)} ${y(0)} Z`} fill="var(--primary)" opacity={0.08} />
                <path d={line("views")} fill="none" stroke="var(--primary)" strokeWidth={2} strokeLinejoin="round" />
                <path d={line("routes")} fill="none" stroke="var(--foreground)" strokeWidth={2} strokeLinejoin="round" />
                {at && hover != null && (
                    <g>
                        <line x1={x(hover)} x2={x(hover)} y1={top} y2={y(0)} stroke="var(--foreground)" opacity={0.25} />
                        <circle cx={x(hover)} cy={y(at.views)} r={4} fill="var(--primary)" stroke="var(--card)" strokeWidth={2} />
                        <circle cx={x(hover)} cy={y(at.routes)} r={4} fill="var(--foreground)" stroke="var(--card)" strokeWidth={2} />
                    </g>
                )}
            </svg>
            {at && hover != null && (
                <div className="pointer-events-none absolute top-8 z-10 w-40 rounded-md border bg-popover px-3 py-2 text-xs shadow-md"
                    style={{ left: Math.min(width - 168, Math.max(left, x(hover) + 12)) }}>
                    <p className="font-medium">{dayLabel(at.date)}/{at.date.getFullYear()}</p>
                    <p className="mt-1 flex justify-between tabular-nums"><span className="text-muted-foreground">Xem bản đồ</span>{number(at.views)}</p>
                    <p className="flex justify-between tabular-nums"><span className="text-muted-foreground">Chỉ đường</span>{number(at.routes)}</p>
                </div>
            )}
        </div>
    );
}

/** Hàng có thanh ngang tỉ lệ nằm sau chữ, dùng cho hai bảng xếp hạng */
function Ranked({ rows }: { rows: { key: string; label: React.ReactNode; count: number }[] }) {
    const max = Math.max(1, ...rows.map(r => r.count));
    return (
        <ol className="grid gap-1">
            {rows.map(r => (
                <li key={r.key} className="relative flex h-8 items-center justify-between gap-3 overflow-hidden rounded-md px-2.5 text-sm">
                    <span aria-hidden="true" className="absolute inset-y-0 left-0 rounded-md bg-primary/8" style={{ width: `${(r.count / max) * 100}%` }} />
                    <span className="relative min-w-0 truncate">{r.label}</span>
                    <span className="relative shrink-0 tabular-nums">{number(r.count)}</span>
                </li>
            ))}
        </ol>
    );
}

export default function UsageStats({ venue, bundle, range, view }: { venue: VenueDto; bundle: VenueMapDto | null; range: Range; view: "overview" | "behavior" }) {
    const [journeys, setJourneys] = useState<JourneyDto[] | null>(null);
    useEffect(() => {
        let alive = true;
        setJourneys(null);
        journeyApi.list(venue.id).then(rows => alive && setJourneys(rows)).catch(() => alive && setJourneys([]));
        return () => {
            alive = false;
        };
    }, [venue.id]);
    const usage = useMemo(() => (bundle && journeys ? sampleUsage(venue, bundle, journeys, range) : null), [venue, bundle, journeys, range]);
    const base = `/builder/v/${venue.id}`;

    if (!usage) {
        return (
            <>
                <div className="grid grid-cols-2 gap-4 md:grid-cols-4">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-[76px] rounded-xl" />)}</div>
                <Skeleton className="h-72 rounded-xl" />
            </>
        );
    }
    if (view === "behavior") {
        return (
            <div className="grid items-start gap-5 xl:grid-cols-3">
                <Section title="Từ khoá khách tìm" actions={<Badge variant="secondary">Dữ liệu mẫu</Badge>}>
                    {usage.queries.length ? (
                        <Ranked rows={usage.queries.map(q => ({
                            key: q.text, count: q.count,
                            label: <span className="flex items-center gap-2"><span className="truncate">{q.text}</span>{!q.found && <Badge className="bg-warning/10 text-warning">Không có kết quả</Badge>}</span>
                        }))} />
                    ) : <p className="text-sm text-muted-foreground">Chưa có lượt tìm nào.</p>}
                </Section>
                <Section title="Quy trình" flush>
                    <Table>
                        <TableHeader className="bg-muted/50">
                            <TableRow>
                                <TableHead className="pl-6">Quy trình</TableHead>
                                <TableHead className="text-right">Bắt đầu</TableHead>
                                <TableHead className="text-right">Hoàn tất</TableHead>
                                <TableHead className="pr-6">Hay dừng ở</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {usage.journeys.length === 0 ? (
                                <TableRow><TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                                    Chưa có quy trình. <Link className="font-medium text-primary underline-offset-4 hover:underline" to={`${base}/journeys`}>Tạo quy trình</Link>
                                </TableCell></TableRow>
                            ) : usage.journeys.map(j => (
                                <TableRow key={j.name}>
                                    <TableCell className="pl-6 font-medium">{j.name}</TableCell>
                                    <TableCell className="text-right tabular-nums">{number(j.started)}</TableCell>
                                    <TableCell className="text-right tabular-nums">{Math.round((j.finished / j.started) * 100)}%</TableCell>
                                    <TableCell className="pr-6 text-muted-foreground">{j.stuck ?? "Không có"}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </Section>
                <Section title="Tuyến không tìm được" flush actions={<Button asChild variant="outline" size="sm"><Link to={`${base}/test`}>Thử chỉ đường</Link></Button>}>
                    <Table>
                        <TableHeader className="bg-muted/50">
                            <TableRow>
                                <TableHead className="pl-6">Từ</TableHead>
                                <TableHead>Đến</TableHead>
                                <TableHead className="pr-6 text-right">Số lần</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {usage.failed.length === 0 ? (
                                <TableRow><TableCell colSpan={3} className="h-24 text-center text-muted-foreground">Mọi lượt chỉ đường đều tìm được tuyến.</TableCell></TableRow>
                            ) : usage.failed.map(f => (
                                <TableRow key={f.from + f.to}>
                                    <TableCell className="pl-6">{f.from}</TableCell>
                                    <TableCell>{f.to}</TableCell>
                                    <TableCell className="pr-6 text-right tabular-nums">{number(f.count)}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </Section>
            </div>
        );
    }
    return (
        <>
            <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
                {usage.totals.map(t => (
                    <div key={t.label} className="rounded-xl border bg-card px-4 py-3">
                        <dt className="text-xs text-muted-foreground">{t.label}</dt>
                        <dd className="text-lg leading-tight font-semibold tabular-nums">{number(t.value)}</dd>
                        <Delta value={t.value} previous={t.previous} lowerIsBetter={t.lowerIsBetter} />
                    </div>
                ))}
            </dl>

            <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
            <Section title="Theo ngày" actions={<Badge variant="secondary">Dữ liệu mẫu</Badge>}>
                <DailyChart days={usage.days} />
            </Section>

                <Section title="Nơi được chỉ đường tới nhiều nhất">
                    {usage.places.length ? <Ranked rows={usage.places.map(p => ({ key: p.name, label: p.name, count: p.count }))} />
                        : <p className="text-sm text-muted-foreground">Địa điểm chưa có điểm quan tâm.</p>}
                </Section>
            </div>
        </>
    );
}
