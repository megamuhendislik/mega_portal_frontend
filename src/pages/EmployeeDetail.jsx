import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    ChevronLeft, Users, Settings, Shield, Save, Plus, X, CalendarRange, User, Clock,
    UserX, UserCheck, Snowflake, Trash2
} from 'lucide-react';
import { Modal } from 'antd';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import toast, { Toaster } from 'react-hot-toast';
import ManagerAssignmentSection from '../components/ManagerAssignmentSection';
import ServiceUsagePeriodsEditor from '../components/ServiceUsagePeriodsEditor';
import EmployeeLeaveButton from '../components/leave/EmployeeLeaveButton';
import { useTeamLeave } from '../components/leave/useTeamLeave';
import {
    normalizeServiceUsagePeriods,
    serializeServiceUsagePeriods,
    validateServiceUsagePeriods,
    isServiceActiveOn,
} from '../utils/serviceUsagePeriods';
import { getIstanbulToday, formatIstanbulDate } from '../utils/dateUtils';

const EmployeeDetail = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { byId: leaveById, retry: reloadLeave, error: leaveError } = useTeamLeave({ scope: 'directory', employee_ids: id });
    const { hasPermission } = useAuth(); // Destructure
    const [activeTab, setActiveTab] = useState('overview');
    const [loading, setLoading] = useState(true);
    const [targetIsAdmin, setTargetIsAdmin] = useState(false);

    const isCurrentUserAdmin = hasPermission('SYSTEM_FULL_ACCESS');
    // PAGE_EMPLOYEES = tam erişim, admin koruması ayrı
    const canEdit = hasPermission('PAGE_EMPLOYEES') && (!targetIsAdmin || isCurrentUserAdmin);
    const canEditSensitive = hasPermission('PAGE_EMPLOYEES') && (!targetIsAdmin || isCurrentUserAdmin);
    const canChangePassword = hasPermission('PAGE_EMPLOYEES') && (!targetIsAdmin || isCurrentUserAdmin);
    const canManageRoles = hasPermission('PAGE_EMPLOYEES') && (!targetIsAdmin || isCurrentUserAdmin);

    // Data Sources
    const [departments, setDepartments] = useState([]);
    const [jobPositions, setJobPositions] = useState([]);
    const [allEmployees, setAllEmployees] = useState([]);
    const [workSchedules, setWorkSchedules] = useState([]);
    const [allPermissions, setAllPermissions] = useState([]);
    const [allRoles, setAllRoles] = useState([]);
    const [showManagerValidation, setShowManagerValidation] = useState(false);
    const [showDeactivateModal, setShowDeactivateModal] = useState(false);
    const [deactivationPreview, setDeactivationPreview] = useState(null);
    const [lifecycleLoading, setLifecycleLoading] = useState(false);
    const [terminationDate, setTerminationDate] = useState('');
    const [terminationReason, setTerminationReason] = useState('');

    // Form Data State (Unified)
    const [formData, setFormData] = useState({
        // Identity
        first_name: '', last_name: '', email: '', phone: '',
        tc_no: '', birth_date: '',
        address: '', emergency_contact_name: '', emergency_contact_phone: '',

        // Corporate
        department: '', job_position: '',
        hired_date: '', employee_code: '',
        primary_managers: [], secondary_managers: [],
        is_active: true,
        is_frozen: false,
        termination_date: '', termination_reason: '', is_termination_scheduled: false,
        is_profile_editable: false,

        // Work Schedule
        work_schedule: '',
        daily_break_allowance: 0,
        shift_start: '', shift_end: '',
        lunch_start: '12:30', lunch_end: '13:30',
        uses_service: false, service_usage_periods: [], service_tolerance_minutes: 0,
        weekly_ot_limit_hours: 30,

        // Permissions
        roles: [], direct_permissions: [],

        // Password (New)
        new_password: '',
    });

    const [customScheduleMode, setCustomScheduleMode] = useState(false);

    const populateState = useCallback((emp, managers, departments, jobPositions, allEmployees, workSchedules, permissions, roles) => {
        // Admin koruma: hedef çalışan admin mi?
        setTargetIsAdmin(!!emp.is_admin);

        setDepartments(departments);
        setJobPositions(jobPositions);
        setAllEmployees(allEmployees);
        setWorkSchedules(workSchedules);
        setAllPermissions(permissions);
        setAllRoles(roles);

        // Populate Form Data
        setFormData({
            first_name: emp.first_name || '',
            last_name: emp.last_name || '',
            email: emp.email || '',
            phone: emp.phone || '',
            tc_no: emp.tc_no || '',
            birth_date: emp.birth_date || '',
            address: emp.address || '',
            emergency_contact_name: emp.emergency_contact_name || '',
            emergency_contact_phone: emp.emergency_contact_phone || '',

            department: emp.department || '',
            job_position: emp.job_position || '',
            hired_date: emp.hired_date || '',
            employee_code: emp.employee_code || '',
            is_active: emp.is_active,
            is_frozen: emp.is_frozen || false,
            is_profile_editable: emp.is_profile_editable || false,
            termination_date: emp.termination_date || '',
            termination_reason: emp.termination_reason || '',
            is_termination_scheduled: emp.is_termination_scheduled || false,

            // Map managers to structured format
            primary_managers: (managers.primary_managers || []).map(m => ({
                manager_id: m.id,
                department_id: m.department_id || '',
                job_position_id: m.job_position_id || ''
            })),
            secondary_managers: (managers.secondary_managers || []).map(m => ({
                manager_id: m.id,
                department_id: m.department_id || '',
                job_position_id: m.job_position_id || ''
            })),

            // DepartmentAssignment (secondary assignments)
            assignments: (emp.assignments || []).filter(a => !a.is_primary).map(a => ({
                department_id: a.department?.id || a.department || '',
                job_position_id: a.job_position?.id || a.job_position || '',
                manager_id: a.manager?.id || a.manager || '',
            })),

            work_schedule: emp.work_schedule?.id || '',
            daily_break_allowance: emp.daily_break_allowance || 0,
            shift_start: emp.shift_start || '',
            shift_end: emp.shift_end || '',
            lunch_start: emp.lunch_start || '12:30',
            lunch_end: emp.lunch_end || '13:30',
            service_usage_periods: normalizeServiceUsagePeriods(
                emp.service_usage_periods || [],
            ),
            uses_service: isServiceActiveOn(emp.service_usage_periods || []),
            service_tolerance_minutes: emp.service_tolerance_minutes || 0,
            weekly_ot_limit_hours: emp.weekly_ot_limit_hours ?? 30,
            weekly_schedule: emp.weekly_schedule || {},

            roles: emp.roles.map(r => r.id),
            direct_permissions: emp.direct_permissions.map(p => p.id),

            new_password: '', // Reset
        });

        // If no work schedule is assigned, assume custom mode
        setCustomScheduleMode(!emp.work_schedule);
    }, []);

    const fetchInitialData = useCallback(async () => {
        try {
            setLoading(true);

            // Try consolidated endpoint first (single request)
            try {
                const { data } = await api.get(`/employees/${id}/detail-init/`);
                const emp = data.employee;
                const managers = data.managers || { primary_managers: [], secondary_managers: [] };

                populateState(
                    emp,
                    managers,
                    data.departments || [],
                    data.job_positions || [],
                    data.all_employees || [],
                    data.work_schedules || [],
                    data.permissions || [],
                    data.roles || []
                );
                return;
            } catch (initErr) {
                // Consolidated endpoint not available — fall back to legacy parallel calls
                if (initErr.response?.status !== 404) {
                    console.warn('detail-init failed, falling back to legacy calls:', initErr.message);
                }
            }

            // Legacy fallback: 8 parallel calls
            const [empRes, deptRes, posRes, allEmpRes, schedRes, permsRes, rolesRes, managersRes] = await Promise.all([
                api.get(`/employees/${id}/`),
                api.get('/departments/'),
                api.get('/job-positions/'),
                api.get('/employees/'),
                api.get('/work-schedules/'),
                api.get('/permissions/'),
                api.get('/roles/'),
                api.get(`/employees/${id}/managers/`)
            ]);

            const emp = empRes.data;
            const managers = managersRes.data;
            // Legacy managers endpoint returns flat list — convert to grouped format
            const groupedManagers = Array.isArray(managers)
                ? {
                    primary_managers: managers.filter(m => m.is_primary || m.relationship_type === 'PRIMARY'),
                    secondary_managers: managers.filter(m => !m.is_primary && m.relationship_type !== 'PRIMARY'),
                }
                : managers;

            populateState(
                emp,
                groupedManagers,
                deptRes.data.results || deptRes.data,
                posRes.data.results || posRes.data,
                allEmpRes.data.results || allEmpRes.data,
                schedRes.data.results || schedRes.data,
                permsRes.data.results || permsRes.data,
                rolesRes.data.results || rolesRes.data
            );

        } catch (error) {
            console.error('Error fetching employee details:', error);
            toast.error('Veriler yüklenirken hata oluştu.');
        } finally {
            setLoading(false);
        }
    }, [id, populateState]);

    useEffect(() => {
        fetchInitialData();
    }, [fetchInitialData]);

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const toggleArrayItem = (field, id) => {
        setFormData(prev => {
            const current = prev[field] || [];
            if (current.includes(id)) {
                return { ...prev, [field]: current.filter(item => item !== id) };
            } else {
                return { ...prev, [field]: [...current, id] };
            }
        });
    };

    const handleSave = async () => {
        const servicePeriodErrors = validateServiceUsagePeriods(
            formData.service_usage_periods,
        );
        if (servicePeriodErrors.length > 0) {
            toast.error(servicePeriodErrors[0]);
            return;
        }

        // Pre-save yönetici validasyonu
        const deptObj = departments.find(d => String(d.id) === String(formData.department));
        const posObj = jobPositions.find(p => String(p.id) === String(formData.job_position));
        const hasSystemAdminRole = formData.roles?.length > 0 && allRoles.some(r => formData.roles.includes(r.id) && r.key === 'SYSTEM_ADMIN');
        const boardExempt = deptObj?.code?.startsWith('BOARD') || posObj?.key?.startsWith('BOARD_') || hasSystemAdminRole || false;

        if (!boardExempt) {
            const pm = formData.primary_managers || [];
            const hasValidPrimary = pm.length > 0 && pm.every(m => m.manager_id && m.department_id && m.job_position_id);
            if (!hasValidPrimary) {
                setShowManagerValidation(true);
                toast.error('En az bir birincil yönetici atanmalı ve tüm alanları doldurulmalıdır.');
                return;
            }
        }

        // İkincil yönetici satırları dolu mu kontrol
        const sm = formData.secondary_managers || [];
        if (sm.length > 0 && sm.some(m => !m.manager_id || !m.department_id || !m.job_position_id)) {
            setShowManagerValidation(true);
            toast.error('İkincil yönetici satırlarındaki tüm alanlar doldurulmalıdır.');
            return;
        }

        try {
            // Prepare payload — filter out incomplete manager entries (empty manager_id)
            const payload = {
                ...formData,
                primary_managers: (formData.primary_managers || []).filter(m => m.manager_id),
                secondary_managers: (formData.secondary_managers || []).filter(m => m.manager_id),
                work_schedule: formData.work_schedule || null,
                department: formData.department || null,
                job_position: formData.job_position || null,
                service_usage_periods: serializeServiceUsagePeriods(
                    formData.service_usage_periods,
                ),
                uses_service: isServiceActiveOn(formData.service_usage_periods),
                service_tolerance_minutes: formData.service_usage_periods.length
                    ? (formData.service_tolerance_minutes || null)
                    : null,
            };

            // Handle password change
            if (formData.new_password) {
                payload.password = formData.new_password;
            } else {
                delete payload.new_password;
            }

            await api.patch(`/employees/${id}/`, payload);
            toast.success('Değişiklikler başarıyla kaydedildi.');
            setShowManagerValidation(false);
            reloadLeave();
            fetchInitialData(); // Refresh to ensure sync
        } catch (error) {
            console.error('Error updating employee:', error);
            const data = error.response?.data;
            if (data?.service_usage_periods) {
                const messages = Array.isArray(data.service_usage_periods)
                    ? data.service_usage_periods
                    : [data.service_usage_periods];
                const firstMessage = typeof messages[0] === 'string'
                    ? messages[0]
                    : JSON.stringify(messages[0]);
                toast.error(firstMessage);
            } else if (data?.primary_managers) {
                toast.error(Array.isArray(data.primary_managers) ? data.primary_managers.join(' ') : data.primary_managers);
            } else {
                toast.error('Güncelleme sırasında hata oluştu: ' + (data?.detail || error.message));
            }
        }
    };

    // --- Lifecycle Handlers ---
    const handleDeactivateClick = async () => {
        setLifecycleLoading(true);
        try {
            const res = await api.get(`/employees/${id}/deactivation-preview/`);
            setDeactivationPreview(res.data);
            setTerminationDate(getIstanbulToday());
            setTerminationReason('');
            setShowDeactivateModal(true);
        } catch {
            toast.error('Önizleme yüklenemedi.');
        } finally {
            setLifecycleLoading(false);
        }
    };

    const handleDeactivateConfirm = async () => {
        setLifecycleLoading(true);
        try {
            const res = await api.post(`/employees/${id}/deactivate/`, {
                termination_date: terminationDate, reason: terminationReason,
            });
            toast.success(res.data?.status === 'scheduled'
                ? 'Çıkış planlandı.' : 'Çalışan işten çıkarıldı.');
            setShowDeactivateModal(false);
            fetchInitialData();
        } catch (err) {
            toast.error(err.response?.data?.detail || 'İşten çıkarma başarısız.');
        } finally {
            setLifecycleLoading(false);
        }
    };

    const handleActivate = () => {
        Modal.confirm({
            title: 'Çalışanı İşe Geri Al',
            content: 'Bu çalışanı tekrar aktif etmek istediğinize emin misiniz? Sisteme giriş yapabilecek.',
            okText: 'İşe Geri Al',
            cancelText: 'Vazgeç',
            okButtonProps: { className: 'bg-emerald-600' },
            onOk: async () => {
                try {
                    await api.post(`/employees/${id}/activate/`);
                    toast.success('Çalışan işe geri alındı.');
                    fetchInitialData();
                } catch (err) {
                    toast.error(err.response?.data?.detail || 'Aktivasyon başarısız.');
                }
            },
        });
    };

    const handleCancelTermination = () => {
        Modal.confirm({
            title: 'Planlı Çıkışı İptal Et',
            content: 'Planlı işten çıkış iptal edilecek; çalışan normal devam eder.',
            okText: 'İptal Et',
            cancelText: 'Vazgeç',
            onOk: async () => {
                try {
                    await api.post(`/employees/${id}/cancel-termination/`);
                    toast.success('Planlı çıkış iptal edildi.');
                    fetchInitialData();
                } catch (err) {
                    toast.error(err.response?.data?.detail || 'İşlem başarısız.');
                    throw err;
                }
            },
        });
    };

    const handleFreeze = () => {
        Modal.confirm({
            title: 'Çalışanı Dondur',
            content: 'Bu çalışanı dondurmak istediğinize emin misiniz? Sisteme giriş yapamayacak.',
            okText: 'Dondur',
            cancelText: 'Vazgeç',
            onOk: async () => {
                try {
                    await api.post(`/employees/${id}/freeze/`);
                    toast.success('Çalışan donduruldu.');
                    fetchInitialData();
                } catch (err) {
                    toast.error(err.response?.data?.detail || 'Dondurma başarısız.');
                }
            },
        });
    };

    const handleUnfreeze = () => {
        Modal.confirm({
            title: 'Dondurmayı Kaldır',
            content: 'Bu çalışanın dondurma durumunu kaldırmak istediğinize emin misiniz?',
            okText: 'Kaldır',
            cancelText: 'Vazgeç',
            onOk: async () => {
                try {
                    await api.post(`/employees/${id}/unfreeze/`);
                    toast.success('Dondurma kaldırıldı.');
                    fetchInitialData();
                } catch (err) {
                    toast.error(err.response?.data?.detail || 'İşlem başarısız.');
                }
            },
        });
    };

    const handleDelete = async () => {
        try {
            const preview = await api.delete(`/employees/${id}/?dry_run=true`);
            const data = preview.data;

            if (!data.can_delete) {
                Modal.error({
                    title: 'Silme İşlemi Engellenmiştir',
                    content: (
                        <div className="space-y-1">
                            {data.blockers.map((b, i) => <p key={i} className="text-red-600">{b}</p>)}
                        </div>
                    ),
                });
                return;
            }

            const counts = data.would_delete;
            const total = Object.values(counts).reduce((a, b) => a + b, 0);

            Modal.confirm({
                title: 'Çalışanı Kalıcı Olarak Sil',
                content: (
                    <div className="space-y-2 text-sm">
                        <p className="text-red-600 font-bold">Bu işlem GERİ ALINAMAZ!</p>
                        <p>Silinecek kayıtlar ({total} toplam):</p>
                        <ul className="list-disc pl-4 space-y-0.5 text-slate-600">
                            {counts.attendance > 0 && <li>{counts.attendance} devam kaydı</li>}
                            {counts.overtime_requests > 0 && <li>{counts.overtime_requests} fazla mesai talebi</li>}
                            {counts.leave_requests > 0 && <li>{counts.leave_requests} izin talebi</li>}
                            {counts.meal_requests > 0 && <li>{counts.meal_requests} yemek talebi</li>}
                            {counts.health_reports > 0 && <li>{counts.health_reports} sağlık raporu</li>}
                            {counts.cardless_requests > 0 && <li>{counts.cardless_requests} kartsız giriş</li>}
                            {counts.calendar_events > 0 && <li>{counts.calendar_events} takvim etkinliği</li>}
                            {counts.special_leaves > 0 && <li>{counts.special_leaves} özel izin</li>}
                        </ul>
                    </div>
                ),
                okText: 'Kalıcı Olarak Sil',
                cancelText: 'Vazgeç',
                okButtonProps: { danger: true },
                onOk: async () => {
                    await api.delete(`/employees/${id}/`);
                    toast.success('Çalışan kalıcı olarak silindi.');
                    navigate('/employees');
                },
            });
        } catch (err) {
            toast.error(err.response?.data?.detail || 'Silme işlemi başarısız.');
        }
    };

    // Board muafiyet kontrolü
    const selectedDept = departments.find(d => String(d.id) === String(formData.department));
    const selectedPos = jobPositions.find(p => String(p.id) === String(formData.job_position));
    const hasSystemAdminRoleForSection = formData.roles?.length > 0 && allRoles.some(r => formData.roles.includes(r.id) && r.key === 'SYSTEM_ADMIN');
    const isBoardMember = selectedDept?.code?.startsWith('BOARD') || selectedPos?.key?.startsWith('BOARD_') || hasSystemAdminRoleForSection || false;

    if (loading) return <div className="p-8 text-center">Yükleniyor...</div>;

    return (
        <div className="space-y-6">
            <Toaster position="top-right" />
            {/* Header */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 gap-4">
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => navigate('/employees')}
                        className="p-2 hover:bg-slate-100 rounded-full transition-colors"
                    >
                        <ChevronLeft size={24} className="text-slate-600" />
                    </button>
                    <div>
                        <h1 className="text-2xl font-bold text-slate-800">{formData.first_name} {formData.last_name}</h1>
                        <p className="text-slate-500">
                            {jobPositions.find(p => p.id === parseInt(formData.job_position))?.name || '-'}
                            {' • '}
                            {departments.find(d => d.id === parseInt(formData.department))?.name || '-'}
                        </p>
                    </div>
                </div>
                {targetIsAdmin && !isCurrentUserAdmin && hasPermission('PAGE_EMPLOYEES') && (
                    <div className="flex items-center gap-2 bg-red-50 text-red-600 px-4 py-2 rounded-xl text-sm font-medium border border-red-200">
                        <Shield size={16} />
                        Admin kullanıcı — sadece adminler düzenleyebilir
                    </div>
                )}
                {canEdit && (
                    <button
                        onClick={handleSave}
                        className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-xl font-medium shadow-lg shadow-blue-500/30 transition-all transform hover:scale-[1.02]"
                    >
                        <Save size={18} />
                        Kaydet
                    </button>
                )}
            </div>

            {leaveError && <button type="button" onClick={reloadLeave} className="text-sm text-amber-800">
                İzin bilgileri alınamadı. Tekrar dene
            </button>}
            <EmployeeLeaveButton entry={leaveById[id]} params={{ scope: 'directory' }} variant="panel" />

            {/* Tabs */}
            <div className="border-b border-slate-200 mb-6 overflow-x-auto">
                <div className="flex space-x-4 md:space-x-8 min-w-max">
                    <button
                        onClick={() => setActiveTab('overview')}
                        className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors flex items-center gap-2 ${activeTab === 'overview' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                    >
                        <User size={18} />
                        Kimlik & İletişim
                    </button>
                    <button
                        onClick={() => setActiveTab('organization')}
                        className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors flex items-center gap-2 ${activeTab === 'organization' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                    >
                        <Users size={18} />
                        Kurumsal & Organizasyon
                    </button>
                    <button
                        onClick={() => setActiveTab('settings')}
                        className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors flex items-center gap-2 ${activeTab === 'settings' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                    >
                        <Settings size={18} />
                        Ayarlar & Yetkiler
                    </button>
                </div>
            </div>

            {/* Content */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Left Column - Main Form */}
                <div className="lg:col-span-2 space-y-6">
                    <fieldset disabled={!canEdit} className="contents">
                        {activeTab === 'overview' && (
                            <div className="card p-6 space-y-6 animate-in fade-in slide-in-from-left-4">
                                <h3 className="text-lg font-bold text-slate-800 border-b border-slate-100 pb-4">Kişisel Bilgiler</h3>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">Ad <span className="text-red-500">*</span></label>
                                        <input type="text" name="first_name" required value={formData.first_name} onChange={handleInputChange} className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">Soyad <span className="text-red-500">*</span></label>
                                        <input type="text" name="last_name" required value={formData.last_name} onChange={handleInputChange} className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">E-posta <span className="text-red-500">*</span></label>
                                        <input type="email" name="email" required value={formData.email} onChange={handleInputChange} className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">Telefon</label>
                                        <input type="tel" name="phone" value={formData.phone} onChange={handleInputChange} className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">TC Kimlik No</label>
                                        <div className="relative">
                                            <input
                                                type="text"
                                                name="tc_no"
                                                maxLength={11}
                                                value={formData.tc_no}
                                                onChange={handleInputChange}
                                                disabled={!canEditSensitive} // Granular check
                                                className={`w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none ${!canEditSensitive ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : ''}`}
                                            />
                                            {!canEditSensitive && <Shield className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />}
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">Doğum Tarihi</label>
                                        <input
                                            type="date"
                                            name="birth_date"
                                            value={formData.birth_date}
                                            onChange={handleInputChange}
                                            disabled={!canEditSensitive} // Granular check
                                            className={`w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none ${!canEditSensitive ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : ''}`}
                                        />
                                    </div>
                                    <div className="md:col-span-2">
                                        <label className="block text-sm font-medium text-slate-700 mb-1">Adres</label>
                                        <textarea name="address" rows="2" value={formData.address} onChange={handleInputChange} className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"></textarea>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">Acil Durum Kişisi</label>
                                        <input type="text" name="emergency_contact_name" value={formData.emergency_contact_name} onChange={handleInputChange} className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-1">Acil Durum Telefonu</label>
                                        <input type="tel" name="emergency_contact_phone" value={formData.emergency_contact_phone} onChange={handleInputChange} className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
                                    </div>
                                </div>
                            </div>
                        )}

                        {activeTab === 'organization' && (
                            <div className="space-y-6 animate-in fade-in slide-in-from-left-4">
                                <div className="card p-6">
                                    <h3 className="text-lg font-bold text-slate-800 border-b border-slate-100 pb-4 mb-4">Kurumsal Bilgiler</h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div>
                                            <label className="block text-sm font-medium text-slate-700 mb-1">Departman <span className="text-red-500">*</span></label>
                                            <select name="department" required value={formData.department} onChange={handleInputChange} className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none">
                                                <option value="">Seçiniz</option>
                                                {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-slate-700 mb-1">Pozisyon <span className="text-red-500">*</span></label>
                                            <select name="job_position" required value={formData.job_position} onChange={handleInputChange} className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none">
                                                <option value="">Seçiniz</option>
                                                {jobPositions.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-slate-700 mb-1">İşe Başlama Tarihi <span className="text-red-500">*</span></label>
                                            <input type="date" name="hired_date" required value={formData.hired_date} onChange={handleInputChange} className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-slate-700 mb-1">Sicil No</label>
                                            <input type="text" name="employee_code" value={formData.employee_code} onChange={handleInputChange} className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
                                        </div>
                                    </div>
                                </div>

                                <div className="card p-6">
                                    <h3 className="text-lg font-bold text-slate-800 border-b border-slate-100 pb-4 mb-4">Yönetici Atamaları</h3>

                                    <ManagerAssignmentSection
                                        type="primary"
                                        managers={formData.primary_managers}
                                        onChange={mgrs => setFormData(prev => ({ ...prev, primary_managers: mgrs }))}
                                        employeeList={allEmployees}
                                        departments={departments}
                                        jobPositions={jobPositions}
                                        excludeEmployeeId={parseInt(id)}
                                        isBoardMember={isBoardMember}
                                        showValidation={showManagerValidation}
                                    />

                                    <ManagerAssignmentSection
                                        type="secondary"
                                        managers={formData.secondary_managers}
                                        onChange={mgrs => setFormData(prev => ({ ...prev, secondary_managers: mgrs }))}
                                        employeeList={allEmployees}
                                        departments={departments}
                                        jobPositions={jobPositions}
                                        excludeEmployeeId={parseInt(id)}
                                        isBoardMember={isBoardMember}
                                        showValidation={showManagerValidation}
                                    />
                                </div>

                                {/* İkincil Görevlendirmeler (DepartmentAssignment) */}
                                <div className="card p-6">
                                    <div className="flex items-center justify-between mb-4">
                                        <h3 className="text-lg font-bold text-slate-800 border-b border-slate-100 pb-4">İkincil Görevlendirmeler (Matrix)</h3>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const current = formData.assignments || [];
                                                setFormData(prev => ({
                                                    ...prev,
                                                    assignments: [...current, { department_id: '', job_position_id: '', manager_id: '' }]
                                                }));
                                            }}
                                            className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 bg-blue-50 px-3 py-1.5 rounded-lg border border-blue-100 hover:bg-blue-100 transition-colors"
                                        >
                                            <Plus size={14} /> Yeni Görev Ekle
                                        </button>
                                    </div>

                                    {(!formData.assignments || formData.assignments.length === 0) ? (
                                        <div className="p-4 bg-slate-50 border border-slate-200 border-dashed rounded-xl text-center text-sm text-slate-400">
                                            Ek görevlendirme bulunmuyor.
                                        </div>
                                    ) : (
                                        <div className="space-y-3">
                                            {formData.assignments.map((asn, idx) => (
                                                <div key={idx} className="flex flex-wrap md:flex-nowrap gap-2 items-start p-3 bg-slate-50 rounded-xl border border-slate-200">
                                                    <div className="flex-1 min-w-[140px]">
                                                        <label className="block text-xs text-slate-500 mb-1">Departman</label>
                                                        <select
                                                            value={asn.department_id || ''}
                                                            onChange={e => {
                                                                const newAsn = [...formData.assignments];
                                                                newAsn[idx] = { ...newAsn[idx], department_id: e.target.value };
                                                                setFormData(prev => ({ ...prev, assignments: newAsn }));
                                                            }}
                                                            className="w-full p-2 bg-white border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                                        >
                                                            <option value="">Seçiniz...</option>
                                                            {departments.map(d => (
                                                                <option key={d.id} value={d.id}>{d.name}</option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                    <div className="flex-1 min-w-[140px]">
                                                        <label className="block text-xs text-slate-500 mb-1">Pozisyon</label>
                                                        <select
                                                            value={asn.job_position_id || ''}
                                                            onChange={e => {
                                                                const newAsn = [...formData.assignments];
                                                                newAsn[idx] = { ...newAsn[idx], job_position_id: e.target.value };
                                                                setFormData(prev => ({ ...prev, assignments: newAsn }));
                                                            }}
                                                            className="w-full p-2 bg-white border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                                        >
                                                            <option value="">Seçiniz...</option>
                                                            {jobPositions.map(p => (
                                                                <option key={p.id} value={p.id}>{p.name}</option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                    <div className="flex-1 min-w-[140px]">
                                                        <label className="block text-xs text-slate-500 mb-1">Yönetici</label>
                                                        <select
                                                            value={asn.manager_id || ''}
                                                            onChange={e => {
                                                                const newAsn = [...formData.assignments];
                                                                newAsn[idx] = { ...newAsn[idx], manager_id: e.target.value };
                                                                setFormData(prev => ({ ...prev, assignments: newAsn }));
                                                            }}
                                                            className="w-full p-2 bg-white border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                                        >
                                                            <option value="">Opsiyonel...</option>
                                                            {allEmployees.filter(e => e.id !== parseInt(id) && e.is_active !== false).map(emp => (
                                                                <option key={emp.id} value={emp.id}>{emp.first_name} {emp.last_name}</option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            const newAsn = formData.assignments.filter((_, i) => i !== idx);
                                                            setFormData(prev => ({ ...prev, assignments: newAsn }));
                                                        }}
                                                        className="mt-6 p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                                    >
                                                        <X size={16} />
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                    <p className="text-xs text-slate-500 mt-2">Bu çalışanın ek departman görevlendirmeleri. Her görevlendirmeye ayrı yönetici atanabilir.</p>
                                </div>
                            </div>
                        )}

                        {activeTab === 'settings' && (
                            <div className="space-y-6 animate-in fade-in slide-in-from-left-4">
                                {/* Profile Edit Permission (New) */}
                                {canEditSensitive && (
                                    <div className={`card p-6 border ${formData.is_profile_editable ? 'border-green-200 bg-green-50/30' : 'border-slate-200'}`}>
                                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                                            <div>
                                                <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                                                    <Settings size={20} className={formData.is_profile_editable ? "text-green-600" : "text-slate-400"} />
                                                    Profil Düzenleme İzni
                                                </h3>
                                                <p className="text-sm text-slate-500 mt-1">
                                                    Bu izin açıldığında, kullanıcı <b>tek seferlik</b> olarak kendi şifresini ve kişisel bilgilerini (adres, telefon vb.) düzenleyebilir.
                                                    işlem sonrası izin otomatik olarak kapanacaktır.
                                                </p>
                                            </div>
                                            <label className="relative inline-flex items-center cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    className="sr-only peer"
                                                    checked={formData.is_profile_editable}
                                                    onChange={(e) => setFormData(prev => ({ ...prev, is_profile_editable: e.target.checked }))}
                                                />
                                                <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-green-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-green-600"></div>
                                            </label>
                                        </div>
                                    </div>
                                )}

                                {/* Password Change Section (Protected) */}
                                {canChangePassword && (
                                    <div className="card p-6 border border-yellow-200 bg-yellow-50/30">
                                        <h3 className="text-lg font-bold text-slate-800 border-b border-yellow-100 pb-4 mb-4 flex items-center gap-2">
                                            <Shield size={20} className="text-yellow-600" />
                                            Güvenlik & Şifre
                                        </h3>
                                        <div>
                                            <label className="block text-sm font-medium text-slate-700 mb-1">Yeni Şifre Belirle</label>
                                            <input
                                                type="text" // Visible as requested
                                                name="new_password"
                                                value={formData.new_password}
                                                onChange={handleInputChange}
                                                placeholder="Yeni şifre giriniz (Boş bırakılırsa değişmez)"
                                                className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-yellow-500 outline-none bg-white"
                                            />
                                            <p className="text-xs text-slate-500 mt-1">Dikkat: Şifre alanını doldurup kaydederseniz kullanıcının şifresi değişecek ve profilinde şifre değiştirme uyarısı gösterilecektir.</p>
                                        </div>
                                    </div>
                                )}

                                {/* Work Schedule */}
                                <div className="card p-6">
                                    <h3 className="text-lg font-bold text-slate-800 border-b border-slate-100 pb-4 mb-4 flex items-center gap-2">
                                        <CalendarRange size={20} className="text-blue-500" />
                                        Çalışma Takvimi & Mesai
                                    </h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="md:col-span-2">
                                            <label className="block text-sm font-medium text-slate-700 mb-1">Takvim Şablonu</label>
                                            <select
                                                value={formData.work_schedule || (customScheduleMode ? 'custom' : '')}
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    if (val === 'custom') {
                                                        setCustomScheduleMode(true);
                                                        setFormData(prev => ({ ...prev, work_schedule: '' }));
                                                    } else if (val === '') {
                                                        setCustomScheduleMode(false);
                                                        setFormData(prev => ({ ...prev, work_schedule: '' }));
                                                    } else {
                                                        setCustomScheduleMode(false);
                                                        setFormData(prev => ({ ...prev, work_schedule: parseInt(val) }));
                                                    }
                                                }}
                                                className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                            >
                                                <option value="">Varsayılan / Yok</option>
                                                <option value="custom">Özel (Custom)</option>
                                                {workSchedules.map(ws => <option key={ws.id} value={ws.id}>{ws.name}</option>)}
                                            </select>
                                        </div>

                                        <div>
                                            <label className="block text-sm font-medium text-slate-700 mb-1">Mola Hakkı (Dk)</label>
                                            <input type="number" name="daily_break_allowance" value={formData.daily_break_allowance} onChange={handleInputChange} className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
                                        </div>

                                        {customScheduleMode && (
                                            <>
                                                <div>
                                                    <label className="block text-sm font-medium text-slate-700 mb-1">Vardiya Başlangıç</label>
                                                    <input type="time" name="shift_start" value={formData.shift_start} onChange={handleInputChange} className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium text-slate-700 mb-1">Vardiya Bitiş</label>
                                                    <input type="time" name="shift_end" value={formData.shift_end} onChange={handleInputChange} className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
                                                </div>
                                            </>
                                        )}

                                        <div>
                                            <label className="block text-sm font-medium text-slate-700 mb-1">Öğle Molası Başlangıç</label>
                                            <input type="time" name="lunch_start" value={formData.lunch_start} onChange={handleInputChange} className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-slate-700 mb-1">Öğle Molası Bitiş</label>
                                            <input type="time" name="lunch_end" value={formData.lunch_end} onChange={handleInputChange} className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
                                        </div>

                                        {/* Service Usage Periods */}
                                        <div className="md:col-span-2 pt-4 border-t border-slate-100 mt-2">
                                            <ServiceUsagePeriodsEditor
                                                value={formData.service_usage_periods}
                                                onChange={(periods) => setFormData((previous) => ({
                                                    ...previous,
                                                    service_usage_periods: periods,
                                                    uses_service: isServiceActiveOn(periods),
                                                }))}
                                                disabled={!canEdit}
                                            />
                                        </div>
                                        {formData.service_usage_periods.length > 0 && (
                                            <div>
                                                <label className="block text-sm font-medium text-slate-700 mb-1">Servis Toleransı (Dk)</label>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    value={formData.service_tolerance_minutes || ''}
                                                    onChange={e => setFormData(prev => ({ ...prev, service_tolerance_minutes: e.target.value ? parseInt(e.target.value) : 0 }))}
                                                    placeholder="Boş ise takvim ayarı kullanılır"
                                                    className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                                />
                                                <p className="text-xs text-slate-400 mt-1">Boş bırakılırsa takvim ayarı kullanılır</p>
                                            </div>
                                        )}

                                        {/* Weekly OT Limit */}
                                        <div className="md:col-span-2 pt-4 border-t border-slate-100 mt-2">
                                            <div className="flex items-center gap-3 mb-3">
                                                <div className="p-1.5 rounded-lg bg-amber-50">
                                                    <Clock size={16} className="text-amber-600" />
                                                </div>
                                                <div>
                                                    <span className="text-sm font-medium text-slate-700">Haftalık Fazla Mesai Limiti</span>
                                                    <p className="text-xs text-slate-400">Pazartesi-Pazar takvim haftası içinde yapılabilecek maks. fazla mesai saati. 0 = sınırsız.</p>
                                                </div>
                                            </div>
                                            <div className="max-w-xs">
                                                <div className="relative">
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        max="168"
                                                        step="0.5"
                                                        value={formData.weekly_ot_limit_hours ?? 30}
                                                        onChange={e => { const val = parseFloat(e.target.value); setFormData(prev => ({ ...prev, weekly_ot_limit_hours: isNaN(val) ? 0 : val })); }}
                                                        className="w-full p-2 pr-12 border rounded-lg focus:ring-2 focus:ring-amber-500 outline-none"
                                                    />
                                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">SAAT</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Roles & Permissions */}
                                <div className="card p-6">
                                    <h3 className="text-lg font-bold text-slate-800 border-b border-slate-100 pb-4 mb-4 flex items-center gap-2">
                                        <Shield size={20} className="text-blue-500" /> Roller ve Yetkiler
                                    </h3>

                                    <div className="mb-6">
                                        <h4 className="font-semibold text-slate-700 mb-3">Roller</h4>
                                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                            {allRoles.map(role => (
                                                <label key={role.id} className={`flex items-start gap-2 p-3 rounded-lg border cursor-pointer transition-all ${formData.roles.includes(role.id) ? 'bg-blue-50 border-blue-200' : 'bg-white border-slate-200 hover:border-blue-300'} ${!canManageRoles ? 'opacity-60 cursor-not-allowed' : ''}`}>
                                                    <input
                                                        type="checkbox"
                                                        checked={formData.roles.includes(role.id)}
                                                        onChange={() => toggleArrayItem('roles', role.id)}
                                                        disabled={!canManageRoles} // Granular check
                                                        className="mt-1 rounded text-blue-600 focus:ring-blue-500"
                                                    />
                                                    <div>
                                                        <div className="font-medium text-sm text-slate-800">{role.name}</div>
                                                        <div className="text-xs text-slate-500">{role.description}</div>
                                                    </div>
                                                </label>
                                            ))}
                                        </div>
                                        {!canManageRoles && <p className="text-xs text-red-400 mt-2">* Rol yönetimi için yetkiniz bulunmamaktadır.</p>}
                                    </div>

                                    <div>
                                        <h4 className="font-semibold text-slate-700 mb-3">Ekstra Yetkiler</h4>
                                        <div className="h-80 overflow-y-auto border rounded-lg p-4 bg-slate-50 space-y-4 custom-scrollbar">
                                            {['PAGE', 'APPROVAL', 'ACTION', 'SYSTEM'].map(cat => {
                                                const catPerms = allPermissions.filter(p => p.category === cat);
                                                if (catPerms.length === 0) return null;

                                                let catLabel = 'Diğer';
                                                let catColor = 'text-slate-500';
                                                if (cat === 'PAGE') { catLabel = 'Menü & Sayfa'; catColor = 'text-emerald-600'; }
                                                if (cat === 'APPROVAL') { catLabel = 'Onay & İşlemler'; catColor = 'text-blue-600'; }
                                                if (cat === 'ACTION') { catLabel = 'Özellikler'; catColor = 'text-purple-600'; }
                                                if (cat === 'SYSTEM') { catLabel = 'Sistem & Admin'; catColor = 'text-amber-600'; }

                                                return (
                                                    <div key={cat}>
                                                        <h5 className={`text-xs font-bold uppercase tracking-wider mb-2 ${catColor} border-b border-slate-200 pb-1`}>
                                                            {catLabel}
                                                        </h5>
                                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                                            {catPerms.map(perm => (
                                                                <label key={perm.id} className={`flex items-center gap-2 p-2 hover:bg-white rounded cursor-pointer transition-colors border border-transparent hover:border-slate-200 ${!canManageRoles ? 'opacity-60 cursor-not-allowed' : ''}`}>
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={formData.direct_permissions.includes(perm.id)}
                                                                        onChange={() => toggleArrayItem('direct_permissions', perm.id)}
                                                                        disabled={!canManageRoles}
                                                                        className="rounded text-orange-600 focus:ring-orange-500"
                                                                    />
                                                                    <div>
                                                                        <span className="text-sm font-medium block text-slate-700">{perm.name}</span>
                                                                        <span className="text-[10px] text-slate-400 font-mono">{perm.code}</span>
                                                                    </div>
                                                                </label>
                                                            ))}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </fieldset>
                </div>

                {/* Right Column - Summary Card */}
                <div className="lg:col-span-1">
                    <div className="card p-6 sticky top-6">
                        <div className="flex flex-col items-center text-center mb-6">
                            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold text-3xl shadow-lg mb-4">
                                {formData.first_name?.[0]}{formData.last_name?.[0]}
                            </div>
                            <h2 className="text-xl font-bold text-slate-800">{formData.first_name} {formData.last_name}</h2>
                            <p className="text-slate-500 font-medium">
                                {jobPositions.find(p => p.id === parseInt(formData.job_position))?.name || '-'}
                            </p>
                            {(() => {
                                const dt = formData.termination_date ? formatIstanbulDate(formData.termination_date) : '';
                                if (formData.is_frozen) return <div className="mt-2 px-3 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-700">Dondurulmuş</div>;
                                if (!formData.is_active) return <div className="mt-2 px-3 py-1 rounded-full text-xs font-medium bg-red-100 text-red-700">{dt ? `Ayrıldı · ${dt}` : 'Pasif'}</div>;
                                if (formData.is_termination_scheduled) return <div className="mt-2 px-3 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-700">Planlı Çıkış · {dt}</div>;
                                return <div className="mt-2 px-3 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700">Aktif Çalışan</div>;
                            })()}
                            {/* Status Management Buttons */}
                            {hasPermission('PAGE_EMPLOYEES') && (
                                <div className="mt-3 flex flex-col gap-2">
                                    {formData.is_active && !formData.is_frozen && (
                                        <>
                                            <button
                                                onClick={handleDeactivateClick}
                                                disabled={lifecycleLoading}
                                                className="flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-red-50 text-red-700 hover:bg-red-100 border border-red-200 transition-colors disabled:opacity-50"
                                            >
                                                <UserX size={14} /> İşten Çıkar
                                            </button>
                                            <button
                                                onClick={handleFreeze}
                                                className="flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition-colors"
                                            >
                                                <Snowflake size={14} /> Dondur
                                            </button>
                                        </>
                                    )}
                                    {formData.is_active && formData.is_termination_scheduled && formData.termination_date && (
                                        <button
                                            onClick={handleCancelTermination}
                                            className="flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200 transition-colors"
                                        >
                                            <UserCheck size={14} /> Çıkışı İptal Et
                                        </button>
                                    )}
                                    {!formData.is_active && (
                                        <>
                                            <button
                                                onClick={handleActivate}
                                                className="flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition-colors"
                                            >
                                                <UserCheck size={14} /> İşe Geri Al
                                            </button>
                                            {canEdit && !targetIsAdmin && (
                                                <button
                                                    onClick={handleDelete}
                                                    className="flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-red-50 text-red-700 hover:bg-red-100 border border-red-200 transition-colors"
                                                >
                                                    <Trash2 size={14} /> Kalıcı Olarak Sil
                                                </button>
                                            )}
                                        </>
                                    )}
                                    {formData.is_frozen && (
                                        <button
                                            onClick={handleUnfreeze}
                                            className="flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition-colors"
                                        >
                                            <Snowflake size={14} /> Dondurmayı Kaldır
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="space-y-3 border-t border-slate-100 pt-6">
                            <div className="flex justify-between text-sm">
                                <span className="text-slate-500">Departman</span>
                                <span className="font-medium text-slate-800 text-right">
                                    {departments.find(d => d.id === parseInt(formData.department))?.name || '-'}
                                </span>
                            </div>
                            <div className="flex justify-between text-sm">
                                <span className="text-slate-500">İşe Başlama</span>
                                <span className="font-medium text-slate-800">{formData.hired_date || '-'}</span>
                            </div>
                            <div className="flex justify-between text-sm">
                                <span className="text-slate-500">İşten Çıkış</span>
                                <span className="font-medium text-slate-800">
                                    {formData.termination_date ? formatIstanbulDate(formData.termination_date) : '—'}
                                </span>
                            </div>
                            {formData.termination_reason && (
                                <div className="flex justify-between text-sm">
                                    <span className="text-slate-500">Çıkış Nedeni</span>
                                    <span className="font-medium text-slate-800 text-right">{formData.termination_reason}</span>
                                </div>
                            )}
                            <div className="flex justify-between text-sm">
                                <span className="text-slate-500">Yöneticiler</span>
                                <span className="font-medium text-slate-800">{formData.primary_managers.length} Birincil, {formData.secondary_managers.length} İkincil</span>
                            </div>
                        </div>
                        {canEdit && (
                            <button
                                onClick={handleSave}
                                className="w-full mt-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium shadow-lg shadow-blue-500/30 transition-all transform hover:scale-[1.02] flex items-center justify-center gap-2"
                            >
                                <Save size={18} />
                                Değişiklikleri Kaydet
                            </button>
                        )}
                    </div>
                </div>
            </div>
            {/* Deactivation Confirmation Modal */}
            <Modal
                open={showDeactivateModal}
                title="Çalışanı İşten Çıkar"
                onCancel={() => setShowDeactivateModal(false)}
                onOk={handleDeactivateConfirm}
                confirmLoading={lifecycleLoading}
                okText="İşten Çıkar"
                cancelText="Vazgeç"
                okButtonProps={{ danger: true }}
            >
                {deactivationPreview && (
                    <div className="space-y-3 text-sm">
                        <p className="font-medium text-slate-800">
                            {formData.first_name} {formData.last_name} işten çıkarılacak.
                        </p>
                        <label className="block text-xs font-medium text-slate-700">Son çalışma günü
                            <input type="date" value={terminationDate} min={formData.hired_date || undefined}
                                onChange={(e) => setTerminationDate(e.target.value)}
                                className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg" />
                        </label>
                        <label className="block text-xs font-medium text-slate-700">Neden (isteğe bağlı)
                            <input type="text" maxLength={255} value={terminationReason}
                                onChange={(e) => setTerminationReason(e.target.value)}
                                className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg" />
                        </label>
                        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-1">
                            <p className="font-medium text-amber-800">Etkilenecek kayıtlar:</p>
                            {Object.entries(deactivationPreview.pending_requests).map(([key, count]) => count > 0 && (
                                <p key={key} className="text-amber-700">
                                    {count} bekleyen {key === 'overtime' ? 'fazla mesai' : key === 'leave' ? 'izin' : key === 'cardless' ? 'kartsız giriş' : key === 'health_report' ? 'sağlık raporu' : 'özel izin'} talebi iptal edilecek
                                </p>
                            ))}
                            {deactivationPreview.subordinates_with_pending > 0 && (
                                <p className="text-amber-700">
                                    {deactivationPreview.subordinates_with_pending} subordinate talebi
                                    {deactivationPreview.fallback_manager
                                        ? ` ${deactivationPreview.fallback_manager.name}'e devredilecek`
                                        : ' iptal edilecek (yedek yönetici bulunamadı)'}
                                </p>
                            )}
                            {deactivationPreview.active_manager_relations > 0 && (
                                <p className="text-amber-700">{deactivationPreview.active_manager_relations} yönetici ilişkisi pasife alınacak</p>
                            )}
                            {deactivationPreview.active_substitute_authorities > 0 && (
                                <p className="text-amber-700">{deactivationPreview.active_substitute_authorities} vekalet yetkisi pasife alınacak</p>
                            )}
                        </div>
                        <p className="text-red-600 font-medium">Son çalışma gününün ertesinden itibaren sisteme giriş yapamayacak.</p>
                    </div>
                )}
            </Modal>
        </div >
    );
};

export default EmployeeDetail;
