// Sürüm öneki bazı istemcilerde değerin içinde gelir.
const withoutPrefix = value => String(value || '').trim().replace(/^v(?=\d)/i, '');

// Eski API telemetry_version alanını döndürmez. Yeni API'de null, henüz veri yok demektir.
export function currentVersion(program) {
    return withoutPrefix(program.telemetry_version === undefined ? program.current_version : program.telemetry_version);
}

export function deviceVersion(access) {
    const legacy = access.version_source === undefined;
    const reported = legacy ? access.last_device_info?.app_version : access.reported_version;
    if (reported && (legacy || access.version_source === 'telemetry')) {
        return { version: withoutPrefix(reported), source: 'telemetry', time: access.reported_at || access.last_telemetry_at };
    }
    if (access.last_version && (legacy || access.version_source === 'login')) {
        return { version: withoutPrefix(access.last_version), source: 'login', time: access.last_access };
    }
    return { version: null, source: 'unknown', time: null };
}

const versionOrder = new Intl.Collator('tr', { numeric: true });

export function distribution(accessList, { search = '', status = '', version = '' } = {}) {
    const term = search.trim().toLocaleLowerCase('tr-TR');
    const groups = new Map();
    const buckets = new Map();
    const devices = new Set();
    for (const row of accessList) {
        if (status && status !== row.status) continue;
        const { user, user_name, user_username, hwid, device_name, last_device_info } = row;
        const host = last_device_info?.hostname;
        if (term && ![user_name, user_username, hwid, device_name, host]
            .some(value => value?.toLocaleLowerCase('tr-TR').includes(term))) continue;

        const report = deviceVersion(row);
        // Ortak bilgisayarın her hesabı ayrı, aynı HWID tek cihazdır.
        if (!buckets.has(report.version)) buckets.set(report.version, { users: new Set(), devices: new Set() });
        const bucket = buckets.get(report.version);
        bucket.users.add(user);
        if (hwid) bucket.devices.add(hwid);
        if (version !== '' && report.version !== version) continue;

        if (hwid) devices.add(hwid);
        if (!groups.has(user)) groups.set(user, { user, name: user_name, username: user_username, devices: [] });
        groups.get(user).devices.push({ ...row, report, hostname: host || device_name });
    }
    const versions = Array.from(buckets, ([version, counts]) => ({
        version, users: counts.users.size, devices: counts.devices.size,
    })).sort((a, b) => versionOrder.compare(b.version || '', a.version || ''));
    return { accounts: [...groups.values()], deviceCount: devices.size, versions };
}
