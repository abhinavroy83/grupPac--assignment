const authService = require('../services/auth.service');
const { sendSuccess, sendError } = require('../utils/response');

const register = async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    const result = await authService.register({ name, email, password, role });
    return sendSuccess(res, result, 'User registered successfully.', 201);
  } catch (err) {
    return sendError(res, err.message || 'Registration failed.', err.statusCode || 500, err);
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const result = await authService.login({ email, password });
    return sendSuccess(res, result, 'Login successful.');
  } catch (err) {
    return sendError(res, err.message || 'Login failed.', err.statusCode || 500, err);
  }
};

const getProfile = async (req, res) => {
  try {
    const user = await authService.getProfile(req.user.id);
    return sendSuccess(res, user, 'Profile fetched successfully.');
  } catch (err) {
    return sendError(res, err.message || 'Failed to fetch profile.', err.statusCode || 500, err);
  }
};

module.exports = { register, login, getProfile };
