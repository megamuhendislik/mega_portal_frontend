import { useEffect, useState } from 'react';
import { Modal } from 'antd';
import { ChevronLeft, ChevronRight, Expand } from 'lucide-react';
import api from '../../../services/api';

// Her okuma oturumla yapılır. Ekleri herkese açık dosya yoluna veya kalıcı önbelleğe koyma.
export function ProjectScreen({ file }) {
    const [src, setSrc] = useState(null);
    useEffect(() => {
        const controller = new AbortController();
        let url;
        api.get(`/program-messages/${file.id}/file/`, { responseType:'blob', signal:controller.signal })
            .then(({ data }) => {
                if (controller.signal.aborted) return;
                url = URL.createObjectURL(data.slice(0, data.size, 'image/png'));
                setSrc(url);
            })
            .catch(() => { if (!controller.signal.aborted) setSrc(''); });
        return () => {
            controller.abort();
            if (url) URL.revokeObjectURL(url);
        };
    }, [file.id]);
    if (!src) return <span className="pp-screen-placeholder">
        {src === null ? 'Görsel yükleniyor…' : 'Görsel açılamadı'}
    </span>;
    return <img src={src} alt={file.body || 'Proje ekranı'} onError={() => setSrc('')}/>;
}

export function ProjectGallery({ screens, title }) {
    const [index, setIndex] = useState(null);
    const current = screens[index];
    const move = delta => setIndex(i => (i + delta + screens.length) % screens.length);
    return <>
        <button type="button" className="ppd-photo" onClick={() => setIndex(0)}
            aria-label={title + ' görsellerini büyüt'}>
            <ProjectScreen key={screens[0].id} file={screens[0]}/>
            <span><Expand size={15}/>{screens.length} görsel</span>
        </button>
        {current && <Modal open centered title={title} width="min(94vw, 1480px)" footer={null}
            onCancel={() => setIndex(null)}>
            <div className="ppd-viewer">
                <ProjectScreen key={current.id} file={current}/>
                <div>
                    {screens.length > 1 && <button aria-label="Önceki görsel" onClick={() => move(-1)}><ChevronLeft/></button>}
                    <p aria-live="polite">{index + 1} / {screens.length} · {current.body || 'Proje ekranı'}</p>
                    {screens.length > 1 && <button aria-label="Sonraki görsel" onClick={() => move(1)}><ChevronRight/></button>}
                </div>
            </div>
        </Modal>}
    </>;
}
