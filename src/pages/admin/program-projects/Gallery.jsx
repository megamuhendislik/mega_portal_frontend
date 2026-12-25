import { useState } from 'react';
import {
    BadgeCheck, Boxes, CheckCheck, Heart, CircleDashed, CodeXml, FlaskConical, Lightbulb, LockKeyhole, MessageCircle,
    Pause, PencilLine, Plus, Search, ThumbsUp, UsersRound, UserPlus,
} from 'lucide-react';
import { byId, initials, labels, matching, nameOf, progressFor } from './board';

const icons = { DONE: BadgeCheck, PLANNED: CircleDashed, TESTING: FlaskConical, PAUSED: Pause, ACTIVE: CodeXml };
const ideas = {NEW: 'Yeni proje', IMPROVE: 'Geliştirme', REVISION: 'Revizyon'};

function People({ data, team }) {
    const ids = team?.members || [];
    const names = ids.map(id => nameOf(data, id));
    return <div className="pp-people">
        <div className="pp-faces">{names.slice(0, 3).map((name, i) =>
            <span key={ids[i]} title={name}>{initials(name)}</span>)}
            {ids.length > 3 && <span>+{ids.length - 3}</span>}
            {!ids.length && <UsersRound size={19}/>}
        </div>
        <div><strong>{team?.name || 'Ekip atanmadı'}</strong>
            <small>{names.join(', ') || (team ? 'Henüz üye yok' : 'Ekip kurulacak')}</small></div>
    </div>;
}

function ProjectCard({data, item}) {
    const Icon = icons[item.status] || Boxes;
    const {total, done, percent} = progressFor(item, data.progress);
    return <>
        <div className="pp-row">
            <span className="pp-symbol"><Icon size={22}/></span>
            <span className="pp-pill">{item.status === 'DONE' && <CheckCheck size={15}/>} {labels[item.status]}</span>
        </div>
        <h2>{item.title}</h2>
        <p>{item.purpose}</p>
        <div className="pp-cardbottom">
            <div className="pp-row pp-count">
                <span>{total ? done + ' / ' + total + ' görev tamamlandı' : item.status === 'DONE' ? 'Kullanıma hazır' : 'Henüz görev yok'}</span>
                {percent !== null && <strong>%{percent}</strong>}
            </div>
            {percent !== null && <progress value={done} max={total} aria-label="Tamamlanan görevler"/>}
            <People data={data} team={byId(data.teams, item.team)}/>
            {data.admin && <div className="pp-row pp-meta">
                <span>Öncelik sırası · {item.priority}</span>
                <span>{item.published ? (data.company ? 'Şirkete açık' : 'Pano için seçildi') : 'Ekibe özel'}</span>
            </div>}
        </div>
    </>;
}

function IdeaCard({ data, item }) {
    const replies = data.messages.filter(m => m.proposal === item.id);
    return <>
        <div className="pp-row"><span className="pp-kind"><Lightbulb size={17}/>{ideas[item.kind]}</span>
            <span className="pp-pill">{labels[item.status]}</span></div>
        <h2>{item.title}</h2><p>{item.description}</p>
        <div className="pp-cardbottom">
            {item.project && <small>{byId(data.projects, item.project)?.title}</small>}
            <div className="pp-row pp-meta">
                <span><ThumbsUp size={15}/>{item.supports} destek</span>
                {item.private && <span><MessageCircle size={15}/>{replies.length} ileti</span>}
                <span>{item.published ? data.company ? 'Paylaşıldı' : 'Pano için seçildi' : <><LockKeyhole size={14}/>Özel</>}</span>
            </div>
        </div>
    </>;
}

function TeamCard({ data, item }) {
    const project = data.projects.find(p => p.team === item.id);
    return <>
        <div className="pp-row"><span className="pp-kind"><UsersRound size={18}/>{item.members.length} üye</span>
            <span className="pp-pill">{project ? labels[project.status] : 'Yeni ekip'}</span></div>
        <h2>{project?.title || 'Proje bekliyor'}</h2>
        <People data={data} team={item}/>
        <div className="pp-roster">
            {item.members.map(id => <div key={id}>{nameOf(data, id)}
                <small>{[id === item.lead && 'Lider', item.roles[id]].filter(Boolean).join(' · ') || 'Ekip üyesi'}</small></div>)}
        </div>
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

const cards = {projects: ProjectCard, proposals: IdeaCard, teams: TeamCard};
const createLabels = {teams:'Yeni ekip', projects:'Yeni proje', proposals:'Fikir öner'};
export default function Gallery({kind, data, edit, select}) {
    const [search, setSearch] = useState('');
    const [status, setStatus] = useState('');
    const items = matching(data, kind, search, status);
    const Card = cards[kind];
    return <div>
        <div className="pp-tools">
            <label className="pp-search"><Search size={17}/>
                <input type="search" placeholder="Proje, ekip veya kişi ara" aria-label="Panoda ara"
                    value={search} onChange={e => setSearch(e.target.value)} />
            </label>
            {kind !== 'teams' && <select value={status} aria-label="Durum filtresi" onChange={e => setStatus(e.target.value)}>
                <option value="">Tüm durumlar</option>
                {Object.keys(labels).filter(k => (k in icons) === (kind === 'projects')).map(key =>
                    <option key={key} value={key}>{labels[key]}</option>)}
            </select>}
            {(data.admin || kind === 'proposals') && <button className="pp-main" onClick={() => edit(kind)}>
                <Plus size={17}/>{createLabels[kind]}</button>}
        </div>
        <Contribution data={data} kind={kind}/>
        <div className="pp-gallery">{items.map(item => <button key={item.id} data-status={item.status}
            className="pp-card" onClick={() => select(kind, item.id)}><Card data={data} item={item}/></button>)}</div>
        {!items.length && <div className="pp-empty"><Boxes size={32}/>
            {status || search ? 'Bu filtreyle eşleşen kayıt bulunamadı.' :
                {projects:'İlk proje oluşturulduğunda burada görünecek.', proposals:'Henüz öneri yok.', teams:'Henüz ekip yok.'}[kind]}
        </div>}
    </div>;
}
