import { useState, type FormEvent } from "react";
import { Trash2, UserPlus } from "lucide-react";
import type { VenueModel } from "@indoor-map/core";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "../../console/auth";
import { Section } from "../../console/page";
import { useFeedback } from "../../console/ui";
import { floorLabel } from "../FloorList";
import { ImageField } from "../ImageField";
import { useLocalDraft } from "../localDraft";

// Ba phần của Thông tin địa điểm mà backend chưa có API: thành viên, lối vào chính, liên hệ cho khách.
// Giao diện đã chốt và dùng được; dữ liệu lưu tạm trên trình duyệt (useLocalDraft), thành viên khởi đầu là dữ liệu mẫu.

const ROLES = { editor: "Biên tập bản đồ", sticker: "Dán tem QR", viewer: "Chỉ xem" } as const;
type Role = keyof typeof ROLES;
interface Member { email: string; name: string; role: Role; pending: boolean }
const SAMPLE: Member[] = [
    { email: "binh.tran@vidu.vn", name: "Trần Thị Bình", role: "editor", pending: false },
    { email: "cuong.le@vidu.vn", name: "Lê Văn Cường", role: "sticker", pending: true }
];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function MembersSection({ venueId }: { venueId: number }) {
    const { user } = useAuth();
    const { confirm } = useFeedback();
    const [members, setMembers] = useLocalDraft<Member[]>(`indoor-map.members.${venueId}`, SAMPLE);
    const [inviting, setInviting] = useState(false);
    const [email, setEmail] = useState("");
    const [role, setRole] = useState<Role>("editor");
    const taken = members.some(m => m.email === email.trim().toLowerCase()) || user?.email === email.trim().toLowerCase();
    const invite = (e: FormEvent) => {
        e.preventDefault();
        const address = email.trim().toLowerCase();
        if (!EMAIL.test(address) || taken) return;
        setMembers(list => [...list, { email: address, name: address.split("@")[0]!, role, pending: true }]);
        setEmail("");
        setInviting(false);
    };
    return (
        <>
            <Section title="Thành viên" flush
                actions={<><Badge variant="secondary">Dữ liệu mẫu</Badge><Button variant="outline" size="sm" onClick={() => setInviting(true)}><UserPlus />Mời thành viên</Button></>}>
                <Table>
                    <TableHeader className="bg-muted/50">
                        <TableRow>
                            <TableHead className="pl-6">Người dùng</TableHead>
                            <TableHead>Email</TableHead>
                            <TableHead className="w-52">Vai trò</TableHead>
                            <TableHead className="w-12 pr-6"><span className="sr-only">Thao tác</span></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {user && (
                            <TableRow>
                                <TableCell className="pl-6 font-medium">{user.fullName}</TableCell>
                                <TableCell className="text-muted-foreground">{user.email}</TableCell>
                                <TableCell>Chủ sở hữu</TableCell>
                                <TableCell className="pr-6" />
                            </TableRow>
                        )}
                        {members.map(m => (
                            <TableRow key={m.email}>
                                <TableCell className="pl-6 font-medium">
                                    {m.name}{m.pending && <Badge className="ml-2 bg-warning/10 text-warning">Chờ nhận lời</Badge>}
                                </TableCell>
                                <TableCell className="text-muted-foreground">{m.email}</TableCell>
                                <TableCell>
                                    <Select value={m.role} onValueChange={v => setMembers(list => list.map(x => (x.email === m.email ? { ...x, role: v as Role } : x)))}>
                                        <SelectTrigger size="sm" className="w-44" aria-label={`Vai trò của ${m.name}`}><SelectValue /></SelectTrigger>
                                        <SelectContent>{Object.entries(ROLES).map(([k, label]) => <SelectItem key={k} value={k}>{label}</SelectItem>)}</SelectContent>
                                    </Select>
                                </TableCell>
                                <TableCell className="pr-6">
                                    <Button variant="ghost" size="icon" aria-label={`Gỡ ${m.name}`} title="Gỡ khỏi địa điểm" onClick={async () => {
                                        if (await confirm(`Gỡ ${m.name} khỏi địa điểm?`, { okLabel: "Gỡ", danger: true })) setMembers(list => list.filter(x => x.email !== m.email));
                                    }}><Trash2 /></Button>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </Section>

            <Dialog open={inviting} onOpenChange={setInviting}>
                <DialogContent className="sm:max-w-md">
                    <form onSubmit={invite} className="grid gap-4">
                        <DialogHeader>
                            <DialogTitle>Mời thành viên</DialogTitle>
                            <DialogDescription>Người được mời nhận email và phải có tài khoản để vào địa điểm.</DialogDescription>
                        </DialogHeader>
                        <div className="grid gap-2">
                            <Label htmlFor="mb-email">Email</Label>
                            <Input id="mb-email" type="email" autoFocus required value={email} placeholder="ten@donvi.vn" aria-invalid={taken || undefined} onChange={e => setEmail(e.target.value)} />
                            {taken && <p className="text-xs text-destructive">Người này đã ở trong địa điểm.</p>}
                        </div>
                        <div className="grid gap-2">
                            <Label>Vai trò</Label>
                            <Select value={role} onValueChange={v => setRole(v as Role)}>
                                <SelectTrigger className="w-full" aria-label="Vai trò"><SelectValue /></SelectTrigger>
                                <SelectContent>{Object.entries(ROLES).map(([k, label]) => <SelectItem key={k} value={k}>{label}</SelectItem>)}</SelectContent>
                            </Select>
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setInviting(false)}>Huỷ</Button>
                            <Button type="submit" disabled={!EMAIL.test(email.trim()) || taken}>Gửi lời mời</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}

/** Điểm xuất phát mặc định cho khách chưa định vị */
export function EntranceSection({ venueId, model }: { venueId: number; model: VenueModel }) {
    const [entrance, setEntrance] = useLocalDraft<number | null>(`indoor-map.entrance.${venueId}`, null);
    const doors = model.locations.filter(l => l.type === "entrance");
    const options = doors.length ? doors : model.locations.slice(0, 30);
    const current = entrance != null && model.locationsById.get(entrance) ? String(entrance) : undefined;
    return (
        <Section title="Lối vào chính" description="Khách chưa định vị sẽ được chỉ đường từ đây.">
            {options.length === 0 ? <p className="text-sm text-muted-foreground">Địa điểm chưa có điểm nào để chọn.</p> : (
                <Select value={current} onValueChange={v => setEntrance(Number(v))}>
                    <SelectTrigger className="w-full" aria-label="Lối vào chính"><SelectValue placeholder="Chọn một lối vào" /></SelectTrigger>
                    <SelectContent>
                        {options.map(l => <SelectItem key={l.id} value={String(l.id)}>{l.name}, {floorLabel(model, model.floorsById.get(l.floorId))}</SelectItem>)}
                    </SelectContent>
                </Select>
            )}
        </Section>
    );
}

export function ContactSection({ venueId }: { venueId: number }) {
    const [contact, setContact] = useLocalDraft(`indoor-map.contact.${venueId}`, { phone: "", website: "" });
    return (
        <Section title="Liên hệ cho khách" description="Hiện ở trang thông tin địa điểm của khách.">
            <div className="grid gap-4">
                <div className="grid content-start gap-2">
                    <Label htmlFor="ct-phone">Điện thoại</Label>
                    <Input id="ct-phone" type="tel" inputMode="tel" value={contact.phone} placeholder="028 3894 0390" onChange={e => setContact(c => ({ ...c, phone: e.target.value }))} />
                </div>
                <div className="grid content-start gap-2">
                    <Label htmlFor="ct-web">Trang web</Label>
                    <Input id="ct-web" type="url" inputMode="url" value={contact.website} placeholder="https://tendonvi.vn" onChange={e => setContact(c => ({ ...c, website: e.target.value }))} />
                </div>
            </div>
        </Section>
    );
}

/** Ảnh của địa điểm mà app khách dùng: ảnh bìa và ảnh từng toà nhà */
export interface VenueImages { cover: string | null; buildings: Record<string, string> }
export const useVenueImages = (venueId: number) => useLocalDraft<VenueImages>(`indoor-map.images.${venueId}`, { cover: null, buildings: {} });

export function ImagesSection({ venueId, model }: { venueId: number; model: VenueModel }) {
    const [images, setImages] = useVenueImages(venueId);
    return (
        <Section title="Hình ảnh" description="App khách hiện ảnh bìa ở đầu trang địa điểm và ảnh toà nhà trong danh sách chọn toà.">
            <div className="grid items-start gap-6 xl:grid-cols-2">
                <div className="grid gap-2">
                    <Label>Ảnh bìa</Label>
                    <ImageField label="Ảnh bìa" ratio="16/9" value={images.cover} hint="Tải ảnh bìa, nên là ảnh ngang chụp toàn cảnh" onChange={v => setImages(i => ({ ...i, cover: v }))} />
                </div>
                {model.buildings.length > 0 && (
                    <div className="grid gap-2">
                        <Label>Ảnh toà nhà</Label>
                        <div className="grid max-h-[calc(100dvh-19rem)] grid-cols-2 gap-4 overflow-y-auto pr-1 md:grid-cols-3">
                            {model.buildings.map(b => (
                                <div key={b.id} className="grid gap-1.5">
                                    <ImageField label={`Ảnh ${b.name}`} ratio="4/3" value={images.buildings[b.id]} onChange={v => setImages(i => {
                                        const buildings = { ...i.buildings };
                                        if (v) buildings[b.id] = v; else delete buildings[b.id];
                                        return { ...i, buildings };
                                    })} />
                                    <p className="truncate text-sm"><span className="mr-1.5 font-medium">{b.code}</span><span className="text-muted-foreground">{b.name}</span></p>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </Section>
    );
}
