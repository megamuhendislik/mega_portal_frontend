import { useId, useRef, useState } from 'react';
import { Modal, Select } from 'antd';
import {
    Check, ClipboardCheck, Download, Eye, EyeOff, FileText, Heart, Lightbulb, LockKeyhole,
    Megaphone, MessageCircle, MessagesSquare, Paperclip, PencilLine, Send, ThumbsUp, UserPlus, X,
} from 'lucide-react';
import api from '../../../services/api';
import { formatIstanbulDate, formatIstanbulTime } from '../../../utils/dateUtils';
import './Proposal.css';

const kinds = { NEW: 'Yeni proje', IMPROVE: 'Geliştirme', REVISION: 'Revizyon' };
const statuses = { NEW: 'Yeni', REVIEW: 'İncelemede', ACCEPTED: 'Kabul edildi', DECLINED: 'Reddedildi' };
const fields = [
    ['description', 'Bugün ne zor geliyor?', 'İş emrinin hangi tezgâhta beklediğini bulamıyoruz.'],
    ['benefit', 'Beklenen fayda', 'Telefon trafiği azalacak, planlama hızlanacak.'],
    ['units', 'Kullanacak birimler', 'Üretim, planlama ve sevkiyat'],
    ['frequency', 'Sıklık ve zaman kaybı', 'Günde 12 sorgu, yaklaşık 40 dakika'],
    ['solution', 'Önerilen çözüm', 'İş emirlerini tek bir ekrandan izleyelim.'],
];
const checks = {
    duplicate: 'Benzer uygulamalar ve devam eden projeler incelendi.',
    data: 'Veri erişimi, yapay zekâ servisleri ve yetkiler kontrol edildi.',
    security: 'Kod, bağımlılıklar ve dış bağlantılar kontrol edildi.',
    testing: 'Test ortamı hazırlandı.',
    version: 'Sürüm kontrolü kuruldu.',
};
const categories = {
    COMMENT: ['Mesaj', MessageCircle], FEEDBACK: ['Geri bildirim', MessagesSquare],
    THANKS: ['Teşekkür', Heart], UPDATE: ['Şirket güncellemesi', Megaphone],
};
const fileTypes = '.png,.jpg,.jpeg,.webp,.pdf,.doc,.docx,.xls,.xlsx,.mp4,.webm,.mov';
const proposalUrl = id => id ? `/program-proposals/${id}/` : '/program-proposals/';

function PeoplePicker({ people, ids, onChange, label, placeholder }) {
    return <div className="ppq-field">
        <span>{label}</span>
        <Select aria-label={label} mode="multiple" value={ids} onChange={onChange}
            showSearch={{ optionFilterProp: 'label' }} placeholder={placeholder}
            notFoundContent="Çalışan bulunamadı" options={people.map(p => ({
                value: p.id, label: [p.name, p.department].filter(Boolean).join(' · '),
            }))} />
    </div>;
}

function Attachment({ file, setFile, disabled }) {
    const picker = useRef(null);
    const [error, setError] = useState('');
    function choose(e) {
        const next = e.target.files[0];
        e.target.value = '';
        if (!next) return;
        if (!fileTypes.split(',').some(ext => next.name.toLowerCase().endsWith(ext))) {
            setError('Bu dosya türü desteklenmiyor.');
        } else if (!next.size || next.size > 25 * 1024 * 1024) {
            setError('Boş olmayan, en fazla 25 MB bir dosya seçin.');
        } else {
            setError('');
            setFile(next);
        }
    }
    return <div className="ppq-upload">
        <input hidden ref={picker} type="file" accept={fileTypes} onChange={choose} />
        {file ? <div className="ppq-file">
            <FileText size={16}/><span>{file.name}</span>
            <button type="button" aria-label="Dosyayı kaldır" disabled={disabled}
                onClick={() => { setFile(null); setError(''); }}><X size={16}/></button>
        </div> : <button className="ppq-btn" type="button" disabled={disabled} onClick={() => picker.current.click()}>
            <Paperclip size={16}/> Dosya ekle
        </button>}
        <small>Görsel, PDF, Word, Excel veya ekran kaydı · En fazla 25 MB</small>
        {error && <p role="alert">{error}</p>}
    </div>;
}

