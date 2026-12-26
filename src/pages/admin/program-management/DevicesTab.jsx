import { useState } from 'react';
import { Monitor, Search, UsersRound } from 'lucide-react';
import { formatIstanbulDate, formatIstanbulTime } from '../../../utils/dateUtils';
import { distribution } from './versionDistribution';

const deviceStatus = { ACTIVE: 'Aktif', BLOCKED: 'Engelli', PENDING: 'Onay bekliyor' };
const dateTime = value => value ? `${formatIstanbulDate(value)} ${formatIstanbulTime(value)}` : '—';

function DeviceRow({ device, current, onToggle, pending }) {
    const { report, hostname, hwid, status } = device;
    const active = status === 'ACTIVE';
    const latest = report.version && report.version === current;
    const action = active ? 'Engelle' : 'İzin ver';
    const source = report.source === 'telemetry' ? 'Telemetri' : 'Giriş';
    return <li className="grid gap-2 border-t border-slate-100 px-3 py-3 text-xs text-slate-500 [grid-template-columns:repeat(auto-fit,minmax(min(100%,152px),1fr))]">
        <div className="min-w-0 space-y-1">
            <p className="text-sm font-semibold text-slate-800 break-words">{hostname || 'İsimsiz cihaz'}</p>
            <p title={hwid} className="font-mono truncate">{hwid || 'Cihaz kimliği yok'}</p>
            <p>{device.access_count} giriş · {device.last_ip || 'IP yok'}</p>
        </div>
        <div className="space-y-1">
            {report.version ? <>
                <span className={`inline-block rounded-md font-semibold px-2 py-1 ${latest ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-700'}`}>
                    v{report.version}{latest && ' · Güncel'}
                </span>
                <p>{source} · {dateTime(report.time)}</p>
            </> : <p className="font-medium text-slate-600">Sürüm bilinmiyor</p>}
            {report.source !== 'login' && <p>Son erişim · {dateTime(device.last_access)}</p>}
        </div>
        <div className="flex items-center justify-between gap-2 sm:justify-end">
            <span className={active ? 'text-emerald-700' : 'text-amber-800'}>{deviceStatus[status] || status}</span>
            <button type="button" onClick={() => onToggle(device.id)} disabled={pending}
                aria-label={`${action} · ${device.user_username} · ${hostname || hwid}`}
                className={`rounded-lg py-2 px-2.5 font-medium disabled:opacity-50 ${active ? 'text-rose-700 hover:bg-rose-50' : 'text-blue-700 bg-blue-50 hover:bg-blue-100'}`}>
                {action}
            </button>
        </div>
    </li>;
}

export default function DevicesTab({ accessList, current, onToggle, pending }) {
    const [search, setSearch] = useState('');
    const [status, setStatus] = useState('');
    const [version, setVersion] = useState('');
    if (!accessList.length) {
        return <div className="text-center py-8 text-slate-500">
            <Monitor size={32} className="mx-auto mb-2 opacity-50" />
            <p>Henüz kayıtlı cihaz yok</p>
        </div>;
    }
    const { accounts, deviceCount, versions } = distribution(accessList, { search, status, version });
    return <section className="space-y-4" aria-label="Sürüm dağılımı">
        <div>
            <h3 className="font-semibold text-slate-800">Sürüm dağılımı</h3>
            <p className="mt-1 text-xs text-slate-500">Güncel sürüm, telemetriyle bildirilen en yüksek sürümdür. Cihazlarda son bildirilen sürüm, telemetri yoksa son girişteki sürüm gösterilir.</p>
        </div>
        <div className="flex flex-wrap gap-2">
            <label className="relative flex items-center min-w-0 flex-1 basis-52">
                <Search size={16} className="absolute left-3 text-slate-400" />
                <input type="search" aria-label="Hesap veya cihaz ara" placeholder="Hesap veya cihaz ara"
                    value={search} onChange={e => { setSearch(e.target.value); setVersion(''); }}
                    className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm" />
            </label>
            <select aria-label="Erişim durumu" value={status} onChange={e => { setStatus(e.target.value); setVersion(''); }}
                className="flex-auto sm:flex-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
                <option value="">Tüm durumlar</option>
                {Object.entries(deviceStatus).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
        </div>
        <div role="group" aria-label="Sürüme göre filtrele" className="flex flex-wrap gap-2">
            {versions.map(bucket => {
                const selected = version === bucket.version;
                return <button type="button" key={bucket.version ?? 'unknown'} aria-pressed={selected}
                    onClick={() => setVersion(selected ? '' : bucket.version)}
                    className={`flex flex-col items-start border rounded-lg px-3 py-2 text-sm ${selected ? 'border-blue-500 bg-blue-50 text-blue-800' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}>
                    <span className="font-semibold">{bucket.version ? 'v' + bucket.version : 'Bilinmiyor'}</span>
                    <span className="text-xs">{bucket.users} kullanıcı · {bucket.devices} cihaz</span>
                </button>;
            })}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-600">
            <span role="status">{accounts.length} kullanıcı · {deviceCount} farklı cihaz</span>
            {(status || search || version !== '') && <button className="text-blue-700 hover:underline"
                onClick={() => { setSearch(''); setStatus(''); setVersion(''); }}>Filtreleri temizle</button>}
        </div>
        {!accounts.length && <p className="text-sm text-center py-6 text-slate-500">Filtrelerle eşleşen cihaz yok.</p>}
        {accounts.map(account => <section key={account.user} className="rounded-xl border border-slate-200 overflow-hidden">
            <header className="flex flex-wrap items-center gap-2 px-3 py-2.5 bg-slate-50">
                <UsersRound size={16} className="text-slate-500" />
                <h4 className="text-sm font-semibold text-slate-800 break-words min-w-0">{account.name}</h4>
                <span className="text-xs text-slate-500 break-all">@{account.username}</span>
                <span className="ml-auto text-xs text-slate-600">{account.devices.length} erişim kaydı</span>
            </header>
            <ul>{account.devices.map(device => <DeviceRow key={device.id} {...{ device, current, onToggle, pending }} />)}</ul>
        </section>)}
    </section>;
}
