import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, CircleCheck, EyeOff, QrCode, Rocket, UserPlus, type LucideIcon } from "lucide-react";
import type { VenueDto } from "@indoor-map/core";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { venueApi } from "../../console/api";
import { useAuth } from "../../console/auth";
import { EmptyState, Page, Section } from "../../console/page";
import { useLocalDraft } from "../localDraft";
import { AccountTabs } from "./SimplePages";

// Thông báo cấp tài khoản. Giao diện đã chốt; backend chưa có API thông báo và chưa gửi email, nên danh sách là
// DỮ LIỆU MẪU dựng từ các địa điểm của tài khoản, còn trạng thái đã đọc và lựa chọn nhận email lưu tạm trên trình duyệt.

interface Note { id: string; icon: LucideIcon; text: string; hoursAgo: number; to: string }
function sampleNotes(venues: VenueDto[]): Note[] {
    const [a, b] = venues;
    if (!a) return [];
    const v = (venue: VenueDto) => `/builder/v/${venue.id}`;
    const other = b ?? a;
    return [
        { id: "published", icon: Rocket, text: `${a.name} đã xuất bản xong, khách mở được bản đồ`, hoursAgo: 2, to: `${v(a)}/publish` },
        { id: "tag", icon: QrCode, text: `Một tem QR ở ${other.name} bị báo mờ, cần in lại`, hoursAgo: 9, to: `${v(other)}/qr` },
        { id: "member", icon: UserPlus, text: `Trần Thị Bình đã nhận lời mời biên tập ${a.name}`, hoursAgo: 27, to: `${v(a)}/settings` },
        { id: "hidden", icon: EyeOff, text: `${other.name} được quản trị hệ thống hiện lại`, hoursAgo: 74, to: `${v(other)}/publish` },
        { id: "approved", icon: CircleCheck, text: "Tài khoản của bạn đã được duyệt", hoursAgo: 190, to: "/builder/account" }
    ];
}
const ago = (hours: number) => (hours < 24 ? `${hours} giờ trước` : `${Math.round(hours / 24)} ngày trước`);

const MAIL: [key: string, label: string, locked?: boolean][] = [
    ["hidden", "Địa điểm bị ẩn hoặc hiện lại", true],
    ["account", "Tài khoản được duyệt hoặc bị khoá", true],
    ["tag", "Tem cần thay"],
    ["published", "Xuất bản xong"],
    ["member", "Thành viên nhận hoặc từ chối lời mời"]
];

export default function NotificationsPage() {
    const { user } = useAuth();
    const [venues, setVenues] = useState<VenueDto[] | null>(null);
    useEffect(() => {
        let alive = true;
        venueApi.mine().then(list => alive && setVenues(list)).catch(() => alive && setVenues([]));
        return () => {
            alive = false;
        };
    }, []);
    const notes = useMemo(() => (venues ? sampleNotes(venues) : null), [venues]);
    const [read, setRead] = useLocalDraft<string[]>("indoor-map.notes.read", ["hidden", "approved"]);
    const [mail, setMail] = useLocalDraft<Record<string, boolean>>("indoor-map.notes.mail", { tag: true, published: false, member: true });
    const [tab, setTab] = useState<"all" | "unread">("all");
    const unread = (notes ?? []).filter(n => !read.includes(n.id));
    const shown = tab === "unread" ? unread : notes ?? [];
    return (
        <Page>
            <AccountTabs current="notifications" />
            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
            <Section title="Thông báo" flush
                actions={(
                    <>
                        <Badge variant="secondary">Dữ liệu mẫu</Badge>
                        <Tabs value={tab} onValueChange={v => setTab(v as "all" | "unread")}>
                            <TabsList aria-label="Lọc thông báo">
                                <TabsTrigger value="all">Tất cả</TabsTrigger>
                                <TabsTrigger value="unread">Chưa đọc <span className="ml-1 tabular-nums text-muted-foreground">{unread.length}</span></TabsTrigger>
                            </TabsList>
                        </Tabs>
                        <Button variant="outline" size="sm" disabled={!unread.length} onClick={() => setRead((notes ?? []).map(n => n.id))}>Đánh dấu đã đọc</Button>
                    </>
                )}>
                {!notes ? <div className="space-y-2 p-5">{[0, 1, 2].map(i => <Skeleton key={i} className="h-9 rounded-md" />)}</div>
                    : shown.length === 0 ? (
                        <div className="p-5">
                            <EmptyState icon={<Bell />} title={tab === "unread" ? "Đã đọc hết" : "Chưa có thông báo"}
                                description={tab === "unread" ? undefined : "Xuất bản xong, tem cần thay hay địa điểm bị ẩn sẽ hiện ở đây."} />
                        </div>
                    ) : (
                        <ul className="divide-y">
                            {shown.map(n => {
                                const fresh = !read.includes(n.id);
                                return (
                                    <li key={n.id}>
                                        <Link to={n.to} onClick={() => fresh && setRead(list => [...list, n.id])} className="flex items-center gap-3 px-5 py-3 text-sm hover:bg-muted/50">
                                            <span aria-label={fresh ? "Chưa đọc" : undefined} className={`size-2 shrink-0 rounded-full ${fresh ? "bg-primary" : "bg-transparent"}`} />
                                            <n.icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                                            <span className={`min-w-0 flex-1 truncate ${fresh ? "font-medium" : ""}`}>{n.text}</span>
                                            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{ago(n.hoursAgo)}</span>
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
            </Section>

            <Section title="Nhận email" description={user?.email ? `Gửi tới ${user.email}` : undefined}>
                <ul className="grid gap-3">
                    {MAIL.map(([key, label, locked]) => (
                        <li key={key} className="flex items-center gap-3">
                            <Checkbox id={`mail-${key}`} checked={locked || Boolean(mail[key])} disabled={locked} onCheckedChange={v => setMail(m => ({ ...m, [key]: v === true }))} />
                            <Label htmlFor={`mail-${key}`} className="flex-1 font-normal">{label}</Label>
                            {locked && <span className="text-xs text-muted-foreground">Luôn gửi</span>}
                        </li>
                    ))}
                </ul>
            </Section>
            </div>
        </Page>
    );
}
