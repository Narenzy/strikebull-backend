const unsafeKeys = new Set(['__proto__', 'constructor', 'prototype']);

const containsUnsafeKeys = (value) => {
  const stack = [value];

  while (stack.length > 0) {
    const current = stack.pop();

    if (current === null || typeof current !== 'object') {
      continue;
    }

    for (const key of Object.keys(current)) {
      if (unsafeKeys.has(key)) {
        return true;
      }

      stack.push(current[key]);
    }
  }

  return false;
};

export const rejectUnsafeKeys = (req, res, next) => {
  if (containsUnsafeKeys(req.body)) {
    return res.status(400).json({
      message: 'Invalid request payload.',
    });
  }

  next();
};
