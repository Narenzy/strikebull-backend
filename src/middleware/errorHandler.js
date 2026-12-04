import { HttpError } from 'http-errors';

export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  const isProd = process.env.NODE_ENV === 'production';

  const status = err instanceof HttpError ? err.status : 500;

  req.log?.error(
    {
      status,
      errorName: err.name,
    },
    'Request processing failed',
  );

  const message =
    status >= 500 && isProd
      ? 'Something went wrong. Please try again later.'
      : err.message || 'Something went wrong.';

  return res.status(status).json({ message });
};
