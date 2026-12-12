import { Link, useLocation } from "react-router-dom";
import { motion } from "motion/react";
import { Check } from "lucide-react";
import { useWorkspace } from "./Workspace";

/**
 * Bảng kiểm làm quen cho địa điểm chưa xuất bản: 5 bước theo đúng thứ tự dựng bản đồ,
 * bước tiếp theo nổi lên thành nút chính, bước đã xong có dấu tick. Tự ẩn khi đã xuất bản.
 */
export default function GettingStarted() {
    const { venueId, data } = useWorkspace();
    const { pathname } = useLocation();
    if (data.venue.status === "PUBLISHED") return null;
    const base = `/builder/v/${venueId}`;
    const firstFloor = data.floors[0]?.id;
    const steps: { title: string; done: boolean; to: string }[] = [
        { title: "Toà nhà và tầng", done: data.floors.length > 0, to: `${base}/buildings` },
        { title: "Căn bản vẽ", done: data.floors.length > 0 && data.floors.every(f => f.plan?.anchor), to: `${base}/plan${firstFloor ? `?floor=${firstFloor}` : ""}` },
        { title: "Điểm quan tâm", done: data.locations.length > 0, to: `${base}/editor` },
        { title: "Lối đi", done: data.walkways.nodes.length > 1, to: `${base}/walkways` },
        { title: "Xuất bản", done: false, to: `${base}/publish` }
    ];
    const doneCount = steps.filter(s => s.done).length;
    const next = steps.findIndex(s => !s.done);

    return (
        <nav aria-label="Các bước dựng bản đồ" className="flex items-stretch overflow-hidden rounded-xl border bg-card">
            <div className="flex shrink-0 flex-col justify-center gap-1.5 border-r px-4">
                <span className="text-xs text-muted-foreground">Dựng bản đồ</span>
                <span className="flex items-center gap-2 text-sm font-semibold tabular-nums">
                    <span className="h-1.5 w-16 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={doneCount} aria-label="Tiến độ">
                        <motion.span className="block h-full rounded-full bg-primary" initial={{ width: 0 }} animate={{ width: `${(doneCount / steps.length) * 100}%` }} transition={{ duration: .5, ease: [.2, 0, 0, 1] }} />
                    </span>
                    {doneCount}/{steps.length}
                </span>
            </div>
            <ol className="grid min-w-0 flex-1 grid-cols-5">
                {steps.map((s, i) => {
                    const isNext = i === next;
                    // Bước của chính trang đang mở: trang đã có nút làm việc đó, không lặp thành link
                    const here = pathname === s.to.split("?")[0];
                    const body = (
                        <>
                            <span aria-hidden="true" className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${s.done ? "bg-foreground text-background" : isNext ? "bg-primary text-white" : "bg-muted text-muted-foreground"}`}>
                                {s.done ? <Check className="size-3" strokeWidth={3} /> : i + 1}
                            </span>
                            <span className={`min-w-0 truncate text-[13px] ${s.done ? "text-muted-foreground" : isNext ? "font-semibold text-primary" : ""}`}>{s.title}</span>
                        </>
                    );
                    const cls = `flex h-12 items-center gap-2 border-l px-3 first:border-l-0 ${isNext ? "bg-blue-50/60" : ""}`;
                    return (
                        <li key={s.title} className="min-w-0">
                            {here || s.done
                                ? <div className={cls} aria-current={here ? "step" : undefined}>{body}</div>
                                : <Link to={s.to} className={`${cls} transition-colors hover:bg-muted/60`}>{body}</Link>}
                        </li>
                    );
                })}
            </ol>
        </nav>
    );
}
