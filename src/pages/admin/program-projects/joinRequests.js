// Bir öneri projeye bağlandıysa iki giriş noktası da aynı katılım talebine gider.
export function hasPendingJoin(data, {project, proposal}) {
    const linked = id => id && data.proposals.find(item => item.id === id)?.project;
    const projectId = project || linked(proposal);
    return data.applications.some(entry =>
        entry.applicant === data.me && entry.kind === 'JOIN' && entry.status === 'PENDING'
        && ((proposal && entry.proposal === proposal)
            || (projectId && (entry.project === projectId || linked(entry.proposal) === projectId))));
}
