// Eski veya eksik oturum verisinde menü ve sayfa birlikte kapalı kalır.
export function canOpenProjectBoard(user) {
    return user?.program_projects_enabled === true
        && (user.program_projects_manager === true || user.program_projects_company === true);
}

export function canReadProjectBoard(user, board) {
    if (!canOpenProjectBoard(user) || !Number.isInteger(board?.me) || board.me <= 0 || board.me !== user.id) return false;
    if (board.admin === true) return user.program_projects_manager === true;
    return board.admin === false && board.company === true && user.program_projects_company === true;
}
