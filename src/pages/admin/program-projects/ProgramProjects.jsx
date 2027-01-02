import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button, ConfigProvider, Drawer, Dropdown, Modal, Select, message } from 'antd';
import {
    ArrowLeft, ChevronDown, Inbox, LayoutGrid, List, LockKeyhole, RefreshCw, Settings2, ShieldAlert, UserCog, UsersRound,
} from 'lucide-react';
import api from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { canReadProjectBoard } from '../../../utils/projectBoardAccess';
import Editor from './Editor';
import ShareEditor from './ShareEditor';
import { Teams, TeamDetail } from './Teams';
import { ApplicationEditor, Applications, IncomingRequests, ProjectDetail } from './ProjectDetail';
import { ProposalDetail, ProposalEditor } from './Proposal';
import ReminderSettings from './ReminderSettings';
import { explainError, projectRequest } from './projectRequest';
import Whiteboard from './Whiteboard';
import { boardDrawer, byId, canEditRequests, noteId, panelTitles, pendingRequestCount } from './board';
import './projects.css';

const theme = {
    token: {
        colorPrimary: '#2459dc', colorText: '#172840', colorBorder: '#d5deea',
        borderRadius: 9, controlHeight: 38, fontFamily: 'Inter, system-ui, sans-serif',
    },
    components: { Modal: { borderRadiusLG: 18 } },
};

const details = { projects: ProjectDetail, proposals: ProposalDetail, teams: TeamDetail };
const panels = { teams: Teams, applications: Applications, inbox: IncomingRequests };

function BoardMenu({data, edit, select, reload, refreshing, filters, setFilters}) {
    const [open, setOpen] = useState(false);
    const pending = pendingRequestCount(data);
    const inbox = canEditRequests(data);
    const requestsLabel = inbox ? panelTitles.inbox : data.admin ? panelTitles.applications : 'Başvurularım';
    const items = [
        {key:'teams', label:'Ekipler (' + data.teams.length + ')', icon:<UsersRound size={17}/>, onClick:() => select('teams')},
    ];
    if (data.projects.length || data.proposals.length) {
        items.push({key:'view', label:filters.list ? 'Kart görünümü' : 'Liste görünümü',
            icon:filters.list ? <LayoutGrid size={17}/> : <List size={17}/>, onClick:() => setFilters({...filters, list:!filters.list})});
    }
    items.push({key:'refresh', label:'Panoyu yenile', disabled:refreshing, icon:<RefreshCw size={17}/>, onClick:reload});
    if (data.admin && data.me) {
        items.push({type:'divider'});
        items.push({key:'panel', label:'Atölye yöneticileri', icon:<UserCog size={17}/>, onClick:() => edit('panel')});
        items.push({key:'settings', label:'Ayarlar', icon:<Settings2 size={17}/>, onClick:() => edit('settings')});
    }
    return <div className="pp-board-menu">
        {!data.company && <span className="pp-access"><LockKeyhole size={14}/>Yalnızca Atölye yöneticileri</span>}
        <button className="pp-alt" onClick={() => select(inbox ? 'inbox' : 'applications')} aria-haspopup="dialog">
            <Inbox size={17} aria-hidden="true"/>{requestsLabel}
            {pending > 0 && <span aria-label={pending + ' bekleyen talep'}>{pending}</span>}
        </button>
        <Dropdown trigger={['click']} open={open} onOpenChange={setOpen} destroyOnHidden
            menu={{items, onClick:() => setOpen(false)}} autoFocus placement="bottomRight">
            <button className="pp-alt" aria-haspopup="menu" aria-expanded={open}>
                Pano menüsü
                <ChevronDown size={16}/>
            </button>
        </Dropdown>
    </div>;
}

