const express = require('express');
const {
  exportBackup,
  importBackup,
  resetDemoData
} = require('../controllers/backupController');
const { protect } = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/adminMiddleware');

const {requireSuperAdmin}=require('../middleware/adminMiddleware');
const router = express.Router();

router.use(protect);

router.get('/export', requireSuperAdmin, exportBackup);
router.post('/import', requireSuperAdmin, importBackup);
router.post('/reset', requireSuperAdmin, resetDemoData);

module.exports = router;
