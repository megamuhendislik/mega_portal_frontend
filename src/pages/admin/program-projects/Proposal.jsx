import { useId, useRef, useState } from 'react';
import { Modal, Select } from 'antd';
import {
    ArrowLeft, ArrowRight, Check, ClipboardCheck, Download, Eye, EyeOff, FileText, Heart, Lightbulb, LockKeyhole,
    Megaphone, MessageCircle, MessagesSquare, Paperclip, PencilLine, Send, Sparkles, ThumbsUp, X,
} from 'lucide-react';
import api from '../../../services/api';
import { formatIstanbulDate, formatIstanbulTime } from '../../../utils/dateUtils';
import { initials, isThreadMessage, labels, proposalKinds as kinds } from './board';
import JoinRequest from './JoinRequest';
import './Proposal.css';

const kindDetails = {
    NEW: [Lightbulb, 'Yeni bir araç veya uygulama öner.'],
    IMPROVE: [Sparkles, 'Bir projeye yeni bir özellik ekle.'],
    REVISION: [PencilLine, 'Mevcut bir özelliği değiştirmeyi öner.'],
};
const stages = ['Fikir', 'Ayrıntılar'];
const fields = [
    ['description', 'Bugün ne zor geliyor?', 'İş emrinin hangi tezgâhta beklediğini bulamıyoruz.', 0],
    ['units', 'Kullanacak birimler', 'Üretim, planlama ve sevkiyat', 1],
    ['frequency', 'Sıklık ve zaman kaybı', 'Günde 12 sorgu, yaklaşık 40 dakika', 1],
    ['solution', 'Önerilen çözüm', 'İş emirlerini tek bir ekrandan izleyelim.', 1],
    ['benefit', 'Beklenen fayda', 'Daha az telefon görüşmesiyle işleri daha hızlı planlayabiliriz.', 1],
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
    THANKS: ['Teşekkür', Heart], UPDATE: ['Ekip güncellemesi', Megaphone],
};
const fileTypes = '.png,.jpg,.jpeg,.webp,.pdf,.doc,.docx,.xls,.xlsx,.mp4,.webm,.mov';
const proposalUrl = id => id ? `/program-proposals/${id}/` : '/program-proposals/';

function PeoplePicker({ people, ids, onChange, label, placeholder, disabled }) {
    return <div className="ppq-field">
        <span>{label}</span>
        <Select aria-label={label} mode="multiple" disabled={disabled} value={ids} onChange={onChange}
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
            setError('Boş olmayan, en fazla 25 MB boyutunda bir dosya seç.');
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
        <small>Görsel, PDF, Word, Excel veya ekran kaydı (en fazla 25 MB)</small>
        {error && <p role="alert">{error}</p>}
    </div>;
}

