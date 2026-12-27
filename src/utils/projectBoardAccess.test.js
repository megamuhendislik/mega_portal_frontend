import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canOpenProjectBoard, canPromptForIdea, canReadProjectBoard } from './projectBoardAccess.js';

test('Kişisel davet panoya erişim vermez, yöneticiye ve eksik oturuma gösterilmez', () => {
    const invited = {id:7, program_projects_manager:false, program_projects_reminder_eligible:true};
    assert.equal(canPromptForIdea(invited, false), true);
    assert.equal(canOpenProjectBoard(invited), false);
    assert.equal(canPromptForIdea(invited, true), false);
    for (const profile of [null, {}, {...invited, id:null}, {...invited, program_projects_manager:true},
        {...invited, program_projects_reminder_eligible:'true'}, {...invited, program_projects_reminder_eligible:false}]) {
        assert.equal(canPromptForIdea(profile, false), false);
    }
});

test('Sistem yetkileri tek başına Atölye yönetim hakkı sağlamaz', () => {
    const admin = permission => permission === 'SYSTEM_FULL_ACCESS';
    for (const profile of [null, {}, {program_projects_enabled:false}, {program_projects_enabled:'true'}]) {
        assert.equal(canOpenProjectBoard(profile, admin), false);
    }
    const allowed = {id:7, program_projects_enabled:true, is_admin:true, user:{is_superuser:true}};
    assert.equal(canOpenProjectBoard(allowed, () => false), false);
    assert.equal(canOpenProjectBoard(allowed, permission => permission === 'PAGE_PROGRAM_MANAGEMENT'), false);
    assert.equal(canOpenProjectBoard(allowed, admin), false);
    assert.equal(canOpenProjectBoard({...allowed, program_projects_manager:'true'}, admin), false);
    assert.equal(canOpenProjectBoard({...allowed, program_projects_manager:true}), true);
    const manager = {...allowed, program_projects_manager:true};
    assert.equal(canReadProjectBoard(manager, {me:7, admin:true, company:false}), true);
    assert.equal(canReadProjectBoard(manager, {me:8, admin:true, company:false}), false);
    assert.equal(canReadProjectBoard(manager, {me:null, admin:true, company:false}), false);
    assert.equal(canReadProjectBoard(manager, {me:7, admin:false, company:false}), false);
});

test('Çalışan erişimi için sunucu ve profil aynı kullanıcıya şirket erişimi vermeli', () => {
    const employee = {id: 4, program_projects_enabled:true, program_projects_company:true};
    const board = {admin:false, company:true, me:4};
    assert.equal(canOpenProjectBoard(employee, () => false), true);
    assert.equal(canReadProjectBoard(employee, board), true);
    assert.equal(canReadProjectBoard(employee, {...board, admin:true}), false);
    assert.equal(canReadProjectBoard({...employee, program_projects_manager:true}, board), true);
    for (const changes of [{me:null}, {me:6}, {admin:'true'}, {company:false}, {company:'true'}]) {
        assert.equal(canReadProjectBoard(employee, {...board, ...changes}), false);
    }
    for (const changes of [{program_projects_enabled:false}, {program_projects_company:'true'}, {program_projects_company:false}]) {
        const current = {...employee, ...changes};
        assert.equal(canOpenProjectBoard(current, () => false), false);
        assert.equal(canReadProjectBoard(current, board), false);
    }
});
