import { useId, useRef, useState } from 'react';
import { Dropdown, Modal, Select } from 'antd';
import {
    ArrowLeft, ArrowRight, Check, ChevronDown, ChevronRight, ClipboardCheck, Download, Eye, EyeOff, FileText, Heart, Lightbulb, LockKeyhole,
    Megaphone, MessageCircle, MessagesSquare, PencilLine, Plus, Send, ThumbsUp,
} from 'lucide-react';
import api from '../../../services/api';
import { formatIstanbulDate, formatIstanbulTime } from '../../../utils/dateUtils';
import { initials, isThreadMessage, labels, proposalKind, proposalKindLabel, proposalKinds as kinds } from './board';
import { shareLabels } from './shares';
import Attachment from './Attachment';
import { withAttachments } from './attachments';
import JoinRequest from './JoinRequest';
import './Proposal.css';

const examples = {
    MARKDOWN: 'Örn. Çizim teslim kontrol listesi',
    CLAUDE_SKILL: 'Örn. Şartname maddelerini denetleyen Skill',
    SHOWCASE: 'Örn. Metraj tablolarını birleştiren araç',
};
const stages = ['Fikir', 'Ayrıntılar'];
const fields = [
    ['description', 'Bugün ne zor geliyor?', 'İş emrinin hangi tezgâhta beklediğini bulamıyoruz.', 0],
    ['units', 'Kullanacak birimler', 'Üretim, planlama ve sevkiyat', 1],
    ['frequency', 'Sıklık ve zaman kaybı', 'Günde 12 sorgu, yaklaşık 40 dakika', 1],
    ['solution', 'Önerilen çözüm', 'İş emirlerini tek bir ekrandan izleyelim.', 1],
    ['benefit', 'Beklenen fayda', 'Daha az telefon görüşmesiyle işleri daha hızlı planlayabiliriz.', 1],
];
const shareFields = [
    ['description', 'Hangi ihtiyacı karşılıyor?', 'Çizim tesliminde dosyaları tek tek kontrol ediyoruz.', 0],
    ['units', 'Kimler kullanacak?', 'Proje ekibi, kalite kontrol', 1],
    ['frequency', 'Ne sıklıkla kullanılır?', 'Her teslimde, haftada yaklaşık iki kez', 1],
    ['solution', 'Nasıl çalışır?', 'Dosya adlarını ve eksik paftaları kontrol eder.', 1],
    ['benefit', 'Ne fayda sağlar?', 'Teslimden önce eksik paftaları fark etmemizi sağlar.', 1],
];
const checks = {
    duplicate: 'Benzer uygulamalar ve devam eden projeler incelendi.',
    data: 'Veri erişimi, yapay zekâ servisleri ve yetkiler kontrol edildi.',
    security: 'Kod, bağımlılıklar ve dış bağlantılar kontrol edildi.',
    testing: 'Test ortamı hazırlandı.',
    version: 'Sürüm kontrolü kuruldu.',
};
const categories = {
    COMMENT: ['Mesaj', MessageCircle],
    FEEDBACK: ['Geri bildirim', MessagesSquare, 'Neyi iyileştirebiliriz? Bir örnek paylaş.'],
    THANKS: ['Teşekkür', Heart, 'Kimin hangi katkısı işini kolaylaştırdı?'],
    UPDATE: ['Ekip güncellemesi', Megaphone, 'Ekip arkadaşlarınla paylaşacağın gelişmeyi yaz.'],
};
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

