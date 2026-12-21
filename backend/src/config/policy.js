export function signingSecret(env) {
  const value = env.JWT_SECRET?.trim();
  if (!value || value.length < 32 || /^(your[-_]|change[-_]?me)/i.test(value)) {
    throw new Error('Configure JWT_SECRET with a random secret of at least 32 characters');
  }
  return value;
}

export function registrationFields({ username, email, password }) {
  return { username, email, password, role: 'user' };
}
