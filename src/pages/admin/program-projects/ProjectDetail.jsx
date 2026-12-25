import { useState } from 'react';
import { Button, Input, Modal, Tabs } from 'antd';
import {
    BadgeCheck, BookOpen, Bug, CalendarDays, Check, CircleCheck, ClipboardList, ExternalLink,
    GitBranch, KeyRound, LifeBuoy, Lightbulb, MessagesSquare, Pencil, Plus, UserPlus, Users,
} from 'lucide-react';
import { formatIstanbulDate } from '../../../utils/dateUtils';
import { Thread } from './Proposal';
import './ProjectDetail.css';

const taskStatus = { TODO: 'Sırada', DOING: 'Yapılıyor', DONE: 'Tamamlandı' };
const projectStatus = { PLANNED: 'Planlandı', ACTIVE: 'Geliştiriliyor', TESTING: 'Testte', DONE: 'Hazır', PAUSED: 'Beklemede' };
const requests = {
    JOIN: ['Ekibe katılma', 'Nasıl katkı sağlamak istersin?', 'Başvurun iletildi. Katkı teklifin için teşekkürler!'],
    ACCESS: ['Uygulamaya erişim', 'Uygulamayı hangi iş için kullanacaksın?', 'Erişim talebin iletildi.'],
    SUPPORT: ['Destek talebi', 'Nerede yardıma ihtiyacın var?', 'Talebin iletildi. Yanıtı başvurularında görebilirsin.'],
    BUG: ['Hata bildirimi', 'Hangi adımlarda ne oldu? Ne olmasını bekliyordun?', 'Bildirimin iletildi. Uygulamayı iyileştirmemize yardımcı oldun.'],
};
const byId = (items, id) => items.find(entry => entry.id === id);
const person = (data, id) => byId(data.people, id)?.name || 'Eski üye';
const webLink = url => /^https?:\/\//i.test(url || '');
const inProject = id => entry => entry.project === id;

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
    return <Modal open title={title} onCancel={saving ? undefined : onClose} footer={null} closable={!saving}>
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
        <label>Yapılacak iş<Input name="title" required maxLength={200} defaultValue={task?.title} /></label>
        <label>Sorumlu kişi
            <select name="assignee" defaultValue={task?.assignee || ''} required>
                <option value="">Ekip üyesi seç</option>
                {members.map(p => <option value={p.id} key={p.id}>{p.name}</option>)}
            </select>
        </label>
        <label>Hedef tarih<Input type="date" name="due_date" defaultValue={task?.due_date} /></label>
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
    return <div className="ppd-task">
        <div className="ppd-task-text">
            {task.status === 'DONE' && <CircleCheck size={17} />}
            <div><b>{task.title}</b>
                <div className="ppd-note">{person(data, task.assignee)}
                    {task.due_date && ' · ' + formatIstanbulDate(task.due_date)}</div>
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
    return <>
        <div className="ppd-spread">
            <h3>Görev dağılımı</h3>
            {data.admin && (canAssign
                ? <Button type="primary" onClick={() => setTask({})} icon={<Plus size={15} />}>Görev ata</Button>
                : <Button onClick={() => team ? edit('teams', team) : edit('projects', item)}>{team ? 'Üye ekle' : 'Ekip seç'}</Button>)}
        </div>
        {!tasks.length && <p className="ppd-note">{canAssign ? 'Bu projeye henüz görev eklenmedi.' : 'Görev atamak için projeye aktif bir ekip üyesi eklenmeli.'}</p>}
        {['DOING', 'TODO', 'DONE'].map(status => tasks.filter(t => t.status === status).map(t =>
            <TaskRow key={t.id} task={t} data={data} run={run} edit={canAssign && setTask} />))}
        {task && <TaskEditor {...{ task, item, data, team, run }} onClose={() => setTask(null)} />}
    </>;
}

