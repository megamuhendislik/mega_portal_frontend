import { useState } from 'react';
import { Boxes, CheckCheck, Heart, PencilLine, Plus, Search, UsersRound, UserPlus } from 'lucide-react';
import { byId, initials, labels, matching, memberRoles, nameOf } from './board';
import { hasPendingJoin } from './joinRequests';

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
                {nameOf(data, id)}<small>{memberRoles(item, id) || 'Ekip üyesi'}</small>
            </span>)}
            {item.members.length > 4 && <small>+{item.members.length - 4} kişi daha</small>}
            {!item.members.length && <small>Henüz üye yok</small>}
        </span>
    </>;
}

export function TeamDetail({ data, item, edit, select, apply }) {
    const project = data.projects.find(p => p.team === item.id);
    const joining = project && hasPendingJoin(data, {project:project.id});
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
                <span>{memberRoles(item, id) || 'Ekip üyesi'}</span>
            </div>;
        })}</div>
        {!item.members.length && <p>Henüz ekip üyesi yok.</p>}
        {project && data.me && !item.members.includes(data.me) &&
            <button className="pp-main" disabled={joining} onClick={() => apply({kind:'JOIN',project:project.id})}>
                <UserPlus size={17}/>{joining ? 'Başvurun onay bekliyor' : 'Ekibe başvur'}
            </button>}
    </article>;
}

export function Teams({data, select, edit}) {
    const [search, setSearch] = useState('');
    const teams = matching(data, 'teams', search);
    const mine = data.me ? data.teams.filter(team => team.members.includes(data.me)) : [];
    const tasks = data.tasks.filter(t => t.assignee === data.me && t.status === 'DONE').length;
    const ideas = data.me ? data.proposals.filter(p => p.authors?.includes(data.me)) : [];
    const supports = ideas.reduce((n, p) => n + p.supports, 0);
    const accepted = ideas.filter(p => p.status === 'ACCEPTED').length;
    return <section className="pp-team-list">
        <div className="pp-row">
            <label className="pp-search"><Search size={17}/>
                <input type="search" aria-label="Ekip, kişi veya rol ara" placeholder="Ekip, kişi veya rol ara"
                    value={search} onChange={e => setSearch(e.target.value)}/>
            </label>
            {data.admin && <button className="pp-main" onClick={() => edit('teams')}><Plus size={16}/>Yeni ekip</button>}
        </div>
        {!!mine.length && <div className="pp-recognition">
            <CheckCheck size={17}/><strong>{mine.length} ekipte yer alıyorsun</strong>
            {tasks > 0 && <span>{tasks} görev tamamladın</span>}
        </div>}
        {!!ideas.length && <div className="pp-recognition">
            <Heart size={17}/><strong>Katkıların</strong><span>{ideas.length} öneri</span>
            <span>{supports} destek</span><span>{accepted} kabul</span>
        </div>}
        {teams.map(item => <button key={item.id} id={'pp-board-teams-' + item.id} className="pp-team-card"
            onClick={() => select('teams', item.id)}>
            <TeamCard data={data} item={item}/>
        </button>)}
        {!teams.length && <div className="pp-empty" role="status">
            <UsersRound size={26}/>{search ? 'Eşleşen ekip bulunamadı.' : 'Henüz ekip oluşturulmadı.'}
            {search && <button className="pp-clear" onClick={() => setSearch('')}>Aramayı temizle</button>}
        </div>}
    </section>;
}
