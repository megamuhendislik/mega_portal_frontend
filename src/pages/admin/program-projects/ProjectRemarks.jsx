import { useId, useState } from 'react';
import { Button } from 'antd';
import { LockKeyhole, MessageSquareText, Send } from 'lucide-react';
import { formatIstanbulDate, formatIstanbulTime } from '../../../utils/dateUtils';
import { initials } from './board';

export default function ProjectRemarks({ item, data, run, canRead, comment }) {
    const hint = useId();
    const [text, setText] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const remarks = canRead ? data.messages.filter(m =>
        m.category === 'REMARK' && m.project === item.id && !m.proposal
    ).sort((a, b) => b.id - a.id) : [];

    async function submit(event) {
        event.preventDefault();
        const body = text.trim();
        if (saving || !body) return;
        setSaving(true);
        setError('');
        try {
            await run('post', '/program-messages/', { project: item.id, category: 'REMARK', body }, 'Yorumun iletildi.');
            setText('');
        } catch (err) {
            setError(err.message || 'Yorum gönderilemedi. Lütfen tekrar dene.');
        } finally {
            setSaving(false);
        }
    }

    return <section className="ppd-remarks ppd-paper" aria-label="Proje yorumları">
        <h3><MessageSquareText size={18} aria-hidden="true"/>Yorum yaz</h3>
        <form onSubmit={submit}>
            <textarea aria-label="Proje yorumun" aria-describedby={hint} ref={comment} value={text}
                disabled={saving} onChange={event => { setText(event.target.value); setError(''); }}
                maxLength={5000} rows={3} placeholder="Neyi faydalı buldun? Neyi geliştirebiliriz?"/>
            {error && <div className="ppd-error" role="alert">{error}</div>}
            <div className="ppd-spread">
                <span id={hint} className="ppd-note"><LockKeyhole size={14} aria-hidden="true"/>
                    {data.company
                        ? 'Yorumunu yalnızca proje ekibi ve Program Projeleri Yöneticileri okuyabilir.'
                        : 'Şu anda yorumları yalnızca Program Projeleri Yöneticileri okuyabilir.'}
                </span>
                <Button htmlType="submit" type="primary" icon={<Send size={15}/>} loading={saving}
                    disabled={!text.trim() || saving}>Gönder</Button>
            </div>
        </form>
        {remarks.length > 0 && <div className="ppd-remark-list">
            <h3>Yorumlar ({remarks.length})</h3>
            {remarks.map(m => <article key={m.id}>
                <span className="ppd-avatar" aria-hidden="true">{initials(m.author || 'Yönetici')}</span>
                <div>
                    <div className="ppd-actions">
                        <b>{m.author}</b>
                        <time className="ppd-note" dateTime={m.created_at}>
                            {formatIstanbulDate(m.created_at)} · {formatIstanbulTime(m.created_at)}
                        </time>
                    </div>
                    <p>{m.body}</p>
                </div>
            </article>)}
        </div>}
    </section>;
}
