import { AppError } from '../utils/AppError.js';

export const validate = (schemas) => (req, _res, next) => {
  try {
    if (schemas.params) {
      req.params = schemas.params.parse(req.params);
    }
    if (schemas.query) {
      req.query = schemas.query.parse(req.query);
    }
    if (schemas.body) {
      req.body = schemas.body.parse(req.body);
    }
    next();
  } catch (err) {
    if (err?.name === 'ZodError') {
      const issues = err.errors.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      next(new AppError(issues[0]?.message || 'Validation failed', 400, 'VALIDATION_ERROR', issues));
      return;
    }
    next(err);
  }
};

