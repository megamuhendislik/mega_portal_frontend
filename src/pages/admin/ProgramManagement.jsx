import { useState, useEffect } from 'react';
import api from '../../services/api';
import {
    Package, Plus, Settings, Shield, Trash2, RefreshCw,
    Monitor, Copy, Eye, EyeOff, X, Check,
    Activity, ChevronRight, Key, UserCheck, Cpu
} from 'lucide-react';
import CreateProgramModal from './program-management/CreateProgramModal';
import DocsTab from './program-management/DocsTab';
import UsersTab from './program-management/UsersTab';
import TelemetryTab from './program-management/TelemetryTab';
import DevicesTab from './program-management/DevicesTab';
import { currentVersion } from './program-management/versionDistribution';
import useSmartPolling from '../../hooks/useSmartPolling';
import { formatIstanbulDate, formatIstanbulTime } from '../../utils/dateUtils';

const ProgramManagement = () => {
    const [programs, setPrograms] = useState([]);
    const [selectedProgram, setSelectedProgram] = useState(null);
    const [accessList, setAccessList] = useState(null);
    const [accessLogs, setAccessLogs] = useState(null);
    const [dashboard, setDashboard] = useState(null);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [activeTab, setActiveTab] = useState('devices');
    const [loading, setLoading] = useState(true);
    const [showKey, setShowKey] = useState({});

    const [revision, setRevision] = useState(0);
    const [loadError, setLoadError] = useState(false);
    const [pending, setPending] = useState(false);
    const programId = selectedProgram?.id;
    const refresh = () => setRevision(n => n + 1);
    useSmartPolling(refresh, 60000, activeTab === 'devices' && !showCreateModal && !pending);

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        api.get('/external-programs/', { signal })
            .then(({ data }) => {
                if (signal.aborted) return;
                setLoadError(false);
                setPrograms(data);
                setSelectedProgram(prev => {
                    if (!prev) return null;
                    const next = data.find(program => program.id === prev.id);
                    return next ? { ...prev, ...next } : null;
                });
            })
            .catch(() => { if (!signal.aborted) setLoadError(true); })
            .finally(() => { if (!signal.aborted) setLoading(false); });
        api.get('/external-programs/dashboard/', { signal })
            .then(res => { if (!signal.aborted) setDashboard(res.data); })
            .catch(() => { if (!signal.aborted) setDashboard(null); });
        return () => controller.abort();
    }, [revision]);

    useEffect(() => {
        if (!programId) return;
        // Program değişince eski isteğin cihazları ve yetki düğmeleri yeni programa taşınmasın.
        const controller = new AbortController();
        const { signal } = controller;
        const load = (path, setData) => {
            api.get(`/external-programs/${programId}/${path}/`, { signal })
                .then(res => { if (!signal.aborted) setData(res.data); })
                .catch(() => { if (!signal.aborted) setData(false); });
        };
        load('access_list', setAccessList);
        load('access_logs', setAccessLogs);
        return () => controller.abort();
    }, [programId, revision]);

    const selectProgram = program => {
        if (programId !== program.id) {
            setAccessList(null);
            setAccessLogs(null);
            setSelectedProgram(program);
        } else {
            refresh();
        }
        setActiveTab('devices');
    };

    const toggleDevice = async accessId => {
        if (pending) return;
        setPending(true);
        try {
            const { data } = await api.post(`/external-programs/${programId}/toggle_device/`, { access_id: accessId });
            setAccessList(list => list && list.map(access => access.id === accessId ? { ...access, status: data.status } : access));
            refresh();
        } catch {
            alert('Cihaz erişimi güncellenemedi. Lütfen tekrar deneyin.');
        } finally {
            setPending(false);
        }
    };

    // Regenerate Key
    const regenerateKey = async (programId) => {
        if (!confirm('⚠️ Dikkat! Anahtar yenilenirse tüm mevcut bağlantılar kesilir. Devam etmek istiyor musunuz?')) return;
        try {
            const res = await api.post(`/external-programs/${programId}/regenerate_key/`);
            alert(`Yeni Anahtar: ${res.data.new_key}`);
            refresh();
            setSelectedProgram(prev => prev?.id === programId ? { ...prev, program_key: res.data.new_key } : prev);
        } catch (err) {
            console.error('Regenerate error:', err);
        }
    };

    // Delete Program
    const deleteProgram = async (programId) => {
        if (!confirm('Bu programı silmek istediğinize emin misiniz? Tüm erişim kayıtları da silinecektir.')) return;
        try {
            await api.delete(`/external-programs/${programId}/`);
            setSelectedProgram(null);
            refresh();
        } catch (err) {
            console.error('Delete error:', err);
        }
    };

    // Update Program
    const updateProgram = async (programId, data) => {
        try {
            await api.patch(`/external-programs/${programId}/`, data);
            refresh();
            setSelectedProgram(prev => prev?.id === programId ? { ...prev, ...data } : prev);
        } catch (err) {
            alert(err.response?.data?.min_version?.[0] || 'Program bilgileri güncellenemedi.');
        }
    };

    // Copy to Clipboard
    const copyToClipboard = (text) => {
        navigator.clipboard.writeText(text);
    };

    const resultColors = {
        SUCCESS: 'bg-green-100 text-green-700',
        INVALID_KEY: 'bg-red-100 text-red-700',
        INVALID_CREDENTIALS: 'bg-red-100 text-red-700',
        PROGRAM_INACTIVE: 'bg-yellow-100 text-yellow-700',
        VERSION_REJECTED: 'bg-orange-100 text-orange-700',
        HWID_BLOCKED: 'bg-red-100 text-red-700',
        HWID_LIMIT: 'bg-orange-100 text-orange-700',
        USER_INACTIVE: 'bg-gray-100 text-gray-700',
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">Program Yönetimi</h1>
                    <p className="text-sm text-slate-500 mt-1">Program sürümlerini ve cihaz erişimlerini takip edin.</p>
                </div>
                <button
                    onClick={() => setShowCreateModal(true)}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                    <Plus size={18} />
                    Yeni Program
                </button>
            </div>

            {loadError && <p role="alert" className="text-sm text-rose-700">Programlar güncellenemedi. <button className="underline" onClick={refresh}>Tekrar dene</button></p>}

            {/* Dashboard Stats */}
            {dashboard && (
                <div className="grid grid-cols-3 gap-2 md:gap-4">
                    <div className="bg-white p-3 sm:p-4 rounded-xl shadow-sm border border-slate-200">
                        <div className="flex items-center gap-3">
                            <div className="hidden sm:block p-2 bg-blue-50 rounded-lg"><Package size={20} className="text-blue-600" /></div>
                            <div>
                                <p className="text-2xl font-bold text-slate-800">{dashboard.total_programs}</p>
                                <p className="text-xs text-slate-500">Toplam Program</p>
                            </div>
                        </div>
                    </div>
                    <div className="bg-white p-3 sm:p-4 rounded-xl shadow-sm border border-slate-200">
                        <div className="flex items-center gap-3">
                            <div className="hidden sm:block p-2 bg-green-50 rounded-lg"><Check size={20} className="text-green-600" /></div>
                            <div>
                                <p className="text-2xl font-bold text-slate-800">{dashboard.active_programs}</p>
                                <p className="text-xs text-slate-500">Aktif Program</p>
                            </div>
                        </div>
                    </div>
                    <div className="bg-white p-3 sm:p-4 rounded-xl shadow-sm border border-slate-200">
                        <div className="flex items-center gap-3">
                            <div className="hidden sm:block p-2 bg-purple-50 rounded-lg"><Monitor size={20} className="text-purple-600" /></div>
                            <div>
                                <p className="text-2xl font-bold text-slate-800">{dashboard.total_devices}</p>
                                <p className="text-xs text-slate-500">Aktif Cihaz</p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Main Content */}
            <div className="grid items-start grid-cols-1 lg:grid-cols-3 gap-4 xl:gap-6">
                {/* Program List (Left Panel) */}
                <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                    <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                        <h2 className="font-semibold text-slate-800">Programlar</h2>
                        <button type="button" onClick={refresh} className="flex items-center gap-1.5 text-sm text-blue-700 hover:underline">
                            <RefreshCw size={14} /> Yenile
                        </button>
                    </div>
                    <div className="divide-y divide-slate-100 max-h-60 lg:max-h-[600px] overflow-y-auto">
                        {loading ? (
                            <div className="p-8 text-center text-slate-400">Yükleniyor...</div>
                        ) : programs.length === 0 && !loadError ? (
                            <div className="p-8 text-center text-slate-400">
                                <Package size={40} className="mx-auto mb-2 opacity-50" />
                                <p>Henüz program eklenmemiş</p>
                            </div>
                        ) : programs.map(prog => (
                            <button
                                key={prog.id}
                                onClick={() => selectProgram(prog)}
                                className={`w-full p-4 text-left hover:bg-slate-50 transition-colors flex items-center justify-between ${selectedProgram?.id === prog.id ? 'bg-blue-50 border-l-4 border-blue-500' : ''
                                    }`}
                            >
                                <div className="min-w-0 [overflow-wrap:anywhere]">
                                    <div className="flex items-center gap-2">
                                        <span className={`w-2 h-2 rounded-full ${prog.is_active ? 'bg-green-500' : 'bg-red-500'}`} />
                                        <span className="font-medium text-slate-800">{prog.name}</span>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-xs text-slate-500">
                                        <span>{currentVersion(prog) ? 'v' + currentVersion(prog) : 'Telemetri bekleniyor'}</span>
                                        <span>•</span>
                                        <span>{prog.active_users} aktif kullanıcı</span>
                                        <span>•</span>
                                        <span>{prog.total_devices} aktif cihaz</span>
                                    </div>
                                </div>
                                <ChevronRight size={16} className="text-slate-400" />
                            </button>
                        ))}
                    </div>
                </div>

                {/* Program Detail (Right Panel) */}
                <div className="lg:col-span-2 min-w-0">
                    {!selectedProgram ? (
                        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-12 text-center text-slate-400">
                            <Settings size={48} className="mx-auto mb-3 opacity-30" />
                            <p>Detayları görüntülemek için bir program seçin</p>
                        </div>
                    ) : (
                        <div className="space-y-4" key={programId}>
                            {/* Program Header */}
                            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
                                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                                    <div className="flex items-center gap-3 min-w-0 [overflow-wrap:anywhere]">
                                        <div className={`p-2 rounded-lg ${selectedProgram.is_active ? 'bg-green-50' : 'bg-red-50'}`}>
                                            <Package size={24} className={selectedProgram.is_active ? 'text-green-600' : 'text-red-600'} />
                                        </div>
                                        <div>
                                            <h2 className="text-lg font-bold text-slate-800">{selectedProgram.name}</h2>
                                            <p className="text-sm text-slate-500">{selectedProgram.description || 'Açıklama yok'}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={() => updateProgram(selectedProgram.id, { is_active: !selectedProgram.is_active })}
                                            className={`px-3 py-1.5 text-sm rounded-lg transition-colors ${selectedProgram.is_active
                                                ? 'bg-red-50 text-red-600 hover:bg-red-100'
                                                : 'bg-green-50 text-green-600 hover:bg-green-100'
                                                }`}
                                        >
                                            {selectedProgram.is_active ? 'Devre Dışı Bırak' : 'Aktif Et'}
                                        </button>
                                        <button
                                            onClick={() => deleteProgram(selectedProgram.id)}
                                            className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                        >
                                            <Trash2 size={18} />
                                        </button>
                                    </div>
                                </div>

                                {/* Key & Version Info */}
                                <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                                    <div className="bg-slate-50 p-3 rounded-lg">
                                        <label className="text-xs font-medium text-slate-500 mb-1 block">Program Anahtarı</label>
                                        <div className="flex items-center gap-2">
                                            <code className="text-sm font-mono text-slate-700 flex-1 truncate">
                                                {showKey[selectedProgram.id]
                                                    ? selectedProgram.program_key
                                                    : selectedProgram.program_key_display}
                                            </code>
                                            <button onClick={() => setShowKey(prev => ({ ...prev, [selectedProgram.id]: !prev[selectedProgram.id] }))}
                                                className="p-1 hover:bg-slate-200 rounded">
                                                {showKey[selectedProgram.id] ? <EyeOff size={14} /> : <Eye size={14} />}
                                            </button>
                                            <button onClick={() => copyToClipboard(selectedProgram.program_key)}
                                                className="p-1 hover:bg-slate-200 rounded">
                                                <Copy size={14} />
                                            </button>
                                            <button onClick={() => regenerateKey(selectedProgram.id)}
                                                className="p-1 hover:bg-red-100 text-red-500 rounded" title="Anahtarı Yenile">
                                                <RefreshCw size={14} />
                                            </button>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                        <div className="rounded-lg bg-blue-50 p-3 text-blue-800">
                                            <p className="text-xs font-medium mb-1">Güncel sürüm</p>
                                            <p className="text-sm font-semibold break-all">{currentVersion(selectedProgram) ? 'v' + currentVersion(selectedProgram) : 'Bekleniyor'}</p>
                                            <p className="mt-1 text-xs">Telemetri · Otomatik</p>
                                        </div>
                                        <div className="bg-slate-50 p-3 rounded-lg">
                                            <p className="text-xs font-medium text-slate-500 mb-1 block">Min. Sürüm</p>
                                            <VersionEditor
                                                key={selectedProgram.id}
                                                value={selectedProgram.min_version}
                                                onSave={(v) => updateProgram(selectedProgram.id, { min_version: v })}
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Tabs */}
                            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                                <div className="flex overflow-x-auto border-b border-slate-100">
                                    {[
                                        { key: 'devices', label: 'Cihazlar', icon: Monitor },
                                        { key: 'telemetry', label: 'Telemetri', icon: Cpu },
                                        { key: 'users', label: 'Yetkili Kullanıcılar', icon: UserCheck },
                                        { key: 'logs', label: 'Erişim Logları', icon: Activity },
                                        { key: 'docs', label: 'API Rehberi', icon: Shield },
                                        { key: 'snippet', label: 'Python Kodu', icon: Key },
                                        { key: 'settings', label: 'Ayarlar', icon: Settings },
                                    ].map(tab => (
                                        <button
                                            key={tab.key}
                                            onClick={() => setActiveTab(tab.key)}
                                            aria-pressed={activeTab === tab.key}
                                            className={`flex shrink-0 items-center gap-2 px-3 py-3 text-sm font-medium transition-colors border-b-2 ${activeTab === tab.key
                                                ? 'border-blue-500 text-blue-600'
                                                : 'border-transparent text-slate-500 hover:text-slate-700'
                                                }`}
                                        >
                                            <tab.icon size={16} />
                                            {tab.label}
                                        </button>
                                    ))}
                                </div>

                                <div className="p-4">
                                    {['devices', 'logs'].includes(activeTab) && (
                                        <AccessContent rows={activeTab === 'devices' ? accessList : accessLogs} onRetry={refresh}>
                                            {activeTab === 'devices' ? (
                                                <DevicesTab accessList={accessList} onToggle={toggleDevice}
                                                    current={currentVersion(selectedProgram)} pending={pending} />
                                            ) : <LogsTab logs={accessLogs} resultColors={resultColors} />}
                                        </AccessContent>
                                    )}
                                    {activeTab === 'telemetry' && (
                                        <TelemetryTab key={selectedProgram.id} programId={selectedProgram.id} />
                                    )}
                                    {activeTab === 'users' && (
                                        <UsersTab
                                            program={selectedProgram}
                                            onUpdate={(data) => {
                                                updateProgram(selectedProgram.id, data);
                                            }}
                                            onRefresh={refresh}
                                        />
                                    )}
                                    {activeTab === 'docs' && (
                                        <DocsTab program={selectedProgram} />
                                    )}
                                    {activeTab === 'snippet' && (
                                        <SnippetTab programKey={selectedProgram.program_key} />
                                    )}
                                    {activeTab === 'settings' && (
                                        <SettingsTab
                                            program={selectedProgram}
                                            onUpdate={(data) => updateProgram(selectedProgram.id, data)}
                                        />
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Create Modal */}
            {showCreateModal && (
                <CreateProgramModal
                    onClose={() => setShowCreateModal(false)}
                    onCreated={() => { setShowCreateModal(false); refresh(); }}
                />
            )}
        </div>
    );
};


// ========== SUB-COMPONENTS ==========

const VersionEditor = ({ value, onSave }) => {
    const [editing, setEditing] = useState(false);
    const [val, setVal] = useState(value);

    if (!editing) {
        return (
            <button type="button" aria-label="Minimum sürümü düzenle"
                className="text-sm font-mono text-slate-700 underline decoration-dotted underline-offset-4 hover:text-blue-600"
                onClick={() => { setVal(value); setEditing(true); }}>
                v{value}
            </button>
        );
    }

    return (
        <div className="flex items-center flex-wrap gap-1">
            <input
                value={val}
                onChange={(e) => setVal(e.target.value)}
                aria-label="Minimum sürüm" maxLength={20}
                className="min-w-0 w-full px-1 py-0.5 text-sm border rounded"
                autoFocus
            />
            <button aria-label="Minimum sürümü kaydet" disabled={!val.trim()} onClick={() => { onSave(val.trim()); setEditing(false); }}
                className="p-0.5 text-green-600 hover:bg-green-50 rounded"><Check size={14} /></button>
            <button aria-label="Vazgeç" onClick={() => setEditing(false)}
                className="p-0.5 text-red-500 hover:bg-red-50 rounded"><X size={14} /></button>
        </div>
    );
};


function AccessContent({ rows, onRetry, children }) {
    if (rows === null) return <p role="status" className="text-sm text-slate-500">Yükleniyor…</p>;
    if (rows === false) return <p role="alert" className="text-sm text-rose-700">
        Kayıtlar yüklenemedi. <button onClick={onRetry} className="underline">Tekrar dene</button>
    </p>;
    return children;
}

const LogsTab = ({ logs, resultColors }) => {
    if (logs.length === 0) {
        return (
            <div className="text-center py-8 text-slate-400">
                <Activity size={32} className="mx-auto mb-2 opacity-50" />
                <p>Henüz erişim logu yok</p>
            </div>
        );
    }

    return (
        <div className="overflow-x-auto">
            <table className="w-full text-sm">
                <thead>
                    <tr className="bg-slate-50 text-xs text-slate-500 uppercase">
                        <th className="px-3 py-2 text-left">Zaman</th>
                        <th className="px-3 py-2 text-left">Kullanıcı</th>
                        <th className="px-3 py-2 text-left">Sonuç</th>
                        <th className="px-3 py-2 text-left">Sürüm</th>
                        <th className="px-3 py-2 text-left">HWID</th>
                        <th className="px-3 py-2 text-left">IP</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {logs.map(log => (
                        <tr key={log.id} className="hover:bg-slate-50">
                            <td className="px-3 py-2 text-xs text-slate-600">
                                {formatIstanbulDate(log.timestamp)} {formatIstanbulTime(log.timestamp)}
                            </td>
                            <td className="px-3 py-2 font-medium text-slate-700">{log.username}</td>
                            <td className="px-3 py-2">
                                <span className={`px-2 py-0.5 rounded text-xs font-medium ${resultColors[log.result] || 'bg-slate-100'}`}>
                                    {log.result}
                                </span>
                            </td>
                            <td className="px-3 py-2 text-xs font-mono">{log.version || '-'}</td>
                            <td className="px-3 py-2 text-xs font-mono">{log.hwid?.substring(0, 12) || '-'}</td>
                            <td className="px-3 py-2 text-xs font-mono">{log.ip_address || '-'}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};


const SnippetTab = ({ programKey }) => {
    const snippet = `# mega_auth.py — MegaPortal Kimlik Doğrulama
import os, json, time, uuid, platform, hashlib, getpass
try:
    import requests
except ImportError:
    print("pip install requests"); exit(1)

BASE_URL = "\${BASE_URL}"
PROGRAM_KEY = "${programKey}"
APP_VERSION = os.environ["APP_VERSION"]  # Bu dağıtımın gerçek sürümünü kullanın.
CACHE_FILE = os.path.join(os.path.expanduser("~"), ".mega_auth_cache.json")

def get_hwid():
    raw = f"{uuid.getnode()}-{platform.node()}-{platform.machine()}"
    return hashlib.sha256(raw.encode()).hexdigest()[:32]

def load_cache():
    try:
        with open(CACHE_FILE, 'r') as f: return json.load(f)
    except: return None

def save_cache(data):
    with open(CACHE_FILE, 'w') as f: json.dump(data, f)

def login(username, password):
    resp = requests.post(f"{BASE_URL}/external-auth/login/", json={
        "program_key": PROGRAM_KEY, "username": username,
        "password": password, "hwid": get_hwid(),
        "device_name": platform.node(), "version": APP_VERSION,
        "device": {"hostname": platform.node(), "app_version": APP_VERSION}
    }, timeout=10)
    data = resp.json()
    if resp.status_code == 200 and data.get('status') == 'success':
        save_cache({"token": data["token"], "user": data["user"]["name"],
                     "expires_at": time.time() + 5 * 3600})
        return True, data["user"]["name"]
    return False, data.get("message", "Hata")

def authenticate():
    cache = load_cache()
    if cache and time.time() < cache.get("expires_at", 0):
        print(f"✅ Hoş geldiniz, {cache['user']}"); return True
    print("\\n🔐 MegaPortal Kimlik Doğrulama")
    for i in range(3):
        ok, msg = login(input("Kullanıcı: "), getpass.getpass("Şifre: "))
        if ok: print(f"✅ Giriş başarılı, {msg}"); return True
        print(f"❌ {msg} | Kalan: {2-i}")
    print("🚫 Başarısız."); exit(1)

# Kullanım: from mega_auth import authenticate; authenticate()`;

    return (
        <div className="space-y-3">
            <div className="flex items-center justify-between">
                <p className="text-sm text-slate-600">
                    <code className="bg-slate-100 px-1.5 py-0.5 rounded text-xs">mega_auth.py</code> olarak kaydedin. APP_VERSION ortam değişkenini dağıttığınız paketin sürümüne ayarlayın.
                </p>
                <button
                    onClick={() => navigator.clipboard.writeText(snippet)}
                    className="flex items-center gap-1 px-3 py-1.5 text-sm bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                >
                    <Copy size={14} /> Kopyala
                </button>
            </div>
            <pre className="bg-slate-900 text-green-400 p-4 rounded-lg text-xs overflow-x-auto max-h-[400px] overflow-y-auto">
                <code>{snippet}</code>
            </pre>
        </div>
    );
};


const SettingsTab = ({ program, onUpdate }) => {
    return (
        <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2">
            {/* Update URL */}
            <SettingRow
                label="Güncelleme Linki"
                description="Eski sürüm kullanan istemcilere gösterilecek URL"
                value={program.update_url || ''}
                onSave={(v) => onUpdate({ update_url: v })}
                type="url"
                placeholder="https://example.com/download"
            />

            {/* Max Devices */}
            <SettingRow
                label="Maks. Cihaz / Kullanıcı"
                description="Her kullanıcı en fazla bu kadar cihaz kaydedebilir"
                value={String(program.max_devices_per_user)}
                onSave={(v) => onUpdate({ max_devices_per_user: parseInt(v) || 1 })}
                type="number"
            />

            {/* HWID Toggle */}
            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                <div>
                    <p className="text-sm font-medium text-slate-700">Donanım Kilidi (HWID)</p>
                    <p className="text-xs text-slate-500">Aktifse cihazlar HWID ile kaydedilir ve takip edilir</p>
                </div>
                <button
                    onClick={() => onUpdate({ require_hwid: !program.require_hwid })}
                    className={`w-12 h-6 rounded-full transition-colors relative ${program.require_hwid ? 'bg-blue-600' : 'bg-slate-300'}`}
                >
                    <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${program.require_hwid ? 'left-6' : 'left-0.5'}`} />
                </button>
            </div>

            {/* Active Toggle */}
            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                <div>
                    <p className="text-sm font-medium text-slate-700">Program Durumu</p>
                    <p className="text-xs text-slate-500">Devre dışı bırakılırsa tüm bağlantılar anlık kesilir</p>
                </div>
                <button
                    onClick={() => onUpdate({ is_active: !program.is_active })}
                    className={`w-12 h-6 rounded-full transition-colors relative ${program.is_active ? 'bg-green-600' : 'bg-red-400'}`}
                >
                    <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${program.is_active ? 'left-6' : 'left-0.5'}`} />
                </button>
            </div>

            {/* Danger Zone */}
            <div className="border border-red-200 rounded-lg p-4 mt-4">
                <h4 className="text-sm font-semibold text-red-700 mb-2">Tehlikeli İşlemler</h4>
                <p className="text-xs text-red-600 mb-3">Bu işlemler geri alınamaz ve mevcut bağlantıları etkileyebilir.</p>
                <div className="flex gap-2">
                    <button
                        onClick={() => {
                            if (confirm('⚠️ Anahtar yenileme tüm mevcut bağlantıları keser. Devam?')) {
                                // regenerateKey logic from parent
                            }
                        }}
                        className="px-3 py-1.5 text-xs bg-amber-50 text-amber-700 hover:bg-amber-100 rounded-lg transition-colors flex items-center gap-1"
                    >
                        <RefreshCw size={14} /> Anahtarı Yenile
                    </button>
                </div>
            </div>
        </div>
    );
};


const SettingRow = ({ label, description, value, onSave, type = 'text', placeholder = '' }) => {
    const [editing, setEditing] = useState(false);
    const [val, setVal] = useState(value);

    if (!editing) {
        return (
            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                <div>
                    <p className="text-sm font-medium text-slate-700">{label}</p>
                    <p className="text-xs text-slate-500">{description}</p>
                </div>
                <div className="flex items-center gap-2">
                    <span className="text-sm text-slate-600 font-mono">{value || '—'}</span>
                    <button onClick={() => { setVal(value); setEditing(true); }} className="p-1 hover:bg-slate-200 rounded"><Settings size={14} className="text-slate-500" /></button>
                </div>
            </div>
        );
    }

    return (
        <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
            <p className="text-sm font-medium text-slate-700 mb-2">{label}</p>
            <div className="flex items-center gap-2">
                <input
                    type={type}
                    value={val}
                    onChange={(e) => setVal(e.target.value)}
                    placeholder={placeholder}
                    className="flex-1 px-3 py-1.5 text-sm border rounded-lg focus:ring-2 focus:ring-blue-500"
                    autoFocus
                />
                <button aria-label={label + ' kaydet'} onClick={() => { onSave(val); setEditing(false); }} className="p-1.5 text-green-600 hover:bg-green-50 rounded"><Check size={16} /></button>
                <button onClick={() => setEditing(false)} className="p-1.5 text-red-500 hover:bg-red-50 rounded"><X size={16} /></button>
            </div>
        </div>
    );
};


// Force update v3
export default ProgramManagement;