function Panel({data, run, onClose}) {
    const [initial] = useState(data.panel);
    const [members, setMembers] = useState(() => [...new Set([data.me, ...data.panel])]);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [candidates, setCandidates] = useState(null);
    useEffect(() => {
        const ctrl = new AbortController();
        api.get('/program-projects/panel/', {signal:ctrl.signal}).then(({data: result}) => {
            if (!Array.isArray(result.candidates)) throw new Error();
            if (!ctrl.signal.aborted) setCandidates(result.candidates);
        }).catch(() => {
            if (!ctrl.signal.aborted) setError('Yönetici listesi alınamadı. Pencereyi kapatıp tekrar dene.');
        });
        return () => ctrl.abort();
    }, []);
    const choices = data.people.filter(p => members.includes(p.id) || candidates?.includes(p.id));
    const stale = initial.length !== data.panel.length || initial.some(id => !data.panel.includes(id));
    const changed = members.length !== initial.length || members.some(id => !initial.includes(id));
    const valid = candidates && members.includes(data.me) && members.every(id => candidates.includes(id));
    const removed = initial.filter(id => !members.includes(id)).length;
    async function submit() {
        if (busy || stale || !valid || !changed) return;
        setBusy(true);
        try {
            await run('post', '/program-projects/panel/', {members, expected_members:initial}, 'Atölye yöneticileri güncellendi.');
            onClose();
        } catch (e) { setError(e.message); }
        finally { setBusy(false); }
    }
    return <Modal open title="Atölye yöneticileri" onCancel={busy ? undefined : onClose} onOk={submit} okText="Yöneticileri kaydet" centered closable={!busy} mask={{closable:!busy}}
        cancelText="Vazgeç" okButtonProps={{disabled:stale || !valid || !changed}} confirmLoading={busy}>
        <div className="pp-panel">
            <p>Bu listedeki kişiler tüm projeleri ve ekipleri yönetebilir, sürümleri onaylayabilir. Yeni öneri ve başvuru bildirimleri yalnızca onlara gider.</p>
            <label htmlFor="pp-managers">Atölye yöneticileri · {members.length} kişi</label>
            <Select id="pp-managers" mode="multiple" loading={!candidates && !error} disabled={!candidates || stale || busy}
                value={members} showSearch={{optionFilterProp:'label'}} placeholder="Ad veya departman ara"
                notFoundContent="Eşleşen çalışan yok"
                onChange={ids => { setError(''); setMembers([...new Set([data.me, ...ids])]); }}
                options={choices.map(p => ({
                    label:[p.id === data.me ? p.name + ' (sen)' : p.name, p.department].filter(Boolean).join(' · '),
                    value:p.id, disabled:p.id === data.me,
                }))}/>
            <small><LockKeyhole size={14}/>Kendi yetkini kaldıramazsın. Bu seçim diğer portal yetkilerini değiştirmez.</small>
            {removed > 0 && <p className="pp-caution"><ShieldAlert size={18}/>
                Kaydettiğinde {removed} kişi yönetim yetkisini kaybeder ve artık yeni başvuru bildirimi almaz.</p>}
            {candidates && !valid && <p role="alert">Kaydetmeden önce etkin olmayan kişileri listeden çıkar.</p>}
            {stale && !busy && <p role="alert">Yönetici listesi değişti. Güncel listeyi görmek için pencereyi kapatıp tekrar aç.</p>}
            {error && <p role="alert">{error}</p>}
        </div>
    </Modal>;
}

export default function ProgramProjects() {
    const { user, disableProjectBoard } = useAuth();
    // Oturum veya yönetim yetkisi değiştiğinde eski pano ve açık özel formları taşıma.
    return <Board key={[user.id, user.program_projects_manager, user.program_projects_company].join('-')}
        user={user} disableProjectBoard={disableProjectBoard}/>;
}

