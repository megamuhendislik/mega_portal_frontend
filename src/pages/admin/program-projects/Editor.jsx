import { useId, useLayoutEffect, useRef, useState } from 'react';
import { FolderKanban, Lightbulb, Search, Users, X } from 'lucide-react';
import './Editor.css';

const forms = {
    projects: { create: 'Yeni proje', edit: 'Projeyi düzenle', action: 'Proje oluştur', icon: FolderKanban },
    teams: { create: 'Yeni ekip', edit: 'Ekibi düzenle', action: 'Ekip oluştur', icon: Users },
    proposals: { create: 'Yeni öneri', edit: 'Öneriyi düzenle', action: 'Öneriyi kaydet', icon: Lightbulb },
};

function TeamFields({ people, item, members, setMembers }) {
    const [query, setQuery] = useState('');
    const [lead, setLead] = useState(people.some(person => person.id === item?.lead) ? item.lead : '');
    const term = query.trim().toLocaleLowerCase('tr-TR');
    const selected = people.filter(person => members.includes(person.id));
    const matches = people.filter(person =>
        [person.name, person.department].some(value => value?.toLocaleLowerCase('tr-TR').includes(term))
    );

    function toggle(id, checked) {
        setMembers(checked ? [...members, id] : members.filter(member => member !== id));
        if (!checked && id === lead) setLead('');
    }

    return (
        <>
            <label>Ekip adı
                <input name="name" required maxLength={120} defaultValue={item?.name} placeholder="Örn. Saha otomasyonu" />
            </label>
            <fieldset className="pp-edit-people">
                <legend>Ekip üyeleri <span aria-live="polite">{members.length} kişi seçildi</span></legend>
                {members.length > selected.length && (
                    <div className="pp-edit-inactive">
                        <p>{members.length - selected.length} üye artık aktif çalışan listesinde yok.</p>
                        <button type="button" onClick={() => setMembers(selected.map(person => person.id))}>
                            Aktif olmayan üyeleri çıkar
                        </button>
                    </div>
                )}
                <div className="pp-edit-search">
                    <Search size={17} aria-hidden="true" />
                    <input type="search" aria-label="Ad veya departman ara" placeholder="Ad veya departman ara"
                        value={query} onChange={e => setQuery(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }} />
                </div>
                <div className="pp-edit-results">
                    {matches.map(person => (
                        <label key={person.id}>
                            <input type="checkbox" checked={members.includes(person.id)}
                                onChange={e => toggle(person.id, e.target.checked)} />
                            <span>{person.name}</span>
                            <small>{person.department}</small>
                        </label>
                    ))}
                    {!matches.length && <p role="status">{people.length ? 'Aramanızla eşleşen çalışan yok.' : 'Henüz çalışan yok.'}</p>}
                </div>
            </fieldset>
            <label>Ekip sorumlusu
                <select name="lead" value={lead} disabled={!selected.length}
                    onChange={e => setLead(Number(e.target.value) || '')}>
                    <option value="">{selected.length ? 'Sorumlu atanmadı' : 'Önce ekip üyelerini seçin'}</option>
                    {selected.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
                </select>
            </label>
        </>
    );
}

function ProjectFields({ item, teams }) {
    return (
        <>
            <label>Proje adı
                <input name="title" required maxLength={200} defaultValue={item?.title} />
            </label>
            <label>Projenin amacı
                <textarea name="purpose" rows={3} required defaultValue={item?.purpose}
                    placeholder="Hangi iş için, nasıl bir çözüm geliştiriyoruz?" />
            </label>
            <label>Sorumlu ekip
                <select name="team" defaultValue={item?.team ?? ''}>
                    <option value="">Ekip atanmadı</option>
                    {teams.map(team => <option key={team.id} value={team.id}>{team.name}</option>)}
                </select>
            </label>
            <div className="pp-edit-pair">
                <label>Durum
                    <select name="status" defaultValue={item?.status ?? 'PLANNED'}>
                        <option value="PLANNED">Planlandı</option>
                        <option value="ACTIVE">Geliştiriliyor</option>
                        <option value="TESTING">Testte</option>
                        <option value="DONE">Tamamlandı</option>
                        <option value="PAUSED">Beklemede</option>
                    </select>
                </label>
                <label>Hedef tarih
                    <input name="due_date" type="date" defaultValue={item?.due_date ?? ''} />
                </label>
            </div>
        </>
    );
}

function ProposalFields({ item, projects }) {
    return (
        <>
            <label>Öneri başlığı
                <input name="title" required maxLength={200} defaultValue={item?.title} />
            </label>
            <label>Açıklama
                <textarea name="description" rows={3} required defaultValue={item?.description}
                    placeholder="Öneri hangi sorunu çözecek, kimlere fayda sağlayacak?" />
            </label>
            <div className="pp-edit-pair">
                <label>İlgili proje
                    <select name="project" defaultValue={item?.project ?? ''}>
                        <option value="">Yeni proje fikri</option>
                        {projects.map(project => <option key={project.id} value={project.id}>{project.title}</option>)}
                    </select>
                </label>
                <label>Durum
                    <select name="status" defaultValue={item?.status ?? 'NEW'}>
                        <option value="NEW">Yeni</option>
                        <option value="REVIEW">İncelemede</option>
                        <option value="ACCEPTED">Kabul edildi</option>
                        <option value="DECLINED">Reddedildi</option>
                    </select>
                </label>
            </div>
            <label>Yönetici notu
                <textarea name="note" rows={2} defaultValue={item?.note} placeholder="Karar veya sonraki adım" />
            </label>
        </>
    );
}

export default function Editor({ kind, item, data, onSave, onClose }) {
    const dialog = useRef(null);
    const heading = useId();
    const [members, setMembers] = useState(item?.members ?? []);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const { create, edit, action, icon: Icon } = forms[kind];

    useLayoutEffect(() => {
        const node = dialog.current;
        node.showModal();
        node.querySelector('input')?.focus();
        return () => node.close();
    }, []);

    async function submit(event) {
        event.preventDefault();
        if (saving) return;
        const form = event.currentTarget;
        const fields = Object.fromEntries(new FormData(form));
        if (kind === 'teams' && members.some(id => !data.people.some(person => person.id === id))) {
            setError('Kaydetmeden önce aktif olmayan üyeleri ekipten çıkarın.');
            return;
        }
        for (const key of Object.keys(fields)) {
            fields[key] = fields[key].trim();
            if (!fields[key] && form.elements.namedItem(key).required) {
                form.elements.namedItem(key).focus();
                setError('Bu alanı boş bırakamazsınız.');
                return;
            }
        }
        const payload = {
            projects: { ...fields, team: Number(fields.team) || null, due_date: fields.due_date || null },
            teams: { ...fields, lead: Number(fields.lead) || null, members },
            proposals: { ...fields, project: Number(fields.project) || null },
        }[kind];
        setError('');
        setSaving(true);
        try {
            await onSave(payload);
        } catch (err) {
            setError(err.message || 'Kaydedilemedi. Lütfen tekrar deneyin.');
        } finally {
            setSaving(false);
        }
    }

    return (
        <dialog ref={dialog} className="pp-edit" aria-labelledby={heading}
            onCancel={e => { e.preventDefault(); if (!saving) onClose(); }}>
            <form onSubmit={submit} onChange={() => setError('')} aria-busy={saving}>
                <header>
                    <Icon size={22} aria-hidden="true" />
                    <h2 id={heading}>{item?.id ? edit : create}</h2>
                    <button type="button" onClick={onClose} disabled={saving} aria-label="Kapat"><X size={20} /></button>
                </header>
                <fieldset className="pp-edit-fields" disabled={saving}>
                    {kind === 'projects' && <ProjectFields item={item} teams={data.teams} />}
                    {kind === 'proposals' && <ProposalFields item={item} projects={data.projects} />}
                    {kind === 'teams' && <TeamFields item={item} people={data.people} members={members} setMembers={setMembers} />}
                </fieldset>
                {error && <p role="alert">{error}</p>}
                <footer>
                    <button type="button" onClick={onClose} disabled={saving}>Vazgeç</button>
                    <button type="submit" disabled={saving}>{saving ? 'Kaydediliyor…' : item?.id ? 'Kaydet' : action}</button>
                </footer>
            </form>
        </dialog>
    );
}
