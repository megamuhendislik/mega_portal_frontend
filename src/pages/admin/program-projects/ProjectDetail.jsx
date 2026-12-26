import { useRef, useState } from 'react';
import { Button, Dropdown, Input, Modal } from 'antd';
import {
    ArrowDown, ArrowDownUp, ArrowUp, BadgeCheck, BookOpen, Bug, Building2, CalendarDays, Check, ChevronDown, Circle, CircleCheck,
    ChevronRight, CircleDashed, CircleDot, ClipboardList, ExternalLink, GitBranch, Inbox, KeyRound, LayoutPanelTop, ListChecks,
    FileInput, FileOutput, LifeBuoy, Lightbulb, LockKeyhole, MessageSquareText, MessagesSquare, Pencil, Pin, Plus, RotateCcw, Search, UserPlus, Users,
} from 'lucide-react';
import { formatIstanbulDate } from '../../../utils/dateUtils';
import { Thread } from './Proposal';
import ProjectCover from './ProjectCover';
import { byId, departmentNames, initials, isThreadMessage, labels, memberRoles, progressFor, projectScreens, projectVersion, roleNames } from './board';
import { hasPendingJoin } from './joinRequests';
import RolePicker from './RolePicker';
import ProjectRemarks from './ProjectRemarks';
import { ProjectGallery } from './ProjectScreen';
import './ProjectDetail.css';

const taskStatus = { TODO: 'Sırada', DOING: 'Yapılıyor', DONE: 'Tamamlandı' };
const taskIcons = { TODO: Circle, DOING: CircleDot, DONE: CircleCheck };
const requests = {
    JOIN: ['Ekibe katılma', 'Nasıl katkı sağlamak istersin?', 'Başvurun iletildi. Katkı teklifin için teşekkürler!'],
    ACCESS: ['Uygulamaya erişim', 'Uygulamayı hangi iş için kullanacaksın?', 'Erişim talebin iletildi.'],
    SUPPORT: ['Destek talebi', 'Nerede yardıma ihtiyacın var?', 'Talebin iletildi. Yanıtı başvurularında görebilirsin.'],
    BUG: ['Hata bildirimi', 'Hangi adımlarda ne oldu? Ne olmasını bekliyordun?', 'Bildirimin iletildi. Uygulamayı iyileştirmemize yardımcı oldun.'],
};
const person = (data, id) => byId(data.people, id)?.name || 'Eski üye';
const webLink = url => /^https?:\/\//i.test(url || '');
const inProject = id => entry => entry.project === id;

function EmptySection({ icon: Icon, title, children }) {
    return <div className="ppd-empty">
        <Icon aria-hidden="true" size={28} strokeWidth={1.6} />
        <b>{title}</b>
        {children}
    </div>;
}

function Editor({ title, children, onSave, onClose, submitLabel, disabled }) {
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    async function submit(event) {
        event.preventDefault();
        if (saving) return;
        const fields = Object.fromEntries(new FormData(event.currentTarget));
        if (disabled) return;
        setSaving(true);
        setError('');
        try {
            await onSave(fields);
            onClose();
        } catch (err) {
            setError(err.message || 'Kaydedilemedi. Lütfen yeniden dene.');
            setSaving(false);
        }
    }
    return <Modal open title={title} onCancel={saving ? undefined : onClose} footer={null} closable={!saving} centered>
        <form onSubmit={submit} className="ppd-form" onChange={() => setError('')}>
            <fieldset disabled={saving}>{children}</fieldset>
            {error && <p className="ppd-error" role="alert">{error}</p>}
            <div className="ppd-actions">
                <Button disabled={saving} onClick={onClose}>Vazgeç</Button>
                <Button type="primary" htmlType="submit" loading={saving} disabled={disabled}>{submitLabel}</Button>
            </div>
        </form>
    </Modal>;
}

function TaskEditor({ task, item, data, team, run, onClose }) {
    const members = data.people.filter(p => team.members.includes(p.id));
    const save = fields => {
        const payload = { title: fields.title.trim(), due_date: fields.due_date || null, assignee: Number(fields.assignee) };
        return task?.id
            ? run('patch', '/program-tasks/' + task.id + '/', payload, 'Görev güncellendi.')
            : run('post', '/program-tasks/', { ...payload, project: item.id }, 'Görev ekip üyesine atandı.');
    };
    return <Editor title={task?.id ? 'Görevi düzenle' : 'Görev ata'} submitLabel={task?.id ? 'Kaydet' : 'Görev ata'} onSave={save} onClose={onClose}>
        <label>Yapılacak iş<Input name="title" required maxLength={200} placeholder="Örn. Mobilde kayıt formunu test et" defaultValue={task?.title} /></label>
        <label>Sorumlu kişi
            <select name="assignee" defaultValue={task?.assignee || ''} required>
                <option value="">Ekip üyesi seç</option>
                {members.map(p => <option value={p.id} key={p.id}>{p.name}</option>)}
            </select>
        </label>
        <label>Hedef tarih (isteğe bağlı)<Input type="date" name="due_date" defaultValue={task?.due_date} /></label>
    </Editor>;
}

