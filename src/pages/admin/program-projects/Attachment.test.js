import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createSsrTestServer } from '../../../test-utils/createSsrTestServer.js';
import { attachmentError, withAttachments } from './attachments.js';

const limit = 50 * 1024 * 1024;
const image = new File(['ekran'], 'ekran.PNG', { type: 'image/png' });
const documentFile = new File(['taslak'], 'taslak.docx');

test('Atölye eklerinde toplam 50 MB kabul edilir, sınırı aşan ve geçersiz dosyalar bildirilir', () => {
    assert.equal(attachmentError([]), '');
    assert.equal(attachmentError([{ name: 'video.mov', size: limit }]), '');
    assert.equal(attachmentError([image, { name: 'taslak.pdf', size: limit - image.size }]), '');
    assert.match(attachmentError([image, { name: 'taslak.pdf', size: limit }]), /50 MB/);
    assert.match(attachmentError([image, { name: 'resim.svg', size: 12 }]), /resim\.svg/);
    assert.match(attachmentError([image, { name: 'boş.pdf', size: 0 }]), /boş\.pdf/);
    assert.match(attachmentError([image, documentFile], false), /tek dosya/);
});

test('Eki olmayan başvuru JSON kalır, her ek sırasıyla ayrı file alanında gönderilir', () => {
    const values = { title: 'Fikir', authors: [1, 2] };
    assert.equal(withAttachments(values, []), values);
    const form = withAttachments(values, [image, documentFile, image]);
    assert.deepEqual(JSON.parse(form.get('payload')), values);
    assert.deepEqual(form.getAll('file').map(file => file.name), ['ekran.PNG', 'taslak.docx', 'ekran.PNG']);
});

test('Ek alanında ekran görüntüsü, dosya adı ve kaldırma kontrolleri yer alır', async t => {
    const vite = await createSsrTestServer();
    t.after(() => vite.close());
    const { default: Attachment } = await vite.ssrLoadModule('/src/pages/admin/program-projects/Attachment.jsx');
    const render = props => renderToStaticMarkup(createElement(Attachment, props));
    const markup = render({ files: [image, documentFile] });
    assert.match(markup, /multiple=""/);
    assert.match(markup, /50 MB/);
    assert.match(markup, /ekran görüntüsü/i);
    assert.match(markup, /aria-label="ekran.PNG dosyasını kaldır"/);
    assert.match(markup, /aria-label="taslak.docx dosyasını kaldır"/);
    assert.doesNotMatch(render({ files: [], multiple: false }), /multiple=""/);
    const invalid = render({ files: [image, { name: 'uzantısız', size: 1 }] });
    assert.match(invalid, /role="alert"/);
    assert.match(invalid, /aria-invalid="true"/);
    const reserved = [new File(['test'], 'proje-ekrani-yeni.PNG')];
    assert.match(render({files:reserved, teamChat:true, multiple:false}), /kart görsellerine ayrılmış/);
    assert.doesNotMatch(render({files:reserved}), /role="alert"/);
});
