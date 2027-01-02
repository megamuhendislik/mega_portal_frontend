import { useEffect, useState } from 'react';
import { Button, Modal } from 'antd';
import { Copy, Eye, FileText, Folder, Plus } from 'lucide-react';
import api from '../../../services/api';
import { formatIstanbulDate } from '../../../utils/dateUtils';
import { byId, nameOf } from './board';
import { DownloadFile } from './Proposal';
import { shareLabels } from './shares';

function SourcePreview({ item, onClose }) {
    const [content, setContent] = useState(null);
    const [error, setError] = useState('');
    const [copyStatus, setCopyStatus] = useState('');
    useEffect(() => {
        const ctrl = new AbortController();
        api.get('/program-shares/' + item.id + '/', {signal:ctrl.signal}).then(({data}) => {
            if (typeof data.content !== 'string') throw new Error();
            if (!ctrl.signal.aborted) setContent(data.content);
        }).catch(() => {
            if (!ctrl.signal.aborted) setError('Dosya açılamadı. Panoyu yenileyip tekrar dene.');
        });
        return () => ctrl.abort();
    }, [item.id]);
    async function copy() {
        try {
            await navigator.clipboard.writeText(content);
            setCopyStatus('İçerik kopyalandı.');
        } catch { setCopyStatus('Kopyalama izni yok. Metni seçip kopyalayabilirsin.'); }
    }
    return <Modal open title={item.share.filename} onCancel={onClose} centered width={760}
        footer={<Button onClick={onClose}>Kapat</Button>}>
        {error ? <p role="alert">{error}</p> : content === null ? <p role="status">Dosya açılıyor…</p> : <>
            <div className="pps-preview-tools">
                <Button icon={<Copy size={15}/>} onClick={copy}>İçeriği kopyala</Button>
                <span role="status">{copyStatus}</span>
            </div>
            <pre className="pps-source" tabIndex={0}>{content}</pre>
        </>}
    </Modal>;
}

export default function ShareDetail({item, data, select, edit}) {
    const [preview, setPreview] = useState(false);
    const {share} = item;
    if (!share) {
        const related = (data.projects || []).filter(p => p.share?.source_project === item.id);
        return <div className="pps-related">
            {!!related.length && <b>İlgili çalışmalar</b>}
            {related.map(p => <button type="button" key={p.id} className="ppd-link" onClick={() => select('projects', p.id)}>
                <FileText size={16}/>{p.title} <span className="ppd-note">{shareLabels[p.share.kind]}</span>
            </button>)}
            <button type="button" className="ppd-link" onClick={() => edit('shares', {source_project:item.id})}>
                <Plus size={16}/>Bu projeyle ilgili çalışma paylaş
            </button>
        </div>;
    }
    const project = byId(data.projects, share.source_project);
    return <div className="pps-related">
        <span className="ppd-note">Paylaşan · {nameOf(data, share.author)} {share.created_at && ' · '+formatIstanbulDate(share.created_at)}</span>
        {project && <button type="button" className="ppd-link" onClick={() => select('projects', project.id)}>
            <Folder size={16}/>{project.title}
        </button>}
        {share.has_file && <>
            <div className="ppq pps-preview-tools">
                <Button onClick={() => setPreview(true)} icon={<Eye size={16}/>}>Önizle</Button>
                <DownloadFile message={share} url={'/program-shares/' + item.id + '/download/'}/>
            </div>
            {share.kind === 'CLAUDE_SKILL' && <small>Kullanmadan önce talimatları ve istediği erişimleri incele.</small>}
            {preview && <SourcePreview item={item} onClose={() => setPreview(false)}/>}
        </>}
        {!share.has_file && share.kind !== 'SHOWCASE' && <span>Bu fikir için henüz dosya eklenmedi.</span>}
        {data.admin && <Button type={item.published ? 'default':'primary'} onClick={() => edit('shares', item)}>
            {item.published ? 'Paylaşımı düzenle' : 'İncele ve yayımla'}
        </Button>}
    </div>;
}
