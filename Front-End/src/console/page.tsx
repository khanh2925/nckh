import type { ReactNode } from "react";
import { AlertCircle, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HeaderActions } from "./Shell";

// Khung nội dung DUY NHẤT cho mọi màn máy tính dạng trang (không phải canvas bản đồ).
// Tên trang KHÔNG lặp lại trong trang, không có tiêu đề to + câu phụ: header (breadcrumb) đã nói trang nào,
// sidebar đánh dấu mục đang mở. Vào thẳng nội dung.
// Nút của trang nằm trên header (actions -> HeaderActions), bên phải, nút chính đứng cuối.
// Khoảng cách: lề 24 (px-6 py-6), giữa các khối 24 (gap-6), trong khối 16 (gap-4).
// Độ rộng: "wide" cho bảng/danh sách (1152), "narrow" cho form (768). Không khối nào tự kéo dãn quá độ rộng này.

export function Page({ actions, width = "wide", aside, children }: {
    actions?: ReactNode;
    width?: "wide" | "narrow" | "full";
    /** Hàng công cụ của trang (bộ lọc, ô tìm), đặt sát phải trên nội dung */
    aside?: ReactNode;
    children: ReactNode;
}) {
    return (
        // Trang bảng, danh sách trải hết bề ngang (thu thanh bên thì nội dung giãn theo); chỉ form ngắn ("narrow") giữ cột hẹp cho dễ đọc
        <div className={`mx-auto flex w-full flex-col gap-5 px-6 pt-5 pb-10 ${width === "narrow" ? "max-w-3xl" : ""}`}>
            {actions && <HeaderActions>{actions}</HeaderActions>}
            {aside && <div className="flex flex-wrap items-center justify-between gap-3">{aside}</div>}
            {children}
        </div>
    );
}

/** Một khối có tiêu đề: viền mảnh, bo 12, đệm 16/24 — dùng cho mọi nhóm nội dung */
export function Section({ title, description, actions, children, flush }: {
    title?: ReactNode;
    description?: ReactNode;
    actions?: ReactNode;
    children: ReactNode;
    /** true: nội dung sát viền (bảng) */
    flush?: boolean;
}) {
    return (
        <section className="rounded-xl border bg-card text-card-foreground">
            {(title || actions) && (
                <div className="flex items-center justify-between gap-4 border-b px-5 py-3">
                    <div className="min-w-0 space-y-0.5">
                        {title && <h2 className="text-sm font-semibold">{title}</h2>}
                        {description && <p className="text-sm text-muted-foreground">{description}</p>}
                    </div>
                    {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
                </div>
            )}
            <div className={flush ? "" : "p-5"}>{children}</div>
        </section>
    );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
    return (
        <div role="alert" className="flex items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm">
            <AlertCircle className="size-4 shrink-0 text-destructive" />
            <span className="flex-1">{(error as Error)?.message || "Có lỗi xảy ra"}</span>
            {onRetry && <Button size="sm" variant="outline" onClick={onRetry}><RotateCw />Thử lại</Button>}
        </div>
    );
}

export function EmptyState({ icon, title, description, action }: { icon: ReactNode; title: string; description?: string; action?: ReactNode }) {
    return (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-10 text-center">
            <span aria-hidden="true" className="text-muted-foreground [&_svg]:size-7 [&_svg]:stroke-[1.5]">{icon}</span>
            <div className="space-y-1">
                <p className="text-sm font-semibold">{title}</p>
                {description && <p className="text-sm text-muted-foreground">{description}</p>}
            </div>
            {action}
        </div>
    );
}

// Giữ khoá tone cho các chỗ gọi cũ; ô số liệu không còn tô màu icon (ô icon màu trông như mẫu AI)
const TONES = { blue: "", green: "", amber: "", violet: "", muted: "" };

export function Stat({ label, value, hint, icon, tone = "blue" }: { label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode; tone?: keyof typeof TONES }) {
    return (
        <div className="relative min-h-20 rounded-xl border bg-card px-4 py-3">
            <div className={`min-w-0 pr-9 ${TONES[tone]}`}>
                <p className="truncate text-xs text-muted-foreground">{label}</p>
                <p className="mt-0.5 text-lg leading-tight font-semibold whitespace-nowrap tabular-nums">{value}</p>
                {hint && <p className="mt-0.5 truncate text-xs text-muted-foreground">{hint}</p>}
            </div>
            {icon && <span aria-hidden="true" className="absolute top-3 right-3 flex size-7 items-center justify-center rounded-md bg-muted text-muted-foreground [&_svg]:size-3.5">{icon}</span>}
        </div>
    );
}
