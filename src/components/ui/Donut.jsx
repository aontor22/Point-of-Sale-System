const DEFAULT_SEGMENTS = [
    { label: "No Data", sales: 1, color: "#E5E7EB" },
];

export default function Donut({ size = 210, thickness = 14, segments = [] }) {
    const safeSegments = Array.isArray(segments)
        ? segments.filter((item) => Number(item?.sales || item?.value || 0) > 0)
        : [];

    const chartSegments = safeSegments.length ? safeSegments : DEFAULT_SEGMENTS;
    const total = chartSegments.reduce(
        (sum, item) => sum + Number(item.sales || item.value || 0),
        0
    );

    const r = (size - thickness) / 2;
    const cx = size / 2;
    const cy = size / 2;
    const gap = chartSegments.length > 1 ? 1.5 : 0;

    let cursor = 0;

    const midAngleDeg = (start, value) => ((start + value / 2) / 100) * 360 - 90;

    const bubbleStyle = (start, value, offsetPx = 8, sizePx = 42) => {
        const ang = (midAngleDeg(start, value) * Math.PI) / 180;
        const radius = r + thickness / 2 + offsetPx;
        const x = cx + radius * Math.cos(ang);
        const y = cy + radius * Math.sin(ang);

        return {
            left: `${x - sizePx / 2}px`,
            top: `${y - sizePx / 2}px`,
            width: `${sizePx}px`,
            height: `${sizePx}px`,
        };
    };

    const bubbleClass =
        "absolute rounded-full bg-white shadow-md text-slate-700 text-xs font-semibold flex items-center justify-center dark:bg-slate-800 dark:text-slate-100 dark:shadow-black/40";

    const arcs = chartSegments.map((item, index) => {
        const rawValue = Number(item.sales || item.value || 0);
        const percentage = total > 0 ? (rawValue / total) * 100 : 0;
        const visibleValue = Math.max(0, percentage - gap);
        const start = cursor;
        cursor += percentage;

        return {
            key: `${item.label || "segment"}-${index}`,
            color: item.color || "#CBD5E1",
            value: visibleValue,
            percentage,
            start,
        };
    });

    return (
        <div className="relative aspect-square gap-5" style={{ width: size }}>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
                <circle cx={cx} cy={cy} r={r} fill="none" stroke="currentColor" className="text-slate-100 dark:text-slate-800" strokeWidth={thickness} />

                {arcs.map((arc) => (
                    <circle
                        key={arc.key}
                        cx={cx}
                        cy={cy}
                        r={r}
                        fill="none"
                        stroke={arc.color}
                        strokeWidth={thickness}
                        strokeLinecap="round"
                        pathLength="100"
                        strokeDasharray={`${arc.value} ${100 - arc.value}`}
                        strokeDashoffset={100 - arc.start}
                        transform={`rotate(-90 ${cx} ${cy})`}
                    />
                ))}

                <circle cx={cx} cy={cy} r={r - thickness / 2} fill="currentColor" className="text-white dark:text-slate-900" />
            </svg>

            {safeSegments.length > 0 &&
                arcs
                    .filter((arc) => arc.percentage >= 5)
                    .map((arc) => (
                        <div key={`${arc.key}-bubble`} className={bubbleClass} style={bubbleStyle(arc.start, arc.percentage)}>
                            {Math.round(arc.percentage)}%
                        </div>
                    ))}
        </div>
    );
}
