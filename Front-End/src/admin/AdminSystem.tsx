import { useMemo, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { Download, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLocalDraft } from "../builder/localDraft";
import { Page, Section } from "../console/page";
import { useFeedback } from "../console/ui";

// Use case "Cấu hình hệ thống" của quản trị hệ thống: cấu hình chung + nhật ký hoạt động.
// Giao diện đã chốt, backend chưa có API: cấu hình lưu tạm trên trình duyệt (useLocalDraft), nhật ký là dữ liệu mẫu.

// ---------------------------------------------------------------- nhật ký mẫu
export type LogActor = "Quản trị hệ thống" | "Chủ địa điểm" | "Hệ thống";
export type LogTarget = "Địa điểm" | "Tài khoản" | "Danh mục" | "Cấu hình";
export type LogKind = "Kiểm duyệt" | "Bảo mật" | "Dữ liệu";
export type LogRow = { id: number; at: number; actor: LogActor; who: string; kind: LogKind; action: string; target: LogTarget; name: string; detail: string };

const HOUR = 3600_000;
const SEED: [number, LogActor, string, LogKind, string, LogTarget, string, string][] = [
    [0.4, "Chủ địa điểm", "chudiadiem@vidu.vn", "Dữ liệu", "Xuất bản bản đồ", "Địa điểm", "Bệnh viện mẫu", "Bản 4, 3 tầng, 128 điểm"],
    [1.2, "Quản trị hệ thống", "quantri@vidu.vn", "Kiểm duyệt", "Duyệt tài khoản", "Tài khoản", "Trần Thu Hà", "Vai trò quản trị địa điểm"],
    [3, "Hệ thống", "Hệ thống", "Bảo mật", "Khoá đăng nhập tạm", "Tài khoản", "lemai@vidu.vn", "5 lần sai trong 15 phút"],
    [5.5, "Chủ địa điểm", "chudiadiem@vidu.vn", "Dữ liệu", "Nhập điểm từ tệp", "Địa điểm", "Trường học mẫu", "42 điểm, 2 dòng lỗi"],
    [9, "Quản trị hệ thống", "quantri@vidu.vn", "Dữ liệu", "Sửa loại mẫu", "Danh mục", "Quầy làm thủ tục", "Đổi nhóm sang Thủ tục"],
    [20, "Quản trị hệ thống", "quantri@vidu.vn", "Kiểm duyệt", "Ẩn địa điểm", "Địa điểm", "Trung tâm thương mại mẫu", "Lý do: mặt bằng sai tầng"],
    [26, "Chủ địa điểm", "phamlong@vidu.vn", "Dữ liệu", "Tạo quy trình", "Địa điểm", "Bệnh viện mẫu", "Khám bệnh có bảo hiểm, 6 bước"],
    [31, "Quản trị hệ thống", "quantri@vidu.vn", "Bảo mật", "Khoá tài khoản", "Tài khoản", "Vũ Đức Nam", "Lý do: tài khoản trùng"],
    [47, "Hệ thống", "Hệ thống", "Bảo mật", "Đăng nhập thất bại", "Tài khoản", "chudiadiem@vidu.vn", "Sai mật khẩu, lần 2"],
    [52, "Quản trị hệ thống", "quantri@vidu.vn", "Dữ liệu", "Đổi cấu hình", "Cấu hình", "Tốc độ đi bộ", "1,2 m/s thành 1,3 m/s"],
    [70, "Chủ địa điểm", "chudiadiem@vidu.vn", "Dữ liệu", "Tải mặt bằng", "Địa điểm", "Sân bay mẫu", "Tầng 2, tệp SVG 1,4 MB"],
    [96, "Quản trị hệ thống", "quantri@vidu.vn", "Kiểm duyệt", "Chuyển chủ địa điểm", "Địa điểm", "Công viên mẫu", "Sang Nguyễn Minh An"],
    [140, "Quản trị hệ thống", "quantri@vidu.vn", "Kiểm duyệt", "Hiện lại địa điểm", "Địa điểm", "Trung tâm thương mại mẫu", "Đã sửa mặt bằng"],
    [300, "Chủ địa điểm", "phamlong@vidu.vn", "Dữ liệu", "In tem mã QR", "Địa điểm", "Trường học mẫu", "24 tem, khổ A4"],
    [500, "Quản trị hệ thống", "quantri@vidu.vn", "Dữ liệu", "Thêm loại mẫu", "Danh mục", "Phòng hút thuốc", "Loại hình sân bay"]
];

// eslint-disable-next-line react-refresh/only-export-components
export function sampleLogs(now = Date.now()): LogRow[] {
    return SEED.map(([h, actor, who, kind, action, target, name, detail], id) => ({ id, at: now - h * HOUR, actor, who, kind, action, target, name, detail }));
}

// eslint-disable-next-line react-refresh/only-export-components
export const logTime = (at: number) => new Date(at).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export const SampleBadge = () => <Badge variant="outline" className="text-[11px] font-normal text-muted-foreground">Dữ liệu minh hoạ</Badge>;

const KIND_TONE: Record<LogKind, string> = {
    "Kiểm duyệt": "bg-primary/10 text-primary",
    "Bảo mật": "bg-warning/10 text-warning",
    "Dữ liệu": "bg-muted text-muted-foreground"
};

const RANGES: [string, number][] = [["24 giờ qua", 24], ["7 ngày qua", 168], ["30 ngày qua", 720]];

function Logs() {
    const { toast } = useFeedback();
    const rows = useMemo(() => sampleLogs(), []);
    const [q, setQ] = useState("");
    const [actor, setActor] = useState("all");
    const [target, setTarget] = useState("all");
    const [kind, setKind] = useState("all");
    const [range, setRange] = useState("168");
    const now = rows[0] ? rows[0].at + 0.4 * HOUR : 0;
    const needle = q.trim().toLowerCase();
    const list = rows.filter(r => (actor === "all" || r.actor === actor) && (target === "all" || r.target === target) && (kind === "all" || r.kind === kind)
        && now - r.at <= Number(range) * HOUR
        && (!needle || `${r.who} ${r.name} ${r.action} ${r.detail}`.toLowerCase().includes(needle)));

    const exportCsv = () => {
        const cell = (s: string) => `"${s.replace(/"/g, '""')}"`;
        const text = [["Thời gian", "Người", "Hành động", "Đối tượng", "Chi tiết"], ...list.map(r => [logTime(r.at), r.who, r.action, `${r.target}: ${r.name}`, r.detail])]
            .map(line => line.map(cell).join(",")).join("\n");
        const url = URL.createObjectURL(new Blob(["\ufeff" + text], { type: "text/csv;charset=utf-8" }));
        const a = document.createElement("a");
        a.href = url;
        a.download = "nhat-ky-he-thong.csv";
        a.click();
        URL.revokeObjectURL(url);
        toast(`Đã xuất ${list.length} dòng`);
    };

    const pick = (label: string, value: string, set: (v: string) => void, all: string, opts: string[]) => (
        <Select value={value} onValueChange={set}>
            <SelectTrigger aria-label={label} className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
                <SelectItem value="all">{all}</SelectItem>
                {opts.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}
            </SelectContent>
        </Select>
    );

    return (
        <div className="flex min-h-0 flex-1 flex-col gap-4">
            <div className="flex items-center gap-2">
                <div className="relative w-56">
                    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Tìm email, đối tượng" aria-label="Tìm email, đối tượng" className="pl-9" />
                </div>
                {pick("Người", actor, setActor, "Mọi người", ["Quản trị hệ thống", "Chủ địa điểm", "Hệ thống"])}
                {pick("Đối tượng", target, setTarget, "Mọi đối tượng", ["Địa điểm", "Tài khoản", "Danh mục", "Cấu hình"])}
                {pick("Hành động", kind, setKind, "Mọi hành động", ["Kiểm duyệt", "Bảo mật", "Dữ liệu"])}
                <Select value={range} onValueChange={setRange}>
                    <SelectTrigger aria-label="Thời gian" className="w-32"><SelectValue /></SelectTrigger>
                    <SelectContent>{RANGES.map(([t, h]) => <SelectItem key={h} value={String(h)}>{t}</SelectItem>)}</SelectContent>
                </Select>
                <span className="ml-auto flex items-center gap-3">
                                        <SampleBadge />
                    <Button variant="outline" size="sm" onClick={exportCsv} disabled={!list.length}><Download />Xuất CSV</Button>
                </span>
            </div>
            <div className="min-h-0 flex-1 overflow-auto rounded-xl border">
                <Table>
                    <TableHeader className="sticky top-0 bg-muted">
                        <TableRow>
                            <TableHead className="w-32 pl-4">Thời gian</TableHead>
                            <TableHead>Người</TableHead>
                            <TableHead>Hành động</TableHead>
                            <TableHead>Đối tượng</TableHead>
                            <TableHead className="pr-4">Chi tiết</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {list.length === 0 ? (
                            <TableRow><TableCell colSpan={5} className="h-24 text-center text-muted-foreground">Không có dòng nào khớp bộ lọc.</TableCell></TableRow>
                        ) : list.map(r => (
                            <TableRow key={r.id}>
                                <TableCell className="pl-4 text-muted-foreground tabular-nums">{logTime(r.at)}</TableCell>
                                <TableCell>{r.who}</TableCell>
                                <TableCell><span className="flex items-center gap-2"><Badge className={KIND_TONE[r.kind]}>{r.kind}</Badge>{r.action}</span></TableCell>
                                <TableCell>{r.name}</TableCell>
                                <TableCell className="pr-4 text-muted-foreground">{r.detail}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
}

// ---------------------------------------------------------------- cấu hình
type Config = {
    register: "review" | "auto" | "closed";
    lockTries: number; lockMinutes: number; sessionHours: number;
    fileMb: number; fileTypes: string;
    walkSpeed: number; floorPenalty: number; snapRadius: number; landmarkRadius: number;
    basemap: "carto" | "osm";
    camera: boolean; email: boolean; emailFrom: string;
};
const DEFAULTS: Config = {
    register: "review", lockTries: 5, lockMinutes: 15, sessionHours: 8,
    fileMb: 8, fileTypes: "SVG, PNG, JPG",
    walkSpeed: 1.2, floorPenalty: 30, snapRadius: 60, landmarkRadius: 14,
    basemap: "carto", camera: false, email: false, emailFrom: "thongbao@vidu.vn"
};

function Row({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="flex min-h-11 items-center justify-between gap-6 py-1.5">
            <span className="text-sm whitespace-nowrap">{label}</span>
            <span className="flex shrink-0 items-center gap-2 text-sm">{children}</span>
        </div>
    );
}

function Num({ value, onChange, unit, step = 1, min = 0, label }: { value: number; onChange: (v: number) => void; unit: string; step?: number; min?: number; label: string }) {
    return (
        <>
            <Input type="number" inputMode="decimal" aria-label={label} value={Number.isFinite(value) ? value : ""} min={min} step={step}
                onChange={e => onChange(e.target.valueAsNumber)} className="h-8 w-20 text-right tabular-nums" />
            <span className="w-14 text-xs text-muted-foreground">{unit}</span>
        </>
    );
}

const TABS = [["config", "Cấu hình"], ["logs", "Nhật ký"]] as const;
type TabKey = typeof TABS[number][0];

export function AdminSettings() {
    const { toast } = useFeedback();
    const [params, setParams] = useSearchParams();
    const tab: TabKey = TABS.some(([k]) => k === params.get("tab")) ? (params.get("tab") as TabKey) : "config";
    const [saved, setSaved] = useLocalDraft<Config>("indoor-map.systemConfig", DEFAULTS);
    const [draft, setDraft] = useState<Config>({ ...DEFAULTS, ...saved });
    const dirty = JSON.stringify(draft) !== JSON.stringify({ ...DEFAULTS, ...saved });
    const valid = [draft.lockTries, draft.lockMinutes, draft.sessionHours, draft.fileMb, draft.walkSpeed, draft.floorPenalty, draft.snapRadius, draft.landmarkRadius]
        .every(n => Number.isFinite(n) && n > 0);
    const set = <K extends keyof Config>(key: K, value: Config[K]) => setDraft(d => ({ ...d, [key]: value }));
    const host = window.location.host;

    const save = () => {
        setSaved(draft);
        toast("Đã lưu cấu hình");
    };

    return (
        <Page actions={tab === "logs" ? undefined : (
            <>
                {dirty && <Button variant="outline" onClick={() => setDraft({ ...DEFAULTS, ...saved })}>Bỏ thay đổi</Button>}
                <Button onClick={save} disabled={!dirty || !valid}>Lưu</Button>
            </>
        )}>
            <Tabs value={tab} onValueChange={v => setParams(v === "config" ? {} : { tab: v }, { replace: true })} className="h-[calc(100dvh-7.5rem)] min-h-96 gap-4">
                <TabsList>
                    {TABS.map(([k, label]) => <TabsTrigger key={k} value={k}>{label}</TabsTrigger>)}
                </TabsList>

                <TabsContent value="config" className="grid content-start gap-5 lg:grid-cols-2 xl:grid-cols-3 [&>section]:h-full">
                    <Section title="Đăng ký">
                        <Row label="Đăng ký chủ địa điểm">
                            <Select value={draft.register} onValueChange={v => set("register", v as Config["register"])}>
                                <SelectTrigger aria-label="Đăng ký chủ địa điểm" className="h-8 w-40"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="review">Mở, duyệt tay</SelectItem>
                                    <SelectItem value="auto">Mở, tự duyệt</SelectItem>
                                    <SelectItem value="closed">Đóng</SelectItem>
                                </SelectContent>
                            </Select>
                        </Row>
                        <Row label="Quản trị đầu tiên"><code className="rounded bg-muted px-2 py-1 text-xs">ADMIN_EMAIL</code></Row>
                    </Section>
                    <Section title="Đăng nhập">
                        <Row label="Số lần sai thì khoá"><Num label="Số lần sai" value={draft.lockTries} onChange={v => set("lockTries", v)} unit="lần" min={1} /></Row>
                        <Row label="Thời gian khoá tạm"><Num label="Thời gian khoá tạm" value={draft.lockMinutes} onChange={v => set("lockMinutes", v)} unit="phút" min={1} /></Row>
                        <Row label="Hạn phiên đăng nhập"><Num label="Hạn phiên đăng nhập" value={draft.sessionHours} onChange={v => set("sessionHours", v)} unit="giờ" min={1} /></Row>
                    </Section>
                    <Section title="Tệp mặt bằng">
                        <Row label="Dung lượng tối đa"><Num label="Dung lượng tối đa" value={draft.fileMb} onChange={v => set("fileMb", v)} unit="MB" min={1} /></Row>
                        <Row label="Định dạng nhận">
                            <Input aria-label="Định dạng nhận" value={draft.fileTypes} onChange={e => set("fileTypes", e.target.value)} className="h-8 w-44" />
                        </Row>
                        <Row label="Địa chỉ API"><code className="rounded bg-muted px-2 py-1 text-xs">{import.meta.env.VITE_API_BASE_URL || `${host}/api`}</code></Row>
                    </Section>
                    <Section title="Chỉ đường">
                        <Row label="Tốc độ đi bộ"><Num label="Tốc độ đi bộ" value={draft.walkSpeed} onChange={v => set("walkSpeed", v)} unit="m/s" step={0.1} min={0.1} /></Row>
                        <Row label="Phạt chuyển tầng"><Num label="Phạt chuyển tầng" value={draft.floorPenalty} onChange={v => set("floorPenalty", v)} unit="m" /></Row>
                        <Row label="Bán kính nhập lối đi"><Num label="Bán kính nhập lối đi" value={draft.snapRadius} onChange={v => set("snapRadius", v)} unit="m" /></Row>
                        <Row label="Bán kính nhắc mốc"><Num label="Bán kính nhắc mốc" value={draft.landmarkRadius} onChange={v => set("landmarkRadius", v)} unit="m" /></Row>
                    </Section>
                    <Section title="Bản đồ và đường dẫn">
                        <Row label="Bản đồ nền">
                            <Select value={draft.basemap} onValueChange={v => set("basemap", v as Config["basemap"])}>
                                <SelectTrigger aria-label="Bản đồ nền ngoài trời" className="h-8 w-52"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="carto">OpenStreetMap (CARTO)</SelectItem>
                                    <SelectItem value="osm">OpenStreetMap chuẩn</SelectItem>
                                </SelectContent>
                            </Select>
                        </Row>
                        <Row label="Đường dẫn bản đồ"><code className="rounded bg-muted px-2 py-1 text-xs">{host}/v/…</code></Row>
                        <Row label="Đường dẫn mã QR"><code className="rounded bg-muted px-2 py-1 text-xs">{host}/q/…</code></Row>
                    </Section>
                    <Section title="Tính năng và thông báo">
                        <Row label="Chỉ hướng bằng camera">
                            <Switch aria-label="Chỉ hướng bằng camera" checked={draft.camera} onCheckedChange={v => set("camera", v)} />
                        </Row>
                        <Row label="Gửi email thông báo">
                            <Switch aria-label="Gửi email cho người dùng" checked={draft.email} onCheckedChange={v => set("email", v)} />
                        </Row>
                        <Row label="Địa chỉ gửi">
                            <Input type="email" aria-label="Địa chỉ gửi" value={draft.emailFrom} disabled={!draft.email} onChange={e => set("emailFrom", e.target.value)} className="h-8 w-44" />
                        </Row>
                    </Section>
                </TabsContent>

                <TabsContent value="logs" className="flex min-h-0 flex-col"><Logs /></TabsContent>
            </Tabs>
        </Page>
    );
}
