// Eski veya eksik oturum verisinde menü ve sayfa birlikte kapalı kalır.
export function canOpenProjectBoard(user, hasPermission) {
    return user?.program_projects_enabled === true
        && (hasPermission('SYSTEM_FULL_ACCESS') || user.program_projects_company === true);
}

export function canReadProjectBoard(user, board) {
    if (user?.program_projects_enabled !== true) return false;
    if (board?.admin === true) return true;
    return board?.admin === false && board.company === true && user?.program_projects_company === true
        && Number.isInteger(board.me) && board.me > 0 && board.me === user.id;
}