function Releases({ item, data, run }) {
    const [draft, setDraft] = useState(null);
    const [approved, setApproved] = useState(false);
    const releases = data.releases.filter(inProject(item.id)).filter(entry => data.admin || item.private || entry.technical_approval);
    const approvedVersions = new Set(releases.filter(r => r.technical_approval).map(r => r.version.toLowerCase()));
    const save = ({ version, notes }) => run('post', '/program-releases/', {
        project: item.id, version: version.trim(), notes: notes.trim(), technical_approval: approved,
    }, approved ? 'Teknik onay kaydedildi. Proje kullanıma hazır!' : 'Test sürümü ekip geçmişine eklendi.');
    return <>
        <div className="ppd-spread">
            <h3>Sürüm geçmişi</h3>
            {data.admin && <Button type="primary" icon={<Plus size={15} />} onClick={() => { setApproved(false); setDraft({}); }}>Sürüm ekle</Button>}
        </div>
        {!releases.length && <p className="ppd-note">Henüz sürüm kaydı yok.</p>}
        {releases.map(release => <article className="ppd-entry" key={release.id}>
            <div className="ppd-actions">
                <b>{release.version}</b>
                <span className="ppd-pill" data-ok={release.technical_approval}>{release.technical_approval ? 'Teknik onaylı' : 'Test sürümü'}</span>
                <span className="ppd-note">{formatIstanbulDate(release.created_at)}{release.author && ' · ' + person(data, release.author)}</span>
            </div>
            <p>{release.notes}</p>
            {data.admin && !approvedVersions.has(release.version.toLowerCase()) &&
                <button className="ppd-link" onClick={() => { setApproved(false); setDraft(release); }}>
                    <BadgeCheck size={16} /> Teknik onay ver
                </button>}
        </article>)}
        {draft && <Editor title={draft.id ? 'Teknik onay' : 'Sürüm ekle'}
            submitLabel={approved || draft.id ? 'Onayla ve hazır olarak işaretle' : 'Test sürümünü kaydet'}
            disabled={!!draft.id && !approved} onSave={save} onClose={() => setDraft(null)}>
            <label>Sürüm numarası<Input name="version" readOnly={!!draft.id} defaultValue={draft.version} placeholder="Örn. 1.2.0" required maxLength={60} /></label>
            <label>Değişiklikler<Input.TextArea name="notes" defaultValue={draft.notes} rows={4} required maxLength={5000} placeholder="Yenilikleri ve düzeltmeleri kısaca anlat." /></label>
            <label className="ppd-check"><input type="checkbox" checked={approved} onChange={event => setApproved(event.target.checked)} />
                Testleri kontrol ettim ve bu sürümü teknik olarak onaylıyorum.
            </label>
            <p className="ppd-note">{approved || draft.id ? 'Proje hazır durumuna geçer. Şirket panosunda paylaşılıyorsa bu notlar da görünür.' : 'Test sürümü yalnızca proje ekibi ve yöneticiler tarafından görülür.'}</p>
        </Editor>}
    </>;
}

function ApplicationRow({ item, data, select, run }) {
    const [deciding, setDeciding] = useState(false);
    const proposal = byId(data.proposals, item.proposal);
    const project = byId(data.projects, item.project || proposal?.project);
    const source = item.proposal ? proposal : project;
    const canAccept = item.kind !== 'JOIN' || !!project;
    const resolved = item.kind === 'SUPPORT' || item.kind === 'BUG';
    const decision = resolved ? 'Çözüldü' : 'Kabul edildi';
    const save = ({ feedback, role, status }) => run('patch', '/program-applications/' + item.id + '/', {
        status, feedback: feedback.trim(),
        ...(role && status === 'ACCEPTED' ? { role: role.trim() } : {}),
    }, status === 'DECLINED' ? 'Kararın kaydedildi.' : item.kind === 'JOIN' ? 'Ekibe yeni bir üye katıldı!' : 'Başvuru sonuçlandırıldı.');
    return <article className="ppd-entry">
        <div className="ppd-spread">
            <div>
                <div className="ppd-actions">
                    <b>{requests[item.kind][0]}</b>
                    <span className="ppd-pill" data-ok={item.status === 'ACCEPTED'}>
                        {{ PENDING: 'Yanıt bekliyor', ACCEPTED: decision, DECLINED: 'Reddedildi' }[item.status]}
                    </span>
                </div>
                <div className="ppd-note">{person(data, item.applicant)} · {formatIstanbulDate(item.created_at)}</div>
            </div>
            {data.admin && item.status === 'PENDING' && <Button onClick={() => setDeciding(true)}>Değerlendir</Button>}
        </div>
        {source && <button className="ppd-link" onClick={() => select(item.proposal ? 'proposals' : 'projects', source.id)}>{source.title}</button>}
        <p>{item.message}</p>
        {item.role && <p>Projedeki rolü · {item.role}</p>}
        {item.feedback && <div className="ppd-feedback"><b>Yönetici yanıtı</b><p>{item.feedback}</p></div>}
        {item.status === 'ACCEPTED' && item.kind === 'JOIN' && project && <button className="ppd-link" onClick={() => select('projects', project.id)}>
            <BadgeCheck size={16} /> {project.title} ekibini gör
        </button>}
        {deciding && <Editor title={requests[item.kind][0]} onClose={() => setDeciding(false)}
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
            {item.kind === 'JOIN' && canAccept && <label>Projedeki rolü<Input name="role" maxLength={80} placeholder="Örn. Test sorumlusu" /></label>}
            <label>Yanıtın<Input.TextArea name="feedback" rows={3} maxLength={3000} placeholder="Kararını ve sonraki adımı başvuru sahibiyle paylaş." /></label>
        </Editor>}
    </article>;
}