function Board({user, disableProjectBoard}) {
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [params, setParams] = useSearchParams();
    const section = params.get('bolum');
    const id = Number(params.get('id')) || null;
    // Eski ?id=… bağlantıları proje detayını açmaya devam eder.
    const kind = id ? Object.hasOwn(details, section) ? section : 'projects' : 'board';
    const drawer = id ? null : boardDrawer(section, data);
    const DrawerContent = panels[drawer];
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
            // Yetki oturum açıkken verilmişse yönetim ekranını güncel profille aç.
            if (response.data.admin === true && response.data.me === user.id && user.program_projects_manager !== true) {
                const profile = await api.get('/employees/me/', {signal: controller.signal});
                if (controller.signal.aborted) return;
                if (!canReadProjectBoard(profile.data, response.data)) return disableProjectBoard();
                window.dispatchEvent(new CustomEvent('permissions-refreshed', {detail: profile.data}));
                return;
            }
            if (!canReadProjectBoard(user, response.data)) return disableProjectBoard();
            if (!response.data.admin) {
                setEditor(current => current && (current.kind === 'applications'
                    || (['proposals', 'shares'].includes(current.kind) && !current.item?.id)) ? current : null);
                setFilters(current => current.department ? {...current, department:''} : current);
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
        const interval = window.setInterval(refresh, 60000);
        document.addEventListener('visibilitychange', refresh);
        return () => {
            window.clearTimeout(initial);
            window.clearInterval(interval);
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
            const response = await projectRequest(method, path, payload);
            await reload();
            if (success !== null) notice.success({ key:'program-action', content:success || 'Kaydedildi.', duration:2 });
            return response.data;
        } catch (err) {
            if ([403,409].includes(err.response?.status)) await reload();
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
    const back = <button className="pp-return" onClick={() => select('board')}>
        <ArrowLeft size={16}/>Panoya dön
    </button>;
    const detail = item && (kind === 'projects'
        ? <ProjectDetail key={[item.id, data.admin, item.private].join('-')} {...props} item={item} back={back} reload={reload}/>
        : <div className="pp-pane">{back}<Detail key={kind + item.id} {...props} item={item}/></div>);
    return <ConfigProvider theme={theme}>
    <div className="pp" ref={heading} tabIndex={-1}>
        {context}
        {error && <div className="pp-fail" role="alert">{error}<Button onClick={reload} loading={refreshing}>Tekrar dene</Button></div>}
        {!data && !error && <div className="pp-empty" role="status">Atölye yükleniyor…</div>}
        {data && <>
            {detail || <Whiteboard {...props} filters={filters} setFilters={setFilters}
                controls={<BoardMenu {...props} {...{filters, setFilters, refreshing, reload}}/>}/>}
            {drawer && <Drawer open title={drawer === 'applications' && !data.admin ? 'Başvurularım' : panelTitles[drawer]} size="min(100vw, 575px)"
                keyboard={!editor} onClose={() => select('board')}>
                <div className="pp">
                    <DrawerContent {...props}/>
                </div>
            </Drawer>}
            {data.admin && editor?.kind === 'panel' && <Panel data={data} run={run} onClose={close}/>}
            {data.admin && editor?.kind === 'settings' && <ReminderSettings run={run} onClose={close}/>}
            {editor?.kind === 'shares' && (data.admin || !editor.item?.id) &&
                <ShareEditor {...props} item={editor.item} onClose={record => {
                    close();
                    if (record) {
                        if (!editor.item?.id) setFilters({list:filters.list, collection:record.kind});
                        select('projects', record.id);
                    }
                }}/>}
            {editor?.kind === 'proposals' && (data.admin || !editor.item?.id) && <ProposalEditor {...props} item={editor.item}
                onClose={record => {close(); if (record && drawer !== 'inbox') select('proposals', record.id);}}/>}
            {editor?.kind === 'applications' && <ApplicationEditor {...props} item={editor.item} onClose={close}/>}
            {data.admin && ['teams','projects'].includes(editor?.kind) && <Editor {...editor} data={data} onClose={close} onSave={save}/>}
        </>}
    </div>
    </ConfigProvider>;
}
