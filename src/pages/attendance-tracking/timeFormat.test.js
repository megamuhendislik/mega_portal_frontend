import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDecimalHours, formatMinutes } from './timeFormat.js';

test('Süre gösteriminde dakika iki hanelidir', () => {
    assert.equal(formatMinutes(65), '1:05');
    assert.equal(formatMinutes(0), '0:00');
    assert.equal(formatDecimalHours('15.5'), '15:30');
});

test('Saat sınırındaki yuvarlama 60 dakikayı sonraki saate taşır', () => {
    assert.equal(formatDecimalHours(1.999), '2:00');
    assert.equal(formatDecimalHours(-1.999), '-2:00');
    assert.equal(formatDecimalHours(-0.001), '0:00');
});