export function Applications({ data, run, select }) {
    const [filter, setFilter] = useState('ALL');
    const entries = data.applications.filter(item => data.admin || item.applicant === data.me);
    const matching = entries.filter(item => filter === 'ALL' || item.status === filter);
    return <section className="ppd ppd-requests">
        <div className="ppd-spread">
            <h3>{data.admin ? 'Başvurular ve destek talepleri' : 'Başvurularım'}</h3>
            <select aria-label="Başvuru durumuna göre filtrele" value={filter} onChange={event => setFilter(event.target.value)}>
                <option value="ALL">Tüm durumlar</option><option value="PENDING">Yanıt bekleyenler</option>
                <option value="ACCEPTED">Olumlu sonuçlananlar</option><option value="DECLINED">Reddedilenler</option>
            </select>
        </div>
        {!matching.length && <p className="ppd-note">{entries.length ? 'Bu durumda başvuru yok.' : 'Henüz bir başvuru yok.'}</p>}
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
        <p className="ppd-note">Mesajını proje yöneticileri görebilir. Yanıtları başvurular bölümünden takip edebilirsin.</p>
    </Editor>;
}

function ProjectActions({ item, data, team, apply, edit }) {
    const pending = kind => data.applications.some(entry =>
        entry.applicant === data.me && entry.status === 'PENDING' && entry.kind === kind &&
        (entry.project === item.id || byId(data.proposals, entry.proposal)?.project === item.id));
    const action = kind => () => apply({ project: item.id, kind });
    return <div className="ppd-project-actions">
        <div className="ppd-actions">
            <Button icon={<Lightbulb size={16} />} onClick={() => edit('proposals', { project: item.id, kind: 'IMPROVE' })}>Geliştirme öner</Button>
            <Button icon={<Pencil size={15} />} onClick={() => edit('proposals', { project: item.id, kind: 'REVISION' })}>Revizyon iste</Button>
            {data.me && !team?.members.includes(data.me) && <Button icon={<UserPlus size={16} />} disabled={pending('JOIN')} onClick={action('JOIN')}>
                {pending('JOIN') ? 'Katılım başvurun bekliyor' : 'Ekibe katıl'}
            </Button>}
        </div>
        {item.status === 'DONE' && <div className="ppd-actions ppd-launch">
            {item.authorized && webLink(item.app_url)
                ? <Button type="primary" href={item.app_url} target="_blank" rel="noopener noreferrer" icon={<ExternalLink size={16} />}>Uygulamayı aç</Button>
                : item.authorized
                    ? <span className="ppd-note">Uygulama bağlantısı henüz eklenmedi.</span>
                    : data.me && <Button type="primary" icon={<KeyRound size={16} />} disabled={pending('ACCESS')} onClick={action('ACCESS')}>
                        {pending('ACCESS') ? 'Erişim talebin bekliyor' : 'Erişim talep et'}
                    </Button>}
            {webLink(item.guide_url) && <Button href={item.guide_url} target="_blank" rel="noopener noreferrer" icon={<BookOpen size={16} />}>Kullanım kılavuzu</Button>}
            {data.me && <>
                <Button icon={<LifeBuoy size={16} />} onClick={action('SUPPORT')}>Destek iste</Button>
                <Button icon={<Bug size={16} />} onClick={action('BUG')}>Hata bildir</Button>
            </>}
        </div>}
    </div>;
}

function Team({ team, data, select, edit, item }) {
    const internal = data.admin || item.private;
    const completed = new Map();
    if (internal) {
        for (const task of data.tasks) {
            if (task.project === item.id && task.status === 'DONE') {
                completed.set(task.assignee, (completed.get(task.assignee) || 0) + 1);
            }
        }
    }
    return <aside className="ppd-team">
        <div className="ppd-spread">
            <h3><Users size={17} /> Geliştiren ekip</h3>
            {data.admin && <Button type="text" size="small" icon={<Pencil size={15} />} aria-label="Proje ekibini düzenle"
                onClick={() => team ? edit('teams', team) : edit('projects', item)} />}
        </div>
        {team ? <>
            <button className="ppd-link" onClick={() => select('teams', team.id)}>{team.name}</button>
            {team.members.map(id => {
                const name = person(data, id);
                const role = team.roles?.[id];
                return <div className="ppd-member" key={id}>
                    <span aria-hidden="true">{name.split(' ').slice(0, 2).map(part => part[0]).join('')}</span>
                    <div><b>{name}</b><div className="ppd-note">
                        {[team.lead === id && 'Ekip lideri', role].filter(Boolean).join(' · ') || 'Ekip üyesi'}
                    </div>
                        {completed.has(id) && <div className="ppd-credit"><CircleCheck size={13} /> {completed.get(id)} görev tamamladı</div>}
                    </div>
                </div>;
            })}
            {!team.members.length && <p className="ppd-note">Ekibe henüz üye atanmadı.</p>}
        </> : <p className="ppd-note">Ekip henüz belirlenmedi.</p>}
        {internal && data.panel?.length > 0 && <div className="ppd-panel">
            <b>Proje yöneticileri</b>
            {data.panel.map(id => <div key={id} className="ppd-note">{person(data, id)}</div>)}
        </div>}
    </aside>;
}

