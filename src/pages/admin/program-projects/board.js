export const labels = {
    PLANNED: 'Planlandı', ACTIVE: 'Geliştiriliyor', TESTING: 'Testte', DONE: 'Hazır', PAUSED: 'Beklemede',
    NEW: 'Yeni', REVIEW: 'İncelemede', ACCEPTED: 'Kabul edildi', DECLINED: 'Reddedildi',
};
export const byId = (items, id) => items.find(x => x.id === id);
export const nameOf = (data, id) => byId(data.people, id)?.name || 'Pasif üye';
export const initials = name => name.split(/\s+/).slice(0, 2).map(x => x[0]).join('').toLocaleUpperCase('tr-TR');
export function progressFor(project, progress) {
    const { total = 0, done = 0 } = progress[project.id] || {};
    return { total, done, percent: total ? Math.round(done * 100 / total) : null };
}
export function matching(data, kind, search, status) {
    const term = search.toLocaleLowerCase('tr-TR').trim();
    return data[kind].filter(record => {
        if (status && status !== record.status) return false;
        if (!term) return true;
        const team = kind === 'teams' ? record : byId(data.teams, record.team);
        const project = kind === 'teams' ? data.projects.find(p => p.team === record.id) : byId(data.projects, record.project);
        const values = [record.title, record.purpose, record.description, record.program_name, project?.title, team?.name,
            ...(team?.members || []).map(id => nameOf(data, id)), ...Object.values(team?.roles || {}),
            ...(record.authors || []).map(id => nameOf(data, id))];
        return values.filter(Boolean).join(' ').toLocaleLowerCase('tr-TR').includes(term);
    });
}
