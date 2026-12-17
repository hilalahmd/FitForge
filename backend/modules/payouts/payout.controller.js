import Payout from './payout.model.js'
import Trainer from '../trainers/trainer.model.js'

// ==========================================
// TRAINER: REQUEST PAYOUT
// ==========================================
export const requestPayout = async (req, res) => {
  try {
    const { amount, bankDetails } = req.body;
    const numAmount = Number(amount);
    
    // 1. Validate Amount
    if (!numAmount || isNaN(numAmount) || numAmount < 1000) {
      return res.status(400).json({ success: false, message: 'Minimum withdrawal amount is ₹1,000' });
    }

    // 2. Strict Bank Details Validation
    if (!bankDetails || typeof bankDetails !== 'object') {
      return res.status(400).json({ success: false, message: 'Bank details are required' });
    }

    const { accountName, accountNumber, ifscCode, bankName } = bankDetails;

    if (!accountName || !accountNumber || !ifscCode || !bankName) {
      return res.status(400).json({ 
        success: false,
        message: 'All bank details fields (Bank Name, Account Number, IFSC Code, Account Holder Name) are required' 
      });
    }

    const cleanAccNo = accountNumber.toString().trim();
    if (!/^\d{9,18}$/.test(cleanAccNo)) {
      return res.status(400).json({ success: false, message: 'Invalid Account Number. Must be between 9 and 18 numeric digits.' });
    }

    const cleanIfsc = ifscCode.toString().trim().toUpperCase();
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc)) {
      return res.status(400).json({ success: false, message: 'Invalid IFSC Code. Must be a valid 11-character Indian IFSC code.' });
    }

    const sanitizedBankDetails = {
      accountName: accountName.toString().trim(),
      accountNumber: cleanAccNo,
      ifscCode: cleanIfsc,
      bankName: bankName.toString().trim()
    };

    // 3. Atomically check balance and deduct in ONE operation to prevent concurrency race conditions
    const updatedTrainer = await Trainer.findOneAndUpdate(
      { 
        userId: req.user._id,
        'earnings.balance': { $gte: numAmount }
      },
      {
        $inc: { 'earnings.balance': -numAmount }
      },
      { new: true }
    );

    if (!updatedTrainer) {
      return res.status(400).json({ 
        success: false, 
        message: 'Insufficient balance or a concurrent withdrawal request is in progress' 
      });
    }

    let payout;
    try {
      // 4. Create Payout Request
      payout = await Payout.create({
        trainer: updatedTrainer._id,
        amount: numAmount,
        bankDetails: sanitizedBankDetails,
        status: 'pending'
      });
    } catch (createErr) {
      // Rollback deducted balance if payout record creation fails
      await Trainer.findByIdAndUpdate(updatedTrainer._id, {
        $inc: { 'earnings.balance': numAmount }
      });
      throw createErr;
    }

    res.status(201).json({
      success: true,
      message: 'Payout request submitted successfully',
      payout,
      newBalance: updatedTrainer.earnings.balance
    });
  } catch (error) {
    console.error('Error requesting payout:', error);
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
}

// ==========================================
// TRAINER: GET OWN PAYOUTS
// ==========================================
export const getTrainerPayouts = async (req, res) => {
  try {
    const trainer = await Trainer.findOne({ userId: req.user._id }).lean();
    if (!trainer) return res.status(404).json({ success: false, message: 'Trainer not found' });

    const payouts = await Payout.find({ trainer: trainer._id }).sort({ createdAt: -1 }).lean();
    res.json({ success: true, payouts });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
}

// ==========================================
// ADMIN: GET ALL PAYOUTS
// ==========================================
export const getAllPayouts = async (req, res) => {
  try {
    const payouts = await Payout.find().populate({
      path: 'trainer',
      populate: { path: 'userId', select: 'name email avatar' }
    }).sort({ createdAt: -1 }).lean();

    res.json({ success: true, payouts });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
}

// ==========================================
// ADMIN: PROCESS PAYOUT
// ==========================================
export const processPayout = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, adminRemarks } = req.body; // 'processed' or 'rejected'

    if (!['processed', 'rejected'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status. Must be processed or rejected.' });
    }

    const payout = await Payout.findById(id).populate('trainer');
    if (!payout) return res.status(404).json({ success: false, message: 'Payout not found' });
    if (payout.status !== 'pending') {
      return res.status(400).json({ success: false, message: 'Payout is already processed or rejected' });
    }

    payout.status = status;
    payout.adminRemarks = adminRemarks || '';
    payout.processedAt = new Date();

    if (status === 'processed') {
      // Add to withdrawn amount atomically
      await Trainer.findByIdAndUpdate(payout.trainer._id, {
        $inc: { 'earnings.withdrawn': payout.amount }
      });
    } else if (status === 'rejected') {
      // Refund the balance to the trainer atomically
      await Trainer.findByIdAndUpdate(payout.trainer._id, {
        $inc: { 'earnings.balance': payout.amount }
      });
    }

    await payout.save();

    res.json({ success: true, message: `Payout marked as ${status}`, payout });
  } catch (error) {
    console.error('Error processing payout:', error);
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
}
