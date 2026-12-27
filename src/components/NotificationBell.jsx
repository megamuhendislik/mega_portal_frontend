import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
    Bell, BellOff, Check, CheckCheck, ChevronRight, CircleAlert, CircleCheck, CircleX,
    Inbox, Layers3, Loader2, RefreshCw, Send, Settings, X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import TelegramConnectModal from './telegram/TelegramConnectModal';
import useSmartPolling from '../hooks/useSmartPolling';
import { formatIstanbulDate, formatIstanbulTime } from '../utils/dateUtils';
import { appendNotifications, notificationAge } from '../utils/notificationInbox';
import './NotificationBell.css';

const tones = { SUCCESS: CircleCheck, WARNING: CircleAlert, ERROR: CircleX };

function NotificationItem({ item, busy, mark, openLink }) {
    const workshop = item.link?.startsWith('/admin/program-projects');
    const Icon = workshop ? Layers3 : tones[item.type] || Bell;
    const unread = !item.is_read;
    const details = <>
        <span className="nb-icon" data-tone={workshop ? 'WORKSHOP' : item.type}><Icon size={18} aria-hidden="true"/></span>
        <span className="nb-copy">
            <strong>{item.title}</strong>
            {item.message && <span>{item.message}</span>}
            <time dateTime={item.created_at} title={formatIstanbulDate(item.created_at) + ' · ' + formatIstanbulTime(item.created_at)}>
                {notificationAge(item.created_at)}
                {item.link && <ChevronRight size={13} aria-hidden="true"/>}
            </time>
        </span>
    </>;
    return <li className="nb-entry" data-unread={unread}>
        {item.link || unread
            ? <button className="nb-content" type="button" onClick={() => {
                if (unread) mark(item.id);
                if (item.link) openLink(item.link);
            }}>{details}</button>
            : <div className="nb-content">{details}</div>}
        {unread && <button type="button" className="nb-read" disabled={busy} onClick={() => mark(item.id)}
            aria-label={item.title + ' bildirimini okundu olarak işaretle'} title="Okundu olarak işaretle">
            <Check size={15} aria-hidden="true"/>
        </button>}
    </li>;
}

