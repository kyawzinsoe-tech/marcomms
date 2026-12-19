const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { _importantWorkValidation } = require('../controllers/importantWorkController');

describe('Important Work Link Security', () => {
  it('accepts approved document providers and rejects unsafe links', () => {
    const links = _importantWorkValidation.sanitizeLinks([
      { type: 'Excel', url: 'https://tenant.sharepoint.com/file.xlsx', label: 'Budget' },
      { type: 'Google Slides', url: 'https://docs.google.com/presentation/d/abc', label: 'Deck' },
      { type: 'PDF', url: 'javascript:alert(1)', label: 'Unsafe' },
      { type: 'Google Slides', url: 'https://drive.google.com/file/d/abc', label: 'Wrong host' }
    ]);
    assert.equal(links.length, 2);
    assert.equal(links[0].type, 'Excel');
    assert.equal(links[1].type, 'Google Slides');
  });

  it('requires the designer, supervisor and due date fields', () => {
    const item = _importantWorkValidation.payload({
      title: 'Campaign key visual',
      designerName: 'Designer A',
      supervisorName: 'Design Lead',
      process: 'Review',
      dueDate: '2026-10-01'
    });
    assert.equal(item.process, 'Planned');
    assert.throws(() => _importantWorkValidation.payload({ title: 'Missing people', dueDate: '2026-10-01' }), /Designer name/);
  });
});
itDateRange();
function itDateRange(){it('validates optional start date and real calendar end dates',()=>{const base={title:'Task',designerName:'Designer',supervisorName:'Lead',dueDate:'2027-01-31'};assert.equal(_importantWorkValidation.payload({...base,startDate:'2027-01-01'}).startDate,'2027-01-01');assert.equal(_importantWorkValidation.payload(base).startDate,'');for(const patch of [{startDate:'2027-02-01'},{startDate:'2027-02-30'},{dueDate:'2027-02-30'}])assert.throws(()=>_importantWorkValidation.payload({...base,...patch}));});}
