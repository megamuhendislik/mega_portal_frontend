import React, { useState, useEffect } from 'react';
import api from '../../../services/api';
import { formatIstanbulDate, formatIstanbulTime } from '../../../utils/dateUtils';
import { Cpu, RefreshCw, ChevronDown, ChevronRight, Activity, Monitor } from 'lucide-react';

const eventBadge = {
    LOGIN: 'bg-blue-100 text-blue-700',
    HEARTBEAT: 'bg-green-100 text-green-700',
};

const fmtDate = (v) => (v ? `${formatIstanbulDate(v)} ${formatIstanbulTime(v)}` : '-');

const TelemetryTab = ({ programId }) => <TelemetryHistory key={programId} programId={programId} />;

function TelemetryHistory({ programId }) {
    const [query, setQuery] = useState({ version: '' });
    const [response, setResponse] = useState(null);
    const [versions, setVersions] = useState([]);
    const [expanded, setExpanded] = useState(null);
    const { version } = query;
    const { results: rows = [], count = rows.length } = response || {};
    const selected = versions.find(entry => entry.version === version);
    const loading = response === null;
    const failed = response === false;

    function load(nextVersion) {
        setExpanded(null);
        setResponse(null);
        setQuery({ version: nextVersion });
    }

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        const params = query.version ? { version: query.version } : {};
        api.get(`/external-programs/${programId}/telemetry/`, { params, signal })
            .then(({ data }) => {
                if (signal.aborted) return;
                // Eski API sürüm filtresini yok sayar. Tüm kayıtları tek sürümmüş gibi göstermeyelim.
                setVersions(data.versions || []);
                if (query.version && !data.versions) {
                    setQuery({ version: '' });
                    return;
                }
                setResponse(data);
            })
            .catch(() => { if (!signal.aborted) setResponse(false); });
        return () => controller.abort();
    }, [programId, query]);

    return (
        <div className="space-y-3" aria-busy={loading}>
            <div className="flex flex-wrap items-center gap-2">
                {(versions.length > 0 || version) && <label className="flex flex-wrap items-center gap-2 text-sm font-medium text-slate-700 min-w-0">
                    Sürüm
                    <select aria-label="Telemetri sürümü" value={version} onChange={e => load(e.target.value)}
                        className="max-w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
                        <option value="">Tüm sürümler</option>
                        {versions.map(item => <option key={item.version} value={item.version}>
                            {item.version} · {item.count} kayıt
                        </option>)}
                        {version && !selected && <option value={version}>{version}</option>}
                    </select>
                </label>}
                {version && <button type="button" onClick={() => load('')} className="text-xs font-medium text-blue-700 hover:underline">
                    Filtreyi temizle
                </button>}
                <button type="button" onClick={() => load(version)} disabled={loading}
                    className="ml-auto flex items-center gap-1.5 px-3 py-2 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg disabled:opacity-50">
                    <RefreshCw size={14} /> {failed ? 'Tekrar dene' : 'Yenile'}
                </button>
            </div>

            {loading ? <p role="status" className="text-center py-8 text-slate-500">Yükleniyor…</p>
            : failed ? <p role="alert" className="text-sm text-rose-700">Telemetri kayıtları yüklenemedi.</p>
            : !rows.length ? <div className="text-center py-8 text-slate-500">
                <Cpu size={32} className="mx-auto mb-2 opacity-50" />
                <p>{version ? 'Bu sürüme ait telemetri kaydı yok.' : 'Henüz telemetri kaydı yok'}</p>
            </div> : <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600" role="status">
                <Activity size={16} className="text-slate-400" />
                <span>{count > rows.length ? `${count} kayıttan son ${rows.length} kayıt gösteriliyor` : `${count} kayıt`}</span>
                {selected && <>
                    <span>· {selected.users} kullanıcı · {selected.devices} cihaz</span>
                    <span className="text-xs text-slate-500">Son bildirim · {fmtDate(selected.last_seen)}</span>
                </>}
            </div>}

            {rows.length > 0 && <div className="overflow-x-auto">
                <table className="w-full text-sm">
                    <thead>
                        <tr className="bg-slate-50 text-xs text-slate-500 uppercase">
                            <th className="px-3 py-2 text-left w-6"></th>
                            <th className="px-3 py-2 text-left">Zaman</th>
                            <th className="px-3 py-2 text-left">Tür</th>
                            <th className="px-3 py-2 text-left">Kullanıcı</th>
                            <th className="px-3 py-2 text-left">Cihaz</th>
                            <th className="px-3 py-2 text-left">Sürüm</th>
                            <th className="px-3 py-2 text-left">IP</th>
                            <th className="px-3 py-2 text-left">İşletim Sistemi</th>
                            <th className="px-3 py-2 text-left">CPU</th>
                            <th className="px-3 py-2 text-left">RAM</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {rows.map(row => {
                            const isOpen = expanded === row.id;
                            const progs = row.extra?.installed_programs || [];
                            const procs = row.extra?.processes || [];
                            return (
                                <React.Fragment key={row.id}>
                                    <tr
                                        className="hover:bg-slate-50 cursor-pointer"
                                        onClick={() => setExpanded(isOpen ? null : row.id)}
                                    >
                                        <td className="px-3 py-2 text-slate-400">
                                            {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                                        </td>
                                        <td className="px-3 py-2 text-xs text-slate-600 whitespace-nowrap">{fmtDate(row.created_at)}</td>
                                        <td className="px-3 py-2">
                                            <span className={`px-2 py-0.5 rounded text-xs font-medium ${eventBadge[row.event_type] || 'bg-slate-100'}`}>
                                                {row.event_type === 'LOGIN' ? 'Giriş' : 'Ping'}
                                            </span>
                                        </td>
                                        <td className="px-3 py-2 font-medium text-slate-700">{row.user_name || '-'}</td>
                                        <td className="px-3 py-2 text-slate-600">
                                            {row.hostname || '-'}
                                            {row.access === null && <span className="block whitespace-nowrap text-xs text-amber-800">Erişim kaydı yok</span>}
                                        </td>
                                        <td className="px-3 py-2 text-xs font-mono text-slate-600">{row.app_version || '-'}</td>
                                        <td className="px-3 py-2 text-xs font-mono text-slate-600">{row.ip_address || '-'}</td>
                                        <td className="px-3 py-2 text-xs text-slate-600">{`${row.os_name || ''} ${row.os_version || ''}`.trim() || '-'}</td>
                                        <td className="px-3 py-2 text-xs text-slate-600">{row.cpu_model || '-'}</td>
                                        <td className="px-3 py-2 text-xs text-slate-600">{row.ram_mb ? `${(row.ram_mb / 1024).toFixed(1)} GB` : '-'}</td>
                                    </tr>
                                    {isOpen && (
                                        <tr className="bg-slate-50/60">
                                            <td colSpan={10} className="px-6 py-3">
                                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1 text-xs">
                                                    <Detail label="HWID" value={row.hwid} mono />
                                                    <Detail label="MAC Adresi" value={row.mac_address} mono />
                                                    <Detail label="OS Kullanıcısı" value={row.os_username} />
                                                    <Detail label="Mimari" value={row.architecture} />
                                                    <Detail label="Disk Seri No" value={row.disk_serial} mono />
                                                    <Detail label="Ekran Çözünürlüğü" value={row.screen_resolution} />
                                                    <Detail label="Saat Dilimi" value={row.timezone} />
                                                </div>
                                                {progs.length > 0 && (
                                                    <div className="mt-3">
                                                        <p className="text-xs font-medium text-slate-500 mb-1 flex items-center gap-1">
                                                            <Monitor size={12} /> Yüklü Programlar ({progs.length})
                                                        </p>
                                                        <p className="text-xs text-slate-600 leading-relaxed">{progs.join(', ')}</p>
                                                    </div>
                                                )}
                                                {procs.length > 0 && (
                                                    <div className="mt-2">
                                                        <p className="text-xs font-medium text-slate-500 mb-1">Çalışan İşlemler ({procs.length})</p>
                                                        <p className="text-xs text-slate-600 leading-relaxed">{procs.join(', ')}</p>
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    )}
                                </React.Fragment>
                            );
                        })}
                    </tbody>
                </table>
            </div>}
        </div>
    );
}

const Detail = ({ label, value, mono = false }) => (
    <div className="flex gap-2">
        <span className="text-slate-400 min-w-[110px]">{label}:</span>
        <span className={`text-slate-700 break-all ${mono ? 'font-mono' : ''}`}>{value || '—'}</span>
    </div>
);

export default TelemetryTab;