export function ProposalEditor({ item, data, run, onClose }) {
    const formId = useId();
    const editing = !!item?.id;
    const [kind, setKind] = useState(item?.kind || (item?.project ? 'IMPROVE' : 'NEW'));
    const [stage, setStage] = useState(0);
    const [changingProject, setChangingProject] = useState(false);
    const [draft, setDraft] = useState(() => ({
        title: item?.title ?? '',
        project: item?.project ?? '',
        ...Object.fromEntries(fields.map(([key]) => [key, item?.[key] ?? ''])),
    }));
    const [authors, setAuthors] = useState(item?.authors || (data.me ? [data.me] : []));
    const [file, setFile] = useState(null);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');
    const [invalid, setInvalid] = useState('');
    const related = kind !== 'NEW' && data.projects.find(project => project.id === Number(draft.project));
    const last = stage === stages.length - 1;
    const stepper = useRef(null);
    function goTo(next) {
        setInvalid('');
        setError('');
        setChangingProject(false);
        setStage(next);
        stepper.current?.focus();
        stepper.current?.scrollIntoView({ block: 'nearest' });
    }
    function field(key) {
        return {
            name: key, value: draft[key], required: true,
            'aria-invalid': invalid === key,
            'aria-describedby': invalid === key ? formId + '-error' : undefined,
            onChange: e => {
                setDraft({ ...draft, [key]: e.target.value });
                setInvalid('');
                setError('');
            },
        };
    }
    async function submit(event) {
        event.preventDefault();
        if (pending) return;
        for (const control of event.currentTarget.querySelectorAll('[required]')) {
            if (!control.value.trim()) {
                setInvalid(control.name);
                setError(control.name === 'project' ? 'İlgili projeyi seç.' : 'İşaretli alanı doldur.');
                control.focus();
                return;
            }
        }
        if (!last) {
            goTo(stage + 1);
            return;
        }
        const { project, ...text } = draft;
        const values = {
            ...Object.fromEntries(Object.entries(text).map(([k, v]) => [k, v.trim()])),
            kind, project: kind === 'NEW' ? null : Number(project), authors,
        };
        let payload = values;
        if (file) {
            payload = new FormData();
            payload.set('payload', JSON.stringify(values));
            payload.set('file', file);
        }
        setPending(true);
        setError('');
        try {
            const result = await run(editing ? 'patch' : 'post', proposalUrl(item?.id), payload,
                editing ? 'Öneri güncellendi.' : 'Fikrin için teşekkürler! Önerin incelemeye gönderildi.');
            onClose(result);
        } catch (e) {
            setError(e.message);
        } finally {
            setPending(false);
        }
    }
    return <Modal title={<div className="ppq-title"><Lightbulb size={22}/>{editing ? 'Öneriyi düzenle' : 'Yeni öneri'}</div>}
        open centered width={650} closable={!pending} keyboard={!pending} mask={{ closable: false }}
        onCancel={() => onClose()} footer={<div className="ppq-footer ppq">
            {error && <p id={formId + '-error'} role="alert">{error}</p>}
            <div className="ppq-actions">
                <button className="ppq-btn" disabled={pending} onClick={() => stage ? goTo(stage - 1) : onClose()}>
                    {stage ? <><ArrowLeft size={16}/> Geri</> : 'Vazgeç'}
                </button>
                <button className="ppq-btn ppq-primary" type="submit" form={formId} disabled={pending}>
                    {!last ? <>Devam et <ArrowRight size={16}/></>
                        : pending ? 'Kaydediliyor…' : editing ? 'Değişiklikleri kaydet' : 'Öneriyi gönder'}
                </button>
            </div>
        </div>}>
        <form id={formId} className="ppq ppq-form" onSubmit={submit} noValidate>
            <ol ref={stepper} className="ppq-steps" tabIndex={-1} aria-live="polite" aria-label="Öneri adımları">
                {stages.map((name, index) => <li key={name} aria-current={stage === index ? 'step' : undefined} data-done={index < stage}>
                    <span>{index < stage ? <Check size={14}/> : index + 1}</span>{name}
                </li>)}
            </ol>
            <fieldset disabled={pending} key={stage}>
                {last ? <p className="ppq-subject">{draft.title}</p> : <>
                    {related && !changingProject ? <div className="ppq-context">
                        <div><small>{kinds[kind]}</small><strong>{related.title}</strong></div>
                        <button type="button" className="ppq-btn" onClick={() => setChangingProject(true)}>
                            <PencilLine size={15}/> Değiştir
                        </button>
                    </div> : <>
                        {!!data.projects.length && <div className="ppq-tabs" role="group" aria-label="Öneri türü">
                            {Object.entries(kinds).map(([key, label]) => {
                                const [Icon, hint] = kindDetails[key];
                                return <button type="button" key={key} title={hint}
                                    onClick={() => { setKind(key); setInvalid(''); setError(''); }} aria-pressed={key === kind}>
                                    <Icon size={16}/>{label}
                                </button>;
                            })}
                        </div>}
                        {kind !== 'NEW' && <label>İlgili proje
                            <select {...field('project')}>
                                <option value="">Proje seç</option>
                                {data.projects.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
                            </select>
                        </label>}
                    </>}
                    <label>Öneri başlığı
                        <input {...field('title')} maxLength={200} placeholder="Örn. Atölye iş takibi"/>
                    </label>
                </>}
                {fields.filter(([, , , step]) => stage === step).map(([key, label, text]) =>
                    <label key={key} className={key === 'units' || key === 'frequency' ? 'ppq-half' : undefined}>{label}
                        <textarea {...field(key)} placeholder={text} rows={key === 'description' ? 3 : 2}/>
                    </label>)}
                {!last && <details className="ppq-authors" open={editing || authors.length > 1}>
                    <summary>{editing ? 'Önerenleri düzenle' : 'Birlikte önerenleri ekle'}</summary>
                    <PeoplePicker people={data.people} ids={authors} onChange={setAuthors}
                        label="Önerenler" placeholder="Ad veya birim ara"/>
                </details>}
                {last && <>
                    {!editing && <Attachment file={file} setFile={setFile} disabled={pending}/>}
                    <p className="ppq-tip"><LockKeyhole size={15}/>{data.company
                        ? 'Atölye yöneticileri onaylarsa şirket yalnızca başlığı ve sorun açıklamasını görür. Dosyalar ve yazışmalar özel kalır.'
                        : 'Öneriyi Atölye yöneticileri inceler.'}</p>
                </>}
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
        <h3><ClipboardCheck size={19}/> Yönetici incelemesi</h3>
        {!declined && <div className="ppq-sharing">
            <span>{data.company
                ? item.published ? 'Şirkete açık' : 'Özel öneri'
                : item.published ? 'Şirket panosu için seçildi' : 'Yalnızca Atölye yöneticileri'}</span>
            <button className="ppq-btn" disabled={busy} onClick={() => update({
                published: !item.published, ...(item.status === 'NEW' && { status: 'REVIEW' }),
            }, item.published ? 'Şirket panosu seçimi kaldırıldı.' : 'Öneri şirket panosu için seçildi.')}>
                {item.published ? <EyeOff size={15}/> : <Eye size={15}/>}
                {data.company
                    ? item.published ? 'Paylaşımı kapat' : 'Ön incelemeyi geç ve paylaş'
                    : item.published ? 'Seçimi kaldır' : 'Şirket panosu için seç'}
            </button>
        </div>}
        <PeoplePicker people={data.people} ids={reviewers} onChange={setReviewers} disabled={busy}
            label="İnceleme ekibi" placeholder="Ad veya birim ara"/>
        <fieldset disabled={busy || accepted || declined}>
            <legend>Onay öncesi kontroller <span>{selected.length} / {Object.keys(checks).length}</span></legend>
            <progress max={Object.keys(checks).length} value={selected.length} aria-label="Tamamlanan kontroller"/>
            {Object.entries(checks).map(([key, text]) => <label key={key}>
                <input type="checkbox" checked={selected.includes(key)} onChange={e => setSelected(e.target.checked
                    ? [...selected, key] : selected.filter(x => x !== key))}/>{text}
            </label>)}
        </fieldset>
        <label>Karar ve geri bildirim
            <textarea rows={2} value={note} disabled={busy} onChange={e => setNote(e.target.value)}
                placeholder="Öneriyi sunanlara ve ekibe bir not bırak."/>
        </label>
        <button className="ppq-btn ppq-save" disabled={busy} onClick={() => update(
            item.status === 'NEW' || declined ? { status: 'REVIEW' } : {}, 'İnceleme kaydedildi.')}>
            {item.status === 'NEW' ? 'İncelemeye al' : declined ? 'Yeniden incele' : 'İncelemeyi kaydet'}
        </button>
        {!accepted && !declined && <div className="ppq-decide">
            <p className="ppq-tip">{ready ? 'Tüm kontroller tamamlandı.' : 'Onay için beş kontrolü de tamamla.'}
                {item.project ? ' Öneri mevcut projeye bağlanır.' : ' Onayladığında yeni bir proje açılır.'}</p>
            <div className="ppq-actions">
                <button className="ppq-btn ppq-danger" disabled={busy}
                    onClick={() => update({ status: 'DECLINED', published: false }, 'Öneri reddedildi.')}>Reddet</button>
                <button className="ppq-btn ppq-primary" disabled={busy || !ready}
                    onClick={() => update({ status: 'ACCEPTED' }, 'Öneri onaylandı.')}>
                    <Check size={17}/>{item.project ? 'Öneriyi onayla' : 'Onayla ve proje oluştur'}
                </button>
            </div>
        </div>}
        {error && <p role="alert">{error}</p>}
    </section>;
}

export function ProposalDetail({ item, data, run, edit, select }) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const related = data.projects.find(p => p.id === item.project);
    const member = related && data.teams.some(team => team.id === related.team && team.members.includes(data.me));
    const canRead = data.admin || item.private;
    const names = ids => (ids || []).map(id => data.people.find(person => person.id === id)?.name || 'Pasif çalışan').join(', ');
    async function support() {
        if (busy) return;
        setBusy(true);
        setError('');
        try {
            await run('post', proposalUrl(item.id) + 'support/', {}, item.supported
                ? 'Desteğini geri aldın.' : 'Desteğin için teşekkürler!');
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }
    return <div className="ppq ppq-detail">
        <div className="ppq-head">
            <div className="ppq-actions">
                <span className="ppq-tag"><Lightbulb size={14}/>{kinds[item.kind]}</span>
                <span className="ppq-state" data-status={item.status}>{labels[item.status]}</span>
                {data.admin && item.status !== 'ACCEPTED' &&
                    <button className="ppq-btn" onClick={() => edit('proposals', item)}><PencilLine size={15}/>Düzenle</button>}
            </div>
            <h2>{item.title}</h2>
            {canRead && item.authors?.length > 0 && <p className="ppq-tip">Önerenler · {names(item.authors)}</p>}
        </div>
        <div className="ppq-body">
            <section className="ppq-summary">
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
                    {data.me && !member && ['REVIEW', 'ACCEPTED'].includes(item.status) &&
                        <JoinRequest proposal={item.id} {...{data, run, select}}/>}
                </div>}
                {error && <p role="alert">{error}</p>}
                {canRead && !data.admin && item.note && <section className="ppq-note"><h3>Yönetici notu</h3><p>{item.note}</p></section>}
            </section>
            {data.admin && <Review key={item.id} item={item} data={data} run={run}/>}
            {canRead && <Thread proposal={item.id} data={data} run={run}/>}
        </div>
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
        {error && <p role="alert">Dosya indirilemedi. Erişimini kontrol edip tekrar dene.</p>}
    </>;
}

