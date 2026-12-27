import { useCallback, useEffect, useRef, useState } from 'react';
import ModalOverlay from './ui/ModalOverlay';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import useSmartPolling from '../hooks/useSmartPolling';
import { Info, CheckCircle2, AlertTriangle, AlertOctagon } from 'lucide-react';
import { normalizePopupQueue } from '../utils/popupNotifications';

const TONE_STYLES = {
  INFO:    { color: 'bg-blue-50 text-blue-700',       Icon: Info },
  SUCCESS: { color: 'bg-emerald-50 text-emerald-700', Icon: CheckCircle2 },
  WARNING: { color: 'bg-amber-50 text-amber-800',     Icon: AlertTriangle },
  ERROR:   { color: 'bg-rose-50 text-rose-700',       Icon: AlertOctagon },
};

export default function NotificationPopup() {
  const { user } = useAuth();
  const [queue, setQueue] = useState([]);
  const [total, setTotal] = useState(0);
  const [busy, setBusy] = useState(false);

  const userId = user?.id ?? null;
  const mounted = useRef(true);
  const busyRef = useRef(false);
  const userRef = useRef(userId);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => { userRef.current = userId; }, [userId]);

  const fetchPopups = useCallback(() => {
    if (!userId || busyRef.current) return;
    api.get('/notifications/popups/')
      .then((res) => {
        // "Tamam" işlenirken gelen eski liste kapatılan bildirimi geri getirmesin;
        // kullanıcı değiştiyse önceki kullanıcının yanıtı yok sayılır.
        if (!mounted.current || busyRef.current || userRef.current !== userId) return;
        const items = normalizePopupQueue(res.data);
        setQueue(items);
        setTotal(items.length);
      })
      .catch(() => { /* sessizce atla — uygulamayı bloklama */ });
  }, [userId]);

  // Açılışta bir kez; sekme açık kalanlar için sekmeye dönünce ve 5 dakikada bir.
  useEffect(() => { fetchPopups(); }, [fetchPopups]);
  useSmartPolling(fetchPopups, 5 * 60 * 1000, !!userId);

  const current = queue[0];
  if (!current) return null;

  const { color, Icon } = TONE_STYLES[current.type] || TONE_STYLES.INFO;

  const acknowledge = async () => {
    if (busy) return;
    const { id } = current;
    busyRef.current = true;
    setBusy(true);
    try {
      await api.post(`/notifications/${id}/mark_read/`);
      window.dispatchEvent(new Event('notification-acknowledged'));
    }
    catch { /* yine de kuyruktan düş */ }
    finally {
      busyRef.current = false;
      if (mounted.current) {
        setBusy(false);
        setQueue((q) => q.filter((n) => n.id !== id));
      }
    }
  };

  return (
    <ModalOverlay open onClose={acknowledge} level="secondary" closeOnOverlayClick={false} closeOnEsc={false}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[92dvh] overflow-auto p-5 sm:p-6"
        role="alertdialog" aria-modal="true" aria-labelledby="notification-title" aria-describedby="notification-text">
        <div className="flex items-center gap-3">
          <span className={`${color} rounded-xl p-2.5 shrink-0`}><Icon size={20} aria-hidden="true"/></span>
          <h3 id="notification-title" className="text-lg font-semibold leading-snug text-slate-900 min-w-0 break-words">{current.title}</h3>
        </div>
        <p id="notification-text" className="text-sm leading-relaxed text-slate-700 whitespace-pre-wrap break-words my-5">{current.message}</p>
        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
          {total > 1 && (
            <p className="text-xs text-slate-500 mr-auto">Bildirim {total - queue.length + 1} / {total}</p>
          )}
            <button
              type="button"
              autoFocus
              onClick={acknowledge}
              disabled={busy}
              className="px-5 py-2.5 rounded-lg bg-blue-700 text-sm text-white hover:bg-blue-800 disabled:opacity-50"
            >
              Tamam
            </button>
        </div>
      </div>
    </ModalOverlay>
  );
}