export function ProposalEditor({ item, data, run, onClose, invitation = false }) {
    const formId = useId();
    const editing = !!item?.id;
    const [topic, setTopic] = useState(item?.share_kind || proposalKind(item?.kind) || (item?.project ? 'IMPROVE' : 'NEW'));
    const shareKind = Object.hasOwn(shareLabels, topic) ? topic : '';
    const kind = shareKind ? 'NEW' : topic;
    const [stage, setStage] = useState(0);
    const [changingProject, setChangingProject] = useState(false);
    const [draft, setDraft] = useState(() => ({
        title: item?.title ?? '',
        project: item?.project ?? '',
        ...Object.fromEntries(fields.map(([key]) => [key, item?.[key] ?? ''])),
    }));
    const [authors, setAuthors] = useState(item?.authors || (data.me ? [data.me] : []));
    const [files, setFiles] = useState([]);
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
                setError(control.name === 'project' ? 'İlgili projeyi veya paylaşımı seç.' : 'İşaretli alanı doldur.');
                control.focus();
                return;
            }
        }
        if (!event.currentTarget.reportValidity()) return;
        if (!last) {
            goTo(stage + 1);
            return;
        }
        const { project, ...text } = draft;
        const values = {
            ...Object.fromEntries(Object.entries(text).map(([k, v]) => [k, v.trim()])),
            ...(!invitation && {kind, project: kind === 'NEW' ? null : Number(project), authors}),
            ...(!invitation && (shareKind || item?.share_kind) && {share_kind: shareKind}),
        };
        const payload = withAttachments(values, files);
        setPending(true);
        setError('');
        try {
            const url = invitation ? '/program-proposals/from-reminder/' : proposalUrl(item?.id);
            const result = await run(editing ? 'patch' : 'post', url, payload,
                editing ? 'Öneri güncellendi.' : 'Fikrin için teşekkürler! Önerin incelemeye gönderildi.');
            onClose(result);
        } catch (e) {
            setError(e.message);
        } finally {
            setPending(false);
        }
    }
    return <Modal title={<div className="ppq-title">
        {editing ? 'Öneriyi düzenle' : 'Yeni öneri'}
        <ol ref={stepper} className="ppq-steps" tabIndex={-1} aria-label="Öneri adımları">
            {stages.map((name, index) => <li key={name} aria-current={index === stage ? 'step' : undefined}>
                {index > 0 && <ChevronRight size={14} aria-hidden="true"/>}{name}
            </li>)}
        </ol>
    </div>}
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
        <form key={stage} id={formId} className="ppq ppq-form" onSubmit={submit} noValidate>
            <fieldset disabled={pending}>
                {last ? <p className="ppq-subject">
                    {shareKind && <small>{shareLabels[shareKind]}</small>}{draft.title}
                </p> : <>
                    {related && !changingProject ? <div className="ppq-context">
                        <div><strong>{related.title}</strong><span>{kinds[kind]}</span></div>
                        <button type="button" onClick={() => setChangingProject(true)}>Değiştir</button>
                    </div> : <>
                        {!invitation && <label className="ppq-half">Öneri türü
                            <select name="topic" value={topic} onChange={e => {
                                setTopic(e.target.value);
                                setInvalid('');
                                setError('');
                            }}>
                                <option value="NEW">{kinds.NEW}</option>
                                {!!data.projects.length && <option value="IMPROVE">{kinds.IMPROVE}</option>}
                                {Object.entries(shareLabels).map(([key, label]) =>
                                    <option key={key} value={key}>{label}</option>)}
                            </select>
                        </label>}
                        {kind !== 'NEW' && <label className="ppq-half">İlgili proje veya paylaşım
                            <select {...field('project')}>
                                <option value="">Seçim yap</option>
                                {data.projects.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
                            </select>
                        </label>}
                    </>}
                    <label className={!invitation && kind === 'NEW' ? 'ppq-half' : undefined}>Öneri başlığı
                        <input {...field('title')} maxLength={200} placeholder={examples[shareKind] || 'Örn. Atölye iş takibi'}/>
                    </label>
                </>}
                {(shareKind ? shareFields : fields).filter(([, , , step]) => stage === step).map(([key, label, text]) =>
                    <label key={key} className={key === 'units' || key === 'frequency' ? 'ppq-half' : undefined}>{label}
                        <textarea {...field(key)} placeholder={text} rows={key === 'description' ? 3 : 2}/>
                    </label>)}
                {!editing && <Attachment files={files} onChange={setFiles} disabled={pending}/>}
                {!invitation && !last && <details className="ppq-authors" open={editing || authors.length > 1}>
                    <summary>{editing ? 'Önerenleri düzenle' : 'Birlikte önerenleri ekle'}<ChevronDown size={15} aria-hidden="true"/></summary>
                    <PeoplePicker people={data.people} ids={authors} onChange={setAuthors}
                        label="Önerenler" placeholder="Ad veya birim ara"/>
                </details>}
                {last && <p className="ppq-tip"><LockKeyhole size={15}/>{data.company
                    ? 'Öneri yayımlansa bile dosyalar ve yazışmalar özel kalır.'
                    : 'Öneriyi Atölye yöneticileri inceler.'}</p>}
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
                {item.project ? ' Öneri mevcut kayda bağlanır.' : item.share_kind
                    ? ' Onayladığında bir paylaşım taslağı açılır.' : ' Onayladığında yeni bir proje açılır.'}</p>
            <div className="ppq-actions">
                <button className="ppq-btn ppq-danger" disabled={busy}
                    onClick={() => update({ status: 'DECLINED', published: false }, 'Öneri reddedildi.')}>Reddet</button>
                <button className="ppq-btn ppq-primary" disabled={busy || !ready}
                    onClick={() => update({ status: 'ACCEPTED' }, 'Öneri onaylandı.')}>
                    <Check size={17}/>{item.project ? 'Öneriyi onayla' : item.share_kind
                        ? 'Onayla ve taslak oluştur' : 'Onayla ve proje oluştur'}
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
                <span className="ppq-tag"><Lightbulb size={14}/>{shareLabels[item.share_kind] || proposalKindLabel(item.kind)}</span>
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
                    {(item.share_kind ? shareFields : fields).filter(([key]) => canRead || key === 'description').map(([key, label]) =>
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

export function DownloadFile({ message, url }) {
    const [error, setError] = useState(false);
    const [busy, setBusy] = useState(false);
    async function download() {
        setError(false);
        setBusy(true);
        try {
            const { data } = await api.get(url || `/program-messages/${message.id}/file/`, {
                responseType: 'blob', timeout: 300000,
            });
            const blobUrl = URL.createObjectURL(data);
            const link = document.createElement('a');
            link.href = blobUrl;
            link.download = message.filename;
            link.click();
            setTimeout(() => URL.revokeObjectURL(blobUrl), 30000);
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

export function Thread({ proposal, data, run }) {
    const messages = data.messages.filter(m => isThreadMessage(m) && m.proposal === proposal);
    return <section className="ppq ppq-thread">
        <h3><LockKeyhole size={17}/>Özel görüşme<span>{messages.length}</span></h3>
        <Composer key={proposal} {...{ proposal, data, run }}/>
        <div className="ppq-messages">{messages.sort((a, b) => b.id - a.id).map(m => {
            const [label, Icon] = categories[m.category] || categories.COMMENT;
            return <article key={m.id} data-kind={m.category}>
                <span className="ppq-avatar" aria-hidden="true">{initials(m.author || 'Yönetici')}</span>
                <div><strong>{m.author}</strong>
                    {m.category !== 'COMMENT' && <span className="ppq-tag"><Icon size={14}/>{label}</span>}
                    <time dateTime={m.created_at}>{formatIstanbulDate(m.created_at)} · {formatIstanbulTime(m.created_at)}</time>
                </div>
                {m.body && <p>{m.body}</p>}
                {m.filename && <DownloadFile message={m}/>}
            </article>;
        })}</div>
    </section>;
}

export function Composer({ project, proposal, data, run, comment, onSent }) {
    const [body, setBody] = useState('');
    const [files, setFiles] = useState([]);
    const [category, setCategory] = useState('COMMENT');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const shared = category === 'UPDATE';
    const [label, , prompt] = categories[category];
    const choices = Object.entries(categories).filter(([key]) => key !== 'UPDATE' || (project && data.admin));
    const sendDisabled = busy || (!body.trim() && !files.length);
    async function submit(e) {
        e.preventDefault();
        if (sendDisabled) return;
        const payload = new FormData();
        payload.set(project ? 'project' : 'proposal', String(project || proposal));
        payload.set('body', body.trim());
        payload.set('category', category);
        if (files.length && !shared) payload.set('file', files[0]);
        setError('');
        setBusy(true);
        try {
            await run('post', '/program-messages/', payload, project ? null : 'Mesajın gönderildi.');
            setBody('');
            setFiles([]);
            setCategory('COMMENT');
            onSent?.();
        } catch (e) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }
    if (project) return <form className="pp-chat-form" onSubmit={submit}>
        <Dropdown trigger={['click']} placement="topLeft" menu={{
            items: choices.map(([key, [title, Icon]]) => ({
                key, label:title, icon:<Icon size={16}/>, disabled:!!files.length && key === 'UPDATE',
            })),
            selectable:true, selectedKeys:[category], onClick:({key}) => {
                setCategory(key);
                comment.current?.focus();
            },
        }}>
            <button className="pp-chat-type" type="button" disabled={busy} aria-label="Mesaj türü"
                aria-haspopup="menu" title="Mesaj türü"><Plus size={19}/></button>
        </Dropdown>
        {!shared && <Attachment files={files} onChange={setFiles} disabled={busy} multiple={false} teamChat/>}
        {category !== 'COMMENT' && <button type="button" className="pp-chat-kind" disabled={busy}
            onClick={() => setCategory('COMMENT')} aria-label={label + ' seçimini kaldır'}>{label} ×</button>}
        <textarea ref={comment} rows={1} maxLength={5000} value={body} aria-label="Ekip mesajı" readOnly={busy}
            placeholder={prompt || 'Ekibe mesaj yaz…'} onChange={e => setBody(e.target.value)}
            onKeyDown={e => {
                if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing || window.matchMedia('(pointer: coarse)').matches) return;
                e.preventDefault();
                if (!sendDisabled && !e.repeat) e.currentTarget.form.requestSubmit();
            }}/>
        <button type="submit" className="pp-chat-send" disabled={sendDisabled} aria-label={busy ? 'Gönderiliyor' : 'Gönder'}
            title="Gönder"><Send size={17}/></button>
        {error && <p role="alert">{error}</p>}
    </form>;
    return <form onSubmit={submit}>
        <div className="ppq-actions" role="group" aria-label="Mesaj türü">
            {choices.map(([key, [label, Icon]]) => <button key={key} type="button" className="ppq-btn"
                    aria-pressed={category === key} disabled={busy} onClick={() => setCategory(key)}>
                    <Icon size={15}/>{label}
                </button>)}
        </div>
        <textarea rows={3} maxLength={5000} value={body} aria-label="Mesaj metni" disabled={busy}
            placeholder={prompt || 'Mesajını yaz…'}
            onChange={e => setBody(e.target.value)}/>
        {error && <p role="alert">{error}</p>}
        <div className="ppq-send">
            <Attachment files={files} onChange={setFiles} disabled={busy} multiple={false}/>
            <button type="submit" disabled={sendDisabled} className="ppq-btn ppq-primary">
                <Send size={15}/>{busy ? 'Gönderiliyor…' : 'Gönder'}
            </button>
        </div>
    </form>;
}
