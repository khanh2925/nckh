import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import type * as Leaflet from "leaflet";
import { ArrowRight, Building2, Check, CircleAlert, GraduationCap, Hospital, Link2, LoaderCircle, MapPin, Plane, ShoppingBag, Trees, Undo2 } from "lucide-react";
import { normalizeText } from "@indoor-map/core";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import L from "../../lib/leaflet";
import { venueApi } from "../../console/api";
import { Page, Section } from "../../console/page";
import { useFeedback } from "../../console/ui";
import { mapColors } from "../layers";
import { LocationPicker, pinIcon } from "../LocationPicker";
import FloorIllustration from "../FloorIllustration";
import "../onboarding.css";
import { KIND_LABEL } from "./VenuesPage";

const KINDS = { school: GraduationCap, hospital: Hospital, office: Building2, mall: ShoppingBag, airport: Plane, park: Trees, other: MapPin };
type Kind = keyof typeof KINDS;

// eslint-disable-next-line react-refresh/only-export-components
export function slugify(text: string): string {
    return normalizeText(text).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-$/, "");
}

/** Diện tích (m²) của đa giác lat/lng nhỏ: chiếu phẳng quanh tâm rồi dùng công thức dây giày */
function areaM2(points: [number, number][]): number {
    if (points.length < 3) return 0;
    const lat0 = points.reduce((s, p) => s + p[0], 0) / points.length;
    const kx = 111320 * Math.cos((lat0 * Math.PI) / 180);
    const ky = 110540;
    let sum = 0;
    points.forEach((p, i) => {
        const q = points[(i + 1) % points.length]!;
        sum += p[1] * kx * q[0] * ky - q[1] * kx * p[0] * ky;
    });
    return Math.abs(sum) / 2;
}

function formatArea(m2: number): string {
    if (m2 >= 10000) return `${(m2 / 10000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} ha`;
    return `${Math.round(m2).toLocaleString("vi-VN")} m²`;
}

/** Bản đồ khoanh vùng: bấm để thêm đỉnh, kéo đỉnh để sửa. `pin` = vị trí địa điểm (chỉ hiện, không kéo). className mặc định: cao tối thiểu 440 */
export function OutlineMap({ value, onChange, center, pin, className = "min-h-110" }: {
    value: [number, number][]; onChange: (v: [number, number][]) => void; center?: [number, number]; pin?: [number, number] | null; className?: string;
}) {
    const box = useRef<HTMLDivElement>(null);
    const mapRef = useRef<Leaflet.Map | null>(null);
    const layer = useRef<Leaflet.LayerGroup | null>(null);
    const valueRef = useRef(value);
    const changeRef = useRef(onChange);
    useEffect(() => {
        valueRef.current = value;
        changeRef.current = onChange;
    }, [value, onChange]);

    useEffect(() => {
        if (!box.current) return undefined;
        const map = L.map(box.current, { center: center ?? [10.8231, 106.6297], zoom: center ? 17 : 12, rotateControl: false, doubleClickZoom: false, zoomControl: false });
        L.control.zoom({ position: "bottomright" }).addTo(map);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 22, maxNativeZoom: 19, attribution: "&copy; OpenStreetMap" }).addTo(map);
        layer.current = L.layerGroup().addTo(map);
        if (pin) L.marker(pin, { icon: pinIcon(), interactive: false, keyboard: false }).addTo(map);
        map.on("click", e => changeRef.current([...valueRef.current, [e.latlng.lat, e.latlng.lng]]));
        mapRef.current = map;
        // Cột nội dung đổi kích thước cả khi thu thanh bên và khi xoay máy.
        const observer = new ResizeObserver(() => map.invalidateSize({ animate: false }));
        observer.observe(box.current);
        if (valueRef.current.length) map.fitBounds(L.latLngBounds(valueRef.current), { padding: [40, 40] });
        return () => {
            observer.disconnect();
            map.stop();
            map.remove();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        const group = layer.current;
        if (!group) return;
        group.clearLayers();
        // Leaflet cần chuỗi màu thật: lấy từ mapColors() (token chung của bản đồ)
        const c = mapColors();
        if (value.length >= 2) group.addLayer(L.polygon(value, { color: c.graphite, weight: 2, fillColor: c.signal, fillOpacity: 0.26, interactive: false }));
        value.forEach((p, i) => {
            const marker = L.marker(p, {
                draggable: true, title: `Đỉnh ${i + 1}`,
                icon: L.divIcon({ className: "", html: '<span class="cb-vertex"></span>', iconSize: [12, 12], iconAnchor: [6, 6] })
            });
            marker.on("dragend", () => {
                const ll = marker.getLatLng();
                changeRef.current(valueRef.current.map((q, j) => (j === i ? [ll.lat, ll.lng] : q)));
            });
            group.addLayer(marker);
        });
    }, [value]);

    return <div ref={box} className={`cb-map ${className}`} />;
}

