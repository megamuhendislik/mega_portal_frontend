import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle, X } from 'lucide-react';

/**
 * A `?` icon that shows a floating tooltip with metric explanation on click.
 * Tooltip is rendered via portal to document.body so it escapes parent
 * overflow/transform/stacking contexts and appears above everything.
 */
export default function InfoTooltip({ title, children, className = '' }) {
    const [open, setOpen] = useState(false);
    const [pos, setPos] = useState({ top: 0, left: 0, placement: 'top' });
    const btnRef = useRef(null);
    const popRef = useRef(null);

    const updatePosition = () => {
        if (!btnRef.current) return;
        const rect = btnRef.current.getBoundingClientRect();
        const TOOLTIP_W = 288; // w-72
        const TOOLTIP_H = 160; // approx; we measure if popRef exists
        const popH = popRef.current?.offsetHeight || TOOLTIP_H;
        const popW = popRef.current?.offsetWidth || TOOLTIP_W;
        const margin = 8;
        const vw = window.innerWidth;
        const vh = window.innerHeight;

        // Prefer top placement; fall back to bottom if not enough room above
        let placement = 'top';
        let top = rect.top - popH - margin;
        if (top < margin) {
            placement = 'bottom';
            top = rect.bottom + margin;
        }
        // Center horizontally on the icon, clamp to viewport
        let left = rect.left + rect.width / 2 - popW / 2;
        left = Math.max(margin, Math.min(vw - popW - margin, left));

        // Final clamp vertical
        top = Math.max(margin, Math.min(vh - popH - margin, top));

        setPos({ top, left, placement, anchorX: rect.left + rect.width / 2 });
    };

    useLayoutEffect(() => {
        if (!open) return;
        updatePosition();
        // Re-measure after popup rendered (height becomes accurate)
        const id = requestAnimationFrame(updatePosition);
        return () => cancelAnimationFrame(id);
    }, [open]);

    useEffect(() => {
        if (!open) return;
        const onClick = (e) => {
            if (btnRef.current?.contains(e.target)) return;
            if (popRef.current?.contains(e.target)) return;
            setOpen(false);
        };
        const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
        const onScroll = () => setOpen(false);
        document.addEventListener('mousedown', onClick);
        document.addEventListener('keydown', onKey);
        window.addEventListener('scroll', onScroll, true);
        window.addEventListener('resize', updatePosition);
        return () => {
            document.removeEventListener('mousedown', onClick);
            document.removeEventListener('keydown', onKey);
            window.removeEventListener('scroll', onScroll, true);
            window.removeEventListener('resize', updatePosition);
        };
    }, [open]);

    return (
        <span className={`inline-flex ${className}`}>
            <button
                ref={btnRef}
                type="button"
                onClick={(e) => { e.stopPropagation(); setOpen(!open); }}
                className="p-0.5 rounded-full text-slate-300 hover:text-slate-500 hover:bg-slate-100 transition-all"
                title="Nasıl hesaplanır?"
            >
                <HelpCircle size={12} />
            </button>
            {open && createPortal(
                <div
                    ref={popRef}
                    style={{ position: 'fixed', top: pos.top, left: pos.left, zIndex: 99999, width: 288 }}
                    className="animate-in fade-in zoom-in-95 duration-150"
                >
                    <div className="bg-slate-900 text-white rounded-xl shadow-2xl p-4 text-[11px] leading-relaxed relative">
                        <div className="flex items-center justify-between mb-2">
                            <h4 className="font-bold text-[10px] uppercase tracking-wider text-slate-300">{title || 'Hesaplama'}</h4>
                            <button onClick={() => setOpen(false)} className="text-slate-500 hover:text-slate-300 transition-colors">
                                <X size={12} />
                            </button>
                        </div>
                        <div className="space-y-1.5 text-slate-300">{children}</div>
                    </div>
                </div>,
                document.body,
            )}
        </span>
    );
}
