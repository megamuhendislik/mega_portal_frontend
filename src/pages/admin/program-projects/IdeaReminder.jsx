import { useEffect, useState } from 'react';
import { message, Modal } from 'antd';
import { Lightbulb } from 'lucide-react';
import api from '../../../services/api';
import { ProposalEditor } from './Proposal';
import { explainError, projectRequest } from './projectRequest';

function busy() {
    if (document.visibilityState !== 'visible' || document.activeElement?.matches('input, textarea, select, [contenteditable=true]')) {
        return true;
    }
    return [...document.querySelectorAll('.modal-overlay-enter, [aria-modal=true], .ant-modal-wrap, .nb-panel')]
        .some(node => node.getClientRects().length > 0);
}

async function sendIdea(method, path, payload, success) {
    try {
        const {data} = await projectRequest(method, path, payload);
        message.success(success);
        return data;
    } catch (err) {
        if (err.response?.status === 403) throw new Error('Bu davetin süresi dolmuş veya hatırlatmalar kapatılmış.');
        throw new Error(explainError(err));
    }
}

export default function IdeaReminder({ employeeId }) {
    const [stage, setStage] = useState(null);
    useEffect(() => {
        const ctrl = new AbortController();
        let claimed = false;
        let timer = setTimeout(check, 7000);
        async function check() {
            if (ctrl.signal.aborted) return;
            // Başka bir pencere açıksa gösterim hakkını tüketme.
            if (busy()) {
                timer = setTimeout(check, 4000);
                return;
            }
            if (claimed) {
                setStage('prompt');
                return;
            }
            try {
                const {data} = await api.post('/program-projects/idea-reminder/', {}, {signal:ctrl.signal});
                if (data.show === true) {
                    claimed = true;
                    check();
                }
            } catch {
                // İsteğe bağlı hatırlatma ana sayfadaki işlemleri kesmemeli.
            }
        }
        return () => { clearTimeout(timer); ctrl.abort(); };
    }, []);

    const close = () => setStage(null);
    if (stage === 'form') return <ProposalEditor invitation run={sendIdea} onClose={close}
        data={{me:employeeId, projects:[], people:[], company:false}}/>;
    if (stage !== 'prompt') return null;
    return <Modal open centered width={440} onCancel={close} onOk={() => setStage('form')}
        cancelText="Şimdi değil" okText="Fikir öner" cancelButtonProps={{type:'text'}}
        title={<span className="flex items-center gap-2 text-sm font-semibold text-blue-700">
            <Lightbulb size={18} aria-hidden="true"/>Mega Atölye
        </span>}>
        <h2 className="mt-5 mb-2 text-[22px] leading-tight font-semibold tracking-tight text-slate-900">
            İşini kolaylaştıracak bir fikrin var mı?
        </h2>
        <p className="mb-6 leading-relaxed text-slate-600">
            Hangi işi sık sık tekrarlıyorsun? Ekibine zaman kazandıracak önerini Atölye yöneticileriyle paylaş.
        </p>
    </Modal>;
}
