import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Modal, Select, message } from 'antd';
import {
    ArrowLeft, FolderKanban, Inbox, Lightbulb, LockKeyhole, RefreshCw, ShieldCheck, UsersRound,
} from 'lucide-react';
import api from '../../../services/api';
import Editor from './Editor';
import Gallery, { TeamDetail } from './Gallery';
import { ApplicationEditor, Applications, ProjectDetail } from './ProjectDetail';
import { ProposalDetail, ProposalEditor } from './Proposal';
import { byId, nameOf } from './board';
import './projects.css';

const tabs = {
    projects: { label: 'Projeler', icon: FolderKanban, detail: ProjectDetail },
    proposals: { label: 'Fikirler', icon: Lightbulb, detail: ProposalDetail },
    teams: { label: 'Ekipler', icon: UsersRound, detail: TeamDetail },
    applications: { label: 'Başvurular', icon: Inbox },
};

function Panel({data, run, onClose}) {
    const [second, setSecond] = useState(data.panel.find(id => id !== data.me));
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [candidates, setCandidates] = useState(null);
    useEffect(() => {
        const ctrl = new AbortController();
        api.get('/program-projects/panel/', {signal:ctrl.signal}).then(({data: result}) => {
            if (!ctrl.signal.aborted) setCandidates(result.candidates);
        }).catch(() => {
            if (!ctrl.signal.aborted) setError('Yönetici listesi alınamadı. Tekrar dene.');
        });
        return () => ctrl.abort();
    }, []);
    const choices = data.people.filter(p => p.id !== data.me && candidates?.includes(p.id));
    async function submit() {
        setBusy(true);
        try {
            await run('post', '/program-projects/panel/', {members:[data.me, second]}, 'Tüm projelerin inceleyicileri güncellendi.');
            onClose();
        } catch (e) { setError(e.message); }
        finally { setBusy(false); }
    }
    return <Modal open title="Proje yöneticileri" onCancel={onClose} onOk={submit} okText="İki yöneticiyi kaydet"
        cancelText="Vazgeç" okButtonProps={{disabled:!choices.some(p => p.id === second)}} confirmLoading={busy}>
        <div className="pp-panel">
            <p>Tüm projelerde önerileri ve teknik yayınları bu iki hesap değerlendirecek. İkisi de sistem yöneticisi olmalı. Bu seçim diğer yöneticilerin proje yönetim yetkisini kaldırır.</p>
            <strong>1 · {nameOf(data, data.me)} (sen)</strong>
            <label htmlFor="pp-second">2 · İkinci yönetici</label>
            <Select id="pp-second" loading={!candidates} value={choices.some(p => p.id === second) ? second : undefined} showSearch={{optionFilterProp:'label'}} placeholder="Ad veya departman ara"
                onChange={id => { setError(''); setSecond(id); }}
                options={choices.map(p => ({label:p.name + ' · ' + p.department, value:p.id}))}/>
            {candidates && !choices.length && <p>İkinci bir aktif sistem yöneticisi bulunamadı.</p>}
            {error && <p role="alert">{error}</p>}
        </div>
    </Modal>;
}

function explainError(e) {
    const body = e.response?.data;
    if (e.response?.status === 413) return 'Dosya çok büyük. 25 MB veya daha küçük bir dosya seç.';
    if (e.response?.status === 403) return 'Bu işlem için yetkin yok.';
    const hint = body && typeof body === 'object' && Object.values(body).flat().find(v => typeof v === 'string');
    return hint || 'İşlem tamamlanamadı. Bağlantını kontrol edip tekrar dene.';
}

