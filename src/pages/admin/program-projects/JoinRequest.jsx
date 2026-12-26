import { useRef, useState } from 'react';
import { Clock3, UserPlus } from 'lucide-react';
import { hasPendingJoin } from './joinRequests';

export default function JoinRequest({ data, project, proposal, run, select }) {
    const [expanded, setExpanded] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [sent, setSent] = useState(null);
    const sending = useRef(false);
    const target = proposal ? { proposal } : { project };
    // Pano yenilemesi başarısız olsa da gönderilen talep tekrar gönderilmesin.
    const awaitingRefresh = sent && !data.applications.some(entry => entry.id === sent);
    if (awaitingRefresh || hasPendingJoin(data, target)) {
        return <button type="button" className="pp-alt pp-join-pending" onClick={() => select('applications')}
            title="Başvuruyu görüntüle">
            <Clock3 size={16} aria-hidden="true"/>Başvurun onay bekliyor
        </button>;
    }

    async function submit(event) {
        event.preventDefault();
        if (sending.current) return;
        sending.current = true;
        setBusy(true);
        setError('');
        const note = new FormData(event.currentTarget).get('note')?.trim();
        try {
            const entry = await run('post', '/program-applications/', {
                ...target, kind: 'JOIN', message: note || 'Ekibe katılmak istiyorum.',
            }, 'Başvurun Atölye yöneticilerine iletildi.');
            setSent(entry.id);
            setExpanded(false);
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
            sending.current = false;
        }
    }

    return <form className="pp-join" onSubmit={submit}>
        <button className="pp-main" type="submit" disabled={busy} title="Başvurunu Atölye yöneticilerinin onayına gönder">
            <UserPlus size={16} aria-hidden="true"/>{busy ? 'Gönderiliyor…' : 'Ekibe başvur'}
        </button>
        <button className="pp-clear" type="button" disabled={busy} aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}>{expanded ? 'Notu kaldır' : 'Not ekle'}</button>
        {expanded && <textarea name="note" aria-label="Başvuru notu" autoFocus rows={3} maxLength={3000}
            disabled={busy} placeholder="Nasıl katkı sağlamak istersin? (İsteğe bağlı)"/>}
        {error && <span role="alert">{error}</span>}
    </form>;
}
