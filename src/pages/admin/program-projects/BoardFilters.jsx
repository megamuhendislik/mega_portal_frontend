import { ArrowUpDown, Building2, ChevronDown, CircleDot, Lightbulb, UsersRound } from 'lucide-react';
import { labels } from './board';

function Filter({ icon:Icon, label, value, onChange, children }) {
    return <label className="pp-filter" data-active={!!value}>
        <Icon size={16} aria-hidden="true"/>
        <select aria-label={label} value={value || ''} onChange={e => onChange(e.target.value)}>
            {children}
        </select>
        <ChevronDown size={15} aria-hidden="true"/>
    </label>;
}

const states = keys => keys.map(key => <option key={key} value={key}>{labels[key]}</option>);
const byName = (a, b) => a.name.localeCompare(b.name, 'tr', {numeric:true});

export default function BoardFilters({ data, filters, setFilters }) {
    const projects = data.projects;
    const assignedTeams = new Set(projects.map(p => p.team));
    const counts = new Map();
    for (const project of projects) {
        for (const id of project.departments || []) counts.set(id, (counts.get(id) || 0) + 1);
    }
    const departments = (data.departments || []).filter(d => counts.has(d.id) || d.id === Number(filters.department));
    const teams = data.teams.filter(t => assignedTeams.has(t.id) || t.id === Number(filters.team));
    const field = key => ({
        value:filters[key],
        onChange:value => setFilters({
            ...filters, [key]:value,
            ...(['DONE', 'ACCEPTED', 'DECLINED'].includes(value) && {openOnly:false}),
        }),
    });
    return <div className="pp-filters" role="group" aria-label="Pano filtreleri"
        data-assigned={!!(filters.department || filters.team)}>
        {!!projects.length && <>
            {data.admin && data.departments && <Filter icon={Building2} label="Departman" {...field('department')}>
                <option value="">Tüm departmanlar</option>
                {Number(filters.department) > 0 && !departments.some(d => d.id === Number(filters.department)) &&
                    <option value={filters.department}>Pasif departman</option>}
                {departments.sort(byName).map(d =>
                    <option key={d.id} value={d.id}>{d.name} ({counts.get(d.id) || 0})</option>)}
                <option value="none">Departman atanmamış</option>
            </Filter>}
            <Filter icon={UsersRound} label="Sorumlu ekip" {...field('team')}>
                <option value="">Tüm ekipler</option>
                {teams.sort(byName).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                <option value="none">Ekip atanmamış</option>
            </Filter>
            <Filter icon={CircleDot} label="Proje durumu" {...field('projects')}>
                <option value="">Proje durumu</option>
                {states(['PLANNED','ACTIVE','TESTING','PAUSED','DONE'])}
            </Filter>
        </>}
        {!!data.proposals.length && <Filter icon={Lightbulb} label="Öneri durumu" {...field('proposals')}>
            <option value="">Öneri durumu</option>
            {states(['NEW','REVIEW','ACCEPTED','DECLINED'])}
        </Filter>}
        {!!projects.length && <Filter icon={ArrowUpDown} label="Projeleri sırala" {...field('order')}>
            <option value="">{data.admin ? 'Öncelik sırası' : 'Varsayılan sıra'}</option>
            <option value="name">Proje adı</option>
            <option value="due">En yakın hedef tarihi</option>
            <option value="progress">En yüksek ilerleme</option>
        </Filter>}
    </div>;
}