export default function ProgramProjects() {
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [kind, setKind] = useState('projects');
    const [id, setId] = useState(null);
    const [editor, setEditor] = useState(null);
    const [notice, context] = message.useMessage();
    const currentLoad = useRef(null);
    const heading = useRef(null);
    const reload = useCallback(async () => {
        currentLoad.current?.abort();
        const controller = new AbortController();
        currentLoad.current = controller;
        try {
            const response = await api.get('/program-projects/', {signal: controller.signal});
            if (!controller.signal.aborted) { setData(response.data); setError(''); }
        } catch (e) {
            if (!controller.signal.aborted) {
                if (e.response?.status === 403) {setData(null); setEditor(null);}
                setError(e.response?.status === 403 ? 'Proje panosuna erişimin yok.' : 'Pano güncellenemedi.');
            }
        }
    }, []);
    useEffect(() => {
        const initial = window.setTimeout(reload, 0);
        const refresh = () => { if (document.visibilityState === 'visible') reload(); };
        document.addEventListener('visibilitychange', refresh);
        return () => {
            window.clearTimeout(initial);
            currentLoad.current?.abort();
            document.removeEventListener('visibilitychange', refresh);
        };
    }, [reload]);

    function select(tab, itemId = null) {
        setKind(tab);
        setId(itemId);
        heading.current?.scrollIntoView({block: 'start'});
    }
    const edit = (type, item = null) => setEditor({kind:type, item});
    const apply = item => edit('applications', item);
    const close = () => setEditor(null);

    async function run(method, path, payload, success) {
        try {
            const response = await api.request({
                method, url:path, data:payload,
                ...(payload instanceof FormData && {headers:{'Content-Type':undefined}, timeout:120000}),
            });
            await reload();
            notice.success({ key:'program-action', content:success || 'Kaydedildi.', duration:2 });
            return response.data;
        } catch (err) {
            throw new Error(explainError(err));
        }
    }
    async function save(payload) {
        const {kind:type, item} = editor;
        const path = '/program-' + type + '/' + (item?.id ? item.id + '/' : '');
        const record = await run(item?.id ? 'patch' : 'post', path, payload,
            item?.id ? 'Değişiklikler kaydedildi.' : type === 'teams' ? 'Ekip oluşturuldu.' : 'Proje panoya eklendi.');
        if (!item?.id || kind === type) select(type, record.id);
        close();
    }

    const item = data && byId(data[kind], id);
    const Detail = tabs[kind].detail;
    const props = {data, run, select, edit, apply};
    return <div className="pp" ref={heading}>
        {context}
        <header className="pp-heading">
            <div>
                <div className="pp-kicker"><FolderKanban size={16}/> Yazılım projeleri
                    {data && !data.company && <span><LockKeyhole size={13}/>Yalnızca admin</span>}</div>
                <h1>Proje panosu</h1>
            </div>
            <div className="pp-headtools">
                {data?.admin && data.me && <button className="pp-alt" onClick={() => edit('panel')}>
                    <ShieldCheck size={17}/>{data.panel.length ? 'Proje yöneticileri' : 'İki yönetici seç'}
                </button>}
                {data && <button className="pp-alt" aria-label="Panoyu yenile" title="Panoyu yenile" onClick={reload}><RefreshCw size={16}/></button>}
                {data && kind !== 'proposals' && <button className="pp-main" onClick={() => edit('proposals')}>
                    <Lightbulb size={17}/>Fikir öner</button>}
            </div>
        </header>
        {error && <div className="pp-fail" role="alert">{error}<Button onClick={reload}>Tekrar dene</Button></div>}
        {!data && !error && <div className="pp-empty" role="status">Projeler yükleniyor…</div>}
        {data && <>
            <nav aria-label="Proje bölümleri" className="pp-tabs">{Object.entries(tabs).map(([key, {icon: Icon, label}]) =>
                <button key={key} aria-current={key===kind?'page':undefined} onClick={() => select(key)}>
                    <Icon size={17}/>{label}
                    <span>{key==='applications' ? data.applications.filter(a => a.status==='PENDING').length : data[key].length}</span>
                </button>)}
            </nav>
            {item && Detail ? <div className="pp-pane">
                <button className="pp-return" onClick={() => select(kind)}><ArrowLeft size={16}/>{tabs[kind].label}</button>
                <Detail key={kind + item.id} {...props} item={item}/>
            </div> : kind === 'applications' ? <div className="pp-pane"><Applications {...props}/></div>
                : <Gallery key={kind} {...props} kind={kind}/>}
            {editor?.kind === 'panel' && <Panel data={data} run={run} onClose={close}/>}
            {editor?.kind === 'proposals' && <ProposalEditor {...props} item={editor.item}
                onClose={record => {close(); if (record) select('proposals', record.id);}}/>}
            {editor?.kind === 'applications' && <ApplicationEditor {...props} item={editor.item} onClose={close}/>}
            {['teams','projects'].includes(editor?.kind) && <Editor {...editor} data={data} onClose={close} onSave={save}/>}
        </>}
    </div>;
}