const STEPS = ["Thông tin", "Vị trí", "Phạm vi"];
type Step = 1 | 2 | 3;
const MAP_H = "im-venue-map";

function Steps({ step, onBack, busy }: { step: Step; onBack: (step: Step) => void; busy: boolean }) {
    return (
        <ol aria-label="Các bước tạo địa điểm" className="im-steps">
            {STEPS.map((title, i) => {
                const n = (i + 1) as Step;
                const done = n < step;
                const label = <><span className="im-step-index">{done ? <Check size={16} aria-hidden="true" /> : n}</span>{title}</>;
                return (
                    <li key={title} aria-current={step === n ? "step" : undefined} data-done={done}>
                        {done ? <button type="button" onClick={() => onBack(n)} disabled={busy}>{label}</button> : <span>{label}</span>}
                    </li>
                );
            })}
        </ol>
    );
}

function VisitorPreview({ name, kind, slug, description }: { name: string; kind: Kind; slug: string; description: string }) {
    const Icon = KINDS[kind];
    return (
        <aside className="im-preview" aria-label="Xem trước thông tin công khai">
            <h2>Xem trước</h2>
            <div className="im-preview-card">
                <div className="im-preview-art"><FloorIllustration compact /></div>
                <div className="im-preview-info">
                    <div className="flex items-center gap-3">
                        <span className="im-kind-icon"><Icon size={21} aria-hidden="true" /></span>
                        <div className="min-w-0">
                            <h3>{name.trim() || "Tên địa điểm"}</h3>
                            <p>{KIND_LABEL[kind]}</p>
                        </div>
                    </div>
                    {description.trim() && <p className="im-description">{description.trim()}</p>}
                    <p className="im-address"><Link2 size={16} aria-hidden="true" /><span>{window.location.host}/v/{slug || "…"}</span></p>
                </div>
            </div>
        </aside>
    );
}

