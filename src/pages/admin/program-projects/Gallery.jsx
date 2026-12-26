import { Dropdown } from 'antd';
import {
    ArrowUpDown, Boxes, CalendarDays, CheckCheck, ChevronDown, ChevronRight, Heart,
    LayoutGrid, Lightbulb, List, LockKeyhole, MessageCircle, PencilLine, Plus, Search,
    SearchX, SlidersHorizontal, ThumbsUp, UsersRound, UserPlus, X,
} from 'lucide-react';
import { formatIstanbulDate } from '../../../utils/dateUtils';
import { byId, initials, labels, matching, nameOf, orderProjects, progressFor } from './board';
import ProjectCover from './ProjectCover';

const statuses = {
    projects: ['PLANNED', 'ACTIVE', 'TESTING', 'DONE', 'PAUSED'],
    proposals: ['NEW', 'REVIEW', 'ACCEPTED', 'DECLINED'],
};
const sortLabels = { priority: 'Öncelik sırası', name: 'Proje adı', due: 'En yakın hedef tarihi', progress: 'En yüksek ilerleme' };
const ideas = {NEW: 'Yeni proje', IMPROVE: 'Geliştirme', REVISION: 'Revizyon'};
const searchLabels = {projects: 'Proje, ekip veya kişi ara', proposals: 'Fikir, proje veya kişi ara', teams: 'Ekip, kişi veya rol ara'};

function People({ data, team }) {
    const ids = team?.members || [];
    const names = ids.map(id => nameOf(data, id));
    return <span className="pp-people" title={names.join(', ')}>
        <span className="pp-faces">{names.slice(0, 3).map((name, i) =>
            <span key={ids[i]} aria-label={name}>{initials(name)}</span>)}
            {ids.length > 3 && <span>+{ids.length - 3}</span>}
            {!ids.length && <UsersRound size={17}/>}
        </span>
        <span className="pp-team-name">{team?.name || 'Ekip atanmadı'}</span>
    </span>;
}

function ProjectCard({data, item, list}) {
    const {total, done, percent} = progressFor(item, data.progress);
    return <>
        {!list && <ProjectCover id={item.id} title={item.title}/>}
        <span className="pp-pill">{labels[item.status]}</span>
        <span className="pp-summary">
            <strong>{item.title}</strong>
            <span>{item.purpose}</span>
        </span>
        <span className="pp-meter">
            {total ? <>
                <span className="pp-row">
                    <span>{done}/{total} görev tamamlandı</span>
                    <b>%{percent}</b>
                </span>
                <progress value={done} max={total} aria-label="Tamamlanan görevler"/>
            </> : <span>{item.status === 'DONE' ? 'Kullanıma hazır' : 'Henüz görev atanmadı'}</span>}
        </span>
        <People data={data} team={byId(data.teams, item.team)}/>
        {item.due_date && <span className="pp-due" title="Hedef tarih">
            <CalendarDays size={14}/><time dateTime={item.due_date}>{formatIstanbulDate(item.due_date)}</time>
        </span>}
        {list && <ChevronRight className="pp-go" size={17}/>}
    </>;
}

function IdeaCard({ data, item }) {
    const replies = data.messages.filter(m => m.proposal === item.id);
    return <>
        <span className="pp-row">
            <span className="pp-kind"><Lightbulb size={17}/>{ideas[item.kind]}</span>
            <span className="pp-pill">{labels[item.status]}</span>
        </span>
        <span className="pp-summary"><strong>{item.title}</strong><span>{item.description}</span></span>
        {item.project && <small>{byId(data.projects, item.project)?.title}</small>}
        {item.authors?.length > 0 && <small>{item.authors.map(id => nameOf(data, id)).join(', ')}</small>}
        <span className="pp-row pp-meta">
            <span><ThumbsUp size={15}/>{item.supports} destek</span>
            {item.private && <span><MessageCircle size={15}/>{replies.length} mesaj</span>}
            <span>{item.published ? data.company ? 'Paylaşıldı' : 'Panoya seçildi' : <><LockKeyhole size={14}/>Özel</>}</span>
        </span>
    </>;
}

