export const errorHandler = (err, req, res, next) => {
  console.error("Request failed", err.code || err.name || "Error");

  const status = err.statusCode || 500;
  const message = status >= 500 ? 'Internal Server Error' : (err.message || 'Request failed');

  res.status(status).json({
    error: message,
    statusCode: status,
  });
};

export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

export default errorHandler;
