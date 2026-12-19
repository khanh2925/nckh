import { useId, useRef, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "cn";

// Ô tải ảnh dùng chung của Builder: bấm hoặc kéo thả, xem trước đúng tỉ lệ khung mà app khách sẽ hiện.
// Ảnh được thu nhỏ trên trình duyệt (cạnh dài tối đa 1200 px, JPEG) rồi trả ra dạng data URL.
// Backend chưa có chỗ nhận tệp ảnh nên nơi gọi đang lưu tạm bằng useLocalDraft; khi có API tải ảnh thì
// chỉ cần đổi shrink() thành lời gọi tải lên và trả về đường dẫn.

const MAX_SIDE = 1200;
const MAX_BYTES = 15 * 1024 * 1024;

async function shrink(file: File): Promise<string> {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return canvas.toDataURL("image/jpeg", 0.78);
}

export function ImageField({ value, onChange, label, ratio = "16/9", className, disabled, hint }: {
    value?: string | null; onChange(next: string | null): void; label: string; ratio?: "16/9" | "4/3" | "1/1" | "3/1";
    className?: string; disabled?: boolean; hint?: string;
}) {
    const id = useId();
    const input = useRef<HTMLInputElement>(null);
    const [over, setOver] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const take = async (file: File | undefined) => {
        if (!file) return;
        if (!file.type.startsWith("image/")) return setError("Tệp này không phải ảnh.");
        if (file.size > MAX_BYTES) return setError("Ảnh lớn hơn 15 MB.");
        try {
            onChange(await shrink(file));
            setError(null);
        } catch {
            setError("Không đọc được ảnh này.");
        }
    };
    return (
        <div className={cn("grid gap-1.5", className)}>
            <div
                role="group" aria-label={label}
                onDragOver={e => { if (!disabled) { e.preventDefault(); setOver(true); } }}
                onDragLeave={() => setOver(false)}
                onDrop={e => { e.preventDefault(); setOver(false); if (!disabled) void take(e.dataTransfer.files[0]); }}
                className={cn("group relative overflow-hidden rounded-lg border bg-muted/40", over && "border-primary ring-2 ring-primary/20", !value && "border-dashed")}
                style={{ aspectRatio: ratio }}>
                {value ? (
                    <>
                        <img src={value} alt={label} className="absolute inset-0 size-full object-cover" />
                        <div className="absolute right-2 bottom-2 flex gap-1.5">
                            <Button type="button" variant="secondary" size="sm" className="shadow-sm" disabled={disabled} onClick={() => input.current?.click()}>Đổi ảnh</Button>
                            <Button type="button" variant="secondary" size="icon" className="size-8 shadow-sm" aria-label={`Xoá ${label.toLowerCase()}`} title="Xoá ảnh" disabled={disabled} onClick={() => onChange(null)}><Trash2 /></Button>
                        </div>
                    </>
                ) : (
                    <button type="button" disabled={disabled} onClick={() => input.current?.click()}
                        className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-sm text-muted-foreground hover:text-foreground disabled:pointer-events-none disabled:opacity-60">
                        <ImagePlus className="size-5" aria-hidden="true" />
                        <span className="font-medium">{hint ?? "Tải ảnh lên"}</span>
                    </button>
                )}
                <input ref={input} id={id} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-label={label}
                    onChange={e => { void take(e.target.files?.[0]); e.target.value = ""; }} />
            </div>
            {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
        </div>
    );
}
