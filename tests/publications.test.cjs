const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { test } = require('node:test');
const context = vm.createContext({ URL });
for (const path of ['script/vendor/bibtexParse.js', 'script/publications.js']) {
  vm.runInContext(fs.readFileSync(path, 'utf8'), context);
}
const parse = (bib, profiles) => JSON.parse(JSON.stringify(context.PublicationData.parse(bib, profiles)));
const entry = (extra = '') => `@article{sample, title={{ATC}: A Study}, author={Yoon, Seokbin and Keumjin Lee}, year={2026}, ${extra}}`;
test('nested title braces, comma-style names, links, abstract and awards', () => {
  const [p] = parse(entry('journal={Research \\& Development}, doi={https://doi.org/10.1234/test}, url={https://example.org/ignored}, abstract={A {nested} summary, with \\& and Unicode α.}, award={First award; Second award}'),
    { 'Seokbin Yoon': { me: true }, 'Keumjin Lee': { url: 'https://example.org/lee' } });
  assert.equal(p.title, 'ATC: A Study');
  assert.equal(p.authors[0].name, 'Seokbin Yoon');
  assert.equal(p.authors[0].me, true);
  assert.equal(p.authors[1].url, 'https://example.org/lee');
  assert.equal(p.venue, 'Research & Development');
  assert.equal(p.links[0].url, 'https://doi.org/10.1234/test');
  assert.equal(p.summary, 'A nested summary, with & and Unicode α.');
  assert.deepEqual(p.notes, ['First award', 'Second award']);
});
test('quoted fields, organization author and URL fallback', () => {
  const [p] = parse('@misc{x, title="A title", author={{Research and Development Group} and Doe, Jane}, year=2025, url={https://example.org/paper}}');
  assert.deepEqual(p.authors.map(a => a.name), ['Research and Development Group', 'Jane Doe']);
  assert.equal(p.links[0].url, 'https://example.org/paper');
});
test('missing metadata, duplicates and unsafe URLs', () => {
  assert.throws(() => parse('@article{x, title={Missing fields}}'));
  assert.throws(() => parse(entry() + entry()));
  assert.throws(() => parse(entry('doi={invalid}')));
  assert.deepEqual(parse(entry('url={javascript:alert(1)}'))[0].links, []);
});
test('real bibliography: full names, short venues, figures and publication links', () => {
  const papers = parse(fs.readFileSync('data/publications.bib', 'utf8'), JSON.parse(fs.readFileSync('data/authors.json', 'utf8')));
  assert.equal(papers.length, 14);
  assert.equal(papers.filter(p => p.category === 'trajectory').length, 7);
  assert.equal(papers.filter(p => p.category === 'operations').length, 6);
  assert.deepEqual([...papers].sort((a,b) => b.year-a.year).slice(0,5).map(p => p.id),
    ['ditsg','zongo2026generative','aziz2026parsec','radar-vision','airport-queue']);
  assert.equal(papers.find(p => p.id === 'maiformer').shortVenue, 'T-ITS');
  assert.equal(papers.find(p => p.id === 'learning-to-explain').shortVenue, 'ATRDS');
  assert.deepEqual(papers.find(p => p.id === 'ditsg').links.map(l => l.label), ['arXiv', 'Project', 'Code']);
  for (const p of papers) {
    assert.ok(fs.existsSync(p.image), p.image);
    if (p.id === 'aziz2026parsec') {
      assert.equal(p.image, 'images/parsec-system2.png');
      for (const [name, scholarId] of Object.entries({
        'Arsyi Aziz': 'L82yG80AAAAJ', 'Alex Zongo': 'mqlbZecAAAAJ',
        'Iman Sharifi': '-ycaNLMAAAAJ', 'Aarifah Ullah': '-QAWJB4AAAAJ'
      })) {
        const profile = new URL(p.authors.find(a => a.name === name).url);
        assert.equal(profile.hostname, 'scholar.google.com');
        assert.equal(profile.searchParams.get('user'), scholarId);
      }
    } else if (p.id === 'zongo2026generative') {
      assert.equal(p.image, 'images/atc-trajectory-prediction.png');
      assert.deepEqual(p.authors.map(a => a.name), [
        'Alex Zongo', 'Mathurin Petit', 'Louis Brusset', 'Jordan Kam', 'Emir Torun',
        'Mahyar Ghazanfari', 'Seokbin Yoon', 'Nathan McNaughton', 'Alexandre Bayen', 'Peng Wei'
      ]);
      assert.deepEqual(p.links, [
        { label: 'arXiv', url: 'https://arxiv.org/abs/2612.19422' },
        { label: 'Project', url: 'https://alexzongo.com/publication/atc-trajectory-prediction' },
        { label: 'Code', url: 'https://github.com/Alex-Zongo/atc-trajectory-prediction' }
      ]);
      for (const [name, scholarId] of Object.entries({
        'Mathurin Petit': 'LvhwtRMAAAAJ', 'Jordan Kam': 'o4BMk98AAAAJ',
        'Alexandre Bayen': 'a5nY-pYAAAAJ', 'Mahyar Ghazanfari': 'Kisf4XsAAAAJ'
      })) {
        assert.equal(new URL(p.authors.find(a => a.name === name).url).searchParams.get('user'), scholarId);
      }
    } else {
      assert.ok(p.summary.length > 0);
    }
    if (p.id !== 'aziz2026parsec' && p.id !== 'radar-atrs' && p.id !== 'zongo2026generative') assert.ok(p.links[0].url.startsWith('https://doi.org/'));
    for (const a of p.authors) assert.ok(!/\b[A-Z]\./.test(a.name), a.name);
    assert.ok(p.shortVenue.length > 0);
    assert.equal(p.authors.filter(a => a.me).length, 1);
  }
});

test('separate arXiv link beside Paper, URL safety and exact deduplication', () => {
  const extra = 'doi={10.1234/test}, arxiv={https://arxiv.org/abs/2501.00001}';
  assert.deepEqual(parse(entry(extra))[0].links.map(l => l.label), ['Paper', 'arXiv']);
  assert.equal(parse(entry('arxiv={javascript:alert(1)}'))[0].links.length, 0);
  assert.equal(parse(entry('url={https://arxiv.org/abs/2501.00001}, arxiv={https://arxiv.org/abs/2501.00001}'))[0].links.length, 1);
});
