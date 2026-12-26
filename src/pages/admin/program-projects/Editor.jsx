import { useId, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown, FolderKanban, Link2, Search, Users, X } from 'lucide-react';
import './Editor.css';

const forms = {
    projects: { create: 'Yeni proje', edit: 'Projeyi düzenle', action: 'Proje oluştur', icon: FolderKanban },
    teams: { create: 'Yeni ekip', edit: 'Ekibi düzenle', action: 'Ekip oluştur', icon: Users },
};
const roles = ['Yazılım geliştirici', 'Süreç uzmanı', 'Test kullanıcısı', 'Tasarımcı', 'İş analisti', 'Ürün sorumlusu'];

function PeoplePicker({ label, people, ids, onChange }) {
    const [query, setQuery] = useState('');
    const term = query.trim().toLocaleLowerCase('tr-TR');
    const selected = people.filter(person => ids.includes(person.id));
    const matches = people.filter(person =>
        [person.name, person.department].some(value => value?.toLocaleLowerCase('tr-TR').includes(term))
    );

    return <fieldset className="pp-edit-people">
        <legend>{label}<span aria-live="polite">{ids.length} kişi seçildi</span></legend>
        {ids.length > selected.length && <div className="pp-edit-inactive">
            <p>{ids.length - selected.length} kişi artık aktif çalışan listesinde yok.</p>
            <button type="button" onClick={() => onChange(selected.map(person => person.id))}>Aktif olmayanları çıkar</button>
        </div>}
        {selected.length > 0 && <div className="pp-edit-selected">
            {selected.map(person => <button key={person.id} type="button" aria-label={person.name + ' adlı kişiyi çıkar'}
                onClick={() => onChange(ids.filter(id => id !== person.id))}>
                {person.name}<X size={13}/>
            </button>)}
        </div>}
        <div className="pp-edit-search">
            <Search size={17} aria-hidden="true"/>
            <input type="search" aria-label="Ad veya departman ara" placeholder="Ad veya departman ara"
                value={query} onChange={e => setQuery(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }}/>
        </div>
        <div className="pp-edit-results">
            {matches.map(person => <label key={person.id}>
                <input type="checkbox" checked={ids.includes(person.id)}
                    onChange={e => onChange(e.target.checked ? [...ids, person.id] : ids.filter(id => id !== person.id))}/>
                <span>{person.name}</span>
                <small>{person.department}</small>
            </label>)}
            {!matches.length && <p role="status">{people.length ? 'Bu aramayla eşleşen çalışan yok.' : 'Henüz çalışan yok.'}</p>}
        </div>
    </fieldset>;
}

function TeamFields({ people, item, ids, onChange }) {
    const listId = useId();
    const selected = people.filter(person => ids.includes(person.id));
    const [lead, setLead] = useState(selected.some(person => person.id === item?.lead) ? item.lead : '');

    return <>
        <label>Ekip adı
            <input name="name" required maxLength={120} defaultValue={item?.name} placeholder="Örn. Saha otomasyonu"/>
        </label>
        <PeoplePicker label="Ekip üyeleri" people={people} ids={ids} onChange={next => {
            onChange(next);
            if (!next.includes(lead)) setLead('');
        }}/>
        <label>Ekip sorumlusu
            <select name="lead" value={lead} disabled={!selected.length} onChange={e => setLead(Number(e.target.value) || '')}>
                <option value="">{selected.length ? 'Sorumlu atanmadı' : 'Önce ekip üyelerini seç'}</option>
                {selected.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}
            </select>
        </label>
        {selected.length > 0 && <fieldset className="pp-edit-roles">
            <legend>Projedeki roller</legend>
            <p>Listeden bir rol seç veya kendi rolünü yaz.</p>
            <datalist id={listId}>
                {roles.map(role => <option key={role} value={role}/>)}
            </datalist>
            {selected.map(person => <label key={person.id}>
                <span>{person.name}</span>
                <input name={'role-' + person.id} maxLength={80} list={listId} placeholder="Rol seç veya yaz"
                    defaultValue={item?.roles?.[person.id] || ''}/>
            </label>)}
        </fieldset>}
    </>;
}