function TeamCard({ data, item }) {
    const project = data.projects.find(p => p.team === item.id);
    return <>
        <span className="pp-row">
            <span className="pp-kind"><UsersRound size={17}/>{item.members.length} üye</span>
            {project && <span className="pp-pill" data-status={project.status}>{labels[project.status]}</span>}
        </span>
        <span className="pp-summary"><strong>{item.name}</strong><span>{project?.title || 'Proje atanmadı'}</span></span>
        <span className="pp-roster">
            {item.members.slice(0, 4).map(id => <span className="pp-row" key={id}>
                {nameOf(data, id)}<small>{[id === item.lead && 'Lider', item.roles[id]].filter(Boolean).join(' · ') || 'Ekip üyesi'}</small>
            </span>)}
            {item.members.length > 4 && <small>+{item.members.length - 4} kişi daha</small>}
            {!item.members.length && <small>Henüz üye yok</small>}
        </span>
    </>;
}

export function TeamDetail({ data, item, edit, select, apply }) {
    const project = data.projects.find(p => p.team === item.id);
    return <article className="pp-team-detail">
        <div className="pp-row">
            <h2>{item.name}</h2>
            {data.admin && <button className="pp-alt" onClick={() => edit('teams', item)}><PencilLine size={16}/>Ekibi düzenle</button>}
        </div>
        {project ? <button className="pp-alt" onClick={() => select('projects', project.id)}><Boxes size={17}/>{project.title}</button>
            : data.admin && <button className="pp-alt" onClick={() => edit('projects', {team:item.id})}><Plus size={17}/>Yeni proje</button>}
        <div className="pp-roster">{item.members.map(id => {
            const person = byId(data.people, id);
            return <div key={id}>
                <span className="pp-faces"><span>{initials(nameOf(data, id))}</span></span>
                <div>{nameOf(data, id)}<small>{person?.department}</small></div>
                <span>{[id === item.lead && 'Ekip lideri', item.roles[id]].filter(Boolean).join(' · ') || 'Ekip üyesi'}</span>
            </div>;
        })}</div>
        {!item.members.length && <p>Henüz ekip üyesi yok.</p>}
        {project && data.me && !item.members.includes(data.me) &&
            <button className="pp-main" onClick={() => apply({kind:'JOIN',project:project.id})}><UserPlus size={17}/>Ekibe başvur</button>}
    </article>;
}

function Contribution({data, kind}) {
    if (!data.me) return null;
    const mine = data.proposals.filter(idea => idea.authors?.includes(data.me));
    const supports = mine.reduce((n, idea) => n + idea.supports, 0);
    const approved = mine.filter(idea => idea.status === 'ACCEPTED').length;
    const tasks = data.tasks.filter(task => task.assignee === data.me && task.status === 'DONE').length;
    const teams = data.teams.filter(team => team.members.includes(data.me)).length;
    if (kind === 'proposals' && mine.length) return <div className="pp-recognition">
        <Heart size={17}/><strong>Katkıların</strong><span>{mine.length} öneri</span>
        <span>{supports} destek</span><span>{approved} öneri kabul edildi</span>
    </div>;
    if (kind === 'teams' && teams) return <div className="pp-recognition">
        <CheckCheck size={17}/><strong>{teams} ekipte yer alıyorsun</strong>
        {tasks > 0 && <span>{tasks} görev tamamladın. Emeğine sağlık!</span>}
    </div>;
    return null;
}

function ProjectTools({ filters, update, admin }) {
    const { order = 'priority', list = false } = filters;
    const options = Object.entries(sortLabels).map(([key, label]) => ({
        key, label: !admin && key === 'priority' ? 'Varsayılan sıra' : label,
    }));
    return <>
        <Dropdown trigger={['click']} menu={{
            items: options, selectable: true, selectedKeys: [order], onClick: ({key}) => update({order: key}),
        }}>
            <button className="pp-alt pp-order" data-active={order !== 'priority'} aria-label="Projeleri sırala"
                title={options.find(option => option.key === order).label}>
                <ArrowUpDown size={16}/><span>{order === 'priority' ? 'Sırala' : sortLabels[order]}</span>
            </button>
        </Dropdown>
        <div role="group" aria-label="Proje görünümü" className="pp-view">
            <button aria-pressed={!list} aria-label="Kart görünümü" title="Kart görünümü"
                onClick={() => update({list: false})}><LayoutGrid size={17}/></button>
            <button aria-pressed={list} aria-label="Liste görünümü" title="Liste görünümü"
                onClick={() => update({list: true})}><List size={18}/></button>
        </div>
    </>;
}