export function ProposalEditor({ item, data, run, onClose }) {
    const formId = useId();
    const editing = !!item?.id;
    const [kind, setKind] = useState(item?.kind || (item?.project ? 'IMPROVE' : 'NEW'));
    const [authors, setAuthors] = useState(item?.authors || (data.me ? [data.me] : []));
    const [file, setFile] = useState(null);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    async function submit(event) {
        event.preventDefault();
        if (pending) return;
        const form = event.currentTarget;
        const values = Object.fromEntries(new FormData(form));
        for (const key of Object.keys(values)) {
            values[key] = values[key].trim();
            if (!values[key]) {
                setError('Zorunlu alanları boş bırakmayın.');
                form.elements.namedItem(key)?.focus();
                return;
            }
        }
        const fields = { ...values, kind, project: Number(values.project) || null, authors };
        let payload = fields;
        if (file) {
            payload = new FormData();
            payload.set('payload', JSON.stringify(fields));
            payload.set('file', file);
        }
        setPending(true);
        setError('');
        try {
            const result = await run(editing ? 'patch' : 'post', proposalUrl(item?.id), payload,
                editing ? 'Öneri güncellendi.' : 'Fikriniz için teşekkürler! Önerinizi incelemeye aldık.');
            onClose(result);
        } catch (e) {
            setError(e.message);
        } finally {
            setPending(false);
        }
    }
    return <Modal title={<div className="ppq-title"><Lightbulb size={20}/>{editing ? 'Öneriyi düzenle' : 'Yeni öneri'}</div>}
        open centered width={710} closable={!pending} keyboard={!pending} mask={{ closable: false }}
        onCancel={() => onClose()} footer={<div className="ppq-footer ppq">
            {error && <p role="alert">{error}</p>}
            <div className="ppq-actions">
                <button className="ppq-btn" disabled={pending} onClick={() => onClose()}>Vazgeç</button>
                <button className="ppq-btn ppq-primary" type="submit" form={formId} disabled={pending}>
                    {pending ? 'Kaydediliyor…' : editing ? 'Değişiklikleri kaydet' : 'Öneriyi gönder'}
                </button>
            </div>
        </div>}>
        <form id={formId} className="ppq ppq-form" onSubmit={submit}>
            <fieldset disabled={pending}>
                <div className="ppq-tabs" role="group" aria-label="Öneri türü">
                    {Object.entries(kinds).map(([key, label]) => <button type="button" key={key}
                        onClick={() => setKind(key)} aria-pressed={key === kind}>{label}</button>)}
                </div>
                {kind !== 'NEW' && <label>İlgili proje
                    <select required name="project" defaultValue={item?.project ?? ''}>
                        <option value="">{data.projects.length ? 'Proje seçin' : 'Henüz bir proje yok'}</option>
                        {data.projects.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
                    </select>
                </label>}
                <label>Öneri başlığı
                    <input name="title" required maxLength={200} defaultValue={item?.title} placeholder="Örn. Atölye iş takibi"/>
                </label>
                <PeoplePicker people={data.people} ids={authors} onChange={setAuthors}
                    label="Önerenler" placeholder="Birlikte öneri sunduğunuz kişileri ekleyin"/>
                <div className="ppq-grid">
                    {fields.map(([key, label, text]) => <label key={key}>{label}
                        <textarea name={key} required defaultValue={item?.[key]} placeholder={text} rows={2}/>
                    </label>)}
                </div>
                {!editing && <Attachment file={file} setFile={setFile} disabled={pending}/>}
                <p className="ppq-tip"><LockKeyhole size={15}/>Paylaşım onaylanırsa başlık ve sorun açıklaması şirkete görünür. Dosyalar ve yazışmalar özel kalır.</p>
            </fieldset>
        </form>
    </Modal>;
}

function Review({ item, data, run }) {
    const [selected, setSelected] = useState(item.checks || []);
    const [reviewers, setReviewers] = useState(item.reviewers || []);
    const [note, setNote] = useState(item.note || '');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const accepted = item.status === 'ACCEPTED';
    const declined = item.status === 'DECLINED';
    const ready = Object.keys(checks).every(key => selected.includes(key));
    async function update(changes, message) {
        if (busy) return;
        setBusy(true);
        setError('');
        try {
            await run('patch', proposalUrl(item.id), { reviewers, note: note.trim(), checks: selected, ...changes }, message);
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }
    return <section className="ppq-review">
        <h3><ClipboardCheck size={18}/> Yönetici incelemesi</h3>
        <PeoplePicker people={data.people} ids={reviewers} onChange={setReviewers}
            label="İnceleme ekibi" placeholder="Uzmanları özel görüşmeye davet edin"/>
        <fieldset disabled={busy || accepted || declined}>
            <legend>Onay öncesi kontroller <span>{selected.length} / {Object.keys(checks).length}</span></legend>
            {Object.entries(checks).map(([key, text]) => <label key={key}>
                <input type="checkbox" checked={selected.includes(key)} onChange={e => setSelected(e.target.checked
                    ? [...selected, key] : selected.filter(x => x !== key))}/>{text}
            </label>)}
        </fieldset>
        <label>Karar ve geri bildirim
            <textarea rows={2} value={note} disabled={busy} onChange={e => setNote(e.target.value)}
                placeholder="Önerenlerle ve ekiple paylaşılacak not"/>
        </label>
        <div className="ppq-actions">
            <button className="ppq-btn" disabled={busy} onClick={() => update(
                item.status === 'NEW' || declined ? { status: 'REVIEW' } : {}, 'İnceleme kaydedildi.')}>
                {item.status === 'NEW' ? 'İncelemeye al' : declined ? 'Yeniden incele' : 'İncelemeyi kaydet'}
            </button>
            {!declined && <button className="ppq-btn" disabled={busy} onClick={() => update({
                published: !item.published, ...(item.status === 'NEW' && { status: 'REVIEW' }),
            }, item.published ? 'Öneri panodan kaldırıldı.' : 'Öneri paylaşım için onaylandı.')}>
                {item.published ? <EyeOff size={16}/> : <Eye size={16}/>}
                {item.published ? 'Paylaşımı kapat' : 'Ön incelemeyi geç ve paylaş'}
            </button>}
        </div>
        {!accepted && !declined && <>
            <p className="ppq-tip">{ready ? 'Tüm kontroller tamamlandı.' : 'Onay için beş kontrolü de tamamlayın.'}
                {item.project ? ' Mevcut projeye bağlanır.' : ' Onayladığınızda yeni bir proje açılır.'}</p>
            <div className="ppq-actions">
                <button className="ppq-btn ppq-danger" disabled={busy}
                    onClick={() => update({ status: 'DECLINED', published: false }, 'Öneri reddedildi.')}>Reddet</button>
                <button className="ppq-btn ppq-primary" disabled={busy || !ready}
                    onClick={() => update({ status: 'ACCEPTED' }, 'Öneri onaylandı.')}>
                    <Check size={17}/>{item.project ? 'Öneriyi onayla' : 'Onayla ve proje oluştur'}
                </button>
            </div>
        </>}
        {error && <p role="alert">{error}</p>}
    </section>;
}

export function ProposalDetail({ item, data, run, edit, select, apply }) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const related = data.projects.find(p => p.id === item.project);
    const canRead = data.admin || item.private;
    const names = ids => (ids || []).map(id => data.people.find(person => person.id === id)?.name || 'Pasif çalışan').join(', ');
    async function support() {
        if (busy) return;
        setBusy(true);
        setError('');
        try {
            await run('post', proposalUrl(item.id) + 'support/', {}, item.supported
                ? 'Desteğiniz geri alındı.' : 'Desteğiniz için teşekkürler!');
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }
    return <div className="ppq ppq-detail">
        <div className="ppq-actions">
            <span className="ppq-tag">{kinds[item.kind]}</span><span>{statuses[item.status]}</span>
            {data.admin && item.status !== 'ACCEPTED' &&
                <button className="ppq-btn" onClick={() => edit('proposals', item)}><PencilLine size={15}/>Düzenle</button>}
        </div>
        <h2>{item.title}</h2>
        {canRead && item.authors?.length > 0 && <p className="ppq-tip">Önerenler · {names(item.authors)}</p>}
        {related && <button className="ppq-btn" onClick={() => select('projects', related.id)}>
            <FileText size={15}/>{related.title}</button>}
        <dl>
            {fields.filter(([key]) => canRead || key === 'description').map(([key, label]) =>
                <div key={key}><dt>{label}</dt><dd>{item[key] || 'Belirtilmedi'}</dd></div>)}
        </dl>
        {item.published && item.status !== 'DECLINED' && <div className="ppq-actions">
            <button className="ppq-btn" aria-pressed={item.supported} onClick={support} disabled={busy}>
                <ThumbsUp size={16}/>{item.supported ? 'Desteklediniz' : 'Destek ver'} · {item.supports}
            </button>
            <button className="ppq-btn" onClick={() => apply({ proposal: item.id, kind: 'JOIN' })}>
                <UserPlus size={16}/> Ekibe başvur
            </button>
        </div>}
        {error && <p role="alert">{error}</p>}
        {canRead && !data.admin && item.note && <section className="ppq-note"><h3>Yönetici notu</h3><p>{item.note}</p></section>}
        {data.admin && <Review key={item.id} item={item} data={data} run={run}/>}
        {canRead && <Thread proposal={item.id} data={data} run={run}/>}
    </div>;
}

function DownloadFile({ message }) {
    const [error, setError] = useState(false);
    const [busy, setBusy] = useState(false);
    async function download() {
        setError(false);
        setBusy(true);
        try {
            const { data } = await api.get(`/program-messages/${message.id}/file/`, { responseType: 'blob' });
            const url = URL.createObjectURL(data);
            const link = document.createElement('a');
            link.href = url;
            link.download = message.filename;
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 30000);
        } catch {
            setError(true);
        } finally {
            setBusy(false);
        }
    }
    return <>
        <button className="ppq-btn" disabled={busy} type="button" onClick={download}>
            <Download size={15}/>{message.filename}
        </button>
        {error && <p role="alert">Dosya indirilemedi. Erişiminizi kontrol edip tekrar deneyin.</p>}
    </>;
}

export function Thread({ project, proposal, data, run }) {
    const related = new Map(data.proposals.filter(p => p.project === project).map(p => [p.id, p.title]));
    const messages = data.messages.filter(m => proposal ? m.proposal === proposal :
        m.project === project || related.has(m.proposal));
    return <section className="ppq ppq-thread">
        <h3><LockKeyhole size={17}/>{project ? 'Ekip görüşmeleri' : 'Özel görüşme'}<span>{messages.length}</span></h3>
        <Composer key={project ? 'project-' + project : 'proposal-' + proposal} {...{ project, proposal, data, run }}/>
        <div className="ppq-messages">{messages.sort((a, b) => b.id - a.id).map(m => {
            const [label, Icon] = categories[m.category] || categories.COMMENT;
            return <article key={m.id} data-kind={m.category}>
                <div><strong>{m.author}</strong><span className="ppq-tag"><Icon size={14}/>{label}</span>
                    <time dateTime={m.created_at}>{formatIstanbulDate(m.created_at)} · {formatIstanbulTime(m.created_at)}</time>
                </div>
                {project && m.proposal && <small>Öneri · {related.get(m.proposal) || 'İlk görüşme'}</small>}
                {m.body && <p>{m.body}</p>}
                {m.filename && <DownloadFile message={m}/>}
            </article>;
        })}</div>
    </section>;
}

function Composer({ project, proposal, data, run }) {
    const [body, setBody] = useState('');
    const [file, setFile] = useState(null);
    const [category, setCategory] = useState('COMMENT');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const shared = category === 'UPDATE';
    async function submit(e) {
        e.preventDefault();
        if (busy) return;
        const payload = new FormData();
        payload.set(project ? 'project' : 'proposal', String(project || proposal));
        payload.set('body', body.trim());
        payload.set('category', category);
        if (file && !shared) payload.set('file', file);
        setError('');
        setBusy(true);
        try {
            await run('post', '/program-messages/', payload, shared ? 'Güncelleme kaydedildi.' : 'Mesajınız gönderildi.');
            setBody('');
            setFile(null);
            setCategory('COMMENT');
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }
    return <form onSubmit={submit}>
        <div className="ppq-actions">
            {Object.entries(categories).filter(([key]) => key !== 'UPDATE' || (project && data.admin))
                .map(([key, [label, Icon]]) => <button key={key} type="button" className="ppq-btn"
                    aria-pressed={category === key} disabled={busy || !!file && key === 'UPDATE'} onClick={() => setCategory(key)}>
                    <Icon size={15}/>{label}
                </button>)}
        </div>
        {shared && <p className="ppq-public"><Eye size={16}/>Proje yayımlandığında bu metni tüm çalışanlar görebilir.</p>}
        <textarea rows={3} value={body} aria-label="Mesaj metni" disabled={busy}
            placeholder={shared ? 'Şirket panosunda görünecek gelişmeyi yazın.' : category === 'THANKS'
                ? 'Kimin hangi katkısı işinizi kolaylaştırdı?' : 'Mesajınızı yazın veya dosya ekleyin.'}
            onChange={e => setBody(e.target.value)}/>
        {!shared && <Attachment file={file} setFile={setFile} disabled={busy}/>}
        {error && <p role="alert">{error}</p>}
        <button type="submit" disabled={busy || (!body.trim() && !file)} className="ppq-btn ppq-primary">
            <Send size={15}/>{busy ? 'Gönderiliyor…' : shared ? 'Güncellemeyi paylaş' : 'Gönder'}
        </button>
    </form>;
}
