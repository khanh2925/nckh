import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "../../console/auth";
import { Page, Section, Stat } from "../../console/page";
import { floorLabel } from "../FloorList";
import { useWorkspace, type WorkspaceData } from "../Workspace";

// Khác biệt bản nháp với bản công khai, và lịch sử các lần phát hành.
// Giao diện đã chốt; backend chưa tách bản nháp với bản công khai và chưa lưu phiên bản, nên các dòng thay đổi
// và các lần phát hành ở đây là DỮ LIỆU MẪU dựng từ chính điểm, lối đi, tầng của địa điểm. Khi có API phiên bản,
// thay sampleChanges() và sampleReleases() bằng lời gọi API, phần hiển thị giữ nguyên.

type Kind = "add" | "edit" | "remove";
type Group = "place" | "walkway" | "floor";
interface Change { kind: Kind; group: Group; name: string; where: string; detail: string; to: string }

const KIND: Record<Kind, [label: string, tone: string]> = {
    add: ["Thêm", "bg-success/10 text-success"], edit: ["Sửa", "bg-warning/10 text-warning"], remove: ["Xoá", "bg-destructive/10 text-destructive"]
};
const GROUP: Record<Group, string> = { place: "Điểm", walkway: "Lối đi", floor: "Tầng" };

function useSampleChanges(): Change[] {
    const { model, venueId } = useWorkspace();
    return useMemo(() => {
        const base = `/builder/v/${venueId}`;
        const where = (floorId: number) => floorLabel(model, model.floorsById.get(floorId));
        const places = model.locations;
        const rows: Change[] = [];
        places.slice(-2).forEach(p => rows.push({ kind: "add", group: "place", name: p.name, where: where(p.floorId), detail: model.typeOf(p.type).name, to: `${base}/editor` }));
        if (places[0]) rows.push({ kind: "edit", group: "place", name: places[0].name, where: where(places[0].floorId), detail: "Đổi vị trí trên mặt bằng", to: `${base}/editor` });
        if (places[1]) rows.push({ kind: "edit", group: "place", name: places[1].name, where: where(places[1].floorId), detail: "Đổi tên, thêm giờ mở cửa", to: `${base}/editor` });
        if (places.length > 4) rows.push({ kind: "remove", group: "place", name: "Quầy tạm ở sảnh", where: where(places[0]!.floorId), detail: "Không còn dùng", to: `${base}/editor` });
        const floor = model.buildings.flatMap(b => model.floorsOf(b.id))[0];
        if (floor) {
            rows.push({ kind: "add", group: "walkway", name: "2 nút, 2 cạnh", where: floorLabel(model, floor), detail: "Nối hành lang tới cầu thang", to: `${base}/walkways` });
            rows.push({ kind: "edit", group: "floor", name: floor.name, where: floor.buildingCode ?? "", detail: "Căn lại bản vẽ, lệch 0,4 m", to: `${base}/plan` });
        }
        return rows;
    }, [model, venueId]);
}

interface Release { version: number; at: Date; by: string; note: string; current: boolean }
function sampleReleases(venue: WorkspaceData["venue"], by: string): Release[] {
    const last = venue.updatedAt ? new Date(venue.updatedAt) : new Date();
    const ago = (days: number, hour: number) => {
        const d = new Date(last);
        d.setDate(d.getDate() - days);
        d.setHours(hour, 15, 0, 0);
        return d;
    };
    return [
        { version: 3, at: ago(6, 9), by, note: "Thêm quy trình, sửa lối đi tầng 1", current: venue.status === "PUBLISHED" },
        { version: 2, at: ago(19, 16), by, note: "Thêm 6 điểm, dán tem QR", current: false },
        { version: 1, at: ago(34, 10), by, note: "Bản đầu tiên", current: false }
    ];
}

