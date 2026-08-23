const mongoose = require('mongoose');

const approvalRequestSchema = new mongoose.Schema(
  {
    publicId: {
      type: String,
      required: true,
      unique: true,
    },
    requestType: {
      type: String,
      required: true,
    },
    module: {
      type: String,
      required: true,
    },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    requestedAt: {
      type: Date,
      default: Date.now,
    },
    payload: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED', 'EXECUTED', 'FAILED', 'CANCELLED'],
      default: 'PENDING',
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    reviewedAt: {
      type: Date,
    },
    rejectionReason: {
      type: String,
    },
    executionResult: {
      type: mongoose.Schema.Types.Mixed,
    },
  },
  { timestamps: true }
);

approvalRequestSchema.pre('validate', function (next) {
  if (!this.publicId) {
    const date = new Date();
    const ds =
      date.getFullYear() +
      String(date.getMonth() + 1).padStart(2, '0') +
      String(date.getDate()).padStart(2, '0');
    const rnd = Math.floor(Math.random() * 10000)
      .toString()
      .padStart(4, '0');
    this.publicId = `AR-${ds}-${rnd}`;
  }
  next();
});

module.exports = mongoose.model('ApprovalRequest', approvalRequestSchema);
