import { useMemo, useRef } from 'react';
import {
    ArrowDown, CalendarDays, CheckCircle2, CircleDashed, CirclePause, CodeXml, FlaskConical, Folder,
    MessageCircle, Plus, Search, SearchX, ThumbsUp, UsersRound, X,
} from 'lucide-react';
import { formatIstanbulDate } from '../../../utils/dateUtils';
import { byId, initials, labels, matching, nameOf, noteId, orderProjects, progressFor, projectScreens, proposalKinds } from './board';
import { ProjectScreen } from './ProjectScreen';
import { Sketch } from './BoardDrawings';
import '@fontsource-variable/caveat';
import './Whiteboard.css';

const lanes = {
    projects: {
        title: 'Projeler', action: 'Yeni proje',
        hint: 'Mevcut bir uygulamayı veya yeni bir projeyi doğrudan panoya ekle.',
    },
    proposals: {
        title: 'Öneriler', action: 'Yeni öneri',
        hint: 'Yeni bir proje, geliştirme veya revizyon fikrini incelemeye gönder.',
    },
};
const statusIcons = { PLANNED: CircleDashed, ACTIVE: CodeXml, TESTING: FlaskConical, DONE: CheckCircle2, PAUSED: CirclePause };
const resolved = new Set(['DONE', 'ACCEPTED', 'DECLINED']);

function Signature({data, ids = [], teamName}) {
    const names = ids.map(id => nameOf(data, id));
    return <span className={teamName ? 'pp-project-team' : 'pp-signature'} title={names.join(', ') || teamName}>
        <span className="pp-faces" aria-hidden="true">
            {names.slice(0, 2).map((name, i) => <span key={ids[i]}>{initials(name)}</span>)}
            {names.length > 2 && <span>+{names.length - 2}</span>}
            {!names.length && <UsersRound size={15}/>}
        </span>
        {teamName ? <span><small>Ekip</small><b>{teamName}</b></span> : <span>{names.join(', ')}</span>}
    </span>;
}

function ProjectNote({item, data, list}) {
    const {total, done, percent} = progressFor(item, data.progress);
    const team = byId(data.teams, item.team);
    const screens = list ? [] : projectScreens(data, item.id);
    const release = item.status === 'DONE' && data.releases?.find(r => r.project === item.id && r.technical_approval);
    const Icon = statusIcons[item.status] || CircleDashed;
    return <>
        <span className="pp-note-head">
            <b><Icon size={15}/>{labels[item.status]}</b>
            {item.due_date && <time dateTime={item.due_date} title="Hedef tarih">
                <CalendarDays size={13}/>{formatIstanbulDate(item.due_date)}
            </time>}
        </span>
        <strong>{item.title}</strong>
        {!!screens.length && <span className="pp-snapshot" aria-hidden="true">
            <ProjectScreen key={screens[0].id} file={screens[0]}/>
        </span>}
        <Signature data={data} ids={team?.members} teamName={team?.name || 'Ekip atanmadı'}/>
        <span className="pp-note-extra">
            {total ? <>
                <span>{done}/{total} görev</span>
                <progress value={done} max={total} aria-label="Tamamlanan görevler"/>
                <span>%{percent}</span>
            </> : release ? <><span>Sürüm {release.version}</span>{!!team?.members.length &&
                <span>· {team.members.length} kişi</span>}</> : 'Henüz görev yok'}
        </span>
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
            {item.private && !!item.authors?.length && <Signature data={data} ids={item.authors}/>}
            <span className="pp-note-reactions">
                <span title="Destek" aria-label={item.supports + ' destek'}><ThumbsUp size={14}/>{item.supports}</span>
                {item.private && <span title="Mesajlar" aria-label={replies + ' mesaj'}><MessageCircle size={14}/>{replies}</span>}
            </span>
        </span>
    </>;
}

function Lane({kind, data, items, edit, select, reset, headerRef, messageCounts, list}) {
    const {title, action, hint} = lanes[kind];
    const Note = kind === 'projects' ? ProjectNote : ProposalNote;
    const empty = !data[kind].length;
    const create = () => edit(kind);
    const heading = 'pp-board-' + kind;
    return <section className="pp-lane" data-lane={kind} aria-labelledby={heading}>
        <header ref={headerRef} tabIndex={-1}>
            <h2 id={heading}>{title}</h2>
            {!empty && <>
                <span className="pp-count">{items.length}</span>
                <button type="button" className="pp-add" onClick={create}><Plus size={16}/>{action}</button>
            </>}
        </header>
        {empty ? <button type="button" className="pp-paper pp-invite" aria-label={action}
            aria-describedby={heading + '-hint'} onClick={create}>
            <Sketch project={kind === 'projects'}/>
            <span id={heading + '-hint'}>{kind === 'projects' && !data.admin
                ? 'Projenin adını ve amacını yaz. Ekibin otomatik oluşturulur.' : hint}</span>
            <span className="pp-add"><Plus size={18}/>{action}</span>
        </button> : items.length ? <div className="pp-notes">
            {items.map(item => <button type="button" key={item.id} className="pp-paper pp-note"
                data-status={item.status} id={noteId(kind, item.id)} onClick={() => select(kind, item.id)}>
                <Note item={item} data={data} list={list} replies={messageCounts?.get(item.id) || 0}/>
            </button>)}
        </div> : <div className="pp-no-notes">
            <SearchX size={24}/>Eşleşen {kind === 'projects' ? 'proje' : 'öneri'} yok.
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
    const results = kind => matching(data, kind, search, filters[kind]).filter(item => !openOnly || !resolved.has(item.status));
    const projects = orderProjects(results('projects'), order, data.progress);
    const proposals = results('proposals');
    const common = {data, edit, select, reset: () => setFilters({})};

    return <>
        <header className="pp-board-tools">
            {hasCards && <>
            <label className="pp-search">
                <Search size={17}/>
                <input type="search" placeholder="Panoda ara" aria-label="Panoda ara"
                    value={search} onChange={e => setFilters({...filters, search:e.target.value})}/>
            </label>
            <button type="button" className="pp-hide-done" aria-pressed={openOnly}
                onClick={() => setFilters({...filters, openOnly:!openOnly,
                    projects: resolved.has(projectStatus) ? '' : projectStatus,
                    proposals: resolved.has(proposalStatus) ? '' : proposalStatus})}>
                <span aria-hidden="true"/>Sonuçlananları gizle
            </button>
            {projects.length > 0 && <button type="button" className="pp-board-jump"
                onClick={() => {
                    const target = proposalHeading.current;
                    target.focus({preventScroll:true});
                    target.scrollIntoView({block:'start', behavior:'instant'});
                }}>
                Öneriler <ArrowDown size={14}/>
            </button>}
            </>}
            {controls}
            {hasCards && (search.trim() || openOnly || projectStatus || proposalStatus || order) && <div className="pp-board-results">
                <span role="status">{projects.length} proje, {proposals.length} öneri</span>
                {projectStatus && <span>{labels[projectStatus]}</span>}
                {proposalStatus && <span>{labels[proposalStatus]}</span>}
                <button type="button" className="pp-clear" onClick={() => setFilters({})}><X size={14}/>Sıfırla</button>
            </div>}
        </header>
        <div className="pp-whiteboard" data-list={!!filters.list} data-showcase={!data.proposals.length && data.projects.length >= 3}>
            <Lane {...common} kind="projects" items={projects} list={filters.list}/>
            <Lane {...common} kind="proposals" items={proposals} headerRef={proposalHeading} messageCounts={messageCounts}/>
        </div>
    </>;
}
