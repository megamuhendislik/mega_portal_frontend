import { useId, useLayoutEffect, useRef, useState } from 'react';
import {
    Building2, Check, ChevronDown, CircleCheck, CircleDashed, CirclePause, CodeXml, FlaskConical,
    FileInput, Link2, LoaderCircle, LockKeyhole, Minus, Plus, Search, Users, X,
} from 'lucide-react';
import { labels } from './board';
import ProjectCover from './ProjectCover';
import './Editor.css';

const forms = {
    projects: { create: 'Yeni proje', edit: 'Projeyi düzenle', action: 'Proje oluştur' },
    teams: { create: 'Yeni ekip', edit: 'Ekibi düzenle', action: 'Ekip oluştur' },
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

const stages = [
    ['PLANNED', CircleDashed], ['ACTIVE', CodeXml], ['TESTING', FlaskConical],
    ['PAUSED', CirclePause], ['DONE', CircleCheck],
];

function ProjectStatus({ status = 'PLANNED' }) {
    return <fieldset className="pp-edit-status">
        <legend>Durum</legend>
        <div>
            {stages.map(([value, Icon]) => (value !== 'DONE' || status === 'DONE') &&
                <label key={value} data-status={value}>
                    <input type="radio" name="status" value={value} defaultChecked={value === status}/>
                    <span><Icon size={16} aria-hidden="true"/>{labels[value]}</span>
                </label>
            )}
        </div>
    </fieldset>;
}

function Priority({ initial }) {
    const id = useId();
    const [value, setValue] = useState(initial ?? 100);
    return <div className="pp-edit-priority">
        <label htmlFor={id}>Öncelik sırası</label>
        <div>
            <button type="button" aria-label="Sıra numarasını azalt" disabled={value <= 0}
                onClick={() => setValue(Number(value) - 1)}><Minus size={16}/></button>
            <input id={id} name="priority" type="number" min={0} max={9999} required inputMode="numeric"
                value={value} onChange={e => setValue(e.target.value)} aria-describedby={id + '-hint'}/>
            <button type="button" aria-label="Sıra numarasını artır" disabled={value >= 9999}
                onClick={() => setValue(Number(value) + 1)}><Plus size={16}/></button>
        </div>
        <small id={id + '-hint'}>Küçük sayı önce gelir.</small>
    </div>;
}

function DepartmentPicker({ departments, ids, onChange }) {
    const [query, setQuery] = useState('');
    const term = query.trim().toLocaleLowerCase('tr-TR');
    const selected = departments.filter(d => ids.includes(d.id));
    const inactive = ids.length - selected.length;
    const matches = departments.filter(d =>
        [d.name, d.code].some(value => value?.toLocaleLowerCase('tr-TR').includes(term))
    );
    return <details className="pp-edit-group pp-edit-departments">
        <summary>
            <Building2 size={17} aria-hidden="true"/>
            <span>İlgili departmanlar
                {!!selected.length && <small>{selected.map(d => d.name).join(', ')}</small>}
            </span>
            <span aria-live="polite">{ids.length ? ids.length + ' seçili' : 'Seç'}{inactive > 0 && ' · ' + inactive + ' pasif'}</span>
            <ChevronDown size={17} aria-hidden="true"/>
        </summary>
        <fieldset className="pp-edit-access" aria-label="İlgili departmanlar">
            <div className="pp-edit-departments-info">
                <p>Departman seçimi erişim yetkilerini değiştirmez.</p>
                {!!ids.length && <button type="button" onClick={() => onChange([])}>Seçimi temizle</button>}
            </div>
            {inactive > 0 && <div className="pp-edit-inactive">
                <p>{inactive} departman artık aktif değil. Seçimi değiştirmek için önce aktif olmayanları çıkar.</p>
                <button type="button" onClick={() => onChange(selected.map(d => d.id))}>Aktif olmayanları çıkar</button>
            </div>}
            <div className="pp-edit-search">
                <Search size={17} aria-hidden="true"/>
                <input type="search" aria-label="Departman adı veya kodu ara" placeholder="Departman adı veya kodu ara"
                    value={query} onChange={e => setQuery(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }}/>
            </div>
            <div className="pp-edit-results">
                {matches.map(d => <label key={d.id}>
                    <input type="checkbox" checked={ids.includes(d.id)} disabled={inactive > 0}
                        onChange={e => onChange(e.target.checked ? [...ids, d.id] : ids.filter(id => id !== d.id))}/>
                    <span>{d.name}</span>
                    <small>{d.code}</small>
                </label>)}
                {!matches.length && <p role="status">{departments.length ? 'Eşleşen departman yok.' : 'Aktif departman yok.'}</p>}
            </div>
        </fieldset>
    </details>;
}

function ProjectFields({ item, data, ids, onChange, program, onProgramChange, onTitleChange, departments, onDepartmentsChange }) {
    const assigned = new Set(data.projects.filter(p => p.id !== item?.id).map(p => p.team));
    const available = data.teams.filter(team => !assigned.has(team.id));

    const basic = <>
        <label>Proje adı
            <input name="title" required maxLength={200} defaultValue={item?.title}
                onChange={e => onTitleChange(e.target.value)} placeholder="Örn. Atölye iş takibi"/>
        </label>
        <label>Projenin amacı
            <textarea name="purpose" rows={3} required defaultValue={item?.purpose}
                placeholder="Hangi işi kolaylaştıracak? Kimler kullanacak?"/>
        </label>
    </>;
    if (!data.admin) return <>
        {basic}
        <p className="pp-edit-private"><LockKeyhole size={17}/>
            Projen “Planlandı” durumunda açılır. İlk ekip üyesi sen olursun. Şirketle paylaşımı proje yöneticileri onaylar.
        </p>
    </>;
    return <>
        {basic}
        <details className="pp-edit-group">
            <summary>
                <FileInput size={17} aria-hidden="true"/>Girdiler ve çıktılar
                <ChevronDown size={17} aria-hidden="true"/>
            </summary>
            <fieldset className="pp-edit-access">
                <label>Girdiler
                    <textarea name="inputs" rows={2} maxLength={1500} defaultValue={item?.inputs || ''}
                        placeholder="Örn. Yol güzergâhı ve sayısal yükseklik modeli"/>
                    <small>Girdileri yalnızca proje yorumlarını okuma yetkisi olanlar görebilir.</small>
                </label>
                <label>Çıktılar
                    <textarea name="outputs" rows={2} maxLength={1500} defaultValue={item?.outputs || ''}
                        placeholder="Örn. Her menfez için havza sınırı ve akış kolları"/>
                    <small>Çıktıları projeyi açabilen herkes görebilir.</small>
                </label>
            </fieldset>
        </details>
        <ProjectStatus status={item?.status}/>
        {Array.isArray(data.departments) && <DepartmentPicker departments={data.departments}
            ids={departments ?? item?.departments ?? []} onChange={onDepartmentsChange}/>}
        <div className="pp-edit-plan">
            <label>Sorumlu ekip
                <span className="pp-edit-team">
                    <Users size={17} aria-hidden="true"/>
                    <select name="team" defaultValue={item?.team ?? ''}>
                        <option value="">Daha sonra seç</option>
                        {available.map(team => <option key={team.id} value={team.id}>{team.name}</option>)}
                    </select>
                </span>
            </label>
            <label>Hedef tarih
                <input name="due_date" type="date" defaultValue={item?.due_date ?? ''}/>
            </label>
            <Priority initial={item?.priority}/>
        </div>
        {data.company && <label className="pp-edit-publish">
            <input type="checkbox" name="published" defaultChecked={item?.published ?? false}/>
            <span>Şirket panosunda yayımla
                <small>Özet, ekip ve gelişmeler görünür. Görevler özel kalır.</small>
            </span>
        </label>}
        <details className="pp-edit-group pp-edit-links" open={!!item?.id && (item.status === 'DONE' || item.permitted_users?.length > 0)}>
            <summary>
                <Link2 size={17} aria-hidden="true"/>Uygulama ve erişim
                <ChevronDown size={17} aria-hidden="true"/>
            </summary>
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
    // null ise PATCH mevcut bağlantılara dokunmaz. Boş liste açıkça temizler.
    const [departments, setDepartments] = useState(null);
    const [programId, setProgramId] = useState(item?.program ?? null);
    const program = data.programs.find(p => p.id === programId);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [title, setTitle] = useState(item?.title ?? '');
    const { create, edit, action } = forms[kind];
    const ActionIcon = saving ? LoaderCircle : item?.id ? Check : Plus;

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
        const payload = !data.admin ? {title: fields.title, purpose: fields.purpose} : team ? {
            name: fields.name,
            members: ids,
            lead: Number(fields.lead) || null,
            roles: Object.fromEntries(ids.map(id => [id, fields['role-' + id]]).filter(([, role]) => role)),
        } : {
            ...fields,
            ...(data.company && { published: fields.published === 'on' }),
            priority: Number(fields.priority),
            team: Number(fields.team) || null,
            ...(departments !== null && Array.isArray(data.departments) && { departments }),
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
                    <div>
                        <h2 id={heading}>{item?.id ? edit : create}</h2>
                        {!data.company && <p><LockKeyhole size={14} aria-hidden="true"/>Yalnızca sistem yöneticileri görebilir</p>}
                    </div>
                    <ProjectCover id={item?.id ?? 3} title={team ? item?.name : title}/>
                    <button type="button" onClick={onClose} disabled={saving} aria-label="Kapat"><X size={20}/></button>
                </header>
                <div className="pp-edit-scroll">
                    <fieldset className="pp-edit-fields" disabled={saving}>
                        {team ? <TeamFields item={item} people={data.people} ids={ids} onChange={setIds}/> :
                            <ProjectFields item={item} data={data} ids={ids} onChange={setIds}
                                departments={departments} onDepartmentsChange={setDepartments}
                                program={program} onProgramChange={setProgramId} onTitleChange={setTitle}/>}
                    </fieldset>
                </div>
                {error && <p role="alert">{error}</p>}
                <footer>
                    <button type="button" onClick={onClose} disabled={saving}>Vazgeç</button>
                    <button type="submit" disabled={saving}>
                        <ActionIcon size={17} aria-hidden="true"/>
                        {saving ? 'Kaydediliyor…' : item?.id ? 'Kaydet' : action}
                    </button>
                </footer>
            </form>
        </dialog>
    );
}
