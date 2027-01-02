import { shareLabels } from './shares.js';

export const labels = {
    PLANNED: 'Planlandı', ACTIVE: 'Geliştiriliyor', TESTING: 'Testte', DONE: 'Hazır', PAUSED: 'Beklemede',
    NEW: 'Yeni', REVIEW: 'İncelemede', ACCEPTED: 'Kabul edildi', DECLINED: 'Reddedildi',
};
export const proposalKinds = { NEW: 'Yeni proje', IMPROVE: 'Geliştirme' };
export const proposalKind = kind => kind === 'REVISION' ? 'IMPROVE' : kind;
export const proposalKindLabel = kind => proposalKinds[proposalKind(kind)];
export const panelTitles = { teams: 'Ekipler', applications: 'Başvurular', inbox: 'Gelen talepler' };
export const canEditRequests = data => data?.admin === true && data.can_edit_requests === true;
export const isPendingIdea = idea => idea.status === 'NEW' || idea.status === 'REVIEW';

export function pendingRequestCount(data) {
    const pending = data.applications.filter(item =>
        item.status === 'PENDING' && (data.admin || item.applicant === data.me));
    const shares = (data.projects || []).filter(item => item.share?.review_pending);
    return pending.length + (canEditRequests(data) ? data.proposals.filter(isPendingIdea).length + shares.length : 0);
}

export function boardDrawer(section, data) {
    if (section === 'inbox' && !canEditRequests(data)) return null;
    // Eski bildirim bağlantılarından da yöneticinin tek gelen kutusuna git.
    if (section === 'applications' && canEditRequests(data)) return 'inbox';
    return Object.hasOwn(panelTitles, section) ? section : null;
}
export const projectRoles = [
    'Yazılım', 'Koordinatör', 'Proje Sorumlusu', 'Kalite Kontrol',
    'Teknik Danışman', 'Teknik Kontrol', 'Test ve Doğrulama',
];
const roleLookup = new Map(projectRoles.map(role => [role.toLocaleLowerCase('tr-TR'), role]));
roleLookup.set('yazılım geliştirici', 'Yazılım');

export function roleNames(value) {
    const parts = (value || '').split('·').map(role => role.trim()).filter(Boolean);
    return [...new Set(parts.map(role => roleLookup.get(role.toLocaleLowerCase('tr-TR')) || role))];
}

export function memberRoles(team, id) {
    const roles = roleNames(team.roles?.[id]);
    if (team.lead === id) roles.unshift('Ekip lideri');
    return roles.join(' · ');
}
export const noteId = (kind, id) => 'pp-board-' + kind + '-' + id;
export const byId = (items, id) => items.find(x => x.id === id);
export const isThreadMessage = message => ['COMMENT', 'FEEDBACK', 'THANKS', 'UPDATE'].includes(message.category);
export const isCardImage = name => /^proje-ekrani-[a-z0-9-]+\.png$/i.test(name);
export const nameOf = (data, id) => byId(data.people, id)?.name || 'Pasif üye';
export function departmentNames(data, project) {
    return (project?.departments || []).map(id => byId(data.departments || [], id)?.name || 'Pasif departman');
}
export const initials = name => name.split(/\s+/).slice(0, 2).map(x => x[0]).join('').toLocaleUpperCase('tr-TR');

export function projectScreens(data, project) {
    const admin = data.admin === true;
    if (!admin && project.published !== true) return [];

    // Özel mesajlar ziyaretçinin görsellerini veya açıklamalarını belirleyemez.
    const comments = admin ? (data.messages || []).filter(m =>
        m.project === project.id && !m.proposal && m.category === 'COMMENT') : [];
    let ids = project.screen_ids;
    if (admin && !Object.hasOwn(project, 'screen_ids')) {
        // Eski API için yalnızca ayrılmış kapak eklerini kullan. Boş listeyi geçersiz kılma.
        ids = comments.filter(m => isCardImage(m.filename)).map(m => m.id);
    }
    if (!Array.isArray(ids)) return [];
    return [...new Set(ids)].filter(id => Number.isSafeInteger(id) && id > 0).map(id => {
        const body = byId(comments, id)?.body;
        return body ? {id, body} : {id};
    });
}
export function progressFor(project, progress) {
    const { total = 0, done = 0 } = progress[project.id] || {};
    return { total, done, percent: total ? Math.round(done * 100 / total) : null };
}

export function projectVersion(project, releases = []) {
    // Eski API alanı hiç göndermez. Bağlı programda null ise bildirilen sürüm henüz yoktur.
    const linked = Object.hasOwn(project, 'program_version') && !!(project.program || project.program_name || project.program_version);
    const automatic = linked ? project.program_version : project.status === 'DONE'
        ? releases.find(r => r.project === project.id && r.technical_approval)?.version : null;
    const value = project.version_override || automatic;
    return {
        linked, automatic, value,
        label: value ? `Sürüm ${value}` : linked ? 'Sürüm bekleniyor' : '',
    };
}

function matchesAssignment(filter, ids) {
    if (!filter) return true;
    return filter === 'none' ? ids.length === 0 : ids.includes(Number(filter));
}

export function matching(data, kind, search, status, {department, team:teamId} = {}) {
    const term = search.toLocaleLowerCase('tr-TR').trim();
    return data[kind].filter(record => {
        if (status && status !== record.status) return false;
        if (!term && !department && !teamId) return true;
        const project = kind === 'projects' ? record : kind === 'teams'
            ? data.projects.find(p => p.team === record.id) : byId(data.projects, record.project);
        if (!matchesAssignment(department, project?.departments || [])) return false;
        if (!matchesAssignment(teamId, project?.team ? [project.team] : [])) return false;
        if (!term) return true;
        const team = kind === 'teams' ? record : byId(data.teams, record.team ?? project?.team);
        const values = [record.title, record.purpose, record.description, record.program_name, project?.title, team?.name,
            shareLabels[record.share_kind || project?.share?.kind], project?.share?.filename,
            project?.share && byId(data.people, project.share.author)?.name,
            project?.share?.source_project && byId(data.projects, project.share.source_project)?.title,
            ...departmentNames(data, project),
            ...(team?.members || []).map(id => nameOf(data, id)), ...Object.values(team?.roles || {}),
            ...(record.authors || []).map(id => nameOf(data, id))];
        return values.filter(Boolean).join(' ').toLocaleLowerCase('tr-TR').includes(term);
    });
}

const compareTitles = new Intl.Collator('tr', {numeric: true, sensitivity: 'base'}).compare;

// İlk görünüm API'nin verdiği proje önceliğini ve eşit öncelikte yeni kayıt sırasını korur.
export function orderProjects(projects, order, progress) {
    switch (order) {
        case 'name':
            return [...projects].sort((a, b) => compareTitles(a.title, b.title));
        case 'due':
            return [...projects].sort((a, b) => (a.due_date || '9999').localeCompare(b.due_date || '9999'));
        case 'progress':
            return [...projects].sort((a, b) =>
                (progressFor(b, progress).percent ?? -1) - (progressFor(a, progress).percent ?? -1));
        default:
            return projects;
    }
}