const cards = {projects: ProjectCard, proposals: IdeaCard, teams: TeamCard};
const empty = {
    projects: ['İlk projeni oluştur', 'Projenin amacını yaz. Ekibi ve görevleri daha sonra da ekleyebilirsin.'],
    proposals: ['İlk fikrini paylaş', 'Hangi işin kolaylaşmasını istediğini bir örnekle anlat.'],
    teams: ['İlk ekibini kur', 'Bir ekip adı belirle, üyeleri seç ve rollerini paylaş.'],
};

export default function Gallery({kind, data, edit, select, filters, setFilters}) {
    const {search = '', status = '', order, list = false} = filters;
    const update = changes => setFilters({...filters, ...changes});
    const results = matching(data, kind, search, status);
    const items = kind === 'projects' ? orderProjects(results, order, data.progress) : results;
    const Card = cards[kind];
    const canCreate = data.admin || kind === 'proposals';
    const create = <button className="pp-main" onClick={() => edit(kind)}>
        {kind === 'proposals' ? <Lightbulb size={17}/> : <Plus size={18}/>}
        {{teams:'Yeni ekip', projects:'Yeni proje', proposals:'Fikir öner'}[kind]}
    </button>;
    const showFilters = data[kind].length > 0;
    const suggest = kind === 'projects' && <button className={data.admin ? 'pp-alt' : 'pp-main'} onClick={() => edit('proposals')}>
        <Lightbulb size={17}/>Fikir öner</button>;
    const filtered = !!(status || search.trim() || order && order !== 'priority');
    if (!showFilters) return <div className="pp-empty" role="status">
        <ProjectCover id={kind === 'projects' ? 3 : kind === 'teams' ? 4 : 1}/>
        {canCreate ? <>
            <strong>{empty[kind][0]}</strong><p>{empty[kind][1]}</p>
            <div className="pp-row">{suggest}{create}</div>
        </> : <>
            <strong>{kind === 'projects' ? 'Henüz proje paylaşılmadı' : 'Henüz ekip kurulmadı'}</strong>
            {suggest}
        </>}
    </div>;
    return <>
        <div className="pp-tools">
            <label className="pp-search"><Search size={17}/>
                <input type="search" placeholder={searchLabels[kind]} aria-label={searchLabels[kind]}
                    value={search} onChange={e => update({search:e.target.value})}/>
            </label>
            {statuses[kind] && <label className="pp-status" data-active={!!status}>
                <SlidersHorizontal size={16}/><span>{labels[status] || 'Tüm durumlar'}</span><ChevronDown size={14}/>
                <select value={status} aria-label="Durum filtresi" onChange={e => update({status:e.target.value})}>
                    <option value="">Tüm durumlar</option>
                    {statuses[kind].map(key => <option key={key} value={key}>{labels[key]}</option>)}
                </select>
            </label>}
            {kind === 'projects' && <ProjectTools {...{filters, update, admin:data.admin}}/>}
            <div className="pp-create">{suggest}{canCreate && create}</div>
        </div>
        {filtered && items.length > 0 && <div className="pp-filter-info">
            <span role="status">{items.length} sonuç</span>
            {status && <span>{labels[status]}</span>}
            {order && order !== 'priority' && <span>{sortLabels[order]}</span>}
            <button className="pp-clear" onClick={() => setFilters({list})}><X size={14}/>Sıfırla</button>
        </div>}
        <Contribution data={data} kind={kind}/>
        {items.length > 0 && <div className={list ? 'pp-list' : 'pp-gallery'} data-kind={kind}>
            {items.map(item => <button key={item.id} data-status={item.status} className="pp-card"
                onClick={() => select(kind, item.id)}>
                <Card data={data} item={item} list={list}/>
            </button>)}
        </div>}
        {!items.length && <div className="pp-empty" role="status">
            <SearchX size={30}/>
            <strong>Eşleşen kayıt bulunamadı</strong>
            <button className="pp-alt" onClick={() => update({search:'', status:''})}>Filtreleri temizle</button>
        </div>}
    </>;
}
