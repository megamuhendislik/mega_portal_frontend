import { useEffect, useState } from 'react';
import {
    ArrowUpRight, CalendarDays, ChevronRight, FolderKanban, Lightbulb, LockKeyhole, MessageCircleQuestion, PencilLine, Plus, Search, UsersRound,
} from 'lucide-react';
import api from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import Editor from './Editor';
import Interview from './Interview';
import './projects.css';

const tabs = {
    interview: { label: 'Tasarım soruları', icon: MessageCircleQuestion },
    projects: { label: 'Projeler', icon: FolderKanban, add: 'Yeni proje', empty: 'Henüz proje yok.' },
    teams: { label: 'Ekipler', icon: UsersRound, add: 'Yeni ekip', empty: 'Henüz ekip yok.' },
    proposals: { label: 'Öneriler', icon: Lightbulb, add: 'Yeni öneri', empty: 'Henüz öneri yok.' },
};

const labels = {
    PLANNED: 'Planlandı', ACTIVE: 'Geliştiriliyor', TESTING: 'Testte', DONE: 'Tamamlandı', PAUSED: 'Beklemede',
    NEW: 'Yeni', REVIEW: 'İncelemede', ACCEPTED: 'Kabul edildi', DECLINED: 'Reddedildi',
};

const formatDate = new Intl.DateTimeFormat('tr-TR', { timeZone: 'Europe/Istanbul', dateStyle: 'long' });
const byId = (items, id) => items.find(x => x.id === id);
const lower = s => s.toLocaleLowerCase('tr-TR');

function Status({ value }) {
    return <span className="pp-status" data-status={value}>{labels[value]}</span>;
}

function Detail({ kind, item, data, edit, select }) {
    const team = kind === 'teams' ? item : byId(data.teams, item.team);
    const project = byId(data.projects, item.project);
    const linked = kind === 'teams'
        ? data.projects.filter(p => p.team === item.id)
        : data.proposals.filter(p => p.project === item.id);
    const members = team?.members.map(id => byId(data.people, id) ?? { id, name: 'Pasif üye' });
    return <article className="pp-detail">
        <div className="pp-row">
            {item.status ? <Status value={item.status} /> : <small>{members.length} üye</small>}
            <button className="pp-text" onClick={() => edit(kind, item)}><PencilLine size={15} /> Düzenle</button>
        </div>
        <h2>{item.title || item.name}</h2>
        {item.purpose && <p>{item.purpose}</p>}
        {item.description && <p>{item.description}</p>}
        {kind === 'projects' && <>
            <div className="pp-line"><CalendarDays size={17} />
                {item.due_date ? 'Hedef tarih ' + formatDate.format(new Date(item.due_date + 'T12:00:00+03:00')) : 'Hedef tarih belirlenmedi'}
            </div>
            {team ? <button className="pp-text" onClick={() => select('teams', team.id)}>
                <UsersRound size={17} /> {team.name} <ArrowUpRight size={15} />
            </button> : <button className="pp-text" onClick={() => edit(kind, item)}>Sorumlu ekip ata</button>}
        </>}
        {team && <div className="pp-members">
            {members.map(person => <div key={person.id}>
                <span aria-hidden="true">{person.name.split(' ').slice(0,2).map(word => word[0]).join('')}</span>
                {person.name}<small>{team.lead === person.id ? 'Ekip lideri' : person.department}</small>
            </div>)}
            {!members.length && <button className="pp-text" onClick={() => edit('teams', team)}>Ekibe üye ekle</button>}
        </div>}
        {kind === 'proposals' ? <>
            <h3>İlgili proje</h3>
            {project ? <button className="pp-text" onClick={() => select('projects', project.id)}>{project.title}<ArrowUpRight size={16} /></button>
                : <small>Yeni proje fikri</small>}
            <h3>Yönetici notu</h3>
            <p>{item.note || 'Henüz bir not eklenmedi.'}</p>
            <button className="pp-text" onClick={() => edit(kind, item)}>Öneriyi değerlendir <ChevronRight size={16} /></button>
        </> : <>
            <h3>{kind === 'teams' ? 'Ekibin projeleri' : 'Projeye gelen öneriler'}</h3>
            {linked.map(p => <button className="pp-relation" key={p.id}
                onClick={() => select(kind === 'teams' ? 'projects' : 'proposals', p.id)}>{p.title}<ChevronRight size={16} /></button>)}
            {!linked.length && <small>{kind === 'teams' ? 'Bu ekibe henüz proje atanmadı.' : 'Bu projeye henüz öneri gelmedi.'}</small>}
            <button className="pp-text pp-add-linked" onClick={() => kind === 'teams'
                ? edit('projects', { team: item.id }) : edit('proposals', { project: item.id })}>
                <Plus size={16} /> {kind === 'teams' ? 'Ekibe proje ekle' : 'Bu projeye öneri ekle'}
            </button>
        </>}
    </article>;
}

