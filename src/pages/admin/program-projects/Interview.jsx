import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Copy, Download, PencilLine } from 'lucide-react';
import { answered, questions, readDraft, summary } from './questions';
import ProjectPreview from './ProjectPreview';

function readSaved(key) {
    try { return readDraft(localStorage.getItem(key)); } catch { return {}; }
}

export default function Interview({ storageKey, openExample }) {
    const [answers, setAnswers] = useState(() => readSaved(storageKey));
    const [step, setStep] = useState(() => {
        const first = questions.findIndex(q => !answered(answers[q.id]));
        return first < 0 ? questions.length : first;
    });
    const [saveError, setSaveError] = useState(false);
    const [copy, setCopy] = useState('');
    const title = useRef(null);
    const q = questions[step];
    const current = answers[q?.id] ?? {};
    const total = questions.length;
    const count = questions.filter(item => answered(answers[item.id])).length;
    const result = summary(answers);

    function move(index) {
        setCopy('');
        setStep(index);
        requestAnimationFrame(() => title.current?.focus());
    }

    function update(fields) {
        const next = { ...answers, [q.id]: { ...current, ...fields } };
        setAnswers(next);
        try {
            localStorage.setItem(storageKey, JSON.stringify(next));
            setSaveError(false);
        } catch { setSaveError(true); }
    }

    async function copyResult() {
        try {
            await navigator.clipboard.writeText(result);
            setCopy('Kopyalandı. Yanıtlarını bu sohbete yapıştırabilirsin.');
        } catch { setCopy('Panoya erişilemedi. Yanıtlarını dosya olarak indirebilirsin.'); }
    }

    return <div className={q ? 'pp-interview' : 'pp-recap'}>
        {q ? <>
            <section className="pp-question">
                <div className="pp-progress">
                    <span>Soru {step + 1} / {total}</span>
                    <div>{questions.map((item, i) => <button key={item.id} type="button" aria-label={String(i + 1) + '. soru'}
                        aria-current={step === i ? 'step' : undefined} data-done={answered(answers[item.id])}
                        onClick={() => move(i)} />)}</div>
                    <button type="button" className="pp-text" onClick={() => move(total)}>Yanıtlarım</button>
                </div>
                <h2 tabIndex={-1} ref={title} id="pp-question">{q.title}</h2>
                <div className="pp-options" role="group" aria-labelledby="pp-question">
                    {q.options.map(([id, text, detail]) => <button key={id} type="button"
                        aria-pressed={current.choice === id}
                        onClick={() => update({ choice: current.choice === id ? undefined : id })}>
                        <span className="pp-dot">{current.choice === id && <Check size={14} strokeWidth={3} />}</span>
                        <span><strong>{text}</strong><small>{detail}</small></span>
                    </button>)}
                </div>
                <label className="pp-note">Kendi yanıtın <span>(isteğe bağlı)</span>
                    <textarea key={q.id} rows={2} maxLength={1000} placeholder="Farklı bir fikrin varsa buraya yaz…"
                        value={current.note || ''} onChange={event => update({ note: event.target.value })} />
                </label>
                <div className="pp-row pp-nav">
                    <button type="button" className="pp-text" onClick={() => move(step - 1)} disabled={!step}><ArrowLeft size={15} /> Geri</button>
                    <button type="button" className="pp-primary" onClick={() => move(step + 1)}>
                        {step + 1 === total ? 'Özeti gör' : answered(current) ? 'Sonraki soru' : 'Şimdilik geç'} <ArrowRight size={16} />
                    </button>
                </div>
            </section>
            <ProjectPreview question={q} choice={current.choice} openExample={openExample} />
        </> : <>
            <h2 tabIndex={-1} ref={title}>Tasarım tercihlerin</h2>
            <p>{total} sorudan {count} tanesini yanıtladın. Tercihlerin çalışanların erişimini değiştirmez.</p>
            {questions.map((item, index) => {
                const entry = answers[item.id];
                const option = item.options.find(([id]) => id === entry?.choice);
                return <button key={item.id} className="pp-review-line" onClick={() => move(index)}>
                    <span><strong>{item.title}</strong>
                        {option && <small>{option[1]}</small>}
                        {entry?.note?.trim() && <small>{entry.note}</small>}
                        {!answered(entry) && <small>Henüz yanıtlanmadı</small>}
                    </span><PencilLine size={17} />
                </button>;
            })}
            <div className="pp-row pp-actions">
                <button className="pp-primary" disabled={!count} onClick={copyResult}><Copy size={16} /> Sohbet için kopyala</button>
                <a className="pp-text" href={'data:text/markdown;charset=utf-8,' + encodeURIComponent(result)} download="program-projeleri.md"><Download size={16} /> Yanıtları indir</a>
            </div>
            <p role="status">{copy}</p>
        </>}
        <small className="pp-privacy" role="status">{saveError
            ? 'Tarayıcı yanıtları kaydedemedi. Sayfadan çıkmadan önce özetini indir.'
            : 'Yanıtlar yalnızca bu tarayıcıda saklanır. Sohbete otomatik gönderilmez.'}</small>
    </div>;
}
