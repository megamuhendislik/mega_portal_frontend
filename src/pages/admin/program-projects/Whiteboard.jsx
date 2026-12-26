import { useMemo, useRef } from 'react';
import {
    ArrowDown, ArrowUpRight, Building2, CalendarDays, CheckCircle2, CircleDashed, CirclePause, CodeXml, FlaskConical, Folder,
    GitBranch, Images, Lightbulb, MessageCircle, Plus, Search, SearchX, ThumbsUp, UsersRound, X,
} from 'lucide-react';
import { formatIstanbulDate } from '../../../utils/dateUtils';
import { byId, departmentNames, initials, labels, matching, memberRoles, nameOf, noteId, orderProjects, progressFor, projectScreens, projectVersion, proposalKinds } from './board';
import BoardFilters from './BoardFilters';
import { ProjectScreen } from './ProjectScreen';
import './Whiteboard.css';

const lanes = {
    projects: {
        title: 'Projeler', icon: Folder, action: 'Yeni proje',
        hint: 'Mevcut bir uygulamayı veya yeni bir projeyi panoya ekle.',
    },
    proposals: {
        title: 'Öneriler', icon: Lightbulb, action: 'Yeni fikir ekle',
        hint: 'Yeni bir proje öner veya kullandığın bir uygulama için geliştirme iste.',
    },
};
const statusIcons = { PLANNED: CircleDashed, ACTIVE: CodeXml, TESTING: FlaskConical, DONE: CheckCircle2, PAUSED: CirclePause };
const resolved = new Set(['DONE', 'ACCEPTED', 'DECLINED']);

function CardTeam({team, data, project}) {
    const members = team?.members || [];
    const departments = departmentNames(data, project);
    return <span className="pp-project-team">
        {!!departments.length && <span className="pp-card-departments">
            <Building2 size={16} aria-hidden="true"/>
            <span>{departments.join(' · ')}</span>
        </span>}
        <span className="pp-team-name">
            <UsersRound size={16} aria-hidden="true"/>
            <b>{team?.name || 'Ekip atanmadı'}</b>
            {team && <span>{members.length} kişi</span>}
        </span>
        {!!members.length && <span className="pp-team-people">
            {members.slice(0, 6).map(id => {
                const name = nameOf(data, id);
                const roles = memberRoles(team, id);
                return <span key={id}>
                    <span className="pp-initials" aria-hidden="true">{initials(name)}</span>
                    <span>{name}{roles && <small>{roles}</small>}</span>
                </span>;
            })}
            {members.length > 6 && <span>+{members.length - 6} kişi daha</span>}
        </span>}
    </span>;
}

function ProjectNote({item, data, list}) {
    const {total, done, percent} = progressFor(item, data.progress);
    const team = byId(data.teams, item.team);
    const screens = list ? [] : projectScreens(data, item.id);
    const version = projectVersion(item, data.releases);
    const Icon = statusIcons[item.status] || CircleDashed;
    return <>
        <span className="pp-note-head">
            <b><Icon size={15}/>{labels[item.status]}</b>
            {version.label && <span title={data.admin && item.version_override ? 'Atölye’de elle ayarlandı' : undefined}>
                <GitBranch size={14} aria-hidden="true"/>{version.label}
            </span>}
            {item.due_date && <time dateTime={item.due_date} title="Hedef tarih">
                <CalendarDays size={13}/>{formatIstanbulDate(item.due_date)}
            </time>}
            <ArrowUpRight className="pp-open" size={18} aria-hidden="true"/>
        </span>
        <strong>{item.title}</strong>
        {!!screens.length && <span className="pp-snapshot" aria-hidden="true">
            <ProjectScreen key={screens[0].id} file={screens[0]}/>
            <span className="pp-screen-count"><Images size={14}/>{screens.length}</span>
        </span>}
        {item.purpose && <span className="pp-note-body">{item.purpose}</span>}
        {(data.admin || item.private) && (!!total || item.status !== 'DONE' || !version.label) && <span className="pp-note-extra">
            {total ? <>
                <span>{done}/{total} görev</span>
                <progress value={done} max={total} aria-label="Tamamlanan görevler"/>
                <span>%{percent}</span>
            </> : 'Henüz görev yok'}
        </span>}
        <CardTeam team={team} data={data} project={item}/>
    </>;
}

function ProposalNote({item, data, replies}) {
    const project = byId(data.projects, item.project);
    return <>
        <span className="pp-note-head">
            <b>{proposalKinds[item.kind]}</b>
            <span className="pp-idea-state">{labels[item.status]}</span>
        </span>
        <strong>{item.title}</strong>
        <span className="pp-note-body">{item.description}</span>
        {project && <span className="pp-note-extra"><Folder size={14}/><span>{project.title}</span></span>}
        <span className="pp-note-foot">
            {item.private && !!item.authors?.length &&
                <span className="pp-signature">{item.authors.map(id => nameOf(data, id)).join(', ')}</span>}
            <span className="pp-note-reactions">
                <span title="Destek" aria-label={item.supports + ' destek'}><ThumbsUp size={14}/>{item.supports}</span>
                {item.private && <span title="Mesajlar" aria-label={replies + ' mesaj'}><MessageCircle size={14}/>{replies}</span>}
            </span>
        </span>
    </>;
}

