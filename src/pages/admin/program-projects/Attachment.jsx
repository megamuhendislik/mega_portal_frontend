import { useEffect, useId, useLayoutEffect, useRef } from 'react';
import { FileText, Paperclip, X } from 'lucide-react';
import { attachmentError, attachmentTypes } from './attachments';
import { isCardImage } from './board';
import './Proposal.css';

function Thumbnail({ file }) {
    const image = useRef(null);
    useEffect(() => {
        const url = URL.createObjectURL(file);
        image.current.src = url;
        return () => URL.revokeObjectURL(url);
    }, [file]);
    return <img ref={image} alt="" loading="lazy"/>;
}

function sizeText(bytes) {
    return bytes < 1024 * 1024
        ? Math.ceil(bytes / 1024) + ' KB'
        : (bytes / 1024 / 1024).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' MB';
}

export default function Attachment({ files, onChange, disabled, multiple = true, teamChat = false }) {
    const picker = useRef(null);
    const warning = useRef(null);
    const hint = useId();
    const error = teamChat && files.some(f => isCardImage(f.name))
        ? 'Bu dosya adı kart görsellerine ayrılmış. Adını değiştirip tekrar ekle.'
        : attachmentError(files, multiple);
    // Seçim geçersiz olsa da listede kalır. Form eksik ekle gönderilemez.
    useLayoutEffect(() => {
        picker.current.setCustomValidity(error);
    }, [error]);

    useEffect(() => {
        const form = picker.current.form;
        if (disabled || !form) return;
        function paste(event) {
            const incoming = event.clipboardData?.files;
            if (event.defaultPrevented || !incoming?.length) return;
            event.preventDefault();
            onChange([...files, ...incoming]);
        }
        form.addEventListener('paste', paste);
        return () => form.removeEventListener('paste', paste);
    }, [files, onChange, disabled]);

    return <div className="ppq ppq-upload">
        <input hidden ref={picker} type="file" accept={attachmentTypes} multiple={multiple} disabled={disabled}
            aria-invalid={!!error} onInvalid={event => { event.preventDefault(); warning.current?.focus(); }}
            onChange={event => {
                if (event.target.files.length) onChange([...files, ...event.target.files]);
                event.target.value = '';
            }}/>
        {(multiple || !files.length) && <>
            <button className="ppq-btn" type="button" disabled={disabled} aria-describedby={hint}
                aria-label="Dosya ekle" title="Dosya ekle (50 MB)"
                onClick={() => picker.current.click()}>
                <Paperclip size={teamChat ? 18 : 16} aria-hidden="true"/>{!teamChat && 'Dosya ekle'}
            </button>
            <small id={hint} hidden={teamChat}>Ekran görüntüsü yapıştır veya görsel, PDF, Word, Excel, video seç. {multiple ? 'Toplam' : 'En fazla'} 50 MB.</small>
        </>}
        <ul aria-live="polite" aria-label="Seçilen dosyalar">
            {files.map((file, index) => <li key={index} className="ppq-file">
                {!error && /\.(png|jpe?g|webp)$/i.test(file.name)
                    ? <Thumbnail file={file}/> : <FileText size={16} aria-hidden="true"/>}
                <span title={file.name}>{file.name}</span><small>{sizeText(file.size)}</small>
                <button type="button" aria-label={file.name + ' dosyasını kaldır'} disabled={disabled}
                    onClick={() => onChange(files.filter((_, i) => i !== index))}><X size={16}/></button>
            </li>)}
        </ul>
        {error && <p role="alert" tabIndex={-1} ref={warning}>{error}</p>}
    </div>;
}