function NotificationPanel({ id, trigger, unreadCount, refreshCount, close, openLink, telegram }) {
    const panel = useRef(null);
    const list = useRef(null);
    const [unreadOnly, setUnreadOnly] = useState(false);
    const [rows, setRows] = useState([]);
    const [hasMore, setHasMore] = useState(false);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);
    const [markError, setMarkError] = useState(false);
    const [saving, setSaving] = useState(false);
    const request = useRef(null);
    const nextPage = useRef(1);

    useLayoutEffect(() => {
        const box = panel.current;
        function align() {
            const rect = trigger.current.getBoundingClientRect();
            box.style.top = rect.bottom + 10 + 'px';
            box.style.right = Math.max(12, Math.min(window.innerWidth - rect.right, window.innerWidth - box.offsetWidth - 12)) + 'px';
        }
        function outside(event) {
            if (!box.contains(event.target) && !trigger.current.contains(event.target)) close();
        }
        function escape(event) {
            if (event.key === 'Escape') {
                close();
                trigger.current.focus();
            }
        }
        align();
        box.focus({ preventScroll: true });
        window.addEventListener('resize', align);
        document.addEventListener('pointerdown', outside);
        document.addEventListener('focusin', outside);
        document.addEventListener('keydown', escape);
        return () => {
            window.removeEventListener('resize', align);
            document.removeEventListener('pointerdown', outside);
            document.removeEventListener('focusin', outside);
            document.removeEventListener('keydown', escape);
        };
    }, [trigger, close]);

    const load = useCallback(async (page = 1) => {
        request.current?.abort();
        const controller = new AbortController();
        request.current = controller;
        setLoading(true);
        setLoadError(false);
        try {
            const { data } = await api.get('/notifications/', {
                signal: controller.signal, params: { page, unread: unreadOnly ? 1 : undefined },
            });
            if (controller.signal.aborted) return;
            const items = data.results ?? data;
            if (!Array.isArray(items)) throw new Error();
            if (page === 1) list.current?.scrollTo(0, 0);
            setRows(previous => page === 1 ? items : appendNotifications(previous, items));
            setHasMore(!!data.next);
            nextPage.current = page + 1;
        } catch {
            if (!controller.signal.aborted) setLoadError(true);
        } finally {
            if (!controller.signal.aborted) setLoading(false);
        }
    }, [unreadOnly]);

    useEffect(() => {
        load();
        return () => request.current?.abort();
    }, [load]);

    function filter(value) {
        if (value === unreadOnly) return;
        setRows([]);
        setHasMore(false);
        setUnreadOnly(value);
        nextPage.current = 1;
    }

    async function mark(itemId) {
        if (saving || loading) return;
        setSaving(true);
        setMarkError(false);
        try {
            await api.post(itemId ? '/notifications/' + itemId + '/mark_read/' : '/notifications/mark_all_read/');
            refreshCount();
            if (!panel.current) return;
            if (unreadOnly) {
                // Bir öğe çıkınca sayfa sınırları kayar. Arkadaki bildirimleri atlama.
                if (itemId && hasMore) await load();
                else setRows(previous => previous.filter(item => itemId && item.id !== itemId));
            } else {
                setRows(previous => previous.map(item =>
                    !itemId || item.id === itemId ? { ...item, is_read: true } : item));
            }
        } catch {
            setMarkError(true);
        } finally {
            setSaving(false);
        }
    }

    return createPortal(<section id={id} className="nb-panel" ref={panel} role="dialog" aria-label="Bildirimler" tabIndex={-1}>
        <div className="nb-heading">
            <h2>Bildirimler</h2>
            <button type="button" onClick={() => openLink('/profile?tab=notifications')} aria-label="Bildirim ayarları" title="Bildirim ayarları"><Settings size={18}/></button>
            <button type="button" onClick={() => { close(); trigger.current.focus(); }} aria-label="Bildirimleri kapat"><X size={19}/></button>
        </div>
        <div className="nb-filters">
            <button type="button" aria-pressed={!unreadOnly} onClick={() => filter(false)} disabled={saving}>Tümü</button>
            <button type="button" aria-pressed={unreadOnly} onClick={() => filter(true)} disabled={saving}>
                Okunmamış {unreadCount > 0 && <span>{unreadCount}</span>}
            </button>
            {unreadCount > 0 && <button type="button" className="nb-all" onClick={() => mark()} disabled={saving || loading}
                title="Tümünü okundu olarak işaretle" aria-label="Tümünü okundu olarak işaretle">
                <CheckCheck size={16}/><span>Tümünü okundu say</span>
            </button>}
        </div>
        {markError && <p role="alert" className="nb-warning">Okundu bilgisi kaydedilemedi. Tekrar dene.</p>}
        <div className="nb-scroll" ref={list} aria-busy={loading}>
            {!!rows.length && <ul>{rows.map(item =>
                <NotificationItem key={item.id} item={item} busy={saving || loading} mark={mark} openLink={openLink}/>
            )}</ul>}
            {loading ? <div className="nb-status" role="status"><Loader2 className="animate-spin" size={19}/>Yükleniyor…</div>
                : loadError ? <div className="nb-status" role="alert">Bildirimler yüklenemedi.
                    <button type="button" onClick={() => load(nextPage.current)}><RefreshCw size={15}/>Tekrar dene</button>
                </div>
                    : !rows.length ? <div className="nb-status nb-empty" role="status">
                        {unreadOnly ? <Inbox size={26}/> : <BellOff size={26}/>}
                        <strong>{unreadOnly ? 'Okunmamış bildirimin yok' : 'Henüz bildirimin yok'}</strong>
                    </div>
                        : hasMore && <button className="nb-more" type="button" disabled={saving} onClick={() => load(nextPage.current)}>Daha fazla göster</button>}
        </div>
        {telegram && <div className="nb-telegram">
            <Send size={15}/>Bildirimleri Telegram’dan da al
            <button type="button" onClick={telegram}>Bağla</button>
        </div>}
    </section>, document.body);
}

export default function NotificationBell({ telegramStatus }) {
    const [unreadCount, setUnreadCount] = useState(0);
    const [open, setOpen] = useState(false);
    const [tgOpen, setTgOpen] = useState(false);
    const trigger = useRef(null);
    const request = useRef(null);
    const id = useId();
    const navigate = useNavigate();
    const close = useCallback(() => setOpen(false), []);

    // Liste sayfalıdır. Rozet her zaman hesaba ait toplamı gösterir.
    const refreshCount = useCallback(() => {
        request.current?.abort();
        const controller = new AbortController();
        request.current = controller;
        api.get('/notifications/unread-count/', { signal: controller.signal })
            .then(({ data }) => {
                if (!controller.signal.aborted) setUnreadCount(data.count);
            })
            .catch(() => { /* Bağlantı kesildiğinde son bilinen sayıyı koru. */ });
    }, []);
    useSmartPolling(refreshCount, 30000);
    useEffect(() => {
        refreshCount();
        window.addEventListener('notification-acknowledged', refreshCount);
        return () => {
            request.current?.abort();
            window.removeEventListener('notification-acknowledged', refreshCount);
        };
    }, [refreshCount]);

    return <>
        <button ref={trigger} type="button" onClick={() => { if (!open) refreshCount(); setOpen(!open); }}
            className="nb-trigger" aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? id : undefined}
            aria-label={unreadCount > 0 ? 'Bildirimler, ' + unreadCount + ' okunmamış' : 'Bildirimler'}>
            <Bell size={20}/>
            {unreadCount > 0 && <span>{unreadCount > 99 ? '99+' : unreadCount}</span>}
        </button>
        {open && <NotificationPanel {...{id, trigger, unreadCount, refreshCount, close}}
            openLink={link => { close(); navigate(link); }}
            telegram={telegramStatus?.enabled && !telegramStatus.connected && (() => { close(); setTgOpen(true); })}/>}
        <TelegramConnectModal open={tgOpen} onClose={() => setTgOpen(false)}/>
    </>;
}