export function Thread({ project, proposal, data, run }) {
    const related = new Map(data.proposals.filter(p => p.project === project).map(p => [p.id, p.title]));
    const messages = data.messages.filter(m => isThreadMessage(m) && (proposal ? m.proposal === proposal :
        m.project === project || related.has(m.proposal)));
    return <section className="ppq ppq-thread">
        <h3><LockKeyhole size={17}/>{project ? 'Ekip görüşmeleri' : 'Özel görüşme'}<span>{messages.length}</span></h3>
        <Composer key={project ? 'project-' + project : 'proposal-' + proposal} {...{ project, proposal, data, run }}/>
        <div className="ppq-messages">{messages.sort((a, b) => b.id - a.id).map(m => {
            const [label, Icon] = categories[m.category] || categories.COMMENT;
            return <article key={m.id} data-kind={m.category}>
                <span className="ppq-avatar" aria-hidden="true">{initials(m.author || 'Yönetici')}</span>
                <div><strong>{m.author}</strong>
                    {m.category !== 'COMMENT' && <span className="ppq-tag"><Icon size={14}/>{label}</span>}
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
            await run('post', '/program-messages/', payload, shared ? 'Ekip güncellemesi kaydedildi.' : 'Mesajın gönderildi.');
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
        {shared && <p className="ppq-public"><LockKeyhole size={16}/>Yalnızca proje ekibi ve Atölye yöneticileri görür. Şirketle paylaşmak için güncel sürüme not ekle.</p>}
        <textarea rows={3} maxLength={5000} value={body} aria-label="Mesaj metni" disabled={busy}
            placeholder={shared ? 'Ekip arkadaşlarınla paylaşacağın gelişmeyi yaz.' : category === 'THANKS'
                ? 'Kimin hangi katkısı işini kolaylaştırdı?' : 'Mesajını yaz veya dosya ekle.'}
            onChange={e => setBody(e.target.value)}/>
        {error && <p role="alert">{error}</p>}
        <div className="ppq-send">
            {!shared && <Attachment file={file} setFile={setFile} disabled={busy}/>}
            <button type="submit" disabled={busy || (!body.trim() && !file)} className="ppq-btn ppq-primary">
                <Send size={15}/>{busy ? 'Gönderiliyor…' : shared ? 'Güncellemeyi paylaş' : 'Gönder'}
            </button>
        </div>
    </form>;
}