export default function VenueCreatePage() {
    const navigate = useNavigate();
    const { toast } = useFeedback();
    const [step, setStep] = useState<Step>(1);
    const stepTop = useRef<HTMLDivElement>(null);
    useEffect(() => {
        stepTop.current?.scrollIntoView({ block: "start" });
    }, [step]);
    const [pin, setPin] = useState<[number, number] | null>(null);
    const [name, setName] = useState("");
    const [slug, setSlug] = useState("");
    const [slugTouched, setSlugTouched] = useState(false);
    const [kind, setKind] = useState<Kind>("school");
    const [description, setDescription] = useState("");
    const [outline, setOutline] = useState<[number, number][]>([]);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const finalSlug = slugTouched ? slug : slugify(name);
    const slugOk = /^[a-z0-9]+(-[a-z0-9]+)*$/.test(finalSlug);
    const canNext = name.trim().length > 0 && slugOk;

    const create = async (withOutline: boolean) => {
        if (!canNext || !pin || busy || (withOutline && outline.length < 3)) return;
        setBusy(true);
        setError(null);
        const shape = withOutline && outline.length >= 3 ? outline : [];
        // Tâm địa điểm = ghim đã chấm ở bước Vị trí (khách mở bản đồ là thấy đúng chỗ này)
        const center = pin;
        try {
            const venue = await venueApi.create({
                name: name.trim(), slug: finalSlug, kind, description: description.trim() || undefined,
                outline: shape.length ? shape : undefined, centerLat: center?.[0], centerLng: center?.[1]
            });
            toast("Đã tạo địa điểm.");
            navigate(`/builder/v/${venue.id}/buildings`, { replace: true });
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setBusy(false);
        }
    };

    const submit = (e: FormEvent) => {
        e.preventDefault();
        if (step === 1) {
            if (canNext) setStep(2);
            return;
        }
        if (step === 2) {
            if (pin) setStep(3);
            return;
        }
        if (!outline.length || outline.length >= 3) void create(outline.length >= 3);
    };

    const slugBad = (slugTouched || !!name.trim()) && !slugOk;
    const partial = outline.length > 0 && outline.length < 3;
    const goBack = (target: Step) => {
        setError(null);
        setStep(target);
    };

    return (
        <Page width="full">
            <div ref={stepTop} className={`im-create ${step === 1 ? "im-info" : "im-geo"}`}>
                <Steps step={step} onBack={goBack} busy={busy} />
                <form id="venue-form" onSubmit={submit} aria-label="Tạo địa điểm">
                    {step === 1 ? (
                        <div className="im-first">
                            <div className="im-fields">
                                <div className="grid gap-2">
                                    <Label htmlFor="vname">Tên địa điểm</Label>
                                    <Input id="vname" autoComplete="off" maxLength={200} required value={name}
                                        onChange={e => setName(e.target.value)} placeholder="Ví dụ: Đại học Công nghiệp TP.HCM" />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="kind">Loại hình</Label>
                                    <Select value={kind} onValueChange={k => setKind(k as Kind)}>
                                        <SelectTrigger id="kind" className="w-full"><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            {Object.entries(KINDS).map(([k, Icon]) => (
                                                <SelectItem key={k} value={k}><Icon aria-hidden="true" />{KIND_LABEL[k]}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="slug">Đường dẫn công khai</Label>
                                    <div className="im-url">
                                        <span>{window.location.host}/v/</span>
                                        <Input id="slug" autoComplete="off" spellCheck={false} maxLength={60} required value={finalSlug}
                                            placeholder="ten-dia-diem" aria-invalid={slugBad || undefined} aria-describedby="slug-lock"
                                            onChange={e => { setSlugTouched(true); setSlug(e.target.value.toLowerCase()); }} />
                                    </div>
                                    {slugBad ? (
                                        <p id="slug-lock" role="alert" className="text-xs text-destructive">Dùng chữ thường không dấu và số. Chỉ đặt dấu gạch ngang giữa các từ.</p>
                                    ) : (
                                        <p id="slug-lock" className="text-xs leading-relaxed text-muted-foreground">Đường dẫn dùng cho mã QR và sẽ cố định sau lần xuất bản đầu tiên.</p>
                                    )}
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="desc">Mô tả ngắn <span className="font-normal text-muted-foreground">(tùy chọn)</span></Label>
                                    <Textarea id="desc" rows={3} value={description} onChange={e => setDescription(e.target.value)} placeholder="Giới thiệu địa điểm cho khách" />
                                </div>
                            </div>
                            <VisitorPreview name={name} kind={kind} slug={finalSlug} description={description} />
                        </div>
                    ) : step === 2 ? (
                        <Section title="Vị trí cổng chính" flush>
                            <LocationPicker value={pin} onChange={setPin} initialQuery={name.trim()} mapClassName={MAP_H} />
                        </Section>
                    ) : (
                        <Section title="Phạm vi địa điểm" description="Tùy chọn · Bạn có thể khoanh vùng sau."
                            flush actions={<Button type="button" variant="outline" size="sm" onClick={() => setOutline(o => o.slice(0, -1))} disabled={busy || !outline.length}><Undo2 />Hoàn tác</Button>}>
                            <div aria-label="Khoanh vùng trên bản đồ" role="group" className="relative overflow-hidden rounded-b-xl">
                                <OutlineMap value={outline} onChange={setOutline} center={pin ?? undefined} pin={pin} className={MAP_H} />
                                <div className="im-outline-status pointer-events-none absolute top-3 left-3 z-[800] rounded-lg border bg-background px-3 py-2 text-sm shadow-sm" role="status">
                                    {outline.length >= 3 ? `${outline.length} đỉnh · ${formatArea(areaM2(outline))}`
                                        : partial ? `Chọn thêm ${3 - outline.length} góc để khép vùng` : "Chọn ít nhất 3 góc. Kéo từng góc để chỉnh."}
                                </div>
                            </div>
                        </Section>
                    )}
                    {error && (
                        <Alert variant="destructive" className="mt-4">
                            <CircleAlert />
                            <AlertTitle>Chưa tạo được địa điểm</AlertTitle>
                            <AlertDescription>{error}</AlertDescription>
                        </Alert>
                    )}
                    <footer className="im-actions">
                        {step === 1 ? <Button asChild variant="ghost"><Link to="/builder">Hủy</Link></Button>
                            : <Button type="button" variant="ghost" disabled={busy} onClick={() => goBack(step === 2 ? 1 : 2)}>Quay lại</Button>}
                        {step === 3 && outline.length > 0 && (
                            <Button type="button" variant="outline" disabled={busy} onClick={() => void create(false)}>Tạo không kèm phạm vi</Button>
                        )}
                        <Button type="submit" disabled={busy || (step === 1 ? !canNext : step === 2 ? !pin : partial)} aria-busy={busy || undefined}>
                            {busy && <LoaderCircle className="animate-spin" aria-hidden="true" />}
                            {step === 3 ? "Tạo địa điểm" : <>Tiếp tục <ArrowRight aria-hidden="true" /></>}
                        </Button>
                    </footer>
                </form>
            </div>
        </Page>
    );
}