function NewIdeaButton({edit}) {
    return <button type="button" className="pp-alt pp-new-idea" onClick={() => edit('proposals')}>
        <Lightbulb size={16} aria-hidden="true"/>{lanes.proposals.action}
    </button>;
}

function Lane({kind, data, items, edit, select, reset, headerRef, messageCounts, list}) {
    const {title, icon: Icon, hint} = lanes[kind];
    const projects = kind === 'projects';
    const Note = projects ? ProjectNote : ProposalNote;
    const empty = !data[kind].length;
    const heading = 'pp-board-' + kind;
    return <section className="pp-lane" data-lane={kind} aria-labelledby={heading}>
        <header ref={headerRef} tabIndex={-1}>
            <h2 id={heading} className="pp-section-heading"><Icon size={20} aria-hidden="true"/>{title}</h2>
            <span className="pp-count">{items.length}</span>
            {projects && <div className="pp-create">
                {data.admin && <button type="button" className="pp-main" onClick={() => edit('projects')}>
                    <Plus size={17}/>{lanes.projects.action}
                </button>}
                <NewIdeaButton edit={edit}/>
            </div>}
        </header>
        {!projects && <div className="pp-idea-prompt">
            <span>{hint}</span>
            <NewIdeaButton edit={edit}/>
        </div>}
        {empty && projects && <div className="pp-invite">
            {!list && <Folder size={30} strokeWidth={1.6} aria-hidden="true"/>}
            <span>{data.admin ? hint : 'Henüz yayımlanmış proje yok. Yeni bir fikir önererek başlayabilirsin.'}</span>
            {data.admin && <button type="button" className="pp-clear" onClick={() => edit('projects')}>
                <Plus size={15}/>İlk projeyi ekle
            </button>}
        </div>}
        {!!items.length && <div className="pp-notes">
            {items.map(item => <button type="button" key={item.id} className="pp-note"
                data-status={item.status} id={noteId(kind, item.id)} onClick={() => select(kind, item.id)}>
                <Note item={item} data={data} list={list} replies={messageCounts?.get(item.id) || 0}/>
            </button>)}
        </div>}
        {!empty && !items.length && <div className="pp-no-notes">
            <SearchX size={24}/>Eşleşen {projects ? 'proje' : 'öneri'} yok.
            <button type="button" className="pp-clear" onClick={reset}>Filtreleri temizle</button>
        </div>}
    </section>;
}

export default function Whiteboard({data, edit, select, filters = {}, setFilters, controls}) {
    const proposalHeading = useRef(null);
    const messageCounts = useMemo(() => {
        const counts = new Map();
        for (const {proposal} of data.messages) {
            if (proposal) counts.set(proposal, (counts.get(proposal) || 0) + 1);
        }
        return counts;
    }, [data.messages]);
    const { search = '', openOnly = false, order, projects: projectStatus, proposals: proposalStatus } = filters;
    const hasCards = !!(data.projects.length || data.proposals.length);
    const results = kind => matching(data, kind, search, filters[kind], filters).filter(item => !openOnly || !resolved.has(item.status));
    const projects = orderProjects(results('projects'), order, data.progress);
    const proposals = results('proposals');
    const common = {data, edit, select, list:filters.list, reset: () => setFilters({list:filters.list})};

    return <>
        <header className="pp-board-tools">
            {hasCards && <>
            <label className="pp-search">
                <Search size={17}/>
                <input type="search" placeholder="Proje, ekip veya kişi ara" aria-label="Panoda ara"
                    value={search} onChange={e => setFilters({...filters, search:e.target.value})}/>
            </label>
            <button type="button" className="pp-hide-done" aria-pressed={openOnly}
                onClick={() => setFilters({...filters, openOnly:!openOnly,
                    projects: resolved.has(projectStatus) ? '' : projectStatus,
                    proposals: resolved.has(proposalStatus) ? '' : proposalStatus})}>
                <span aria-hidden="true"/>Sonuçlananları gizle
            </button>
            {!!data.proposals.length && <button type="button" className="pp-board-jump"
                onClick={() => {
                    const target = proposalHeading.current;
                    target.focus({preventScroll:true});
                    target.scrollIntoView({block:'start', behavior:'instant'});
                }}>
                Öneriler ({proposals.length}) <ArrowDown size={14}/>
            </button>}
            </>}
            {controls}
            {hasCards && <BoardFilters data={data} filters={filters} setFilters={setFilters}/>}
            {hasCards && (search.trim() || openOnly || projectStatus || proposalStatus || order || filters.department || filters.team) && <div className="pp-board-results">
                <span role="status">{projects.length} proje, {proposals.length} öneri</span>
                <button type="button" className="pp-clear" onClick={common.reset}><X size={14}/>Sıfırla</button>
            </div>}
        </header>
        <div className="pp-whiteboard" data-list={!!filters.list}>
            <Lane {...common} kind="projects" items={projects}/>
            <Lane {...common} kind="proposals" items={proposals} headerRef={proposalHeading} messageCounts={messageCounts}/>
        </div>
    </>;
}
