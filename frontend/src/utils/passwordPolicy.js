const BLOCKED_TERMS = ['student', 'teacher', 'homework'];
const SCHOOL_TERMS = ['thinkshell'];

export const PASSWORD_POLICY_HINTS = [
  'Use 5-12 characters',
  'Include uppercase, lowercase, number, and special character',
  'Do not include your name or email prefix',
  'Do not include school name, current year, student, teacher, or homework',
];

const splitNameTokens = (name) =>
  String(name || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/i)
    .filter((token) => token.length >= 3);

const getEmailPrefix = (email) => {
  const value = String(email || '').trim().toLowerCase();
  if (!value.includes('@')) {
    return '';
  }
  return value.split('@')[0];
};

export const getPasswordPolicyErrors = ({ password, fullName = '', email = '' }) => {
  const value = String(password || '');
  const lowerValue = value.toLowerCase();
  const errors = [];

  if (value.length < 5 || value.length > 12) {
    errors.push('Password length must be between 5 and 12 characters.');
  }
  if (!/[A-Z]/.test(value)) {
    errors.push('Password must include at least one uppercase letter.');
  }
  if (!/[a-z]/.test(value)) {
    errors.push('Password must include at least one lowercase letter.');
  }
  if (!/[0-9]/.test(value)) {
    errors.push('Password must include at least one number.');
  }
  if (!/[^A-Za-z0-9]/.test(value)) {
    errors.push('Password must include at least one special character.');
  }

  const prefix = getEmailPrefix(email);
  if (prefix.length >= 3 && lowerValue.includes(prefix)) {
    errors.push('Password cannot contain your email prefix.');
  }

  const hasNameToken = splitNameTokens(fullName).some((token) => lowerValue.includes(token));
  if (hasNameToken) {
    errors.push('Password cannot contain your name.');
  }

  const year = String(new Date().getFullYear());
  if (value.includes(year)) {
    errors.push('Password cannot contain the current year.');
  }

  const hasSchoolTerm = SCHOOL_TERMS.some((term) => lowerValue.includes(term));
  if (hasSchoolTerm) {
    errors.push('Password cannot contain the school name.');
  }

  const blockedTerm = BLOCKED_TERMS.find((term) => lowerValue.includes(term));
  if (blockedTerm) {
    errors.push(`Password cannot contain academic term "${blockedTerm}".`);
  }

  return errors;
};
