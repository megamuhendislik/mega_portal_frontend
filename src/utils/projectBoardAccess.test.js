import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canOpenProjectBoard, canReadProjectBoard } from './projectBoardAccess.js';

test('Şirket açılımı yokken yönetici yetkisi ve güncel profil izni gerekir', () => {
    const admin = permission => permission === 'SYSTEM_FULL_ACCESS';
    for (const profile of [null, {}, {program_projects_enabled:false}, {program_projects_enabled:'true'}]) {
        assert.equal(canOpenProjectBoard(profile, admin), false);
    }
    const allowed = {program_projects_enabled:true};
    assert.equal(canOpenProjectBoard(allowed, () => false), false);
    assert.equal(canOpenProjectBoard(allowed, permission => permission === 'PAGE_PROGRAM_MANAGEMENT'), false);
    assert.equal(canOpenProjectBoard(allowed, admin), true);
});

test('Çalışan erişimi için sunucu ve profil aynı kullanıcıya şirket erişimi vermeli', () => {
    const employee = {id: 4, program_projects_enabled:true, program_projects_company:true};
    const board = {admin:false, company:true, me:4};
    assert.equal(canOpenProjectBoard(employee, () => false), true);
    assert.equal(canReadProjectBoard(employee, board), true);
    for (const changes of [{me:null}, {me:6}, {admin:'true'}, {company:false}, {company:'true'}]) {
        assert.equal(canReadProjectBoard(employee, {...board, ...changes}), false);
    }
    for (const changes of [{program_projects_enabled:false}, {program_projects_company:'true'}, {program_projects_company:false}]) {
        const current = {...employee, ...changes};
        assert.equal(canOpenProjectBoard(current, () => false), false);
        assert.equal(canReadProjectBoard(current, board), false);
    }
});
