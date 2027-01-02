import { useRef, useState } from 'react';
import { Button, Checkbox, Input, Modal, Select } from 'antd';
import { Check, FileCode2, FileText, FolderCheck, Paperclip, UsersRound, X } from 'lucide-react';
import { checkShareFile, shareLabels, sharePayload } from './shares';
import './Shares.css';

const formats = {
    SHOWCASE: { icon: FolderCheck, example: 'Örn. Otomatik metraj kontrolü', hint: 'Bir projeyi veya geliştirdiğin bir aracı anlat.' },
    MARKDOWN: { icon: FileText, example: 'Örn. Çizim teslim kontrol listesi', hint: 'Bir rehber, şablon veya çalışma notu paylaş.' },
    CLAUDE_SKILL: { icon: FileCode2, example: 'Örn. Teknik şartname denetimi', hint: 'Claude için hazırladığın talimatları paylaş.' },
};

export default function ShareEditor({ data, item, run, onClose }) {
    const editing = !!item?.id;
    const [kind, setKind] = useState(item?.share?.kind || item?.kind || 'SHOWCASE');
    const [title, setTitle] = useState(item?.title || '');
    const [purpose, setPurpose] = useState(item?.purpose || '');
    const [source, setSource] = useState(item?.share?.source_project ?? item?.source_project ?? null);
    const [teamName, setTeamName] = useState('');
    const [members, setMembers] = useState([]);
    const [published, setPublished] = useState(!!item?.published);
    const [file, setFile] = useState(null);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const input = useRef(null);
    const requiresFile = kind !== 'SHOWCASE';
    const present = item?.share?.has_file;
    const fileError = file ? checkShareFile(kind, file) : '';
    const projects = data.projects.filter(p => !p.share);
    const canSave = title.trim() && purpose.trim() && !fileError && (!requiresFile || present || file);
    const action = !data.admin ? 'İncelemeye gönder' : published
        ? item?.published ? 'Değişiklikleri kaydet' : 'Panoda paylaş'
        : item?.published ? 'Panodan kaldır' : item?.share?.review_pending ? 'Ekibe özel bırak' : 'Ekibe özel kaydet';
    async function save() {
        if (saving || !canSave) return;
        setSaving(true);
        setError('');
        const fields = {
            title:title.trim(), purpose:purpose.trim(), source_project:source,
            ...(!editing && {kind, ...(teamName.trim() && {team_name:teamName.trim()}), ...(data.admin && {members})}),
            ...(data.admin && {published}),
        };
        try {
            const res = await run(editing ? 'patch' : 'post', '/program-shares/' + (editing ? item.id + '/' : ''),
                sharePayload(fields, requiresFile ? file : null), data.admin
                    ? published ? 'Çalışma panoda paylaşıldı.' : 'Çalışma ekibe özel kaydedildi.'
                    : 'Çalışman Atölye yöneticilerine iletildi.');
            onClose({...res, kind});
        } catch (e) { setError(e.message); }
        finally { setSaving(false); }
    }
    return <Modal open centered width={625} title={editing ? 'Paylaşımı düzenle' : 'Çalışma paylaş'}
        onCancel={() => !saving && onClose()} closable={!saving} onOk={save} confirmLoading={saving}
        cancelButtonProps={{disabled:saving}} okButtonProps={{disabled:!canSave}} okText={action} cancelText="Vazgeç"
        styles={{body:{maxHeight:'calc(100dvh - 190px)',overflowY:'auto'}}}>
        <div className="pps-form">
            {!editing && <div className="pps-options" role="group" aria-label="Paylaşım türü">
                {Object.entries(formats).map(([key, {icon: Icon}]) => <button key={key} type="button"
                    aria-pressed={kind===key} disabled={saving} onClick={() => {
                        if (kind!==key) { setKind(key); setError(''); setFile(null); }
                    }}>
                    <Icon size={19} aria-hidden="true"/>{shareLabels[key]}{kind===key && <Check size={14} aria-hidden="true"/>}
                </button>)}
            </div>}
            <p className="pps-hint">{formats[kind].hint}</p>
            <label>Çalışmanın adı
                <Input value={title} disabled={saving} maxLength={200} onChange={e => setTitle(e.target.value)}
                    placeholder={formats[kind].example}/>
            </label>
            <label>Ne yaptın, ne işe yarıyor?
                <Input.TextArea autoSize={{minRows:3,maxRows:8}} value={purpose} disabled={saving}
                    placeholder="Hangi işi kolaylaştırdığını ve nasıl kullanılacağını bir örnekle anlat."
                    onChange={e => setPurpose(e.target.value)}/>
            </label>
            {requiresFile && <div className="pps-file">
                <input ref={input} type="file" hidden accept=".md" disabled={saving}
                    onChange={e => { if (e.target.files[0]) setFile(e.target.files[0]); e.target.value=''; setError(''); }}/>
                <Button icon={<Paperclip size={16}/>} disabled={saving} onClick={() => input.current.click()}>
                    {file || present ? 'Dosyayı değiştir' : kind === 'CLAUDE_SKILL' ? 'SKILL.md seç' : '.md dosyası seç'}
                </Button>
                <span>{file?.name || item?.share?.filename || 'UTF-8 · En fazla 1 MB'}</span>
                {file && <Button aria-label="Seçimi kaldır" type="text" icon={<X size={16}/>} disabled={saving} onClick={() => setFile(null)}/>}
                <small>{kind === 'CLAUDE_SKILL' && 'SKILL.md başlığında name ve description alanları olmalı. '}Dosyada parola veya erişim anahtarı bulunmadığından emin ol.</small>
                {fileError && <p role="alert">{fileError}</p>}
            </div>}
            {!!projects.length && <div className="pps-field">
                <label htmlFor="pps-project">İlgili proje <small>İsteğe bağlı</small></label>
                <Select id="pps-project" showSearch={{optionFilterProp:'label'}} allowClear disabled={saving}
                    value={source} onChange={id => setSource(id ?? null)} placeholder="Mevcut bir projeye bağla"
                    options={projects.map(p => ({value:p.id, label:p.title}))}/>
            </div>}
            {!editing && <details className="pps-team">
                <summary><UsersRound size={16}/>Çalışma ekibi <span>{1+members.length} kişi</span></summary>
                <label>Ekip adı
                    <Input disabled={saving} maxLength={120} value={teamName} onChange={e => setTeamName(e.target.value)}
                        placeholder={(title.trim() || 'Çalışma').slice(0,114)+' ekibi'}/>
                </label>
                {data.admin && <div className="pps-field">
                    <label htmlFor="pps-members">Ekip arkadaşları</label>
                    <Select id="pps-members" mode="multiple" value={members} onChange={setMembers}
                        disabled={saving} showSearch={{optionFilterProp:'label'}} placeholder="Kişi ara"
                        options={data.people.filter(p => p.id !== data.me).map(p => ({value:p.id,label:p.name}))}/>
                </div>}
                <small>Bu çalışma için ayrı bir ekip kurulacak. İlk üyesi sensin. {data.admin ? 'Rolleri çalışma içinden düzenleyebilirsin.' : 'Üyeleri Atölye yöneticileri ekleyebilir.'}</small>
            </details>}
            {data.admin ? <div className="pps-visibility">
                <Checkbox disabled={saving} checked={published} onChange={e => setPublished(e.target.checked)}>Atölye panosunda yayımla</Checkbox>
                <small>{published ? 'Atölye’ye erişimi olanlar açıklamayı ve paylaşılan dosyayı görebilir.' : 'Yalnızca Atölye yöneticileri ve bu çalışmanın ekibi görebilir.'}</small>
            </div> : <small>Atölye yöneticileri inceleyip yayımladığında diğer katılımcılar da görebilir.</small>}
            {error && <p role="alert">{error}</p>}
        </div>
    </Modal>;
}
