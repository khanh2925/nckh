import { BookOpen, Coffee, Info, MoveVertical, Utensils, type LucideIcon } from "lucide-react";

// Mặt bằng dọc theo các hành lang. Xoay ngược phần chữ để luôn đọc được theo chiều ngang.
const angle = -16;
const route = "M222 564V397Q222 373 246 373H491Q515 373 515 349V279Q515 255 539 255H616";
const rooms = [
    [-98, 145, 112, 189], [14, 145, 158, 98], [14, 243, 158, 91],
    [222, 145, 144, 68], [366, 145, 107, 68],
    [222, 213, 88, 121], [310, 213, 61, 121], [371, 213, 102, 121],
    [746, 145, 175, 106], [746, 251, 175, 83],
    [-98, 412, 123, 138], [-98, 550, 123, 88], [25, 550, 143, 88],
    [276, 412, 100, 76], [376, 412, 72, 76],
    [276, 488, 100, 66], [376, 488, 72, 66],
    [724, 412, 197, 156], [724, 568, 84, 113], [808, 568, 113, 113],
    [276, 611, 86, 70], [362, 611, 86, 70],
] as const;

function Stairs({ x, y }: { x: number; y: number }) {
    return (
        <g transform={`translate(${x} ${y})`} stroke="#b6c6d3" strokeWidth="1.6">
            <rect width="44" height="64" rx="2" fill="#f8fafc" />
            {Array.from({ length: 8 }, (_, i) => <path key={i} d={`M0 ${(i+1)*7}h44`} />)}
            <path d="M22 0v64" strokeWidth="3" />
        </g>
    );
}

function Landmark({ x, y, icon: Icon, label, color = "#758ca0" }: {
    x: number; y: number; icon: LucideIcon; label?: string; color?: string;
}) {
    return (
        <g transform={`translate(${x} ${y}) rotate(${-angle})`} fill={color}>
            <Icon x="-13" y={label ? -24 : -13} size={26} color={color} strokeWidth={1.9} />
            {label && <text y="23" fontSize="17" fontWeight="500">{label}</text>}
        </g>
    );
}

function Grounds() {
    return (
        <>
            <path fill="#e9eee9" d="M-900-900H1700V1700H-900z" />
            <g fill="none" stroke="#fcfdfc">
                <path d="M-900 72H1700M-900 788H1700M-335 -900V1700M1115-900V1700" strokeWidth="54" />
                <path d="M-900 22H1700M-900 838H1700M197 68V-800M222 760V1700M617 68V-800M609 680V1700" strokeWidth="19" />
            </g>
            <path d="M222 638V767" stroke="#fff" strokeWidth="48" />
            <path fill="#d4e7da" d="M-350 112H137V128H-350zM-220 711H144a16 16 0 0 1 16 16v15H-220zM288 712H519a15 15 0 0 1 15 15v13H288zM612 715H1020V742H612z" />
            <g fill="#dde5e8" stroke="#d0dadf" strokeWidth="2">
                <path d="M-254 -280H126V-24H-254zM256 -327H550V-18H256zM682 -200H1100V-52H682z" />
                <path d="M-156 883H117V1183H-156zM299 886H470V957H671V1240H299zM747 868H990V1206H747z" />
            </g>
            {[-65, -14, 37, 88, 280, 337, 394, 451, 508, 565, 726, 783, 840].map((x,i) =>
                <circle key={x} cx={x} cy={i % 2 ? 115 : 110} r={i % 3 ? 13 : 17} fill="#bfdacb" />)}
            {[20, 75, 119, 331, 384, 495, 648, 691, 763, 840].map((x,i) =>
                <circle key={x} cx={x} cy={i % 2 ? 720 : 733} r={i % 3 ? 16 : 12} fill="#bfdacb" />)}
        </>
    );
}

function FloorPlan({ compact }: { compact: boolean }) {
    return (
        <>
            <path d="M-98 145H921V681H276V638H-98Z" fill="#fff" stroke="#c6d2db" strokeWidth="5" />
            <g stroke="#bbcbd7" strokeWidth="2.2" fill="#e1e9f0" strokeLinejoin="round">
                {rooms.map(([x,y,w,h]) => <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} />)}
                <path d="M25 412H168V523Q168 550 141 550H25Z" fill="#f6ead6" stroke="#e0cfb4" />
                <path d="M558 145H746V334H558V276H578V234H558Z" fill="#d1e5ff" stroke="#a5c7ee" />
                <path d="M529 412H667V681H529V546A67 67 0 0 1 529 412Z" fill="#dcecdf" stroke="#bcd7c8" />
            </g>
            <path d="M463 479H548Q609 479 609 540V681M529 608H667" stroke="#f6faf5" strokeWidth="19" fill="none" />
            <g fill="#b6d6c0">
                <circle cx="506" cy="444" r="16" /><circle cx="535" cy="438" r="10" />
                <circle cx="633" cy="454" r="20" /><circle cx="600" cy="442" r="12" />
                <circle cx="556" cy="548" r="23" /><circle cx="544" cy="576" r="10" />
                <circle cx="645" cy="567" r="12" /><circle cx="552" cy="648" r="18" />
            </g>
            <path stroke="#fff" strokeWidth="6" d="M94 334h25M172 172v25M222 166v25M259 334h21M406 334h25M515 145h20M791 334h23M151 412h-25M168 575v24M307 412h24M396 412h24M311 554h22M276 632v24M724 484v40M724 603v19M803 412h25M578 235v40M198 638h48" />
            <Stairs x={319} y={241} />
            <Stairs x={382} y={614} />
            {!compact && <>
                <Landmark x={95} y={482} icon={Coffee} color="#947243" label="Cà phê" />
                <Landmark x={422} y={274} icon={MoveVertical} />
                <Landmark x={326} y={453} icon={Info} />
                <Landmark x={807} y={493} icon={Utensils} />
            </>}
        </>
    );
}

export default function FloorIllustration({ compact = false }: { compact?: boolean }) {
    return (
        <svg viewBox={compact ? "0 102 800 596" : "0 0 800 800"} className="floor-illustration" fill="none"
            textAnchor="middle" aria-hidden="true" focusable="false">
            <g transform={`rotate(${angle} 400 400)`}>
                <Grounds />
                <FloorPlan compact={compact} />
                <path d={route} stroke="white" strokeWidth="18" strokeLinecap="round" />
                <path d={route} stroke="var(--primary)" strokeWidth="10" strokeLinecap="round" />
                <path d="M219 474l3-4 3 4M357 370l4 3-4 3M512 314l3-4 3 4" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                <g transform={`translate(222 564) rotate(${-angle})`}>
                    <circle r="31" fill="var(--primary)" opacity=".14" />
                    <circle r="14" fill="var(--primary)" stroke="white" strokeWidth="5" />
                    {!compact && <text y="51" fontSize="19" fill="#354e66" fontWeight="600" stroke="#fff" strokeWidth="5" paintOrder="stroke">Sảnh chính</text>}
                </g>
                <g transform={`translate(616 255) rotate(${-angle})`}>
                    <circle r="10" fill="white" stroke="var(--primary)" strokeWidth="6" />
                    {!compact && <g fill="#193b60">
                        <rect x="-80" y="-76" width="160" height="52" rx="14" />
                        <path d="M-10-25 0-14 10-25" />
                        <BookOpen x="-60" y="-62" size={24} color="white" fill="none" />
                        <text x="17" y="-43" fontWeight="600" fontSize="19" fill="white">Thư viện</text>
                    </g>}
                </g>
            </g>
        </svg>
    );
}