function Board({ kind, data, selectedId, select, edit }) {
    const [term, setTerm] = useState('');
    const matching = data[kind].filter(item => {
        const texts = [item.title, item.name, item.purpose, item.description, labels[item.status],
            byId(data.teams, item.team)?.name, byId(data.projects, item.project)?.title,
            ...(item.members || []).map(id => byId(data.people, id)?.name)];
        return lower(texts.filter(Boolean).join(' ')).includes(lower(term.trim()));
    });
    const current = byId(matching, selectedId) || matching[0];
    return <section className="pp-board" aria-label={tabs[kind].label}>
        <div className="pp-row pp-tools">
            <label className="pp-search"><Search size={17} /><input type="search" aria-label="Listede ara" placeholder="Listede ara"
                value={term} onChange={e => setTerm(e.target.value)} /></label>
            <button className="pp-primary" onClick={() => edit(kind, null)}><Plus size={17} />{tabs[kind].add}</button>
        </div>
        {!current ? <p className="pp-empty">{term ? 'Aramanla eşleşen kayıt yok.' : tabs[kind].empty}</p> :
            <div className="pp-split">
                <div className="pp-list">{matching.map(item => <button key={item.id} aria-pressed={current.id === item.id}
                    onClick={() => select(kind, item.id)}>
                    <span><strong>{item.title || item.name}</strong>
                        <small>{kind === 'projects' ? byId(data.teams, item.team)?.name || 'Ekip atanmadı'
                            : kind === 'teams' ? item.members.length + ' üye'
                                : byId(data.projects, item.project)?.title || 'Yeni proje fikri'}</small>
                    </span>
                    {item.status && <Status value={item.status} />}<ChevronRight size={16} />
                </button>)}</div>
                <Detail {...{kind, data, select, edit}} item={current} />
            </div>}
    </section>;
}

export default function ProgramProjects() {
    const { user } = useAuth();
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [attempt, setAttempt] = useState(0);
    const [tab, setTab] = useState('interview');
    const [selected, setSelected] = useState(null);
    const [editor, setEditor] = useState(null);
    const [saved, setSaved] = useState('');

    useEffect(() => {
        const controller = new AbortController();
        api.get('/program-projects/', { signal: controller.signal }).then(response => {
            if (!controller.signal.aborted) setData(response.data);
        }).catch(err => {
            if (!controller.signal.aborted) setError(err.response?.status === 403
                ? 'Bu sayfayı yalnızca sistem yöneticileri açabilir.' : 'Proje bilgileri yüklenemedi.');
        });
        return () => controller.abort();
    }, [attempt]);

    function select(kind, id = null) {
        setTab(kind);
        setSelected(id);
        setSaved('');
    }

    function edit(kind, item) {
        setEditor({ kind, item });
        setSaved('');
    }

    async function save(payload) {
        const { kind, item } = editor;
        const url = '/program-' + kind + '/';
        let record;
        try {
            const response = item?.id ? await api.patch(url + item.id + '/', payload) : await api.post(url, payload);
            record = response.data;
        } catch (e) {
            const fields = e.response?.data;
            const hint = fields && typeof fields === 'object' && Object.values(fields).flat().find(v => typeof v === 'string');
            throw new Error(hint || 'Değişiklik kaydedilemedi. Bağlantını kontrol edip tekrar dene.');
        }
        setData(old => ({ ...old, [kind]: item?.id
            ? old[kind].map(v => v.id === record.id ? record : v)
            : [record, ...old[kind]] }));
        select(kind, record.id);
        setSaved(item?.id ? 'Değişiklikler kaydedildi.' : 'Kayıt oluşturuldu.');
        setEditor(null);
    }

    return <div className="pp">
        <header className="pp-row pp-heading"><h1>{tab === 'interview' ? 'Proje sayfasını tasarlayalım' : tabs[tab].label}</h1>
            <span><LockKeyhole size={14} /> Yalnızca admin</span>
        </header>
        {!data ? <div className="pp-empty" role="status">
            {error || 'Projeler yükleniyor…'}
            {error && <button className="pp-text" onClick={() => { setError(''); setAttempt(a => a + 1); }}>Yeniden dene</button>}
        </div> : <>
            <nav aria-label="Proje bölümleri" className="pp-tabs">{Object.entries(tabs).map(([kind, { icon: Icon, label }]) =>
                <button key={kind} aria-current={tab === kind ? 'page' : undefined} onClick={() => select(kind)}>
                    <Icon size={17} /> {label}{kind !== 'interview' && <span>{data[kind].length}</span>}
                </button>)}</nav>
            <div hidden={tab !== 'interview'}><Interview storageKey={'mp.projects.v1.' + user.id}
                openExample={() => select('projects')} /></div>
            {saved && <p className="pp-saved" role="status">{saved}</p>}
            {tab !== 'interview' && <Board key={tab + saved} data={data} kind={tab} selectedId={selected} select={select} edit={edit} />}
            {editor && <Editor {...editor} data={data} onClose={() => setEditor(null)} onSave={save} />}
        </>}
    </div>;
}
