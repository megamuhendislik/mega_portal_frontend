import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeFrequency } from './frequencyStats.js';

const employees = [1, 2, 3].map(employee_id => ({ employee_id, name: `Çalışan ${employee_id}` }));
const frequency = {
    start_date: '2026-12-25', end_date: '2027-01-25',
    counts: [
        { employee_id: 1, type: 'A', type_name: 'A', date: '2026-12-25', count: 1, previous: false },
        { employee_id: 2, type: 'B', type_name: 'B', date: '2027-01-01', count: 2, previous: false },
        { employee_id: 1, type: 'B', type_name: 'B', date: '2027-01-25', count: 3, previous: false },
        { employee_id: 1, type: 'B', type_name: 'B', date: '2026-12-24', count: 4, previous: true },
    ],
};

test('Kişi ve tür filtresi iki dönemde de geçerli, hiç izin kullanmayan ekip üyesi kapsamda', () => {
    const result = summarizeFrequency(frequency, employees, [1, 3], 'B');
    assert.equal(result.count, 3);
    assert.equal(result.previous, 4);
    assert.deepEqual(result.people.map(row => [row.key, row.count, row.previous]), [[1, 3, 4], [3, 0, 0]]);
    assert.deepEqual(result.types.map(row => row.key), ['B']);
    assert.equal(result.unit, 'Haftalık');
    assert.deepEqual(result.periods.map(row => row.count), [0, 0, 0, 0, 0, 3]);
    assert.equal(result.periods[0].label, '25.12 – 27.12');
    assert.equal(result.periods.at(-1).label, '25.01');
});

test('Aylık dağılım takvim yılı geçişinde sıfır ayları korur ve önceki dönemi katmaz', () => {
    const result = summarizeFrequency({ ...frequency, end_date: '2027-03-25' }, employees, [], '');
    assert.equal(result.unit, 'Aylık');
    assert.deepEqual(result.periods.map(row => [row.key, row.count]), [
        ['2026-12', 1], ['2027-01', 5], ['2027-02', 0], ['2027-03', 0],
    ]);
    assert.equal(result.previous, 4);
});
