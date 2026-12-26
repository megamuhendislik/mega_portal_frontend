import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button, ConfigProvider, Drawer, Dropdown, Modal, Select, message } from 'antd';
import {
    ArrowLeft, ArrowUpDown, Check, ChevronDown, FolderPlus, Inbox, LayoutGrid, Lightbulb, List,
    LockKeyhole, RefreshCw, Settings2, ShieldAlert, SlidersHorizontal, UsersRound,
} from 'lucide-react';
import api from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { canReadProjectBoard } from '../../../utils/projectBoardAccess';
import Editor from './Editor';
import { Teams, TeamDetail } from './Teams';
import { ApplicationEditor, Applications, ProjectDetail } from './ProjectDetail';
import { ProposalDetail, ProposalEditor } from './Proposal';
import Whiteboard from './Whiteboard';
import { byId, labels, nameOf, noteId } from './board';
import './projects.css';

const theme = {
    token: {
        colorPrimary: '#2459dc', colorText: '#172840', colorBorder: '#d5deea',
        borderRadius: 9, controlHeight: 38, fontFamily: 'Inter, system-ui, sans-serif',
    },
    components: { Modal: { borderRadiusLG: 18 } },
};

const details = { projects: ProjectDetail, proposals: ProposalDetail, teams: TeamDetail };
const panelTitles = { teams: 'Ekipler', applications: 'Başvurular' };

