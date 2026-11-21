import { useCallback, useEffect, useRef, useState } from 'react';
import ModalOverlay from './ui/ModalOverlay';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import useSmartPolling from '../hooks/useSmartPolling';
import { Info, CheckCircle2, AlertTriangle, AlertOctagon } from 'lucide-react';
import { normalizePopupQueue } from '../utils/popupNotifications';

const TONE_STYLES = {
  INFO:    { color: 'bg-blue-600',    Icon: Info },
  SUCCESS: { color: 'bg-emerald-600', Icon: CheckCircle2 },
  WARNING: { color: 'bg-amber-500',   Icon: AlertTriangle },
  ERROR:   { color: 'bg-red-600',     Icon: AlertOctagon },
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
    try { await api.post(`/notifications/${id}/mark_read/`); }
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
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className={`${color} p-5 text-white flex items-center gap-3`}>
          <Icon size={24} />
          <h3 className="text-lg font-semibold flex-1">{current.title}</h3>
        </div>
        <div className="p-6">
          <p className="text-slate-700 whitespace-pre-wrap break-words max-h-[60vh] overflow-y-auto">{current.message}</p>
          {total > 1 && (
            <p className="text-xs text-slate-400 mt-3">{total - queue.length + 1} / {total}</p>
          )}
          <div className="flex gap-3 justify-end mt-6">
            <button
              type="button"
              onClick={acknowledge}
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-slate-800 text-white hover:bg-slate-900 disabled:opacity-50"
            >
              Tamam
            </button>
          </div>
        </div>
      </div>
    </ModalOverlay>
  );
}