export function ProjectDetail({ item, data, run, edit, select, apply }) {
    const team = byId(data.teams, item.team);
    const internal = data.admin || item.private;
    const { total, done } = data.progress[item.id] || { total: 0, done: 0 };
    const proposals = data.proposals.filter(inProject(item.id));
    const updates = data.messages.filter(m => m.project === item.id && m.category === 'UPDATE');
    const applications = data.applications.filter(entry => (data.admin || data.me === entry.applicant)
        && (entry.project === item.id || proposals.some(p => p.id === entry.proposal)));
    const sections = [
        internal && {
            key: 'tasks', label: 'Görevler', icon: <ClipboardList size={16} />,
            children: <Tasks {...{ item, data, run, edit, team }} />,
        },
        {
            key: 'updates', label: 'Gelişmeler', icon: <BadgeCheck size={16} />,
            children: <>
                <h3>Proje güncellemeleri</h3>
                {!updates.length && <p className="ppd-note">{data.admin
                    ? 'Görüşmeler bölümünden şirket panosu için güncelleme paylaşabilirsin.'
                    : 'Henüz bir güncelleme paylaşılmadı.'}</p>}
                {updates.map(entry => <article className="ppd-entry" key={entry.id}>
                    <div className="ppd-note">{entry.author} · {formatIstanbulDate(entry.created_at)}</div>
                    <p>{entry.body}</p>
                </article>)}
            </>,
        },
        {
            key: 'releases', label: 'Sürümler', icon: <GitBranch size={16} />,
            children: <Releases {...{ item, data, run }} />,
        },
        {
            key: 'proposals', label: 'Öneriler', icon: <Lightbulb size={16} />,
            children: <>
                <h3>Fikirler ve revizyonlar</h3>
                {!proposals.length && <p className="ppd-note">İlk geliştirme önerisi senden gelebilir.</p>}
                {proposals.map(p => <div key={p.id} className="ppd-entry">
                    <button className="ppd-link" onClick={() => select('proposals', p.id)}>{p.title}</button>
                    <div className="ppd-note">{p.kind === 'REVISION' ? 'Revizyon' : p.kind === 'NEW' ? 'Proje fikri' : 'Geliştirme'} · {p.supports} destek</div>
                </div>)}
            </>,
        },
        internal && {
            key: 'conversation', label: 'Görüşmeler', icon: <MessagesSquare size={16} />,
            children: <Thread project={item.id} data={data} run={run} />,
        },
        applications.length > 0 && {
            key: 'applications', label: 'Başvurular', icon: <UserPlus size={16} />,
            children: applications.map(entry => <ApplicationRow key={entry.id} item={entry} data={data} run={run} select={select} />),
        },
    ].filter(Boolean);
    return <section className="ppd">
        <div className="ppd-spread">
            <div className="ppd-actions">
                <span className="ppd-pill" data-ok={item.status === 'DONE'}>{item.status === 'DONE' && <Check size={14} />}{projectStatus[item.status]}</span>
                {item.program_name && <span className="ppd-note">{item.program_name}</span>}
                {item.due_date && <span className="ppd-note"><CalendarDays size={14} /> Hedef {formatIstanbulDate(item.due_date)}</span>}
                {data.admin && <span className="ppd-note">{item.published
                    ? data.company ? 'Şirket panosu' : 'Şirket panosu için seçildi'
                    : 'Ekibe özel'}</span>}
            </div>
            {data.admin && <Button onClick={() => edit('projects', item)} icon={<Pencil size={15} />}>Projeyi düzenle</Button>}
        </div>
        <h2>{item.title}</h2>
        <p className="ppd-purpose">{item.purpose}</p>
        <div className="ppd-metrics">
            <div className="ppd-spread"><b>{total ? done + ' / ' + total + ' görev tamamlandı' : 'Henüz görev yok'}</b>
                {total > 0 && <b>%{Math.round(done * 100 / total)}</b>}</div>
            <progress aria-label="Tamamlanan görevler" value={done} max={total || 1} />
        </div>
        <ProjectActions {...{ item, data, team, apply, edit }} />
        <div className="ppd-grid">
            <Tabs key={item.id} items={sections} tabBarGutter={20} />
            <Team {...{ team, data, item, select, edit }} />
        </div>
    </section>;
}
