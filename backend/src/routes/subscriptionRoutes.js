const {requireDataEntry}=require('../middleware/adminMiddleware');
const express = require('express');
const {
  renewSubscription,
  getSubscriptions,
  createSubscription,
  updateSubscription,
  archiveSubscription,
  deleteSubscription,
  beginInvoiceUpload,
  completeInvoiceUpload,
  downloadInvoice,
  revealCredential
} = require('../controllers/subscriptionController');
const { protect } = require('../middleware/authMiddleware');
const { requireAdmin, requireSuperAdmin } = require('../middleware/adminMiddleware');

const router = express.Router();

router.use(protect);

router.route('/')
  .get(getSubscriptions)
  .post(requireDataEntry, createSubscription);

router.route('/:id')
  .put(requireDataEntry, updateSubscription)
  .delete(requireSuperAdmin, deleteSubscription);

router.post('/:id/renew', requireAdmin, renewSubscription);
router.patch('/:id/archive', requireAdmin, archiveSubscription);
router.post('/:id/invoice/upload', requireAdmin, beginInvoiceUpload);
router.post('/:id/invoice/complete', requireAdmin, completeInvoiceUpload);
router.get('/:id/invoice/download', requireAdmin, downloadInvoice);
router.post('/:id/credential/reveal', requireAdmin, revealCredential);

module.exports = router;