function ProjectFields({ item, data, ids, onChange, program, onProgramChange }) {
    const assigned = new Set(data.projects.filter(p => p.id !== item?.id).map(p => p.team));
    const available = data.teams.filter(team => !assigned.has(team.id));

    return <>
        <label>Proje adı
            <input name="title" required maxLength={200} defaultValue={item?.title} placeholder="Örn. Atölye iş takibi"/>
        </label>
        <label>Projenin amacı
            <textarea name="purpose" rows={3} required defaultValue={item?.purpose}
                placeholder="Neyi kolaylaştıracak ve kimler kullanacak?"/>
        </label>
        <div className="pp-edit-pair">
            <label>Sorumlu ekip
                <select name="team" defaultValue={item?.team ?? ''}>
                    <option value="">Daha sonra seç</option>
                    {available.map(team => <option key={team.id} value={team.id}>{team.name}</option>)}
                </select>
            </label>
            <label>Durum
                <select name="status" defaultValue={item?.status ?? 'PLANNED'}>
                    <option value="PLANNED">Planlandı</option>
                    <option value="ACTIVE">Geliştiriliyor</option>
                    <option value="TESTING">Testte</option>
                    <option value="PAUSED">Beklemede</option>
                    {item?.status === 'DONE' && <option value="DONE">Hazır</option>}
                </select>
            </label>
        </div>
        <div className="pp-edit-pair">
            <label>Öncelik sırası
                <input type="number" name="priority" min={0} max={9999} required defaultValue={item?.priority ?? 100}/>
                <small>Küçük sayı daha önceliklidir.</small>
            </label>
            <label>Hedef tarih
                <input name="due_date" type="date" defaultValue={item?.due_date ?? ''}/>
            </label>
        </div>
        <label className="pp-edit-publish">
            <input type="checkbox" name="published" defaultChecked={item?.published ?? false}/>
            <span>{data.company ? 'Şirket panosunda yayımla' : 'Şirket panosu için seç'}
                <small>{data.company ? 'Özet, ekip ve gelişmeler görünür. Görevler özel kalır.' :
                    'Şu an yalnızca yöneticiler görebilir. Şirket erişimi açılırsa özet, ekip ve gelişmeler paylaşılır.'}</small>
            </span>
        </label>
        <details className="pp-edit-links" open={!!item?.id && (item.status === 'DONE' || item.permitted_users?.length > 0)}>
            <summary><Link2 size={17}/>Uygulama ve erişim<ChevronDown size={17}/></summary>
            <fieldset className="pp-edit-access">
                <p>Uygulama bağlantısı, sürüme teknik onay verdiğinde kullanıma açılır.</p>
                <label>Bağlı program
                    <select value={program?.id ?? ''} onChange={e => onProgramChange(Number(e.target.value) || null)}>
                        <option value="">Bağımsız proje</option>
                        {data.programs.map(p => <option key={p.id} value={p.id}>{p.name}{p.is_active ? '' : ' (pasif)'}</option>)}
                    </select>
                </label>
                <div className="pp-edit-pair">
                    <label>Uygulama adresi
                        <input type="url" name="app_url" maxLength={500} pattern="https?://.+" placeholder="https://"
                            defaultValue={item?.app_url}/>
                    </label>
                    <label>Kılavuz veya video adresi
                        <input type="url" name="guide_url" maxLength={500} pattern="https?://.+" placeholder="https://"
                            defaultValue={item?.guide_url}/>
                    </label>
                </div>
                {program?.restrict_to_allowed_users ? <p>Uygulamayı yalnızca bağlı programın izin listesindeki kişiler açabilir.
                    Erişim talepleri onaylandığında ilgili kişiler bu listeye eklenir.</p> :
                    <PeoplePicker label="Uygulamayı açabilecek kişiler" people={data.people} ids={ids} onChange={onChange}/>}
            </fieldset>
        </details>
    </>;
}

export default function Editor({ kind, item, data, onSave, onClose }) {
    const dialog = useRef(null);
    const heading = useId();
    const team = kind === 'teams';
    const [ids, setIds] = useState((team ? item?.members : item?.permitted_users) ?? []);
    const [programId, setProgramId] = useState(item?.program ?? null);
    const program = data.programs.find(p => p.id === programId);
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
        if ((team || !program?.restrict_to_allowed_users) && ids.some(id => !data.people.some(p => p.id === id))) {
            const links = form.querySelector('.pp-edit-links');
            if (links) links.open = true;
            setError('Kaydetmeden önce aktif olmayan kişileri listeden çıkar.');
            return;
        }
        for (const key of Object.keys(fields)) {
            fields[key] = fields[key].trim();
            if (!fields[key] && form.elements.namedItem(key).required) {
                form.elements.namedItem(key).focus();
                setError('Bu alanı doldur.');
                return;
            }
        }
        const payload = team ? {
            name: fields.name,
            members: ids,
            lead: Number(fields.lead) || null,
            roles: Object.fromEntries(ids.map(id => [id, fields['role-' + id]]).filter(([, role]) => role)),
        } : {
            ...fields,
            published: fields.published === 'on',
            priority: Number(fields.priority),
            team: Number(fields.team) || null,
            due_date: fields.due_date || null,
            program: program?.id ?? null,
            ...(!program?.restrict_to_allowed_users && { permitted_users: ids }),
        };
        setError('');
        setSaving(true);
        try {
            await onSave(payload);
        } catch (err) {
            setError(err.message || 'Kaydedilemedi. Lütfen tekrar dene.');
        } finally {
            setSaving(false);
        }
    }

    return (
        <dialog ref={dialog} className="pp-edit" aria-labelledby={heading}
            onCancel={e => { e.preventDefault(); if (!saving) onClose(); }}>
            <form onSubmit={submit} onChange={() => setError('')} aria-busy={saving}
                onInvalid={e => {
                    const details = e.target.closest('details');
                    if (details) details.open = true;
                }}>
                <header>
                    <Icon size={22} aria-hidden="true"/>
                    <h2 id={heading}>{item?.id ? edit : create}</h2>
                    <button type="button" onClick={onClose} disabled={saving} aria-label="Kapat"><X size={20}/></button>
                </header>
                <div className="pp-edit-scroll">
                    <fieldset className="pp-edit-fields" disabled={saving}>
                        {team ? <TeamFields item={item} people={data.people} ids={ids} onChange={setIds}/> :
                            <ProjectFields item={item} data={data} ids={ids} onChange={setIds}
                                program={program} onProgramChange={setProgramId}/>}
                    </fieldset>
                </div>
                {error && <p role="alert">{error}</p>}
                <footer>
                    <button type="button" onClick={onClose} disabled={saving}>Vazgeç</button>
                    <button type="submit" disabled={saving}>{saving ? 'Kaydediliyor…' : item?.id ? 'Kaydet' : action}</button>
                </footer>
            </form>
        </dialog>
    );
}
