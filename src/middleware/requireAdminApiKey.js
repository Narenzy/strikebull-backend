import { timingSafeEqual } from 'node:crypto';

export const requireAdminApiKey = (req, res, next) => {
  const expectedKey = process.env.ADMIN_API_KEY;
  const providedKey = req.get('x-admin-api-key');

  if (!expectedKey) {
    return res.status(503).json({
      message: 'Service unavailable',
    });
  }

  if (!providedKey) {
    return res.status(401).json({
      message: 'Unauthorized',
    });
  }

  const expectedBuffer = Buffer.from(expectedKey);
  const providedBuffer = Buffer.from(providedKey);

  const isValid =
    expectedBuffer.length === providedBuffer.length &&
    timingSafeEqual(expectedBuffer, providedBuffer);

  if (!isValid) {
    return res.status(401).json({
      message: 'Unauthorized',
    });
  }

  next();
};
