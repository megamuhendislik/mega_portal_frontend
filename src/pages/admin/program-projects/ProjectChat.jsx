import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, LockKeyhole, MessagesSquare, Pin, PinOff } from 'lucide-react';
import useSmartPolling from '../../../hooks/useSmartPolling';
import api from '../../../services/api';
import { formatIstanbulDate, formatIstanbulTime } from '../../../utils/dateUtils';
import { initials, isCardImage, isThreadMessage } from './board';
import { Composer, DownloadFile } from './Proposal';
import './ProjectChat.css';

const kinds = { THANKS:'Teşekkür', FEEDBACK:'Geri bildirim', UPDATE:'Ekip güncellemesi' };

function useChatFeed(project, data, box, reload) {
    const [visible, setVisible] = useState(false);
    const [result, setResult] = useState(null);
    const request = useRef(null);
    const source = data.messages;
    const refresh = useCallback(async () => {
        if (document.hidden || request.current) return;
        const controller = new AbortController();
        request.current = controller;
        try {
            const {data: chat} = await api.get('/program-messages/chat/', {
                params:{project}, signal:controller.signal,
            });
            if (controller.signal.aborted) return;
            if (!Array.isArray(chat.messages)) throw new Error();
            setResult({source, ...chat});
            if (chat.can_pin !== data.admin) reload?.();
        } catch (err) {
            if (controller.signal.aborted) return;
            if ([401,403,404].includes(err.response?.status)) {
                setResult({source, denied:true});
                reload?.();
            } else {
                setResult(previous => ({...(previous?.source === source ? previous : {source}), offline:true}));
            }
        } finally {
            if (request.current === controller) request.current = null;
        }
    }, [project, source, data.admin, reload]);

    // Bir pano yenilemesinden veya proje değişikliğinden önce başlayan yanıtı kullanma.
    useEffect(() => {
        const observer = new IntersectionObserver(([entry]) => {
            setVisible(entry.isIntersecting);
            if (entry.isIntersecting) refresh();
        });
        observer.observe(box.current);
        return () => {
            observer.disconnect();
            request.current?.abort();
            request.current = null;
        };
    }, [box, refresh]);
    useSmartPolling(refresh, 5000, visible);

    const current = result?.source === source ? result : null;
    const rows = current?.messages ?? source;
    const messages = useMemo(() => rows.filter(m => m.project === project && !m.proposal
        && (m.category === 'REMARK' || isThreadMessage(m))
        && !isCardImage(m.filename))
        .sort((a,b) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.id - b.id), [rows, project]);
    return {messages, canPin:data.admin && current?.can_pin !== false, denied:current?.denied, offline:current?.offline, refresh};
}