/** Danh sách các lần phát hành, dùng ở cột phải màn Xuất bản */
export function ReleaseHistory() {
    const { data, venueId } = useWorkspace();
    const { user } = useAuth();
    const changes = useSampleChanges();
    const releases = sampleReleases(data.venue, user?.fullName ?? "Chủ địa điểm");
    const time = (d: Date) => `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
    return (
        <Section title="Lịch sử phát hành" flush actions={<Badge variant="secondary">Dữ liệu mẫu</Badge>}>
            <ol className="divide-y text-sm">
                <li className="flex items-center gap-3 px-5 py-3">
                    <span className="flex h-6 shrink-0 items-center rounded-md bg-warning/10 px-2 text-xs font-medium text-warning">Nháp</span>
                    <span className="min-w-0 flex-1 truncate">{changes.length} thay đổi chưa xuất bản</span>
                    <Link to={`/builder/v/${venueId}/diff`} className="shrink-0 font-medium text-primary underline-offset-4 hover:underline">Xem</Link>
                </li>
                {releases.map(r => (
                    <li key={r.version} className="flex items-center gap-3 px-5 py-3">
                        <span className={`flex h-6 w-9 shrink-0 items-center justify-center rounded-md text-xs font-medium tabular-nums ${r.current ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}>v{r.version}</span>
                        <span className="min-w-0 flex-1 truncate" title={r.note}>{r.note}</span>
                        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{time(r.at)}</span>
                    </li>
                ))}
            </ol>
        </Section>
    );
}

export default function DiffPage() {
    const { venueId } = useWorkspace();
    const changes = useSampleChanges();
    const [group, setGroup] = useState<Group | "all">("all");
    const shown = changes.filter(c => group === "all" || c.group === group);
    const count = (kind: Kind) => changes.filter(c => c.kind === kind).length;
    const base = `/builder/v/${venueId}`;
    return (
        <Page actions={<><Button asChild variant="outline"><Link to={`${base}/publish`}>Về Xuất bản</Link></Button><Button asChild><Link to={`${base}/publish`}>Xuất bản {changes.length} thay đổi</Link></Button></>}>
            <div className="grid grid-cols-3 gap-4">
                <Stat label="Thêm" value={count("add")} />
                <Stat label="Sửa" value={count("edit")} />
                <Stat label="Xoá" value={count("remove")} />
            </div>
            <Section title="Thay đổi so với bản công khai" flush
                actions={(
                    <>
                        <Badge variant="secondary">Dữ liệu mẫu</Badge>
                        <Tabs value={group} onValueChange={v => setGroup(v as Group | "all")}>
                            <TabsList aria-label="Lọc theo loại">
                                <TabsTrigger value="all">Tất cả <span className="ml-1 tabular-nums text-muted-foreground">{changes.length}</span></TabsTrigger>
                                {(Object.keys(GROUP) as Group[]).map(g => (
                                    <TabsTrigger key={g} value={g}>{GROUP[g]} <span className="ml-1 tabular-nums text-muted-foreground">{changes.filter(c => c.group === g).length}</span></TabsTrigger>
                                ))}
                            </TabsList>
                        </Tabs>
                    </>
                )}>
                <Table>
                    <TableHeader className="bg-muted/50">
                        <TableRow>
                            <TableHead className="w-24 pl-6">Thay đổi</TableHead>
                            <TableHead className="w-24">Loại</TableHead>
                            <TableHead>Tên</TableHead>
                            <TableHead>Nơi</TableHead>
                            <TableHead>Chi tiết</TableHead>
                            <TableHead className="w-20 pr-6"><span className="sr-only">Mở</span></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {shown.length === 0 ? (
                            <TableRow><TableCell colSpan={6} className="h-24 text-center text-muted-foreground">Không có thay đổi nào thuộc loại này.</TableCell></TableRow>
                        ) : shown.map((c, i) => (
                            <TableRow key={i}>
                                <TableCell className="pl-6"><Badge className={KIND[c.kind][1]}>{KIND[c.kind][0]}</Badge></TableCell>
                                <TableCell className="text-muted-foreground">{GROUP[c.group]}</TableCell>
                                <TableCell className={`font-medium ${c.kind === "remove" ? "text-muted-foreground line-through" : ""}`}>{c.name}</TableCell>
                                <TableCell className="text-muted-foreground">{c.where}</TableCell>
                                <TableCell className="text-muted-foreground">{c.detail}</TableCell>
                                <TableCell className="pr-6 text-right"><Button asChild variant="outline" size="sm"><Link to={c.to}>Mở</Link></Button></TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </Section>
        </Page>
    );
}
