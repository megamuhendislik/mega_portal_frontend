import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button, ConfigProvider, Modal, Select, message } from 'antd';
import {
    ArrowLeft, FolderKanban, Inbox, Lightbulb, LockKeyhole, Presentation, RefreshCw, Settings2, ShieldAlert, UsersRound,
} from 'lucide-react';
import api from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import Editor from './Editor';
import Gallery, { TeamDetail } from './Gallery';
import { ApplicationEditor, Applications, ProjectDetail } from './ProjectDetail';
import { ProposalDetail, ProposalEditor } from './Proposal';
import Whiteboard from './Whiteboard';
import { byId, nameOf, noteId } from './board';
import './projects.css';

const theme = {
    token: {
        colorPrimary: '#2459dc', colorText: '#172840', colorBorder: '#d5deea',
        borderRadius: 9, controlHeight: 38, fontFamily: 'Inter, system-ui, sans-serif',
    },
    components: { Modal: { borderRadiusLG: 18 } },
};

const tabs = {
    board: { label: 'Pano', icon: Presentation },
    projects: { label: 'Projeler', icon: FolderKanban, detail: ProjectDetail },
    proposals: { label: 'Öneriler', icon: Lightbulb, detail: ProposalDetail },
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
    return <Modal open title="Proje yöneticileri" onCancel={busy ? undefined : onClose} onOk={submit} okText="Yöneticileri kaydet" centered closable={!busy} mask={{closable:!busy}}
        cancelText="Vazgeç" okButtonProps={{disabled:!choices.some(p => p.id === second)}} confirmLoading={busy}>
        <div className="pp-panel">
            <p>Fikir değerlendirme ve sürüm onayını seninle birlikte yürütecek bir sistem yöneticisi seç.</p>
            <strong>{nameOf(data, data.me)} (sen)</strong>
            <label htmlFor="pp-second">İkinci yönetici</label>
            <Select id="pp-second" loading={!candidates} value={choices.some(p => p.id === second) ? second : undefined} showSearch={{optionFilterProp:'label'}} placeholder="Ad veya departman ara"
                onChange={id => { setError(''); setSecond(id); }}
                options={choices.map(p => ({label:p.name + ' · ' + p.department, value:p.id}))}/>
            <p className="pp-caution"><ShieldAlert size={18}/>Kaydettiğinde diğer yöneticiler bu alana erişemeyecek.</p>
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
    const { disableProjectBoard } = useAuth();
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [params, setParams] = useSearchParams();
    const section = params.get('bolum');
    const id = Number(params.get('id')) || null;
    // Eski ?id=… bağlantıları proje detayını açmaya devam eder.
    const kind = Object.hasOwn(tabs, section) ? section : id ? 'projects' : 'board';
    const fromBoard = !!id && params.get('kaynak') === 'pano';
    const [filters, setFilters] = useState({});
    const [refreshing, setRefreshing] = useState(false);
    const [editor, setEditor] = useState(null);
    const [notice, context] = message.useMessage();
    const currentLoad = useRef(null);
    const heading = useRef(null);
    const lastNote = useRef(null);
    const reload = useCallback(async () => {
        currentLoad.current?.abort();
        const controller = new AbortController();
        currentLoad.current = controller;
        setRefreshing(true);
        try {
            const response = await api.get('/program-projects/', {signal: controller.signal});
            if (controller.signal.aborted) return;
            if (response.data?.admin !== true) return disableProjectBoard();
            setData(response.data);
            setError('');
        } catch (e) {
            if (controller.signal.aborted) return;
            if ([401, 403].includes(e.response?.status)) return disableProjectBoard();
            setError('Pano güncellenemedi.');
        } finally {
            if (!controller.signal.aborted) setRefreshing(false);
        }
    }, [disableProjectBoard]);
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

    useEffect(() => {
        if (kind === 'board' && lastNote.current) {
            const note = document.getElementById(lastNote.current);
            lastNote.current = null;
            if (note) {
                note.scrollIntoView({block: 'nearest', behavior: 'instant'});
                note.focus({preventScroll: true});
                return;
            }
        }
        heading.current?.scrollIntoView({block: 'start', behavior: 'instant'});
        heading.current?.focus({preventScroll: true});
    }, [kind, id]);

    function select(tab, itemId = null) {
        if (tab === kind && itemId === id) return;
        if (kind === 'board' && itemId) lastNote.current = noteId(tab, itemId);
        if (tab !== 'board' && !itemId) lastNote.current = null;
        setParams({
            ...(tab !== 'board' && {bolum: tab}),
            ...(itemId && {id: itemId}),
            ...(itemId && (kind === 'board' || fromBoard) && {kaynak: 'pano'}),
        });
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
            if (err.response?.status === 403) await reload();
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

    const Detail = tabs[kind].detail;
    const item = data && Detail && byId(data[kind], id);
    const props = {data, run, select, edit, apply};
    const activeTab = item && fromBoard ? 'board' : kind;
    const filterProps = {
        filters: filters[kind] || {},
        setFilters: value => setFilters(prev => ({...prev, [kind]: value})),
    };
    return <ConfigProvider theme={theme}>
    <div className="pp" ref={heading} tabIndex={-1}>
        {context}
        {error && <div className="pp-fail" role="alert">{error}<Button onClick={reload} loading={refreshing}>Tekrar dene</Button></div>}
        {!data && !error && <div className="pp-empty" role="status">Atölye yükleniyor…</div>}
        {data && <>
            <header className="pp-heading">
                <nav aria-label="Atölye bölümleri" className="pp-tabs">
                    {Object.entries(tabs).map(([key, {icon: Icon, label}]) => {
                        const count = key === 'applications'
                            ? data.applications.filter(a => a.status === 'PENDING').length : data[key]?.length;
                        return <button key={key} aria-current={key === activeTab ? 'page' : undefined}
                            onClick={() => select(key)}>
                            <Icon size={18}/>{label}
                            {count > 0 && <span aria-label={key === 'applications' ? count + ' bekleyen başvuru' : undefined}>
                                {count}
                            </span>}
                        </button>;
                    })}
                </nav>
                <div className="pp-headtools">
                    {!data.company && <span className="pp-access"><LockKeyhole size={14}/>Yalnızca sistem yöneticileri</span>}
                    {data.admin && !!data.me && <button className="pp-icon" aria-label="Proje yöneticileri"
                        title="Proje yöneticilerini seç" onClick={() => edit('panel')}><Settings2 size={18}/></button>}
                    <button className="pp-icon" aria-label="Panoyu yenile" title="Panoyu yenile"
                        disabled={refreshing} onClick={reload}><RefreshCw size={16}/></button>
                </div>
            </header>
            {item && Detail ? <div className="pp-pane">
                <button className="pp-return" onClick={() => select(activeTab)}>
                    <ArrowLeft size={16}/>{fromBoard ? 'Panoya dön' : tabs[kind].label}
                </button>
                <Detail key={kind + item.id} {...props} item={item}/>
            </div> : kind === 'applications' ? <div className="pp-pane"><Applications {...props}/></div>
                : kind === 'board' ? <Whiteboard {...props} {...filterProps}/>
                    : <Gallery {...props} kind={kind} {...filterProps}/> }
            {editor?.kind === 'panel' && <Panel data={data} run={run} onClose={close}/>}
            {editor?.kind === 'proposals' && <ProposalEditor {...props} item={editor.item}
                onClose={record => {close(); if (record) select('proposals', record.id);}}/>}
            {editor?.kind === 'applications' && <ApplicationEditor {...props} item={editor.item} onClose={close}/>}
            {['teams','projects'].includes(editor?.kind) && <Editor {...editor} data={data} onClose={close} onSave={save}/>}
        </>}
    </div>
    </ConfigProvider>;
}