export default function ProjectChat({ item, data, run, comment, reload }) {
    const box = useRef(null);
    const feed = useRef(null);
    const atEnd = useRef(true);
    const size = useRef(null);
    const [scrolledUp, setScrolledUp] = useState(false);
    const [pinning, setPinning] = useState(false);
    const [error, setError] = useState('');
    const {messages, canPin, denied, offline, refresh} = useChatFeed(item.id, data, box, reload);
    const pinned = messages.find(m => m.is_pinned);
    const last = messages.at(-1);

    function scrollToEnd() {
        const list = feed.current;
        if (list) {
            atEnd.current = true;
            list.scrollTop = list.scrollHeight;
        }
    }
    useLayoutEffect(() => {
        if (atEnd.current) scrollToEnd();
    }, [last?.id, pinned?.id, denied]);
    useLayoutEffect(() => {
        if (!feed.current) return;
        const resize = new ResizeObserver(([entry]) => {
            const list = entry.target;
            size.current = [list.clientWidth, list.clientHeight];
            if (atEnd.current) scrollToEnd();
            else onScroll({currentTarget:list});
        });
        resize.observe(feed.current);
        return () => resize.disconnect();
    }, [denied]);

    function onScroll({currentTarget: list}) {
        // Ekran değişirken tarayıcı, boyut bildirimi gelmeden bir kaydırma olayı gönderebilir.
        if (size.current && (size.current[0] !== list.clientWidth || size.current[1] !== list.clientHeight)) return;
        atEnd.current = list.scrollHeight - list.clientHeight - list.scrollTop < 32;
        setScrolledUp(!atEnd.current);
    }
    function showPinned() {
        const row = feed.current.querySelector('[data-pinned="true"]');
        if (!row) return;
        const list = feed.current;
        list.scrollTop = row.offsetTop - Math.max(8, (list.clientHeight - row.offsetHeight) / 2);
        row.focus({preventScroll:true});
    }
    async function pin(message, pinnedState) {
        if (pinning) return;
        setPinning(true);
        setError('');
        try {
            await run('post', '/program-messages/' + message.id + '/pin/', {
                project:item.id, pinned:pinnedState, expected_pin:pinned?.id ?? null,
            }, null);
        } catch (err) {
            setError(err.message);
        } finally {
            setPinning(false);
        }
    }

    return <section className="pp-chat" ref={box} aria-label="Ekip sohbeti">
        <header>
            <h3><MessagesSquare size={18} aria-hidden="true"/>Ekip sohbeti</h3>
            <span title="Proje ekibi ve Atölye yöneticileri görebilir"><LockKeyhole size={13} aria-hidden="true"/>Ekibe özel</span>
        </header>
        {denied ? <p role="alert">Bu sohbet için erişimin yok.</p> : <>
            {pinned && <div className="pp-chat-pin">
                <button type="button" onClick={showPinned} title="Mesaja git">
                    <Pin size={16} aria-hidden="true"/>
                    <span><strong>Sabitlenen mesaj</strong><span>{pinned.body}</span></span>
                </button>
                {canPin && <button type="button" disabled={pinning} onClick={() => pin(pinned, false)}
                    aria-label="Sabitlemeyi kaldır" title="Sabitlemeyi kaldır"><PinOff size={16}/></button>}
            </div>}
            {error && <p role="alert">{error}</p>}
            {offline && <p role="status">Mesajlar yenilenemedi. <button type="button" onClick={refresh}>Tekrar dene</button></p>}
            <div className="pp-chat-stream">
                <div ref={feed} className="pp-chat-log" role="log" tabIndex={0} aria-label="Proje mesajları"
                    aria-live="polite" aria-relevant="additions" onScroll={onScroll}>
                    {!messages.length && <div className="pp-chat-empty">
                        <strong>Henüz mesaj yok</strong>
                        <span>Proje ekibine ilk mesajı sen yaz.</span>
                    </div>}
                    {messages.map((m, index) => {
                        const date = formatIstanbulDate(m.created_at);
                        const author = m.author || 'Yönetici';
                        return <Fragment key={m.id}>
                            {(!index || date !== formatIstanbulDate(messages[index - 1].created_at)) &&
                                <div className="pp-chat-day">{date}</div>}
                            <article tabIndex={-1} data-mine={!!m.mine} data-pinned={!!m.is_pinned}>
                                {!m.mine && <span aria-hidden="true" className="pp-chat-avatar">{initials(author)}</span>}
                                <div className="pp-chat-bubble">
                                    <div className="pp-chat-info">
                                        <strong>{m.mine ? 'Sen' : author}</strong>
                                        {kinds[m.category] && <span>{kinds[m.category]}</span>}
                                        {m.is_pinned && <Pin size={12} aria-label="Sabit"/>}
                                        <time dateTime={m.created_at}>{formatIstanbulTime(m.created_at)}</time>
                                    </div>
                                    {m.body && <p>{m.body}</p>}
                                    {m.filename && <div className="ppq"><DownloadFile message={m}/></div>}
                                </div>
                                {canPin && !m.is_pinned && !!m.body?.trim() &&
                                    <button type="button" disabled={pinning} aria-label="Mesajı sabitle" title="Mesajı sabitle"
                                        onClick={() => pin(m,true)}><Pin size={14}/></button>}
                            </article>
                        </Fragment>;
                    })}
                </div>
                {scrolledUp && <button className="pp-chat-latest" type="button" onClick={scrollToEnd}>
                    <ArrowDown size={15}/>Son mesaja git</button>}
            </div>
            <Composer project={item.id} {...{data, run, comment}} onSent={() => {
                scrollToEnd();
                comment.current?.focus({preventScroll:true});
            }}/>
        </>}
    </section>;
}