function BoardMenu({data, edit, select, reload, refreshing, filters, setFilters}) {
    const [open, setOpen] = useState(false);
    const pending = data.applications.filter(a => a.status === 'PENDING').length;
    const choices = (key, options) => Object.entries(options).map(([value, label]) => ({
        key: key + '-' + value, label,
        icon: (filters[key] || '') === value ? <Check size={15}/> : null,
        onClick: () => setFilters({...filters, [key]:value, ...(key !== 'order' && {openOnly:false})}),
    }));
    const states = (key, list) => choices(key, {'':'Tüm durumlar', ...Object.fromEntries(list.map(s => [s, labels[s]]))});
    const items = [
        {key:'projects', label:'Yeni proje', icon:<FolderPlus size={17}/>, onClick:() => edit('projects')},
        {key:'proposals', label:'Yeni öneri', icon:<Lightbulb size={17}/>, onClick:() => edit('proposals')},
        {type:'divider'},
        {key:'teams', label:'Ekipler (' + data.teams.length + ')', icon:<UsersRound size={17}/>, onClick:() => select('teams')},
        {key:'applications', label:pending ? 'Başvurular (' + pending + ' bekliyor)' : 'Başvurular',
            icon:<Inbox size={17}/>, onClick:() => select('applications')},
    ];
    if (data.projects.length || data.proposals.length) {
        items.push({type:'divider'});
        if (data.projects.length) items.push(
            {key:'sort', label:'Projeleri sırala', icon:<ArrowUpDown size={17}/>, children:choices('order', {
                '':data.admin ? 'Öncelik sırası' : 'Varsayılan sıra', name:'Proje adı', due:'En yakın hedef tarihi', progress:'En yüksek ilerleme',
            })},
            {key:'status', label:'Proje durumu', icon:<SlidersHorizontal size={17}/>,
                children:states('projects', ['PLANNED','ACTIVE','TESTING','PAUSED','DONE'])},
        );
        if (data.proposals.length) items.push({key:'ideas', label:'Öneri durumu', icon:<SlidersHorizontal size={17}/>,
            children:states('proposals', ['NEW','REVIEW','ACCEPTED','DECLINED'])});
        items.push({key:'view', label:filters.list ? 'Kart görünümü' : 'Liste görünümü',
            icon:filters.list ? <LayoutGrid size={17}/> : <List size={17}/>, onClick:() => setFilters({...filters, list:!filters.list})});
    }
    if (data.admin && data.me) items.push({type:'divider'},
        {key:'panel', label:'Proje yöneticileri', icon:<Settings2 size={17}/>, onClick:() => edit('panel')});
    return <div className="pp-board-menu">
        {!data.company && <span className="pp-access"><LockKeyhole size={14}/>Yalnızca sistem yöneticileri</span>}
        <button className="pp-icon" aria-label="Panoyu yenile" title="Panoyu yenile" disabled={refreshing}
            onClick={reload}><RefreshCw size={16}/></button>
        <Dropdown trigger={['click']} open={open} onOpenChange={setOpen} destroyOnHidden
            menu={{items, onClick:() => setOpen(false)}} autoFocus placement="bottomRight">
            <button className="pp-alt" aria-haspopup="menu" aria-expanded={open}>
                Pano menüsü
                {pending > 0 && <span aria-label={pending + ' bekleyen başvuru'}>{pending}</span>}
                <ChevronDown size={16}/>
            </button>
        </Dropdown>
    </div>;
}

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
            <p className="pp-caution"><ShieldAlert size={18}/>Kaydettiğinde yalnızca ikiniz projeleri yönetebilir ve önerileri onaylayabilirsiniz.</p>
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
    const { user, disableProjectBoard } = useAuth();
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [params, setParams] = useSearchParams();
    const section = params.get('bolum');
    const id = Number(params.get('id')) || null;
    // Eski ?id=… bağlantıları proje detayını açmaya devam eder.
    const kind = id ? Object.hasOwn(details, section) ? section : 'projects' : 'board';
    const drawer = !id && Object.hasOwn(panelTitles, section) ? section : null;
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
            if (!canReadProjectBoard(user, response.data)) return disableProjectBoard();
            if (!response.data.admin) {
                setEditor(current => current?.kind === 'teams' || current?.kind === 'panel'
                    || current?.item?.id ? null : current);
            }
            setData(response.data);
            setError('');
        } catch (e) {
            if (controller.signal.aborted) return;
            if ([401, 403].includes(e.response?.status)) return disableProjectBoard();
            setError('Pano güncellenemedi.');
        } finally {
            if (!controller.signal.aborted) setRefreshing(false);
        }
    }, [user, disableProjectBoard]);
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

    useLayoutEffect(() => {
        if (kind === 'board' && lastNote.current) {
            const { anchor, top } = lastNote.current;
            const note = document.getElementById(anchor);
            lastNote.current = null;
            if (note) {
                const main = heading.current?.closest('main');
                main?.scrollTo({top, behavior: 'instant'});
                const viewport = main?.getBoundingClientRect();
                const rect = note.getBoundingClientRect();
                // Boyut veya sıralama değişmişse kaybolan kartı tekrar görünür yap.
                if (!viewport || rect.bottom <= viewport.top || rect.top >= viewport.bottom) {
                    note.scrollIntoView({block: 'nearest', behavior: 'instant'});
                }
                note.focus({preventScroll: true});
                return;
            }
        }
        heading.current?.scrollIntoView({block: 'start', behavior: 'instant'});
        heading.current?.focus({preventScroll: true});
    }, [kind, id]);

    function select(type, itemId = null) {
        if (kind === 'board' && itemId) {
            lastNote.current = {anchor:noteId(type, itemId), top:heading.current?.closest('main')?.scrollTop || 0};
        }
        setParams(type === 'board' ? {} : {bolum: type, ...(itemId && {id: itemId})}, {replace: !!drawer});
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

    const Detail = details[kind];
    const item = data && Detail && byId(data[kind], id);
    const props = {data, run, select, edit, apply};
    return <ConfigProvider theme={theme}>
    <div className="pp" ref={heading} tabIndex={-1}>
        {context}
        {error && <div className="pp-fail" role="alert">{error}<Button onClick={reload} loading={refreshing}>Tekrar dene</Button></div>}
        {!data && !error && <div className="pp-empty" role="status">Atölye yükleniyor…</div>}
        {data && <>
            {item ? <div className="pp-pane">
                <button className="pp-return" onClick={() => select('board')}>
                    <ArrowLeft size={16}/>Panoya dön
                </button>
                <Detail key={kind + item.id} {...props} item={item}/>
            </div> : <Whiteboard {...props} filters={filters} setFilters={setFilters}
                controls={<BoardMenu {...props} {...{filters, setFilters, refreshing, reload}}/>}/>}
            {drawer && <Drawer open title={panelTitles[drawer]} size="min(100vw, 575px)"
                keyboard={!editor} onClose={() => select('board')}>
                <div className="pp">
                    {drawer === 'teams' ? <Teams {...props}/> : <Applications {...props}/>}
                </div>
            </Drawer>}
            {editor?.kind === 'panel' && <Panel data={data} run={run} onClose={close}/>}
            {editor?.kind === 'proposals' && <ProposalEditor {...props} item={editor.item}
                onClose={record => {close(); if (record) select('proposals', record.id);}}/>}
            {editor?.kind === 'applications' && <ApplicationEditor {...props} item={editor.item} onClose={close}/>}
            {['teams','projects'].includes(editor?.kind) && <Editor {...editor} data={data} onClose={close} onSave={save}/>}
        </>}
    </div>
    </ConfigProvider>;
}
