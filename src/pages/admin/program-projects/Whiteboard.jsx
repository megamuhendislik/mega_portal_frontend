import { useMemo, useRef, useState } from 'react';
import {
    ArrowDown, ArrowUpRight, Building2, CalendarDays, CheckCircle2, CircleDashed, CirclePause, CodeXml, FlaskConical, Folder,
    FileCode2, FileText, FolderCheck, GitBranch, Images, Lightbulb, MessageCircle, Plus, Search, SearchX,
    Share2, SlidersHorizontal, ThumbsUp, UsersRound, X,
} from 'lucide-react';
import { formatIstanbulDate } from '../../../utils/dateUtils';
import { byId, departmentNames, initials, labels, matching, memberRoles, nameOf, noteId, orderProjects, progressFor, projectScreens, projectVersion, proposalKindLabel } from './board';
import BoardFilters from './BoardFilters';
import { ProjectScreen } from './ProjectScreen';
import './Whiteboard.css';
import { collections, ideaInCollection, inCollection, shareLabels } from './shares';
import './Shares.css';

const lanes = {
    projects: {
        title: 'Projeler', icon: Folder, action: 'Yeni proje',
        hint: 'Mevcut bir uygulamayı veya yeni bir projeyi panoya ekle.',
    },
    proposals: { title: 'Öneriler', icon: Lightbulb },
};
const statusIcons = { PLANNED: CircleDashed, ACTIVE: CodeXml, TESTING: FlaskConical, DONE: CheckCircle2, PAUSED: CirclePause };
const resolved = new Set(['DONE', 'ACCEPTED', 'DECLINED']);
const fileIcons = { MARKDOWN: FileText, CLAUDE_SKILL: FileCode2, SHOWCASE: FolderCheck };

function CardTeam({team, data, project}) {
    const members = project.member_order ?? team?.members ?? [];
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
            {members.map(id => {
                const name = nameOf(data, id);
                const roles = memberRoles(team, id);
                return <span key={id}>
                    <span className="pp-initials" aria-hidden="true">{initials(name)}</span>
                    <span>{name}{roles && <small>{roles}</small>}</span>
                </span>;
            })}
        </span>}
    </span>;
}

function ProjectNote({item, data, list}) {
    const {total, done, percent} = progressFor(item, data.progress);
    const team = byId(data.teams, item.team);
    const screens = list ? [] : projectScreens(data, item);
    const version = projectVersion(item, data.releases);
    const Icon = fileIcons[item.share?.kind] || statusIcons[item.status] || CircleDashed;
    return <>
        <span className="pp-note-head">
            <b><Icon size={15}/>{shareLabels[item.share?.kind] || labels[item.status]}</b>
            {item.share && !item.published && <span>{item.share.review_pending ? 'İnceleme bekliyor' :
                item.share.has_file || item.share.kind === 'SHOWCASE' ? 'Ekibe özel' : 'Dosya bekliyor'}</span>}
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
        {item.share && <span className="pp-note-extra">Paylaşan · {nameOf(data, item.share.author)}</span>}
        {(data.admin || item.private) && total > 0 && <span className="pp-note-extra">
            <span>{done}/{total} görev</span>
            <progress value={done} max={total} aria-label="Tamamlanan görevler"/>
            <span>%{percent}</span>
        </span>}
        <CardTeam team={team} data={data} project={item}/>
    </>;
}

