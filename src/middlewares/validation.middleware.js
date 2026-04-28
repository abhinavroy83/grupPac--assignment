const { sendError } = require('../utils/response');

const validateRegister = (req, res, next) => {
  const { name, email, password, role } = req.body;
  const errors = [];

  if (!name || name.trim().length < 2) errors.push('Name must be at least 2 characters.');
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('Valid email is required.');
  if (!password || password.length < 6) errors.push('Password must be at least 6 characters.');
  if (!role || !['PRINCIPAL', 'TEACHER'].includes(role.toUpperCase()))
    errors.push('Role must be PRINCIPAL or TEACHER.');

  if (errors.length > 0) return sendError(res, errors.join(' '), 400);
  next();
};

const validateLogin = (req, res, next) => {
  const { email, password } = req.body;
  const errors = [];

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push('Valid email is required.');
  if (!password) errors.push('Password is required.');

  if (errors.length > 0) return sendError(res, errors.join(' '), 400);
  next();
};

const validateContentUpload = (req, res, next) => {
  const { title, subject } = req.body;
  const errors = [];

  if (!title || title.trim().length < 2) errors.push('Title must be at least 2 characters.');
  if (!subject || subject.trim().length < 1) errors.push('Subject is required.');

  if (!req.file) errors.push('File is required. Allowed types: JPG, PNG, GIF.');

  if (errors.length > 0) {
    // Clean up uploaded file if validation fails
    if (req.file) {
      const fs = require('fs');
      try { fs.unlinkSync(req.file.path); } catch {}
    }
    return sendError(res, errors.join(' '), 400);
  }
  next();
};

const validateApproval = (req, res, next) => {
  const { action, rejectionReason } = req.body;

  if (!action || !['approve', 'reject'].includes(action.toLowerCase())) {
    return sendError(res, "Action must be 'approve' or 'reject'.", 400);
  }
  if (action.toLowerCase() === 'reject' && (!rejectionReason || rejectionReason.trim().length < 5)) {
    return sendError(res, 'Rejection reason is required (min 5 characters) when rejecting content.', 400);
  }
  next();
};

const validateSchedule = (req, res, next) => {
  const { startTime, endTime, duration } = req.body;
  const errors = [];

  if (startTime && isNaN(Date.parse(startTime))) errors.push('startTime must be a valid ISO date string.');
  if (endTime && isNaN(Date.parse(endTime))) errors.push('endTime must be a valid ISO date string.');
  if (startTime && endTime && new Date(startTime) >= new Date(endTime)) {
    errors.push('startTime must be before endTime.');
  }
  if (duration !== undefined && (isNaN(duration) || parseInt(duration) < 1)) {
    errors.push('Duration must be a positive number (minutes).');
  }

  if (errors.length > 0) return sendError(res, errors.join(' '), 400);
  next();
};

module.exports = { validateRegister, validateLogin, validateContentUpload, validateApproval, validateSchedule };
