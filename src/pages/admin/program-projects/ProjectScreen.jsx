import { useEffect, useState } from 'react';
import { Modal } from 'antd';
import { ChevronLeft, ChevronRight, Expand, Shrink, ZoomIn } from 'lucide-react';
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
    const [actualSize, setActualSize] = useState(false);
    const current = screens[index];
    function show(next) {
        setIndex(next);
        setActualSize(false);
    }
    const move = delta => show((index + delta + screens.length) % screens.length);
    return <>
        <button type="button" className="ppd-photo" onClick={() => show(0)}
            aria-label={title + ' görsellerini büyüt'}>
            <ProjectScreen key={screens[0].id} file={screens[0]}/>
            <span><Expand size={15}/>{screens.length} görsel</span>
        </button>
        {current && <Modal open centered title={title} width="min(96vw, 1480px)" footer={null}
            onCancel={() => setIndex(null)}>
            <div className="ppd-viewer">
                <div key={current.id} className="ppd-viewport" data-actual={actualSize}
                    role="region" aria-label={title + ' ekranı'} tabIndex={actualSize ? 0 : undefined}>
                    <ProjectScreen file={current}/>
                </div>
                <div className="ppd-controls">
                    <button type="button" onClick={() => setActualSize(value => !value)}>
                        {actualSize ? <><Shrink size={17}/> Ekrana sığdır</> : <><ZoomIn size={17}/> Gerçek boyut</>}
                    </button>
                    {screens.length > 1 && <div>
                        <button type="button" aria-label="Önceki görsel" onClick={() => move(-1)}><ChevronLeft size={18}/></button>
                        <span>{index + 1} / {screens.length}</span>
                        <button type="button" aria-label="Sonraki görsel" onClick={() => move(1)}><ChevronRight size={18}/></button>
                    </div>}
                </div>
                <p aria-live="polite">{current.body || 'Proje ekranı'}</p>
            </div>
        </Modal>}
    </>;
}