function ProposalNote({item, data, replies}) {
    const project = byId(data.projects, item.project);
    return <>
        <span className="pp-note-head">
            <b>{shareLabels[item.share_kind] || proposalKindLabel(item.kind)}</b>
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

function Lane({kind, data, items, edit, select, reset, headerRef, messageCounts, list, jump, collection}) {
    const {title, icon: Icon, hint} = lanes[kind];
    const projects = kind === 'projects';
    const shareKind = shareLabels[collection] ? collection : null;
    const Note = projects ? ProjectNote : ProposalNote;
    const empty = !data[kind].length;
    const heading = 'pp-board-' + kind;
    return <section className="pp-lane" data-lane={kind} aria-labelledby={heading}>
        <header ref={headerRef} tabIndex={-1}>
            <h2 id={heading} className="pp-section-heading"><Icon size={20} aria-hidden="true"/>{projects && shareKind
                ? collections[collection] : projects && collection !== 'PROJECT' && data.projects.some(p => p.share) ? 'Çalışmalar' : title}</h2>
            <span className="pp-count">{items.length}</span>
            {jump}
            {projects && <div className="pp-create">
                {data.admin && !shareKind && <button type="button" className="pp-main" onClick={() => edit('projects')}>
                    <Plus size={17}/>{lanes.projects.action}
                </button>}
                <button type="button" className="pp-alt pp-new-idea" onClick={() => edit('proposals', shareKind ? {share_kind:shareKind} : null)}>
                    <Lightbulb size={16} aria-hidden="true"/>{data.admin ? 'Yeni fikir ekle' : 'Yeni fikir öner'}
                </button>
            </div>}
        </header>
        {empty && projects && !shareKind && <div className="pp-invite">
            {!list && <Folder size={30} strokeWidth={1.6} aria-hidden="true"/>}
            <span>{data.admin ? hint : 'Henüz yayımlanmış proje yok. Yeni bir fikir önererek başlayabilirsin.'}</span>
        </div>}
        {!!items.length && <div className="pp-notes">
            {items.map(item => <button type="button" key={item.id} className="pp-note"
                data-status={item.status} data-share={item.share?.kind} id={noteId(kind, item.id)} onClick={() => select(kind, item.id)}>
                <Note item={item} data={data} list={list} replies={messageCounts?.get(item.id) || 0}/>
            </button>)}
        </div>}
        {projects && shareKind && !items.length && !data.projects.some(p => inCollection(p, collection))
            ? <div className="pp-invite">Bu bölümde ilk çalışmayı sen paylaş.
                <button type="button" className="pp-clear" onClick={() => edit('shares', {kind:shareKind})}>{shareLabels[shareKind]} ekle</button>
            </div>
            : !empty && !items.length && <div className="pp-no-notes">
            <SearchX size={24}/>Eşleşen {projects ? 'proje' : 'öneri'} yok.
            <button type="button" className="pp-clear" onClick={reset}>Filtreleri temizle</button>
        </div>}
    </section>;
}

export default function Whiteboard({data, edit, select, filters = {}, setFilters, controls}) {
    const proposalHeading = useRef(null);
    const [showFilters, setShowFilters] = useState(false);
    const messageCounts = useMemo(() => {
        const counts = new Map();
        for (const {proposal} of data.messages) {
            if (proposal) counts.set(proposal, (counts.get(proposal) || 0) + 1);
        }
        return counts;
    }, [data.messages]);
    const { search = '', openOnly = false, order, projects: projectStatus, proposals: proposalStatus } = filters;
    const filterCount = [openOnly, projectStatus, proposalStatus, order, filters.department, filters.team].filter(Boolean).length;
    const hasCards = !!(data.projects.length || data.proposals.length);
    const results = kind => matching(data, kind, search, filters[kind], filters).filter(item => !openOnly || !resolved.has(item.status));
    const collection = filters.collection || 'ALL';
    const candidates = results('projects');
    const projects = orderProjects(candidates.filter(p => inCollection(p, collection)), order, data.progress);
    const proposals = results('proposals').filter(idea => ideaInCollection(idea, data.projects, collection));
    const common = {data, edit, select, collection, list:filters.list, reset: () => setFilters({list:filters.list})};
    const showIdeas = data.proposals.some(idea => ideaInCollection(idea, data.projects, collection));

    return <>
        <header className="pp-board-tools">
            {hasCards && <>
                <label className="pp-search">
                    <Search size={17}/>
                    <input type="search" placeholder="Çalışma, dosya veya kişi ara" aria-label="Panoda ara"
                        value={search} onChange={e => setFilters({...filters, search:e.target.value})}/>
                </label>
                <button type="button" className="pp-alt" aria-expanded={showFilters} aria-controls="pp-board-options"
                    onClick={() => setShowFilters(!showFilters)}>
                    <SlidersHorizontal size={16} aria-hidden="true"/>Filtreler
                    {filterCount > 0 && <span className="pp-count">{filterCount}</span>}
                </button>
            </>}
            {controls}
            {hasCards && <div id="pp-board-options" hidden={!showFilters}>
                <BoardFilters data={data} filters={filters} setFilters={setFilters}/>
                <button type="button" className="pp-hide-done" aria-pressed={openOnly}
                    onClick={() => setFilters({...filters, openOnly:!openOnly,
                        projects: resolved.has(projectStatus) ? '' : projectStatus,
                        proposals: resolved.has(proposalStatus) ? '' : proposalStatus})}>
                    <span aria-hidden="true"/>Sonuçlananları gizle
                </button>
            </div>}
            {hasCards && !!(search.trim() || filterCount) && <div className="pp-board-results">
                <span role="status">{projects.length} {projects.some(p => p.share) ? 'çalışma' : 'proje'}, {proposals.length} öneri</span>
                <button type="button" className="pp-clear" onClick={common.reset}><X size={14}/>Sıfırla</button>
            </div>}
        </header>
        <div className="pps-shelf">
            <div role="group" aria-label="Çalışma türü">
                {Object.entries(collections).map(([key, label]) =>
                    <button key={key} type="button" aria-pressed={collection === key}
                        onClick={() => setFilters({...filters, collection:key})}>
                        {label}<span>{candidates.filter(p => inCollection(p, key)).length}</span>
                    </button>)}
            </div>
            <button type="button" className="pp-alt" onClick={() => edit('shares', {kind:shareLabels[collection] ? collection : 'SHOWCASE'})}>
                <Share2 size={16} aria-hidden="true"/>Çalışma paylaş
            </button>
        </div>
        <div className="pp-whiteboard" data-list={!!filters.list}>
            <Lane {...common} kind="projects" items={projects} jump={showIdeas && <button type="button" className="pp-board-jump"
                onClick={() => {
                    const target = proposalHeading.current;
                    target.focus({preventScroll:true});
                    target.scrollIntoView({block:'start', behavior:'instant'});
                }}>
                Öneriler ({proposals.length}) <ArrowDown size={14}/>
            </button>}/>
            {showIdeas && <Lane {...common} kind="proposals" items={proposals} headerRef={proposalHeading} messageCounts={messageCounts}/>}
        </div>
    </>;
}
