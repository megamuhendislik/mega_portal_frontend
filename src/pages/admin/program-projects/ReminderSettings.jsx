import { useEffect, useState } from 'react';
import { Button, Modal } from 'antd';
import { ChevronDown } from 'lucide-react';
import api from '../../../services/api';
import './ReminderSettings.css';

const endpoint = '/program-projects/reminder-settings/';
const groups = {
    engineer: 'Mühendisler',
    technician: 'Teknik ressamlar',
    project_manager: 'Proje müdürleri',
};
const frequencies = {
    OFF: 'Kapalı',
    TWICE_WEEKLY: 'Haftada 2 kez',
    WEEKLY: 'Haftada 1 kez',
    BIWEEKLY: '2 haftada bir',
    MONTHLY: '30 günde bir',
};

export function ReminderFrequencies({ values, onChange, disabled }) {
    return <div className="pp-reminder-rows">
        {Object.entries(groups).map(([key, name]) => <label key={key}>
            {name}
            <span>
                <select name={key} value={values[key]} disabled={disabled}
                    onChange={e => onChange({...values, [key]:e.target.value})}>
                    {Object.entries(frequencies).map(([value, label]) =>
                        <option key={value} value={value}>{label}</option>)}
                </select>
                <ChevronDown size={16} aria-hidden="true"/>
            </span>
        </label>)}
    </div>;
}

export default function ReminderSettings({ run, onClose }) {
    const [initial, setInitial] = useState(null);
    const [values, setValues] = useState(null);
    const [attempt, setAttempt] = useState(0);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    useEffect(() => {
        const ctrl = new AbortController();
        api.get(endpoint, {signal:ctrl.signal}).then(({data}) => {
            if (ctrl.signal.aborted) return;
            const settings = Object.fromEntries(Object.keys(groups).map(key => [key, data[key]]));
            if (!Object.values(settings).every(value => Object.hasOwn(frequencies, value))) throw new Error();
            setInitial(settings);
            setValues(settings);
        }).catch(err => {
            if (ctrl.signal.aborted) return;
            setError(err.response?.status === 403 ? 'Bu ayarlara erişim yetkin yok.' : 'Hatırlatma ayarları yüklenemedi.');
        });
        return () => ctrl.abort();
    }, [attempt]);

    const changed = initial && Object.keys(groups).some(key => initial[key] !== values[key]);
    async function save() {
        if (!changed || saving) return;
        setError('');
        setSaving(true);
        try {
            await run('post', endpoint, values, 'Hatırlatma ayarları kaydedildi.');
            onClose();
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    return <Modal open title="Atölye ayarları" centered width={490}
        onOk={save} okText="Kaydet" okButtonProps={{disabled:!changed}} confirmLoading={saving}
        onCancel={saving ? undefined : onClose} cancelText="Vazgeç" closable={!saving} mask={{closable:!saving}}>
        <section className="pp-reminder-settings">
            <h3>Fikir hatırlatması</h3>
            <p>Çalışanlara fikir önermeleri için ne sıklıkla hatırlatma gösterilsin?</p>
            {values ? <>
                <ReminderFrequencies values={values} onChange={next => {setError(''); setValues(next);}} disabled={saving}/>
                <p>Muhasebe çalışanları, sistem ve Atölye yöneticileri ile diğer personel bu hatırlatmayı görmez.</p>
            </> : !error && <p role="status">Ayarlar yükleniyor…</p>}
            {error && <div role="alert">{error}
                {!values && <Button type="link" onClick={() => {setError(''); setAttempt(i => i + 1);}}>Tekrar dene</Button>}
            </div>}
        </section>
    </Modal>;
}
