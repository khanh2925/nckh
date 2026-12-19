import { useMemo } from "react";
import { ArrowDown, ArrowUp, Plus, QrCode, Search, X } from "lucide-react";
import type { LocationTypeDto } from "@indoor-map/core";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Section } from "../../console/page";
import { useLocalDraft } from "../localDraft";
import { useWorkspace } from "../Workspace";
import { useVenueImages } from "./VenueSettingsExtras";

// "Trên app": chủ địa điểm quyết định trang chính của app khách hiện gì cho địa điểm này.
// Loại chính (sân bay là Cửa ra máy bay, trường là Phòng học), tối đa 4 ô tắt và thứ tự của chúng, câu gợi ý ô tìm kiếm.
// Backend chưa có trường lưu nên đang lưu tạm trên trình duyệt (useLocalDraft).

const MAX_QUICK = 4;
export interface AppHome { primary: string | null; quick: string[]; hint: string }

function TypeTile({ type, size = 24 }: { type?: LocationTypeDto; size?: number }) {
    return (
        <span aria-hidden="true" className="flex shrink-0 items-center justify-center rounded-md text-white" style={{ width: size, height: size, fontSize: size * 0.5, background: type?.color || "var(--muted-foreground)" }}>
            <i className={`bi ${type?.icon || "bi-geo-alt"}`} />
        </span>
    );
}

