import { useId, useRef, useState } from 'react';
import { Modal } from 'antd';
import { Clock3, LockKeyhole, UserPlus } from 'lucide-react';
import Attachment from './Attachment';
import { withAttachments } from './attachments';
import { byId } from './board';
import { hasPendingJoin } from './joinRequests';

function JoinForm({ title, target, run, onClose, onSent }) {
    const formId = useId();
    const [files, setFiles] = useState([]);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const sending = useRef(false);

    async function submit(event) {
        event.preventDefault();
        if (sending.current || !event.currentTarget.reportValidity()) return;
        const note = event.currentTarget.elements.namedItem('note').value.trim();
        const payload = withAttachments({
            ...target, kind: 'JOIN', message: note || 'Ekibe katılmak istiyorum.',
        }, files);
        sending.current = true;
        setBusy(true);
        setError('');
        try {
            const entry = await run('post', '/program-applications/', payload,
                'Başvurun Atölye yöneticilerine iletildi.');
            onSent(entry.id);
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
            sending.current = false;
        }
    }

    return <Modal open centered width={580} title={<div className="ppq-title">Ekibe başvur</div>}
        closable={!busy} keyboard={!busy} mask={{ closable: false }} onCancel={onClose}
        footer={<div className="ppq-footer ppq">
            {error && <p role="alert">{error}</p>}
            <div className="ppq-actions">
                <button type="button" className="ppq-btn" disabled={busy} onClick={onClose}>Vazgeç</button>
                <button type="submit" form={formId} className="ppq-btn ppq-primary" disabled={busy}>
                    {busy ? 'Gönderiliyor…' : 'Başvuruyu gönder'}
                </button>
            </div>
        </div>}>
        <form id={formId} className="ppq ppq-form pp-join-form" onSubmit={submit} noValidate>
            <fieldset disabled={busy}>
                <p className="ppq-subject">{title}</p>
                <label>
                    <span>Ne öneriyorsun, nasıl katkı sağlayabilirsin? <small>(İsteğe bağlı)</small></span>
                    <textarea name="note" rows={4} maxLength={3000}
                        placeholder="Örneğin, çizimlere otomatik ölçülendirme ekleyelim. Örnek çizimleri hazırlayıp sonuçları kontrol edebilirim."/>
                </label>
                <Attachment files={files} onChange={setFiles} disabled={busy}/>
                <p className="ppq-tip"><LockKeyhole size={15} aria-hidden="true"/>
                    Başvurunu ve eklerini yalnızca sen ve Atölye yöneticileri görebilir.
                </p>
            </fieldset>
        </form>
    </Modal>;
}

export default function JoinRequest({ data, project, proposal, run, select }) {
    const [open, setOpen] = useState(false);
    const [sent, setSent] = useState(null);
    const target = proposal ? { proposal } : { project };
    // Pano yenilemesi başarısız olsa da gönderilen talep tekrar gönderilmesin.
    const awaitingRefresh = sent && !data.applications.some(entry => entry.id === sent);
    if (awaitingRefresh || hasPendingJoin(data, target)) {
        return <button type="button" className="pp-alt pp-join-pending" onClick={() => select('applications')}
            title="Başvuruyu görüntüle">
            <Clock3 size={16} aria-hidden="true"/>Başvurun onay bekliyor
        </button>;
    }
    const source = proposal ? byId(data.proposals || [], proposal) : byId(data.projects || [], project);
    return <>
        <button className="pp-main pp-join" type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>
            <UserPlus size={16} aria-hidden="true"/>Ekibe başvur
        </button>
        {open && <JoinForm title={source?.title} target={target} run={run}
            onClose={() => setOpen(false)} onSent={id => { setSent(id); setOpen(false); }}/>}
    </>;
}
