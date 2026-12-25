import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canOpenProjectBoard } from './projectBoardAccess.js';

test('Pano için hem yönetici yetkisi hem de güncel profil izni gerekir', () => {
    const admin = permission => permission === 'SYSTEM_FULL_ACCESS';
    for (const profile of [null, {}, {program_projects_enabled:false}, {program_projects_enabled:'true'}]) {
        assert.equal(canOpenProjectBoard(profile, admin), false);
    }
    const allowed = {program_projects_enabled:true};
    assert.equal(canOpenProjectBoard(allowed, () => false), false);
    assert.equal(canOpenProjectBoard(allowed, permission => permission === 'PAGE_PROGRAM_MANAGEMENT'), false);
    assert.equal(canOpenProjectBoard(allowed, admin), true);
});