export default function AppHomeTab() {
    const { data, venueId } = useWorkspace();
    const [images] = useVenueImages(venueId);
    const types = data.types;
    const counts = useMemo(() => {
        const m = new Map<string, number>();
        data.locations.forEach(l => m.set(l.type ?? "other", (m.get(l.type ?? "other") ?? 0) + 1));
        return m;
    }, [data.locations]);
    // Mặc định: loại nhiều điểm nhất làm loại chính, bốn loại kế tiếp làm ô tắt
    const ranked = useMemo(() => [...types].filter(t => counts.get(t.code)).sort((a, b) => (counts.get(b.code) ?? 0) - (counts.get(a.code) ?? 0)), [types, counts]);
    const fallback: AppHome = {
        primary: ranked[0]?.code ?? null,
        quick: ranked.slice(1, 1 + MAX_QUICK).map(t => t.code),
        hint: ranked.length ? `Tìm ${ranked.slice(0, 2).map(t => t.name.toLowerCase()).join(", ")}` : "Tìm địa điểm"
    };
    const [home, setHome] = useLocalDraft<AppHome>(`indoor-map.appHome.${venueId}`, fallback);
    const byCode = (code: string | null) => types.find(t => t.code === code);
    const quick = home.quick.filter(c => byCode(c));
    const primary = byCode(home.primary);
    const free = types.filter(t => t.code !== home.primary && !quick.includes(t.code));
    const move = (i: number, by: number) => setHome(h => {
        const next = h.quick.filter(c => byCode(c));
        const [item] = next.splice(i, 1);
        next.splice(i + by, 0, item!);
        return { ...h, quick: next };
    });
    const featured = data.locations.filter(l => l.type === home.primary).slice(0, 3);

    return (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="flex flex-col gap-6">
                <Section title="Loại chính" description="Khách thấy các điểm thuộc loại này trước tiên. Sân bay thường chọn Cửa ra máy bay, trường học chọn Phòng học.">
                    {types.length === 0 ? <p className="text-sm text-muted-foreground">Chưa có loại nào. Thêm loại ở tab Loại điểm trước.</p> : (
                        <Select value={primary?.code} onValueChange={v => setHome(h => ({ ...h, primary: v, quick: h.quick.filter(c => c !== v) }))}>
                            <SelectTrigger className="w-full max-w-md" aria-label="Loại chính"><SelectValue placeholder="Chọn một loại" /></SelectTrigger>
                            <SelectContent>
                                {types.map(t => <SelectItem key={t.code} value={t.code}>{t.name} ({counts.get(t.code) ?? 0} điểm)</SelectItem>)}
                            </SelectContent>
                        </Select>
                    )}
                </Section>

                <Section title={<>Ô tắt trên bản đồ <span className="font-normal text-muted-foreground tabular-nums">{quick.length}/{MAX_QUICK}</span></>} flush
                    actions={(
                        <Select value="" onValueChange={v => setHome(h => ({ ...h, quick: [...h.quick.filter(c => byCode(c)), v] }))} disabled={quick.length >= MAX_QUICK || free.length === 0}>
                            <SelectTrigger size="sm" className="w-44" aria-label="Thêm ô tắt"><Plus />Thêm ô tắt</SelectTrigger>
                            <SelectContent>{free.map(t => <SelectItem key={t.code} value={t.code}>{t.name}</SelectItem>)}</SelectContent>
                        </Select>
                    )}>
                    {quick.length === 0 ? <p className="px-5 py-6 text-sm text-muted-foreground">Chưa có ô tắt nào. Khách sẽ chỉ thấy ô tìm kiếm.</p> : (
                        <ol className="divide-y">
                            {quick.map((code, i) => {
                                const t = byCode(code)!;
                                return (
                                    <li key={code} className="flex items-center gap-3 px-5 py-2">
                                        <span className="w-4 text-xs text-muted-foreground tabular-nums">{i + 1}</span>
                                        <TypeTile type={t} />
                                        <span className="min-w-0 flex-1 truncate text-sm font-medium">{t.name}</span>
                                        <span className="text-xs text-muted-foreground tabular-nums">{counts.get(code) ?? 0} điểm</span>
                                        <Button variant="ghost" size="icon" className="size-8" disabled={i === 0} aria-label={`Đưa ${t.name} lên`} onClick={() => move(i, -1)}><ArrowUp /></Button>
                                        <Button variant="ghost" size="icon" className="size-8" disabled={i === quick.length - 1} aria-label={`Đưa ${t.name} xuống`} onClick={() => move(i, 1)}><ArrowDown /></Button>
                                        <Button variant="ghost" size="icon" className="size-8" aria-label={`Bỏ ô tắt ${t.name}`} onClick={() => setHome(h => ({ ...h, quick: h.quick.filter(c => c !== code) }))}><X /></Button>
                                    </li>
                                );
                            })}
                        </ol>
                    )}
                </Section>

                <Section title="Ô tìm kiếm">
                    <div className="grid max-w-md gap-2">
                        <Label htmlFor="ah-hint">Câu gợi ý</Label>
                        <Input id="ah-hint" value={home.hint} maxLength={40} placeholder="Tìm phòng, thư viện" onChange={e => setHome(h => ({ ...h, hint: e.target.value }))} />
                    </div>
                </Section>
            </div>

            {/* Xem trước trang chính của app khách */}
            <aside aria-label="Xem trước trên app" className="sticky top-4 rounded-xl border bg-card p-4">
                <p className="mb-3 text-sm font-semibold">Xem trước trên app</p>
                <div className="mx-auto w-[248px] overflow-hidden rounded-[28px] border-4 border-foreground bg-background">
                    <div className="relative h-24 bg-muted">
                        {images.cover ? <img src={images.cover} alt="" className="absolute inset-0 size-full object-cover" />
                            : <span className="absolute inset-0 flex items-center justify-center text-xs text-muted-foreground">Chưa có ảnh bìa</span>}
                        <p className="absolute bottom-2 left-3 text-sm font-semibold text-white [text-shadow:0_1px_3px_rgb(0_0_0/.6)]">{data.venue.name}</p>
                    </div>
                    <div className="space-y-3 p-3">
                        <div className="flex gap-1.5">
                            <div className="flex h-8 min-w-0 flex-1 items-center gap-1.5 rounded-lg bg-muted px-2 text-xs text-muted-foreground">
                                <Search className="size-3.5 shrink-0" /><span className="truncate">{home.hint || "Tìm địa điểm"}</span>
                            </div>
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground"><QrCode className="size-4" /></span>
                        </div>
                        <div className="grid grid-cols-4 gap-1">
                            {[primary, ...quick.map(byCode)].filter(Boolean).slice(0, 4).map(t => (
                                <div key={t!.code} className="flex flex-col items-center gap-1">
                                    <TypeTile type={t} size={28} />
                                    <span className="w-full truncate text-center text-[11px]">{t!.name}</span>
                                </div>
                            ))}
                        </div>
                        {primary && (
                            <div>
                                <p className="mb-1 text-xs font-semibold">{primary.name}</p>
                                {featured.length === 0 ? <p className="text-xs text-muted-foreground">Loại này chưa có điểm nào.</p> : (
                                    <ul className="divide-y text-xs">
                                        {featured.map(l => <li key={l.id} className="flex items-center gap-2 py-1.5"><TypeTile type={primary} size={18} /><span className="truncate">{l.name}</span></li>)}
                                    </ul>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </aside>
        </div>
    );
}
