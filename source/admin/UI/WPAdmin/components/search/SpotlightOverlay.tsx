import React, { useEffect, useMemo, useState } from "react";
import { Box } from "@mui/material";

type SpotlightOverlayProps = {
    rect: DOMRect;
    padding?: number; // px padding around the hole
    radius?: number; // border-radius for the hole
    blur?: number; // px for backdrop blur
    onRequestClose?: () => void; // optional
};

export const SpotlightOverlay: React.FC<SpotlightOverlayProps> = ({
    rect,
    padding = 8,
    radius = 8,
    blur = 6,
}) => {
    // normalize rect + padding + clamp to viewport
    const [viewportRect, setViewportRect] = useState(() =>
        clampRect(rect, padding)
    );

    useEffect(() => {
        setViewportRect(clampRect(rect, padding));
    }, [rect, padding]);

    useEffect(() => {
        function onUpdate() {
            // recompute using the latest bounding rect of the element
            // caller should update `rect` when it scrolls; but this adds resilience.
            setViewportRect((r) => clampRect(r, 0)); // trigger re-render
        }
        window.addEventListener("resize", onUpdate);
        window.addEventListener("scroll", onUpdate, { passive: true });
        return () => {
            window.removeEventListener("resize", onUpdate);
            window.removeEventListener("scroll", onUpdate);
        };
    }, []);

    // generate an SVG mask data-url that has a transparent rounded rect hole
    const svgMask = useMemo(() => {
        const { left, top, width, height } = viewportRect;
        // SVG width/height must be viewport size; coordinates in px
        const vw = window.innerWidth;
        const vh = window.innerHeight;

        // rectangle coordinates with radius for rounded hole
        const rx = radius;
        const ry = radius;

        // Build SVG: rect (fill=white) over whole area, then rounded rect fill=black where we want the hole
        // We'll use mask where white=visible (keep), black=transparent (hole). We'll invert in CSS using mask.
        const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${vw}' height='${vh}'>
      <defs>
        <mask id='m'>
          <rect x='0' y='0' width='100%' height='100%' fill='white'/>
          <rect x='${left}' y='${top}' width='${width}' height='${height}' rx='${rx}' ry='${ry}' fill='black'/>
        </mask>
      </defs>
      <rect x='0' y='0' width='100%' height='100%' fill='black' mask='url(#m)'/>
    </svg>`;
        const encoded = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
            svg
        )}`;
        return encoded;
    }, [viewportRect, radius]);

    return (
        <>
            <Box
                // overlay that darkens + blur the background
                sx={{
                    position: "fixed",
                    inset: 0,
                    zIndex: 9998,
                    pointerEvents: "auto", // blocks interactions to background; highlighted element should be z-indexed above it
                    // Use mask to cut the hole; include -webkit-mask for Safari
                    maskImage: `url("${svgMask}")`,
                    WebkitMaskImage: `url("${svgMask}")`,
                    backgroundColor: "rgba(0,0,0,0.5)",
                    backdropFilter: `blur(${blur}px)`,
                }}
            />
            {/* small invisible helper to improve click-through behavior if needed */}
            <Box
                sx={{
                    position: "fixed",
                    top: viewportRect.top,
                    left: viewportRect.left,
                    width: viewportRect.width,
                    height: viewportRect.height,
                    zIndex: 9999, // ensure highlighted element (your Box) sits above overlay; if your Box has auto z-index, set it to >=9999
                    pointerEvents: "none",
                    borderRadius: `${radius}px`,
                    boxShadow: "0 0 0 2px rgba(255,255,255,0.08) inset",
                }}
            />
        </>
    );
};

/** clampRect: ensure rect values are within viewport and include padding */
function clampRect(
    rectLike:
        | DOMRect
        | { left: number; top: number; width: number; height: number },
    padding = 8
) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const left = Math.max(0, Math.round(rectLike.left - padding));
    const top = Math.max(0, Math.round(rectLike.top - padding));
    const right = Math.min(
        vw,
        Math.round(rectLike.left + rectLike.width + padding)
    );
    const bottom = Math.min(
        vh,
        Math.round(rectLike.top + rectLike.height + padding)
    );

    return {
        left,
        top,
        width: Math.max(0, right - left),
        height: Math.max(0, bottom - top),
    };
}
