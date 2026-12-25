import { useEffect, useMemo, useState } from 'react';
import api from '../../services/api';
import useSmartPolling from '../../hooks/useSmartPolling';
import { getIstanbulToday } from '../../utils/dateUtils';
import { loadLeaveOverview, leaveFailure } from './leaveDisplay';

export function useTeamLeave(params = {}, refreshKey = 0) {
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState(null);
    const enabled = params !== null;
    const query = new URLSearchParams(Object.entries(params || {}).filter(([, value]) => value != null));
    query.sort();
    const search = query.toString();
    // Açık sekmede gece yarısından sonra eski yılın kotası kalmasın.
    // Aynı gün içindeki kontroller API isteği oluşturmaz.
    const [today, setToday] = useState(getIstanbulToday);
    useSmartPolling(() => setToday(getIstanbulToday()), 30000, enabled);
    const key = JSON.stringify([search, refreshKey, attempt, today]);

    useEffect(() => {
        if (!enabled) return;
        const controller = new AbortController();
        const { signal } = controller;
        const fetchOverview = async params => {
            const { data } = await api.get('/attendance-analytics/leave-overview/', { params, signal });
            return data;
        };
        loadLeaveOverview(Object.fromEntries(new URLSearchParams(search)), fetchOverview).then(data => {
            if (!signal.aborted) setResult({ key, data });
        }).catch((error) => {
            if (!signal.aborted) setResult({ key, ...leaveFailure(error, new URLSearchParams(search).has('detail_id')) });
        });
        return () => controller.abort();
    }, [key, search, enabled]);

    // Kapsam değiştiğinde önceki ekip veya kişinin değerlerini göstermeyin.
    const current = enabled && result?.key === key ? result : null;
    const data = current?.data;
    const byId = useMemo(() => Object.fromEntries(
        (data?.employees || []).map(row => [row.employee_id, { ...row, as_of: data.as_of }])
    ), [data]);
    return {
        data, byId, loading: !current, error: current?.error, unavailable: current?.unavailable,
        retry: () => setAttempt(n => n + 1),
    };
}
