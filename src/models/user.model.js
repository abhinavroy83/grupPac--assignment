const ROLES = Object.freeze({
  PRINCIPAL: 'PRINCIPAL',
  TEACHER: 'TEACHER',
});

/** Fields that are safe to return to API consumers (no passwordHash) */
const PUBLIC_USER_FIELDS = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
};

/**
 * Strip sensitive fields from a raw user object
 * @param {Object} user
 * @returns {Object}
 */
const sanitizeUser = (user) => {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  return safe;
};

module.exports = { ROLES, PUBLIC_USER_FIELDS, sanitizeUser };
