export const shareLabels = {
    MARKDOWN: 'Markdown',
    CLAUDE_SKILL: 'Claude Skill',
    SHOWCASE: 'Yapılmış iş',
};

export const collections = {
    ALL: 'Tümü', PROJECT: 'Projeler', MARKDOWN: 'Markdown',
    CLAUDE_SKILL: 'Claude Skills', SHOWCASE: 'Yapılmış işler',
};

export function inCollection(project, collection) {
    if (!collection || collection === 'ALL') return true;
    if (collection === 'PROJECT') return !project.share;
    if (collection === 'SHOWCASE' && !project.share && project.status === 'DONE') return true;
    return project.share?.kind === collection;
}

export function ideaInCollection(idea, projects, collection) {
    if (!collection || collection === 'ALL') return true;
    const project = projects.find(entry => entry.id === idea.project);
    if (project) return inCollection(project, collection);
    return (idea.share_kind || 'PROJECT') === collection;
}

export function checkShareFile(kind, file) {
    if (kind === 'SHOWCASE') return '';
    if (!file?.size) return 'İçeriği olan bir Markdown dosyası seç.';
    if (file.size > 1024 * 1024) return 'Dosya boyutu 1 MB’ı aşamaz.';
    if (!/\.md$/i.test(file.name)) return 'Uzantısı .md olan bir dosya seç.';
    if (kind === 'CLAUDE_SKILL' && file.name.toLowerCase() !== 'skill.md') return 'Claude Skill için SKILL.md dosyasını seç.';
    return '';
}

export function sharePayload(fields, file) {
    if (!file) return fields;
    const body = new FormData();
    body.append('payload', JSON.stringify(fields));
    body.append('file', file);
    return body;
}