function TaskRow({ task, data, run, edit }) {
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    async function change(status) {
        setSaving(true);
        setError('');
        try {
            await run('patch', '/program-tasks/' + task.id + '/', { status },
                status === 'DONE' ? 'Bir görev daha tamamlandı. Emeğine sağlık!' : 'Görev durumu güncellendi.');
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }
    const Icon = taskIcons[task.status] || CircleDashed;
    return <div className="ppd-task" data-state={task.status}>
        <div className="ppd-task-text">
            <Icon size={17} aria-hidden="true" />
            <div><b>{task.title}</b>
                <div className="ppd-actions ppd-note">{person(data, task.assignee)}
                    {task.due_date && <span><CalendarDays size={13} /> {formatIstanbulDate(task.due_date)}</span>}</div>
            </div>
        </div>
        <div className="ppd-actions">
            {data.admin || data.me === task.assignee
                ? <select value={task.status} disabled={saving} aria-label={task.title + ' durumu'} onChange={event => change(event.target.value)}>
                    {Object.entries(taskStatus).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
                </select>
                : <span className="ppd-pill">{taskStatus[task.status]}</span>}
            {data.admin && edit && <Button type="text" aria-label={task.title + ' görevini düzenle'} onClick={() => edit(task)} icon={<Pencil size={16} />} />}
        </div>
        {error && <p role="alert" className="ppd-error">{error}</p>}
    </div>;
}

function Tasks({ item, data, run, edit, team }) {
    const [task, setTask] = useState(null);
    const tasks = data.tasks.filter(inProject(item.id));
    const canAssign = team && data.people.some(p => team.members.includes(p.id));
    const action = data.admin && (canAssign
        ? <Button type="primary" onClick={() => setTask({})} icon={<Plus size={16} />}>Görev ata</Button>
        : <Button onClick={() => team ? edit('teams', team) : edit('projects', item)}
            icon={<UserPlus size={16} />}>{team ? 'Üye ekle' : 'Ekip seç'}</Button>);
    return <>
        {tasks.length > 0 ? <>
            <div className="ppd-spread">
                <h3>Görev dağılımı</h3>
                {action}
            </div>
            {['DOING', 'TODO', 'DONE'].map(status => tasks.filter(t => t.status === status).map(t =>
                <TaskRow key={t.id} task={t} data={data} run={run} edit={canAssign && setTask} />))}
        </> : <EmptySection icon={ClipboardList} title="Henüz görev yok">
            {data.admin && <p>{canAssign ? 'İlk görevi bir ekip üyesine ata.' : team
                ? 'Görev atamadan önce ekibe bir üye ekle.' : 'Görev atamadan önce projeye bir ekip seç.'}</p>}
            {action}
        </EmptySection>}
        {data.admin && task && canAssign && <TaskEditor {...{ task, item, data, team, run }} onClose={() => setTask(null)} />}
    </>;
}

function automaticVersionText({ linked, automatic }, showNumber = true) {
    if (!automatic) return linked ? 'Program Yönetimi’ne henüz sürüm bildirilmedi.' : 'Henüz onaylanmış bir sürüm yok.';
    const source = linked ? 'Program Yönetimi' : 'Son teknik onay';
    return showNumber ? `${source} · ${automatic}` : source;
}

function VersionEditor({ item, version, run, reset, onClose }) {
    const save = fields => {
        const value = reset ? '' : fields.version_override.trim();
        if (!reset && (value.length > 20 || !/^[0-9]+(?:\.[0-9]+)+$/.test(value))) {
            throw new Error('Sürümü 1.4 veya 1.4.2 gibi, noktayla ayrılmış sayılarla gir.');
        }
        return run('post', '/program-projects/' + item.id + '/version/', { version_override: value },
            reset ? 'Atölye sürümü yeniden otomatik güncellenecek.' : 'Atölye sürümü kaydedildi.');
    };
    return <Editor title={reset ? 'Otomatik sürüme dön' : 'Atölye sürümünü düzenle'} onClose={onClose}
        onSave={save} submitLabel={reset ? 'Otomatiğe dön' : 'Kaydet'}>
        <div className="ppd-note">{automaticVersionText(version)}</div>
        {reset
            ? <p>Elle girdiğin {item.version_override} kaldırılacak. Atölye, {version.linked
                ? 'bağlı programın güncel sürümünü' : 'teknik onaylı sürümleri'} takip edecek.</p>
            : <>
                <label>Atölye’de gösterilecek sürüm
                    <Input name="version_override" defaultValue={version.value || ''}
                        placeholder="Örn. 1.4" required maxLength={20} autoComplete="off" />
                </label>
                <p className="ppd-note">Bu değer yalnızca Atölye’de görünür ve otomatiğe dönene kadar sabit kalır. Teknik onayı ve sürüm geçmişini değiştirmez.</p>
            </>}
    </Editor>;
}

const versionKey = value => value?.trim().toLowerCase();

function LatestRelease({ version, releases }) {
    const current = versionKey(version.value);
    const entry = current && releases.find(r => r.technical_approval === true && versionKey(r.version) === current);
    return <section className="ppd-workspace" aria-label="Sürüm duyurusu">
        <h3 className="pp-section-heading ppd-activity-title"><GitBranch size={20} aria-hidden="true"/>Son sürüm notu</h3>
        <article className="ppd-paper ppd-latest">
            {entry ? <>
                <div className="ppd-actions">
                    <span className="ppd-pill" data-ok="true">{entry.version}</span>
                    <time className="ppd-note" dateTime={entry.created_at}>{formatIstanbulDate(entry.created_at)}</time>
                </div>
                <p className="ppd-purpose">{entry.notes}</p>
            </> : <p className="ppd-note">{current ? 'Bu sürüm için henüz paylaşım yok.' : 'Henüz bir sürüm notu paylaşılmadı.'}</p>}
        </article>
    </section>;
}

function Releases({ item, data, run, releases, version, editVersion }) {
    const [draft, setDraft] = useState(null);
    const [approved, setApproved] = useState(false);
    const approvedVersions = new Set(releases.filter(r => r.technical_approval).map(r => versionKey(r.version)));
    const current = versionKey(version.value);
    const share = () => {
        const test = releases.find(r => !r.technical_approval && versionKey(r.version) === current);
        setApproved(false);
        setDraft({ version: version.value, notes: test?.notes, share: true });
    };
    const approving = draft?.id || draft?.share;
    const save = ({ version, notes }) => run('post', '/program-releases/', {
        project: item.id, version: version.trim(), notes: notes.trim(), technical_approval: approved,
    }, approved ? 'Teknik onay kaydedildi. Proje kullanıma hazır!' : 'Test sürümü ekip geçmişine eklendi.');
    return <>
        {(version.label || editVersion) && <div className="ppd-version-setting ppd-spread">
            <div>
                <h3>Atölye sürümü {version.value || '—'}</h3>
                <div className="ppd-note">{item.version_override ? 'Elle ayarlandı' : 'Otomatik'} · {automaticVersionText(version, !!item.version_override)}</div>
            </div>
            {editVersion && <div className="ppd-actions">
                {current && !approvedVersions.has(current) &&
                    <Button type="primary" icon={<GitBranch size={15}/>} onClick={share}>Sürüm notu paylaş</Button>}
                {item.version_override && <Button type="link" icon={<RotateCcw size={15}/>} onClick={() => editVersion('reset')}>Otomatiğe dön</Button>}
                <Button icon={<Pencil size={15}/>} onClick={() => editVersion('manual')}>{item.version_override ? 'Düzenle' : 'Elle ayarla'}</Button>
            </div>}
        </div>}
        <div className="ppd-spread">
            <h3>Sürüm geçmişi</h3>
            {data.admin && <Button type="primary" icon={<Plus size={15} />} onClick={() => { setApproved(false); setDraft({}); }}>Sürüm ekle</Button>}
        </div>
        {!releases.length && <EmptySection icon={GitBranch} title="Henüz sürüm notu yok">
            {data.admin && <p>İlk test sürümünü buraya ekleyebilir, kontrollerden sonra teknik onay verebilirsin.</p>}
        </EmptySection>}
        {releases.map(release => <article className="ppd-entry" key={release.id}>
            <div className="ppd-actions">
                <b>{release.version}</b>
                <span className="ppd-pill" data-ok={release.technical_approval}>{release.technical_approval ? 'Teknik onaylı' : 'Test sürümü'}</span>
                <span className="ppd-note">{formatIstanbulDate(release.created_at)}{release.author && ' · ' + person(data, release.author)}</span>
            </div>
            <p>{release.notes}</p>
            {data.admin && !approvedVersions.has(versionKey(release.version)) &&
                <button className="ppd-link" onClick={() => { setApproved(false); setDraft(release); }}>
                    <BadgeCheck size={16} /> Teknik onay ver
                </button>}
        </article>)}
        {data.admin && draft && <Editor title={draft.share ? 'Sürüm notu paylaş' : draft.id ? 'Teknik onay' : 'Sürüm ekle'}
            submitLabel={approved || approving ? 'Onayla ve hazır olarak işaretle' : 'Test sürümünü kaydet'}
            disabled={!!approving && !approved} onSave={save} onClose={() => setDraft(null)}>
            <label>Sürüm numarası<Input name="version" readOnly={!!approving} defaultValue={draft.version} placeholder="Örn. 1.2.0" required maxLength={60} /></label>
            <label>Değişiklikler<Input.TextArea name="notes" defaultValue={draft.notes} rows={4} required maxLength={5000} placeholder="Yenilikleri ve düzeltmeleri kısaca anlat." /></label>
            <label className="ppd-check"><input type="checkbox" checked={approved} onChange={event => setApproved(event.target.checked)} />
                Testleri kontrol ettim ve bu sürümü teknik olarak onaylıyorum.
            </label>
            <p className="ppd-note">{approved || approving
                ? 'Onayla birlikte proje hazır durumuna geçer. Şirket panosunda yalnızca Atölye’de gösterilen sürümün onaylı notu görünür.'
                : 'Test sürümünü yalnızca proje ekibi ve Program Projeleri Yöneticileri görebilir.'}</p>
        </Editor>}
    </>;
}

function applicationSource(data, item) {
    const proposal = byId(data.proposals, item.proposal);
    const project = byId(data.projects, item.project || proposal?.project);
    return { project, source: item.proposal ? proposal : project };
}

function ApplicationRow({ item, data, select, run }) {
    const [deciding, setDeciding] = useState(false);
    const { source, project } = applicationSource(data, item);
    const canAccept = item.kind !== 'JOIN' || !!project;
    const resolved = item.kind === 'SUPPORT' || item.kind === 'BUG';
    const decision = resolved ? 'Çözüldü' : 'Kabul edildi';
    const save = ({ feedback, role, status }) => run('patch', '/program-applications/' + item.id + '/', {
        status, feedback: feedback.trim(),
        ...(role && status === 'ACCEPTED' ? { role: role.trim() } : {}),
    }, status === 'DECLINED' ? 'Kararın kaydedildi.' : item.kind === 'JOIN' ? 'Ekibe yeni bir üye katıldı!' : 'Başvuru sonuçlandırıldı.');
    return <article className="ppd-entry ppd-request">
        <div className="ppd-spread">
            <div className="ppd-request-owner">
                <span className="ppd-avatar" aria-hidden="true">{initials(person(data, item.applicant))}</span>
                <div>
                    <div className="ppd-actions">
                        <b>{requests[item.kind][0]}</b>
                        <span className="ppd-pill" data-state={item.status}>
                            {{ PENDING: 'Yanıt bekliyor', ACCEPTED: decision, DECLINED: 'Reddedildi' }[item.status]}
                        </span>
                    </div>
                    <div className="ppd-actions ppd-note">{person(data, item.applicant)} <time dateTime={item.created_at}>{formatIstanbulDate(item.created_at)}</time></div>
                </div>
            </div>
            {data.admin && item.status === 'PENDING' && <Button onClick={() => setDeciding(true)}>Değerlendir</Button>}
        </div>
        {source && <button className="ppd-link" onClick={() => select(item.proposal ? 'proposals' : 'projects', source.id)}>{source.title}</button>}
        <p>{item.message}</p>
        {item.role && <p><b>Projedeki roller</b> {roleNames(item.role).join(' · ')}</p>}
        {item.feedback && <div className="ppd-feedback"><b>Yönetici yanıtı</b><p>{item.feedback}</p></div>}
        {item.status === 'ACCEPTED' && item.kind === 'JOIN' && project && <button className="ppd-link" onClick={() => select('projects', project.id)}>
            <BadgeCheck size={16} /> {project.title} ekibini gör
        </button>}
        {data.admin && deciding && item.status === 'PENDING' && <Editor title={requests[item.kind][0]} onClose={() => setDeciding(false)}
            submitLabel="Kararı kaydet" onSave={save}>
            <div><b>{person(data, item.applicant)}</b>{source && <p>{source.title}</p>}</div>
            <p className="ppd-quote">{item.message}</p>
            {!canAccept && <p className="ppd-note">Katılımı onaylamak için önce öneriyi bir projeye dönüştür.</p>}
            <label>Kararın
                <select name="status" defaultValue="" required>
                    <option value="">Karar seç</option>
                    <option value="ACCEPTED" disabled={!canAccept}>{resolved ? 'Çözüldü olarak işaretle' : 'Onayla'}</option>
                    <option value="DECLINED">Reddet</option>
                </select>
            </label>
            {item.kind === 'JOIN' && canAccept && <RolePicker name="role" label="Projedeki roller"/>}
            <label>Yanıtın<Input.TextArea name="feedback" rows={3} maxLength={3000} placeholder="Kararını ve sonraki adımı başvuru sahibiyle paylaş." /></label>
        </Editor>}
    </article>;
}

export function Applications({ data, run, select }) {
    const [filter, setFilter] = useState('ALL');
    const [search, setSearch] = useState('');
    const term = search.trim().toLocaleLowerCase('tr-TR');
    const entries = data.applications.filter(item => data.admin || item.applicant === data.me);
    const matching = entries.filter(item => {
        if (filter !== 'ALL' && item.status !== filter) return false;
        if (!term) return true;
        const { project, source } = applicationSource(data, item);
        const text = [person(data, item.applicant), requests[item.kind][0], source?.title, project?.title, item.message];
        return text.join(' ').toLocaleLowerCase('tr-TR').includes(term);
    }).sort((a, b) => Number(b.status === 'PENDING') - Number(a.status === 'PENDING'));
    return <section className="ppd ppd-requests">
        <div className="ppd-spread">
            <h2>{data.admin ? 'Başvurular ve destek talepleri' : 'Başvurularım'}</h2>
            {entries.length > 0 && <div className="ppd-actions ppd-request-filters">
                <Input prefix={<Search size={16} />} placeholder="Kişi, proje veya talep ara" aria-label="Başvurularda ara"
                    value={search} onChange={event => setSearch(event.target.value)} allowClear />
                <select aria-label="Başvuru durumuna göre filtrele" value={filter} onChange={event => setFilter(event.target.value)}>
                    <option value="ALL">Tüm durumlar</option><option value="PENDING">Yanıt bekleyenler</option>
                    <option value="ACCEPTED">Olumlu sonuçlananlar</option><option value="DECLINED">Reddedilenler</option>
                </select>
            </div>}
        </div>
        {!matching.length && <EmptySection icon={Inbox} title={entries.length ? 'Eşleşen başvuru bulunamadı' : 'Henüz başvuru yok'}>
            {entries.length ? <Button onClick={() => { setSearch(''); setFilter('ALL'); }}>Filtreleri temizle</Button>
                : <p>Ekibe katılma, erişim ve destek talepleriyle hata bildirimlerini burada takip edebilirsin.</p>}
        </EmptySection>}
        {matching.map(item => <ApplicationRow {...{ item, data, select, run }} key={item.id} />)}
    </section>;
}

export function ApplicationEditor({ item, data, run, onClose }) {
    const source = item.proposal ? byId(data.proposals, item.proposal) : byId(data.projects, item.project);
    const [title, prompt, success] = requests[item.kind];
    const save = ({ message }) => run('post', '/program-applications/', {
        kind: item.kind, message: message.trim(), ...(item.proposal ? { proposal: item.proposal } : { project: item.project }),
    }, success);
    return <Editor title={title} onSave={save} submitLabel="Gönder" onClose={onClose}>
        <b>{source?.title}</b>
        <label>{prompt}<Input.TextArea name="message" rows={4} required maxLength={3000} /></label>
        <p className="ppd-note">{item.kind === 'JOIN'
            ? 'Başvurun Program Projeleri Yöneticilerinin onayına gider. Onaylandığında ekibe katılırsın.'
            : 'Talebini Program Projeleri Yöneticileri değerlendirecek.'} Sonucu Başvurularım bölümünden takip edebilirsin.</p>
    </Editor>;
}

function ProjectActions({ item, data, apply, edit, comment }) {
    const ready = item.status === 'DONE';
    const pending = data.applications.some(entry => entry.applicant === data.me && entry.status === 'PENDING'
        && entry.kind === 'ACCESS' && entry.project === item.id);
    const request = kind => () => apply({ project: item.id, kind });
    const suggest = kind => () => edit('proposals', { project: item.id, kind });
    const items = [
        { key: 'improve', label: 'Geliştirme öner', icon: <Lightbulb size={16} />, onClick: suggest('IMPROVE') },
        { key: 'revision', label: 'Revizyon iste', icon: <Pencil size={16} />, onClick: suggest('REVISION') },
    ];
    if (ready && data.me) items.push(
        { type: 'divider' },
        { key: 'support', label: 'Destek iste', icon: <LifeBuoy size={16} />, onClick: request('SUPPORT') },
        { key: 'bug', label: 'Hata bildir', icon: <Bug size={16} />, onClick: request('BUG') },
    );
    return <div className="ppd-actions ppd-project-actions">
        {ready && <>
            {item.authorized && webLink(item.app_url)
                ? <Button type="primary" href={item.app_url} target="_blank" rel="noopener noreferrer" icon={<ExternalLink size={16} />}>Uygulamayı aç</Button>
                : item.authorized
                    ? !item.program_name && <span className="ppd-note">Uygulama bağlantısı henüz eklenmedi.</span>
                    : data.me && <Button type="primary" icon={<KeyRound size={16} />} disabled={pending} onClick={request('ACCESS')}>
                        {pending ? 'Erişim talebin bekliyor' : 'Erişim talep et'}
                    </Button>}
            {webLink(item.guide_url) && <Button href={item.guide_url} target="_blank" rel="noopener noreferrer" icon={<BookOpen size={16} />}>Kullanım kılavuzu</Button>}
        </>}
        <Button icon={<MessageSquareText size={16} />} onClick={() => comment.current?.focus()}>Yorum yap</Button>
        <Dropdown menu={{ items }} trigger={['click']} autoFocus>
            <Button className="pp-new-idea" icon={<Lightbulb size={16} />} aria-haspopup="menu">
                {ready && data.me ? 'Öneri ve destek' : 'Yeni öneri'} <ChevronDown size={14} />
            </Button>
        </Dropdown>
        {data.admin && <Button onClick={() => edit('projects', item)} icon={<Pencil size={15} />}>Projeyi düzenle</Button>}
    </div>;
}

function MemberOrderEditor({ item, team, data, run, onClose }) {
    const [initial] = useState(item);
    const [order, setOrder] = useState(initial.member_order);
    const [announcement, setAnnouncement] = useState('');
    const boundary = order.length - initial.last_member_count;
    const stale = initial.team !== item.team || initial.last_member_count !== item.last_member_count
        || initial.member_order.length !== item.member_order.length
        || initial.member_order.some((id, i) => id !== item.member_order[i]);
    const changed = order.some((id, i) => id !== initial.member_order[i]);
    const canMove = (from, to) => !stale && to >= 0 && to < order.length && (from < boundary) === (to < boundary);
    function move(from, to) {
        if (!canMove(from, to)) return;
        const next = [...order];
        [next[from], next[to]] = [next[to], next[from]];
        setOrder(next);
        setAnnouncement(person(data, next[to]) + ' ' + (to + 1) + '. sıraya taşındı.');
    }
    const save = () => run('post', '/program-projects/' + item.id + '/member-order/', {
        team: initial.team, member_order: order, expected_order: initial.member_order,
    }, 'Ekip sırası kaydedildi.');
    return <Editor title="Ekip sırasını düzenle" submitLabel="Sırayı kaydet" onSave={save}
        disabled={!changed || stale} onClose={onClose}>
        <p className="ppd-note"><b>{item.title}</b> projesindeki görünüm sırasını değiştir. Üyelikler ve roller korunur.</p>
        {stale ? <p className="ppd-error" role="alert">Ekip veya sıralama değişti. Güncel liste için pencereyi yeniden aç.</p> : <>
            <ol className="ppd-order" aria-label="Çalışan sırası">
                {order.map((id, i) => {
                    const name = person(data, id);
                    return <li key={id} data-last={i >= boundary}>
                        <span className="ppd-rank" aria-hidden="true">{i + 1}</span>
                        <div><b>{name}</b><div className="ppd-note">{memberRoles(team, id) || 'Ekip üyesi'}</div></div>
                        <Button htmlType="button" aria-label={name + ' adlı kişiyi yukarı taşı'}
                            icon={<ArrowUp size={16}/>} disabled={!canMove(i, i - 1)} onClick={() => move(i, i - 1)}/>
                        <Button htmlType="button" aria-label={name + ' adlı kişiyi aşağı taşı'}
                            icon={<ArrowDown size={16}/>} disabled={!canMove(i, i + 1)} onClick={() => move(i, i + 1)}/>
                    </li>;
                })}
            </ol>
            <span className="sr-only" role="status">{announcement}</span>
            {initial.last_member_count > 0 && <p className="ppd-order-rule"><Pin size={15} aria-hidden="true"/>
                {initial.last_member_count === 1 ? 'İşaretli kişi her zaman en sonda görünür.'
                    : 'Son iki kişi yalnızca kendi aralarında yer değiştirebilir.'}</p>}
        </>}
    </Editor>;
}

function Team({ team, data, select, edit, item, apply, internal, run }) {
    const [ordering, setOrdering] = useState(false);
    const canOrder = data.admin && Array.isArray(item.member_order) && Number.isInteger(item.last_member_count)
        && (item.last_member_count > 1 || item.member_order.length - item.last_member_count > 1);
    const joining = hasPendingJoin(data, { project: item.id });
    const applied = joining || data.applications.some(entry => entry.applicant === data.me && entry.kind === 'JOIN'
        && entry.project === item.id);
    const completed = new Map();
    if (internal) {
        for (const task of data.tasks) {
            if (task.project === item.id && task.status === 'DONE') {
                completed.set(task.assignee, (completed.get(task.assignee) || 0) + 1);
            }
        }
    }
    return <aside className="ppd-team">
        <div className="ppd-team-inner">
            <div className="ppd-lane-header">
                <h3 className="pp-section-heading"><Users size={20} aria-hidden="true"/>Geliştiren ekip</h3>
                {team && <span className="pp-count" aria-label={team.members.length + ' kişi'}>{team.members.length}</span>}
                {data.admin && <Button type="text" size="small" icon={<Pencil size={15} />} aria-label="Proje ekibini düzenle"
                    onClick={() => team ? edit('teams', team) : edit('projects', item)} />}
            </div>
            <div className="ppd-paper ppd-team-sheet">
                {team ? <>
                    <button className="ppd-link" onClick={() => select('teams', team.id)}>{team.name}<ChevronRight size={16} aria-hidden="true"/></button>
                    <div className="ppd-roster">{(item.member_order ?? team.members).map(id => {
                        const name = person(data, id);
                        return <div className="ppd-member" key={id}>
                            <span className="ppd-avatar" aria-hidden="true">{initials(name)}</span>
                            <div><b>{name}</b><div className="ppd-note">
                                {memberRoles(team, id) || 'Ekip üyesi'}
                            </div>
                                {completed.has(id) && <div className="ppd-credit"><CircleCheck size={13} /> {completed.get(id)} görev tamamladı</div>}
                            </div>
                        </div>;
                    })}</div>
                    {!team.members.length && <p className="ppd-note">Ekibe henüz üye atanmadı.</p>}
                    {canOrder && <button type="button" className="ppd-link ppd-order-open" aria-haspopup="dialog"
                        onClick={() => setOrdering(true)}><ArrowDownUp size={15} aria-hidden="true"/>Sırayı düzenle</button>}
                    {canOrder && ordering && <MemberOrderEditor {...{ item, team, data, run }} onClose={() => setOrdering(false)}/>}
                </> : <p className="ppd-note">Ekip henüz belirlenmedi.</p>}
                {data.me && !team?.members.includes(data.me) && <>
                    <Button className="ppd-join" block icon={<UserPlus size={16} />}
                        disabled={joining} onClick={() => apply({ project: item.id, kind: 'JOIN' })}>
                        {joining ? 'Katılım başvurun bekliyor' : 'Ekibe başvur'}
                    </Button>
                    {applied
                        ? <button className="ppd-link" onClick={() => select('applications')}>Başvurularım<ChevronRight size={16} aria-hidden="true"/></button>
                        : <p className="ppd-note">Başvurun onaylandığında ekibe katılırsın.</p>}
                </>}
                {data.admin && data.panel?.length > 0 && <div className="ppd-panel">
                    <b>Program Projeleri Yöneticileri</b>
                    {data.panel.map(id => <div key={id} className="ppd-note">{person(data, id)}</div>)}
                </div>}
            </div>
        </div>
    </aside>;
}

export function ProjectDetail({ item, data, run, edit, select, apply, back }) {
    const conversation = useRef(null);
    const comment = useRef(null);
    const [versionMode, setVersionMode] = useState(null);
    const internal = data.admin === true || item.private === true;
    const canRead = data.admin === true || (internal && item.can_read_remarks === true);
    const inputs = canRead && item.inputs;
    const screens = projectScreens(data, item.id);
    const departments = departmentNames(data, item);
    const team = byId(data.teams, item.team);
    const { total, done, percent } = progressFor(item, data.progress);
    const proposals = data.proposals.filter(inProject(item.id));
    const proposalIds = new Set(proposals.map(p => p.id));
    const updates = data.messages.filter(m => m.project === item.id && m.category === 'UPDATE');
    const releases = data.releases.filter(entry => entry.project === item.id && (internal || entry.technical_approval));
    const version = projectVersion(item, releases);
    const editVersion = data.admin && Object.hasOwn(item, 'version_override') ? setVersionMode : null;
    const applications = data.applications.filter(entry => (data.admin || data.me === entry.applicant)
        && (entry.project === item.id || proposalIds.has(entry.proposal)));
    function showConversation() {
        const group = conversation.current;
        if (!group) return;
        group.open = true;
        group.querySelector('summary').focus({ preventScroll: true });
        group.scrollIntoView({ block: 'start', behavior: 'instant' });
    }

    const sections = internal ? [
        {
            key: 'tasks', label: 'Görevler', icon: ClipboardList, count: total,
            children: <Tasks {...{ item, data, run, edit, team }} />,
        },
        {
            key: 'updates', label: 'Gelişmeler', icon: BadgeCheck, count: updates.length,
            children: <>
                {!updates.length && <EmptySection icon={BadgeCheck} title="Henüz güncelleme yok">
                    {data.admin && <Button onClick={showConversation}>Görüşmelere git</Button>}
                </EmptySection>}
                {updates.map(entry => <article className="ppd-entry" key={entry.id}>
                    <div className="ppd-note">{entry.author} · {formatIstanbulDate(entry.created_at)}</div>
                    <p>{entry.body}</p>
                </article>)}
            </>,
        },
        {
            key: 'releases', label: 'Sürümler', icon: GitBranch, count: releases.length,
            children: <Releases {...{ item, data, run, releases, version, editVersion }} />,
        },
        {
            key: 'proposals', label: 'Öneriler', icon: Lightbulb, count: proposals.length,
            children: <>
                <div className="ppd-spread">
                    <h3>Öneriler ve revizyonlar</h3>
                    <Button onClick={() => edit('proposals', { project: item.id, kind: 'IMPROVE' })}
                        icon={<Plus size={16}/>}>Geliştirme öner</Button>
                </div>
                {!proposals.length && <EmptySection icon={Lightbulb} title="Bu proje için henüz fikir paylaşılmadı" />}
                {proposals.map(p => <div key={p.id} className="ppd-entry">
                    <button className="ppd-link" onClick={() => select('proposals', p.id)}>{p.title}</button>
                    <div className="ppd-note">{p.kind === 'REVISION' ? 'Revizyon' : p.kind === 'NEW' ? 'Proje fikri' : 'Geliştirme'} · {p.supports} destek</div>
                </div>)}
            </>,
        },
        {
            key: 'conversation', label: 'Görüşmeler', icon: MessagesSquare,
            count: data.messages.filter(m => isThreadMessage(m) && (m.project === item.id || proposalIds.has(m.proposal))).length,
            children: <Thread project={item.id} data={data} run={run} />,
        },
        applications.length > 0 && {
            key: 'applications', label: 'Başvurular', icon: UserPlus, count: applications.length,
            children: applications.map(entry => <ApplicationRow key={entry.id} item={entry} data={data} run={run} select={select} />),
        },
    ].filter(Boolean) : [];
    if (internal && item.status === 'DONE' && !total && (releases.length || version.label)) {
        const releaseIndex = sections.findIndex(section => section.key === 'releases');
        sections.unshift(...sections.splice(releaseIndex, 1));
    }
    return <section className="ppd">
        <div className="ppd-toolbar">
            {back}
            {internal
                ? <ProjectActions {...{ item, data, apply, edit, comment }} />
                : <Button type="primary" icon={<Lightbulb size={16} />} onClick={() => edit('proposals', { project: item.id, kind: 'IMPROVE' })}>
                    Fikir öner
                </Button>}
        </div>
        <div className="ppd-board">
            <div className="ppd-intro">
                <div className="ppd-lane-header">
                    <span className="pp-section-heading"><LayoutPanelTop size={20} aria-hidden="true"/>Proje özeti</span>
                    <span className="ppd-note ppd-visibility">
                        {!item.published && <LockKeyhole size={14} aria-hidden="true"/>}
                        {item.published
                            ? data.company ? 'Şirket panosu' : 'Şirket panosu için seçildi'
                            : data.company ? 'Ekibe özel' : 'Yalnızca yöneticiler'}
                    </span>
                </div>
                <div className="ppd-paper ppd-overview" data-status={item.status}>
                    <div className="ppd-description">
                        <div className="ppd-actions">
                            <span className="ppd-pill" data-state={item.status}>{item.status === 'DONE' && <Check size={14} />}{labels[item.status]}</span>
                            {editVersion
                                ? <button className="ppd-version" type="button" onClick={() => editVersion('manual')}
                                    title="Atölye sürümünü düzenle" aria-haspopup="dialog">
                                    <GitBranch size={14} aria-hidden="true"/>{version.label || 'Sürüm ayarla'}<Pencil size={13} aria-hidden="true"/>
                                </button>
                                : version.label && <span className="ppd-version"><GitBranch size={14} aria-hidden="true"/>{version.label}</span>}
                        </div>
                        <h2>{item.title}</h2>
                        {!!departments.length && <p className="ppd-departments">
                            <Building2 size={16} aria-hidden="true"/>
                            <span><span className="sr-only">İlgili departmanlar </span>{departments.join(' · ')}</span>
                        </p>}
                        <h3>Ne yapar?</h3>
                        <p className="ppd-purpose">{item.purpose}</p>
                    </div>
                    {screens.length ? <ProjectGallery screens={screens} title={item.title}/> :
                        <div className="ppd-drawing"><ProjectCover id={item.id} title={item.title}/></div>}
                    {internal && (inputs || item.outputs) && <dl className="ppd-flow">
                        {inputs && <div>
                            <dt><FileInput size={16} aria-hidden="true"/>Girdiler</dt>
                            <dd>{inputs}</dd>
                        </div>}
                        {item.outputs && <div>
                            <dt><FileOutput size={16} aria-hidden="true"/>Çıktılar</dt>
                            <dd>{item.outputs}</dd>
                        </div>}
                    </dl>}
                    {internal && total > 0 && <div className="ppd-metrics">
                        <div className="ppd-spread"><b>{done} / {total} görev tamamlandı</b><strong>%{percent}</strong></div>
                        <progress aria-label="Tamamlanan görevler" value={done} max={total} />
                    </div>}
                    {internal && (item.program_name || item.due_date || data.admin) && <div className="ppd-actions ppd-summary">
                        {item.program_name && <span className="ppd-note">Bağlı program · {item.program_name}</span>}
                        {item.due_date && <span className="ppd-note"><CalendarDays size={14} /> Hedef {formatIstanbulDate(item.due_date)}</span>}
                        {data.admin && <span className="ppd-note">Öncelik {item.priority}</span>}
                    </div>}
                </div>
            </div>
            <Team {...{ team, data, item, select, edit, apply, internal, run }} />
            {editVersion && versionMode && <VersionEditor {...{ item, version, run }} reset={versionMode === 'reset'}
                onClose={() => setVersionMode(null)}/>}
            {internal ? <div className="ppd-workspace">
                <ProjectRemarks key={item.id} {...{ item, data, run, canRead, comment }} />
                <h3 className="pp-section-heading ppd-activity-title"><ListChecks size={20} aria-hidden="true"/>Proje takibi</h3>
                {sections.map(({ key, label, icon: Icon, count, children }, index) =>
                    <details className="ppd-group" key={key} ref={key === 'conversation' ? conversation : null} open={index === 0}>
                        <summary>
                            <Icon size={18} aria-hidden="true"/>
                            {label}
                            <span>{count}</span>
                            <ChevronDown size={17} aria-hidden="true"/>
                        </summary>
                        <div className="ppd-group-body">{children}</div>
                    </details>
                )}
            </div> : <LatestRelease version={version} releases={releases} />}
        </div>
    </section>;
}
