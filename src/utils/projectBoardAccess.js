// Eski veya eksik oturum verisinde menü ve sayfa birlikte kapalı kalır.
export function canOpenProjectBoard(user, hasPermission) {
    return user?.program_projects_enabled === true && hasPermission('SYSTEM_FULL_ACCESS');
}
